# Task 20 — HTTP admission rules, request headers and body limit

## Dependencies

Task 18

## Size

M

## Progress

- [ ] Not started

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
