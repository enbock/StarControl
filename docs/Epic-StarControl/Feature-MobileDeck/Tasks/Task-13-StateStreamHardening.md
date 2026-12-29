# Task 13 — `/state` hardening

## Dependencies

Task 9

## Size

S

## Progress

- [ ] Not started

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
