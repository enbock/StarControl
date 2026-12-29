# Task 13 — `/state` hardening

## Dependencies

Task 9

## Size

S

## Progress

- [x] Done (2026-12-29)

## Goal

Protect the `/state` endpoint now that it carries telemetry values: an Origin guard, a client cap, a small inbound frame limit, and a broadcast that isolates a failing socket.

## Files to create / change

- `src/Core/Web/StateSocket.ts` (add `close(): void`)
- `src/Infrastructure/Deck/NodeWebServer/NodeStateSocket.ts` (`close()`)
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` (upgrade guard, cap, `maxPayload`)
- `src/Application/Deck/Controller/StateStreamHandler.ts` (broadcast isolation) and `StateStreamHandler.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts` (test additions) and `NodeStateSocket.test.ts` (new)

## Implementation instructions

### StateSocket / NodeStateSocket

- Core `StateSocket`: `send(text: string): void; close(): void` (`close` ends the connection; no further sends expected).
- `NodeStateSocket.close()`: `this.webSocket.terminate()`.

### StateStreamHandler.broadcast

- Iterate a copy of the socket set. A `send` that throws removes that socket from the set, closes it (`socket.close()`, an error from `close` is ignored) and the remaining sockets still receive the snapshot. A late `closed(socket)` for an already removed socket is harmless.

### NodeWebServer

- `WebSocketServer({ noServer: true, maxPayload: STATE_MAX_PAYLOAD_BYTES })` with `STATE_MAX_PAYLOAD_BYTES = 1024` (browsers send nothing on `/state`; `ws` closes a connection whose inbound frame exceeds it).
- `NodeWebServerOptions.maxStateClients?: number` (default `8`); the constructor throws for a value that is not a positive integer.
- Upgrade handling order in `upgrade(...)`:
  1. pathname not `/state` -> `socket.destroy()` (as today);
  2. `Origin` guard: `const origin = request.headers.origin;` when `origin !== undefined`, accept only when `typeof origin === 'string'` and `origin` parses as a URL with protocol `http:` or `https:`, `url.origin === origin` (exact, so credentials, path, query, hash and non-normalised forms are rejected) and `url.host === String(request.headers.host).toLowerCase()`; otherwise write `HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n` (via `socket.end(...)`) and return. A missing `Origin` is accepted (non-browser clients);
  3. client cap: `webSocketServer.clients.size >= maxStateClients` -> write `HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, return;
  4. `handleUpgrade` as today.
- `stop()` already terminates the clients; keep that.

### Tests

`NodeWebServer.stream.test.ts` additions (start the server on port `0` with `maxStateClients` where the test needs it; use the `ws` package client with `{ headers: { origin } }` for the origin cases and its `unexpected-response` event to read the status code):

- matching `Origin` (`http://127.0.0.1:<port>`) connects and receives the snapshot;
- mismatched `Origin` (`http://evil.example`, `http://127.0.0.1:9999`, `null`) answers 403;
- `Origin` with credentials (`http://user@127.0.0.1:<port>`), with a path (`http://127.0.0.1:<port>/x`) or with a trailing slash answers 403;
- no `Origin` connects (the existing Node `WebSocket` integration tests keep passing);
- `maxStateClients: 2`: two clients connect, the third gets 503; after one closes, a new one connects;
- an inbound text message larger than 1024 bytes closes that client's connection, the server keeps serving and a new client connects;
- `StateStreamHandler.test.ts`: broadcast with a socket whose `send` throws on the change -> the other socket still receives the snapshot, the throwing socket is closed and gets no later broadcast; adding a socket whose `send` throws never happens (`opened` sends through the same no-throw path).
- `NodeStateSocket.test.ts`: open a real `ws` pair on `127.0.0.1` port `0`; after the client disconnects and the server-side socket is closed, `send('x')` does not throw and sends nothing; `close()` terminates the connection.

## Constraints

- No TLS; the README sentence about the LAN stream belongs to Task 10.
- Keep the raw status lines byte-exact so `ws` and `fetch`-less clients see a parseable status line.

## Verification

- `npm run typecheck` green; `npm test` green including the new security tests.
- Mutation check: remove the origin guard -> the mismatched-origin tests fail; raise `maxPayload` to the default -> the oversized-frame test fails.

## Implementation Notes

Implemented as specified.

- `src/Core/Web/StateSocket.ts`: `close(): void` added to the port.
- `src/Infrastructure/Deck/NodeWebServer/NodeStateSocket.ts`: `close()` calls `this.webSocket.terminate()`.
- `src/Application/Deck/Controller/StateStreamHandler.ts`: `broadcast` iterates a copy of the socket set and sends through a shared `sendSnapshot` helper. A throwing `send` removes that socket from the set, calls `close()` (an error from `close` is caught and ignored) and the remaining sockets still receive the snapshot. `opened` uses the same helper, so a throwing `send` on open removes and closes the socket instead of leaving it in the set (the "same no-throw path" of the task); a late `closed(socket)` for an already removed socket is a harmless set delete.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`: `WebSocketServer({ noServer: true, maxPayload: STATE_MAX_PAYLOAD_BYTES })` with `STATE_MAX_PAYLOAD_BYTES = 1024`. `NodeWebServerOptions.maxStateClients?: number`, default `8`; the constructor throws `maxStateClients must be a positive integer` for anything that is not `Number.isInteger(value) && value > 0`. Upgrade order in `upgrade(...)`: pathname check (`socket.destroy()`), Origin guard (raw `HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n` via `socket.end`), client cap against `webSocketServer.clients.size` (raw `HTTP/1.1 503 Service Unavailable\r\n...`), then `handleUpgrade` as before. Origin guard: a missing `Origin` is accepted; otherwise the header must be a string, parse as a URL with protocol `http:` or `https:`, satisfy `url.origin === origin` exactly and `url.host === String(request.headers.host).toLowerCase()`. `stop()` unchanged.
- Tests: `NodeWebServer.stream.test.ts` +6 (matching Origin receives the snapshot; mismatched origins `http://evil.example`, `http://127.0.0.1:9999`, `null` get 403; credentials/path/trailing slash get 403; no Origin connects; `maxStateClients: 2` rejects the third client with 503 and admits a replacement after one closes; an inbound frame of 1025 bytes closes that client while a new client still connects and receives broadcasts). The `ws` package client sends `{ headers: { origin } }` and reads the status through its `unexpected-response` event. The cap-release wait uses a `ClosedSocketCounter` listener wrapper in the stream test, so the replacement connects only after the server-side close (the client `close` event alone races with the server removing the client from `ws`'s `clients` set). `StateStreamHandler.test.ts` +1 (a socket whose `send` throws on a change is closed, gets no later broadcast, a late `closed` is harmless, the staying socket receives both snapshots; the throwing socket's `close` also throws, proving the error is ignored). `NodeStateSocket.test.ts` (new, 2 tests: real `ws` pair on `127.0.0.1:0`, after the client disconnects and the server socket is closed `send('x')` does not throw and never reaches the raw socket's `send`; `close()` terminates the connection with close code 1006).
- Added `NodeWebServer.test.ts` constructor test (+1) for the `maxStateClients` validation (`0`, `-1`, `1.5`, `NaN`, `Infinity`); the file was not in the task's Files list but is the colocated constructor test of `NodeWebServer`.
- Deviation (functional harness, minimal): `playwright.config.ts` gained `workers: 4`. Playwright's default is 50 % of the logical CPUs (10 workers on the 20-core dev machine), so ten concurrent deck pages held ten `/state` sockets and hit the new default cap of 8: two tests failed with `Unexpected response code: 503` and a page console error. With `workers: 4` the functional suite passes repeatedly. Task 15 owns the final Playwright config rework; the `STARCONTROL_DEMO` line in `playwright.config.ts` is parallel Task 10's change.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, shared working tree also containing parallel Task 10 work):

- `npm run typecheck` -> exit 0 (Core import gate + 5 configs).
- `npm test` -> exit 0; 157 tests, 157 pass, 0 fail (106 after Task 9; Task 13 added 10; the parallel Task 10 work in the tree added the rest: `TelemetryFrameMapper.test.ts` and extended `ServerConfig.test.ts`).
- Mutation check 1: replaced the Origin guard condition with `false` -> `node --test build/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.js` failed 2 tests (`Unexpected upgrade acceptance for origin http://evil.example` and `http://user@127.0.0.1:<port>`), 10 passed; restored -> green.
- Mutation check 2: removed `maxPayload` from `WebSocketServer` (default) -> the oversized-frame test timed out after 10 000 ms because the client was never closed; restored -> green.
- `NodeStateSocket.test.js` run 5 times -> exit 0 each time.
- `npm run test:functional` -> first run without the worker fix: 34 passed, 2 failed (503 handshake); with `workers: 4`: 36 passed, three consecutive runs (5.8 s each).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted diff against `1362c4d` (Task 9), Task 13 files only: `src/Core/Web/StateSocket.ts`, `src/Application/Deck/Controller/StateStreamHandler.ts` + `.test.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`, `NodeWebServer.test.ts`, `NodeWebServer.stream.test.ts`, `NodeStateSocket.ts`, new `NodeStateSocket.test.ts`, the `workers: 4` line in `playwright.config.ts` (the `STARCONTROL_DEMO` line is Task 10), Task 13 doc, Feature Task Breakdown tick and `MEMORY.md` Task 13 entries. Task 10 files (`Core/Telemetry`, `Infrastructure/Telemetry`, `Infrastructure/Config`, README telemetry rows) excluded as instructed.
- Verification (2026-12-29, shared tree with parallel Task 10 work): `npm run typecheck` -> exit 0 (Core import gate + 5 configs); `npm test` -> exit 0, 157 tests, 157 pass, 0 fail; the four Task 13 suites alone (`StateStreamHandler.test`, `NodeWebServer.test`, `NodeWebServer.stream.test`, `NodeStateSocket.test`) -> 26 tests, 26 pass; `NodeStateSocket.test.js` repeated 3 times -> exit 0 each; `npm run build` -> exit 0 (tsc + webpack); `npm run test:functional` -> exit 0, 36 passed (5.9 s); `npm audit` -> 0 vulnerabilities (prod and full). Gemini not consulted: no architecture question and no unclear severity.
- Gemini consultation: none needed for this review.

### Architecture
- Compliant. `StateSocket` keeps the port in `Core/Web` and only gains `close(): void`; `NodeStateSocket` implements it in `Infrastructure` with `terminate()`; `StateStreamHandler` (Application) talks to the port only and never imports Infrastructure; `NodeWebServer` rejects the upgrade before any `NodeStateSocket` or handler call; wiring stays in `ServerMain` with the default `8` (no new composition-root knowledge). No new cross-layer dependency, no Core import outside `src/Core`, DDD folders/file placement unchanged, `StateStreamHandler` remains the single owner of its socket set (no new Task classes). No comments were added; every new file keeps its default export; `StateSocket.close()` is optional-free and implemented by every implementer (`NodeStateSocket`, the two test fakes).
- Security behaviour matches the Story 2 design and the task instruction: upgrade order pathname (`socket.destroy`) -> Origin guard (raw 403 via `socket.end`) -> cap `webSocketServer.clients.size >= maxStateClients` (raw 503) -> `handleUpgrade`; `maxPayload: 1024`; missing `Origin` accepted; present `Origin` must be a string, parse as `http:`/`https:`, satisfy `url.origin === origin` exactly and `url.host === String(host).toLowerCase()` (credentials, path, trailing slash, `null`, `evil.example`, wrong port all rejected). `StateStreamHandler.broadcast` iterates a copy of the set; a throwing `send` removes the socket, calls `close()` tolerating a throwing `close`, and the remaining sockets still receive the snapshot.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Security (fail-closed) | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts:175` | `String(request.headers.host).toLowerCase()` turns a missing `Host` header into `"undefined"`, so a raw client that sends `Origin: http://undefined` and no `Host` passes the guard (`url.host === "undefined"`). Not exploitable beyond what omitting `Origin` already allows, but a security check should fail closed on a missing `Host`. | Reject the upgrade when `request.headers.host` is absent (or compare against `(request.headers.host ?? '').toLowerCase()`), and add one assertion in `NodeWebServer.stream.test.ts`. |
| 2 | Minor | Tests (raw status lines) | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts:186-201` | The task requires the raw 403/503 status lines to stay byte-exact, but `upgradeStatusCode` asserts only `response.statusCode`; a missing `Connection: close` or `Content-Length: 0` (or a wrong reason phrase/version) would go unnoticed. | Assert `response.headers.connection === 'close'` and `response.headers['content-length'] === '0'` in `upgradeStatusCode`, or read the raw response once through a `node:net` socket. |
| 3 | Minor | Tests (coverage) | `src/Application/Deck/Controller/StateStreamHandler.test.ts:125-156` | The Implementation Notes state that `opened` uses the guarded path so a throwing `send` on open removes and closes the socket, but no test opens a socket whose `send` throws. The shared `sendSnapshot` catch is exercised via `broadcast` only; a future change that lets `opened` call `socket.send` directly would regress silently and leave a dead socket occupying a cap slot. | Add one test: `failSends = true` before `handler.opened(socket)` -> `send` threw, `closeCount === 1`, and a later `changeSlots` does not call `send` on that socket. |
| 4 | Minor | Deviation / follow-up | `playwright.config.ts:6` (`workers: 4`) | The deviation is justified and documented, and the suite is green (36/36). Risk: the value is hardcoded for the default cap of 8 on a 20-core machine; on a <= 4-core machine it oversubscribes (Playwright would have picked fewer), and Task 15 adds reconnect specs where a page briefly holds two `/state` sockets and its instructions do not mention `workers`. | Keep the deviation for Task 13; Task 15 should revisit `workers` together with the second server and the reconnect specs (or keep the cap interaction at 4 workers x <= 2 sockets <= 8 in mind) and note the outcome in its Implementation Notes. |
| 5 | Nit | Clean code | `src/Application/Deck/Controller/StateStreamHandler.ts:42-49` | `catch { return; }` is a redundant `return` in the last statement of `dropSocket`; `catch {}` or a small `closeQuietly` helper reads clearer. | Optional cleanup. |
| 6 | Nit | DRY (test layer) | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts:109-150` | `ClosedSocketCounter` + `settleWaiters` repeats the count-waiter bookkeeping already implemented in `StreamClient` in the same file. | Optional: extract a small generic waiter set in the test file. |
| 7 | Nit | Tests (message) | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.test.ts:110-121` | The new rejection test asserts `Error` only, not the `maxStateClients must be a positive integer` message (consistent with the earlier Task 9 nit on rejection messages). | Optional: assert the message. |

### Risks
- `playwright.config.ts` `workers: 4` masks the default cap of 8 in the functional suite; any future spec that holds more than two sockets per worker (reconnect, second page, harness) can trip a 503 again. Likelihood medium for Task 15, impact low (immediate 503 handshake failure, no data loss). Reduce by making the functional servers' cap or worker count explicit when Task 15 reworks the config and stating the socket budget in `MEMORY.md`.
- `Concurrency:` `clients.size` is sampled before `handleUpgrade`; `ws` adds the client to `clients` synchronously inside `completeUpgrade`, so no over-admit is possible on Node's single-threaded loop. No action.
- DNS rebinding to `127.0.0.1` still passes Origin=Host; already tracked as a Story 2 open Nit for the Story 4 Action endpoint.

### Recommended actions
1. (Findings 1-3, can follow in a small follow-up commit or the next task touching `NodeWebServer`.) Fail closed on a missing `Host`, assert the raw response headers, add the open-with-throwing-`send` test.
2. Carry Finding 4 into Task 15's work on `playwright.config.ts`.
3. No change needed before commit: architecture is compliant, acceptance behaviour is implemented and independently verified.

### Open questions
- None blocking.

