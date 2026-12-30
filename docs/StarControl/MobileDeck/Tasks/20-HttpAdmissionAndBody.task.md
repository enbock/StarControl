# Task 20 — HTTP admission rules, request headers and body limit

## Dependencies

Task 18

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Prepare the HTTP boundary for the write path: `HttpRequest` carries headers and body, the server reads the body under a byte cap, and a local-host admission rule protects every HTTP request and the `/state` upgrade (closing the DNS-rebinding gap and failing closed on a missing `Host`).

## Files to create / change

- `src/Core/Web/HttpRequest.ts` (add `headers`, `body`)
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` and a sibling `WebRequestAdmission.ts` (+ `WebRequestAdmission.test.ts`) in the same folder
- `NodeWebServer.test.ts`, `NodeWebServer.stream.test.ts` (extend)
- every test that builds an `HttpRequest` literal (`DeckRequestRouter.test.ts`)
- `README.md` (hostname note)

## Implementation instructions

### `HttpRequest`

```typescript
export default interface HttpRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}
```

Pure types only (no Node/DOM types). `headers` keys are lower-case header names of the request; `body` is the request body as UTF-8 text (`''` when there is none). Update the existing `HttpRequest` literals in tests.

### `NodeWebServer` — body reading

- Read request chunks for every method, summing raw bytes (`chunk.byteLength`), independent of `Content-Length`; keep the chunks and decode the collected bytes as UTF-8 when the cap is respected.
- `MAX_REQUEST_BODY_BYTES = 1024`: when the sum exceeds the cap, stop, answer `413` with `Connection: close`, a short text body (`Payload Too Large`) and destroy the request stream; the handler is not called.
- Successful reads pass `headers` (lower-case names; keep string values from `request.headers`) and `body` into `HttpRequest`.
- A request rejected by the admission rules (below) is answered before its body is read.

### Admission rules (`WebRequestAdmission.ts`, applied to every HTTP request and the `/state` upgrade)

Two checks, both needed: the host check and the origin check. `rawHeaders` is `string[]` (name, value pairs); header values may be `string | string[] | undefined`.

1. **Host**: must occur exactly once in `rawHeaders` (case-insensitive name compare), be a string, and parse as `http://<host>` with no credentials, no path other than `/`, no query and no hash. Its hostname must be `localhost` exactly (so `localhost.` is rejected) or an IP literal: IPv4, or IPv6 with surrounding `[` `]` stripped before `net.isIP`. The raw host must equal the parsed `url.host`, or, for the default port 80 only, `url.hostname + ':80'` when `url.port === ''`. Anything else fails.
2. **Origin** (only when present): must occur exactly once in `rawHeaders`, be a single string, parse as a URL with protocol `http:` or `https:`, equal its own normalised `origin` (no credentials, path, query or hash), and its host must equal the Host's host (compare normalised hostname and effective port, treating a missing port as 80 for `http:` and 443 for `https:`).

Result: HTTP requests that fail answer `403` (`text/plain; charset=utf-8`, body `Forbidden`); `/state` upgrades keep the raw `HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n` line and close the socket. Upgrade order stays: pathname check (destroy on another path) -> admission (403) -> client cap (503) -> `handleUpgrade`.

### README

Under Configuration/Game telemetry add a short note: open the deck through `http://<pc-ip>:8420/` or `http://localhost:8420/`; requests whose `Host` is a hostname other than `localhost` are refused (protection against DNS rebinding for the state stream and the action endpoint), and port 8420 must not be exposed beyond the LAN.

## Tests

`WebRequestAdmission.test.ts` (pure, fake `headers`/`rawHeaders` objects): accepts `127.0.0.1:8420`, `localhost:8420`, `[::1]:8420`, `127.0.0.1:80` (default-port form), a host without port; rejects `evil.example:8420`, `localhost.:8420`, missing Host, two Host headers with mixed case, `user@127.0.0.1:8420`, `127.0.0.1:8420/x`, `127.0.0.1:8420?q`, origin mismatch, origin with credentials or path, duplicate Origin, `Origin: null`; accepts a matching `http://127.0.0.1:8420` origin and an absent Origin.

`NodeWebServer.test.ts` / `NodeWebServer.stream.test.ts` (integration, real requests against a server on `127.0.0.1` port `0`):

- HTTP: a request whose `Host` header is `evil.example:<port>` answers 403 (sent with `node:http` request options `{ host: '127.0.0.1', port, headers: { Host: 'evil.example:<port>' } }` or `setHost: false` for the missing-Host case); `Host: localhost:<port>` and the default `127.0.0.1` hosts are accepted; a mismatching `Origin` answers 403; the handler receives `headers` (lower-case) and `body`;
- body: a POST body within the cap reaches the handler as text; a body of 1025 bytes answers 413 and the connection is closed; a GET with an oversized body is capped the same way;
- `/state` upgrade: existing origin tests stay green; a Host rule rejection is covered through the admission unit tests (a `ws` client cannot set a foreign `Host` header reliably) and, if the client allows it, one upgrade test with `Host: evil.example:<port>` answers 403.

## Constraints

- `HttpRequest` stays pure TypeScript; no DOM types in the server build.
- No change to routing, the codec, the `/state` message contract or the view.

## Verification

- `npm run typecheck` green; `npm test` green.
- Mutation checks: remove the host check -> hostname/missing-Host tests fail; raise the body cap to the `ws` default or trust `Content-Length` -> the 413 test fails.

## Implementation Notes

Implemented 2026-12-29 as specified; the differences and extra cases are listed below.

- `src/Core/Web/HttpRequest.ts`: adds `headers: Readonly<Record<string, string>>` and `body: string`; stays pure TypeScript (Core import gate and `tsconfig.core.json` green).
- `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts` (new): named export `WebRequestHeaders { rawHeaders: readonly string[]; headers: Readonly<Record<string, string | string[] | undefined>> }`, default export `isAdmittedWebRequest(request): boolean`. Header lookup counts occurrences in `rawHeaders` (pairs, name compared lower-case) and reads the value from `headers[name]`: a header is absent only when neither side has it; when present it needs exactly one raw occurrence and a `string` value (fail closed for a duplicate, an array value or a header that exists on one side only). Host: `http://<raw host>` must parse with no credentials, path other than `/`, query or hash; the raw host must equal `url.host`, or `url.hostname + ':80'` when `url.port === ''` (default port); hostname must be `localhost` or pass `net.isIP` after stripping IPv6 brackets. Origin (only when present): a single string, `http:`/`https:`, equal to its own `url.origin`, with the Host's hostname and effective port (missing port 80 for `http:`, 443 for `https:`; the Host URL is parsed as `http:`).
- `NodeWebServer.ts`: `respond(request, response)` checks admission first (403 `text/plain; charset=utf-8`, body `Forbidden`, before any body read), then reads the body for every method through `readRequestBody` (sums `chunk.byteLength`, independent of `Content-Length`; keeps the chunks and decodes UTF-8 when the cap holds). Over `MAX_REQUEST_BODY_BYTES = 1024` it settles `too-large`, answers 413 (`Content-Type: text/plain; charset=utf-8`, `Connection: close`, body `Payload Too Large`) and destroys the request stream in the response end callback; the handler is not called. Successful reads pass `headers` (string values of `request.headers` under lower-case names; array-valued headers are dropped) and `body` into `HttpRequest`. The `/state` upgrade replaces the Task 13 origin-only guard with `isAdmittedWebRequest(request)`; order and raw `HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n` line stay. Probed: destroying the request before the response is flushed makes the client see a reset instead of the 413; destroying it in `res.end`'s callback delivers 413 + body + closed connection to `fetch`, `node:http` and raw socket clients alike.
- Extra behaviour not in the task: a client aborting mid-body (`error`/`close` without `end`; probed order `data`, `aborted`, `error ECONNRESET`, `close`) settles `aborted` and destroys the response instead of waiting forever.
- Tests: `WebRequestAdmission.test.ts` (new, 11 tests) covers every listed case plus raw-header name case-insensitivity, duplicate Host in the same case, array-valued Host/Origin, hash in Host, trailing slash, upper-case host (raw must equal parsed `url.host`), upper-case scheme in Origin, default-port Origin matches (`127.0.0.1:80` with `Origin: http://127.0.0.1`, `localhost` with `http://localhost`), and an Origin that exists only in `rawHeaders`. `NodeWebServer.test.ts` (7 -> 17 tests): method/path/headers/empty body; lower-case headers and UTF-8 body text (`grüße`); a body of exactly 1024 bytes reaches the handler; 1025-byte POST over a raw socket answers 413 with `Connection: close`, `Payload Too Large` and a closed connection, handler not called; a 1200-byte chunked body without `Content-Length` answers 413 (pins the Content-Length independence); oversized GET body answers 413; `Host: evil.example:<port>` -> 403; `localhost:<port>`, `[::1]:<port>` and the default `127.0.0.1:<port>` accepted; missing Host -> 403; mismatching Origin (`http://evil.example`, `http://127.0.0.1:9999`, `null`) -> 403; matching Origin -> 200. `NodeWebServer.stream.test.ts` (12 -> 14 tests): helpers take a headers object; the existing origin tests are unchanged in substance; added an upgrade with `Host: localhost:<port>` (accepted, first snapshot received) and `Host: evil.example:<port>` (403 raw line); the `ws` client sends only the supplied `Host` header (probed). `DeckRequestRouter.test.ts`: literals replaced by a `request(method, path)` helper with `headers: {}`, `body: ''`.
- Deviation: the missing-Host HTTP test uses a raw `GET / HTTP/1.0\r\n\r\n` over `node:net` instead of `setHost: false`, because Node's HTTP/1.1 parser answers `400 Bad Request` to a request without `Host` before the server handler runs (probed: `setHost: false` -> 400, raw HTTP/1.1 without Host -> 400, HTTP/1.0 without Host reaches the handler and now gets 403 `Forbidden`).
- `README.md`: the hostname/port note added under `## Game telemetry`.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 254 tests, 254 pass, 0 fail (Task 19 was implemented in the same working tree; Task 20 adds 23 tests: 11 admission, 10 `NodeWebServer`, 2 stream).
- `npm run test:functional` -> exit 0; 70 passed, 4 skipped (74 tests, 11.1 s), unchanged from the baseline.
- Mutation checks (each restored afterwards): (1) host check removed (`const hostUrl = parseUrl('http://localhost')`) -> 7 of 28 `WebRequestAdmission.test.js` + `NodeWebServer.test.js` tests fail (foreign-Host and missing-Host rejections, plus the origin-match acceptances that relied on the real Host); (2) `MAX_REQUEST_BODY_BYTES = 104857600` (the `ws` default) -> 3 of 17 `NodeWebServer.test.js` tests fail (raw 1025-byte POST, chunked 1200-byte POST, GET 1025 bytes: 200 instead of 413, the raw ones after the server's 5 s keep-alive close). The "trust `Content-Length`" variant is covered by the chunked test: a cap that only reads the header would accept the 1200 bytes without a `Content-Length`.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `src/Core/Web/HttpRequest.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`, `NodeWebServer.test.ts`, `NodeWebServer.stream.test.ts`, new `WebRequestAdmission.ts` and `WebRequestAdmission.test.ts`, `src/Application/Deck/Controller/DeckRequestRouter.test.ts`, `README.md` (Task 20 hunks only; uncommitted change set against `HEAD` `db073df`, excluding the Task 19 files `src/Core/Actions/**`, `TelemetryClient`, gRPC/Demo clients).
- Verification (run 2026-12-29 against the working tree, Node v24.15.0):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 254 tests, 254 pass, 0 fail (first invocation hit a transient `ENOTEMPTY` on `build/` from the parallel Task 19 review; retry green).
  - targeted `node --test` on the three `NodeWebServer`/`WebRequestAdmission` test files -> 42 pass, 0 fail in 375 ms (11 admission, 17 server, 14 stream).
  - `npm run build` -> exit 0 (server + site).
  - `npm run test:functional` -> first run 4 failures with `ENOENT` on `test-results/.playwright-artifacts-*` (parallel review colliding on `test-results/`); retry exit 0, 70 passed / 4 skipped in 11.2 s, matching the baseline.
  - Independent probes of the built `WebRequestAdmission` (default-port forms, IPv6, numeric/hex IPv4 host forms, uppercase host and scheme, port mismatches) and of the live `NodeWebServer` (duplicate `Host` in one request with mixed case -> 403, 403 with an unread 5000-byte declared body -> handler not called, absolute-form Request-URI, HEAD with oversized body -> 413) matched the documented behaviour.
  - Mutation checks were not re-run by this review (temporarily editing production code is out of scope); the tests were inspected and do assert each rejection (403/413 status, handler not called, `false` per admission reject case), so the stated mutations would fail them.

### Architecture
- Compliant. `Core/Web/HttpRequest.ts` stays a pure type (no Node/DOM); the admission rule and body reader live in `Infrastructure/Deck/NodeWebServer/` (Node-specific: `rawHeaders`, `IncomingMessage.headers`, `net.isIP`) and depend only on Node built-ins and the Core `HttpRequest` type. `DeckRequestRouter.test.ts` only gained the `headers`/`body` fields. No Core import gate violation, no layer depends inwards, no Task-class added, default export per file (`isAdmittedWebRequest`, `HttpRequest`), no comments in new code, tests colocated and F.I.R.S.T. (pure admission suite, integration suites own server on port 0).
- Behaviour matches the Story 4 design and the Task instructions: admission checked before any body read for HTTP (403 `text/plain; charset=utf-8`, `Forbidden`) and in `/state` upgrade order path -> admission -> client cap -> `handleUpgrade` with the unchanged raw 403 line; body read for every method by `chunk.byteLength`, independent of `Content-Length`; over `1024` bytes -> 413 `Payload Too Large` + `Connection: close`, request destroyed, handler not called; `HttpRequest.headers` lower-case string values and UTF-8 `body`; README hostname/port note under `## Game telemetry`.
- Documentation cross-check: Implementation Notes match the code (test counts 11 / 17 / 14, helper shapes, deviation for the HTTP/1.0 missing-Host probe, array-valued headers dropped, destroy in the `end` callback); Feature Task Breakdown shows Task 20 checked; README wording matches the implemented rule.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Security hardening | `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts:93-106` | `isAcceptedOrigin` compares hostname and effective port only, not the scheme: `Origin: https://127.0.0.1:8420` is admitted for `Host: 127.0.0.1:8420` (probed). This follows the task/design wording and is not exploitable with the plain-HTTP server (no HTTPS listener can share that port), but Task 21's write path will rely on this guard and a genuine same-origin request from this server can only carry `http:`. | Also require the origin scheme to equal the Host scheme (`http:`), or record in the design that `https:` origins on the same host:port are deliberately accepted. |
| 2 | Nit | Clean code | `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts:10-13, 43-53` | `HeaderLookup` encodes three states (absent / unusable / value) as `present: boolean` plus `value: string \| undefined`, and `present` is unused by the Host lookup (`admittedHostUrl` only reads `value`). | Optional: model the lookup as a small union or `string \| null \| undefined`. |
| 3 | Nit | Clean code | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts:191-226` | `settle` closes over `handleData`/`handleEnd`/`handleAborted`, which are declared below it (works, reads out of order). | Optional: declare the handlers before `settle`. |
| 4 | Nit | Best practices | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts:237-245` | `stringHeaders` lower-cases keys that `IncomingHttpHeaders` already guarantees to be lower-case. | Harmless; keep as explicit contract or drop the call. |

### Risks
- Dropping array-valued headers in `stringHeaders` hides any duplicated header from the endpoint; acceptable for Task 21's single `Content-Type` check, but a future handler that needs repeated headers (or `Set-Cookie`-style pairs) must revisit it. Low likelihood, low impact.
- The HTTP 403 path answers without consuming the request body; Node discards the remaining body itself, and the default request timeout bounds a slow client, so a slowloris-style hold is possible only up to that timeout. Low risk on the LAN; sending `Connection: close` on a 403 with a body would remove it if it ever matters.
- The raw-socket 413 tests carry a 10 s test timeout; the server answers within milliseconds (probed), and all three test runs were stable, so no flakiness was observed.

### Recommended actions
- Nothing blocking; Task 20 is released for commit with Task 19 in the shared tree.
- Track finding 1 as a follow-up (one-line scheme comparison or a design note) before or with Task 21, which depends on this admission rule.
- Findings 2-4 are optional clean-up nits.

### Open questions
- None that block the verdict.

