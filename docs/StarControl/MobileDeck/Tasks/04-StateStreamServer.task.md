# Task 4 — WebSocket state stream on the server

## Dependencies

Task 2, Task 3

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Add the `/state` WebSocket endpoint that sends the current `DeckState` snapshot when a deck page connects and broadcasts a new snapshot to every connected page when the store changes.

## Files to create / change

- `src/Core/Web/StateSocket.ts` — interface `{ send(text: string): void }` (one open browser connection).
- `src/Core/Web/StateSocketListener.ts` — interface `{ opened(socket: StateSocket): void; closed(socket: StateSocket): void }`.
- `src/Application/Deck/Controller/StateStreamHandler.ts` and `StateStreamHandler.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeStateSocket.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` (extended: upgrade handling, required `socketListener` option, `stop()` closes the WebSocket server and its clients)
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts` (integration)
- `src/CompositionRoot/ServerMain.ts` (extended wiring)
- `package.json`: add `ws` to dependencies and `@types/ws` to devDependencies

## Implementation instructions

### StateStreamHandler (implements `StateSocketListener`)

- `constructor(store: DeckStateStore, codec: StateMessageCodec)` — subscribes to the store at construction; the handler exists once per server.
- `opened(socket)`: add the socket to the internal set **first**, then send `codec.encode(store.readState())`. Order matters: no state change may fall into a gap between the snapshot and the broadcast set.
- `closed(socket)`: remove it from the set.
- On every store notification: encode once and send the text to every socket in the set.
- No timers, no polling, no I/O; nothing is sent unless a socket opens or the store changes.

### NodeStateSocket (implements `StateSocket`)

- Wraps one `ws` `WebSocket`.
- `send(text)`: only when `readyState === WebSocket.OPEN`.
- Constructor attaches an `error` listener (a protocol error or malformed inbound frame from the browser must never become an uncaught exception) and ignores inbound `message` data — the browser sends nothing in Story 1.

### NodeWebServer (extended)

- Options gain `socketListener: StateSocketListener`.
- Create `new WebSocketServer({ noServer: true })`.
- On the HTTP server's `upgrade` event: take the pathname from `new URL(request.url ?? '/', 'http://localhost')`; when it is not `/state`, `socket.destroy()` and return. Otherwise `handleUpgrade(request, socket, head, (webSocket) => ...)`: wrap it in `NodeStateSocket`, register `webSocket.on('close', () => socketListener.closed(nodeSocket))`, then call `socketListener.opened(nodeSocket)`.
- `stop()`: terminate every client of the WebSocket server, close the WebSocket server, then the HTTP server as in Task 3.
- No reconnect or ping logic here (Story 2 owns reconnection).

### ServerMain (extended)

Create `DeckStateStore`, `StateMessageCodec`, `StateStreamHandler` and pass the handler as `socketListener` to `NodeWebServer`. The store starts with `createEmptyDeckState()`.

### Tests

`StateStreamHandler.test.ts` (fake `StateSocket` recording sent texts, real `DeckStateStore` and codec):

- `opened` sends exactly one message; decoded it is `{ type: 'state', state: { revision: 0, slots: [15 x null] } }`.
- A second `opened` socket gets its own snapshot; both sockets receive the next `changeSlots` message; the sockets are sent the same text.
- `closed` removes the socket: it receives nothing after a later change, the other socket still does.
- A socket opened after a change receives the current state (revision and slots of that change).

`NodeWebServer.stream.test.ts` (integration, port `0`, Node's global `WebSocket` client, real `NodeWebServer` + `StateStreamHandler` + `DeckStateStore` + `DeckRequestRouter` with a temp site dir):

- Connecting to `ws://127.0.0.1:<port>/state` yields an initial frame that decodes to the empty state.
- After `store.changeSlots` with one type id in slot 0, both a first and a second client receive a frame with `revision: 1` and that slot.
- Closing one client leaves the other receiving the next change; the server keeps serving HTTP.
- A client that sends a malformed text frame and a binary frame does not crash the server (the process stays up, `stop()` succeeds).
- An upgrade request to `/other` fails (client `error`/`close`) while the server stays healthy.
- `stop()` closes connected clients.

## Verification

- `npm run typecheck` green (Core purity gate included: no `ws` or Node type may appear in `src/Core/Web`).
- `npm test` green: the handler unit tests and the integration tests pass.
- Manual: `npm start`, then in a browser dev console on any page `new WebSocket('ws://<host>:8420/state')` receives one `{"type":"state","state":{"revision":0,"slots":[null, ...]}}` message and stays open.

## Implementation Notes

Implemented as designed; no design change. Dependencies added: `ws@^8.23.4` (dependencies), `@types/ws@^8.18.2` (devDependencies); `package-lock.json` updated by `npm install`.

- `src/Core/Web/StateSocket.ts`, `src/Core/Web/StateSocketListener.ts`: default-export interfaces only, no Node/`ws`/DOM types; the Core purity gate stays green.
- `src/Application/Deck/Controller/StateStreamHandler.ts`: implements `StateSocketListener`; subscribes to the store in the constructor (`StateStreamHandler(store, codec)`); `opened(socket)` adds the socket to the set first, then sends `codec.encode(store.readState())`; `closed(socket)` removes it; the store notification encodes once and sends the same text to every socket in the set. No timers, no polling, no I/O.
- `src/Infrastructure/Deck/NodeWebServer/NodeStateSocket.ts`: wraps one `ws` `WebSocket`; attaches an `error` listener and a no-op `message` listener in the constructor; `send(text)` calls `webSocket.send` only when `readyState === WebSocket.OPEN`.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`: `NodeWebServerOptions` gains the required `socketListener: StateSocketListener`. `start()` creates `new WebSocketServer({ noServer: true })` and registers the HTTP `upgrade` listener; `upgrade` destroys the socket unless the pathname from `new URL(request.url ?? '/', 'http://localhost')` is `/state` (an unparseable request target also destroys the socket), otherwise calls `handleUpgrade`, wraps the client in `NodeStateSocket`, registers `webSocket.on('close', () => socketListener.closed(nodeSocket))`, then calls `socketListener.opened(nodeSocket)`. `stop()` terminates every client of the WebSocket server, closes it, then closes the HTTP server with `closeAllConnections()` as before; still safe to call twice and before `start()`.
- `src/CompositionRoot/ServerMain.ts`: creates `DeckStateStore`, `StateMessageCodec`, `StateStreamHandler` and passes the handler as `socketListener`; the store starts with `createEmptyDeckState()` through its constructor.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.test.ts` (not listed under Files, but required): the existing tests now pass an `IgnoringSocketListener` fake because `socketListener` is a required option.
- Task 2 review follow-ups fixed in this change set (same Core/Application files, subscriber contract pinned by tests):
  - `DeckStateStore` keeps per-registration subscription entries, so subscribing the same function twice notifies it twice and each unsubscribe removes only its own registration.
  - `DeckStateStore` notifies every listener in isolation: a throwing listener no longer skips the others; failures are collected and rethrown from `changeSlots` as one `AggregateError` after all listeners ran (the new state and revision stay stored, later changes notify all listeners again). Contract tests added.
  - `createEmptyDeckState()` freezes the state object and its slots array, so `readState()` always returns a frozen snapshot, including the initial one.
  - `StateMessageCodec.parseJson` passes the original `SyntaxError` as `cause` of the invalid-JSON error.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` → exit 0 (server, Core purity gate, browser).
- `npm test` → exit 0; 59 tests, 59 pass, 0 fail (44 before; new: `StateStreamHandler.test.ts` 4, `NodeWebServer.stream.test.ts` 6, `DeckStateStore.test.ts` +4, `StateMessageCodec.test.ts` +1).
- `node --test "build/Infrastructure/Deck/NodeWebServer/*.test.js"` run 3 times → 12/12 pass each time (6 HTTP tests, 6 stream tests).
- Manual stream check (spawned `node build/CompositionRoot/ServerMain.js` with `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8444`, Node 24 global `WebSocket` as browser stand-in): first message `{"type":"state","state":{"revision":0,"slots":[null,null,null,null,null,null,null,null,null,null,null,null,null,null,null]}}`; `readyState` still `1` (OPEN) after 1 s; upgrade to `/other` failed (`error`); `GET /` answered `404 Not found` (no `dist/site` until Task 5), so HTTP stayed healthy. The real browser dev-console check on a phone remains part of Task 8's acceptance run.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `main` @ `0556293` — new `src/Core/Web/StateSocket.ts`, `src/Core/Web/StateSocketListener.ts`, `src/Application/Deck/Controller/StateStreamHandler.ts` + `.test.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeStateSocket.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts`; modified `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` + `.test.ts`, `src/CompositionRoot/ServerMain.ts`, `package.json`, `package-lock.json` (`ws@8.23.4`, `@types/ws@8.18.2`), Task 2 follow-ups in `src/Core/Deck/DeckState.ts`, `src/Core/Deck/DeckStateStore.ts` + `.test.ts`, `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts` + `.test.ts`; docs `MobileDeck.feature.md` (Task 4 checkbox), `04-StateStreamServer.task.md` (Progress, Implementation Notes), `.agent/MEMORY.md`.
- Verification:
  - `npm run typecheck` → exit 0 (server, `tsconfig.core.json`, browser).
  - `npm test` → exit 0; 59 tests, 59 pass, 0 fail (count matches Implementation Notes: 44 before + 4 handler + 6 stream + 4 store + 1 codec).
  - `node --test "build/Infrastructure/Deck/NodeWebServer/*.test.js"` 3× → 12/12 pass each run (6 HTTP, 6 stream); no flakiness observed.
  - `npm ls ws` → `ws@8.23.4`; `npm audit` (full and `--omit=dev`) → 0 vulnerabilities.
  - Comment scan of all changed/new source files → no `//` or `/* */` comments.
  - Core purity probe (copy of `src/Core` in a temp dir, junctioned `node_modules`, `tsc -p tsconfig.core.json`): `node:process` fails with TS2591 as designed; `import { WebSocketServer } from 'ws'` and `import type { WebSocket } from 'ws'` **both compile** → the gate does not enforce the `ws` part of the design claim (finding 1). The changed `src/Core` files themselves contain only Core imports.
  - Manual protocol check (own script, built `ServerMain` on `127.0.0.1:8599`, Node 24 global `WebSocket`): initial frame `{"type":"state","state":{"revision":0,"slots":[null × 15]}}`, socket still OPEN after 500 ms; upgrade to `/other` fails with `error`; malformed `/state` handshakes (no key, version 9) answered `HTTP/1.1 400`; TCP reset during a valid `/state` handshake, during an invalid one and on `/other` leave the process alive; `GET /` still 200; SIGTERM ends the process. No crash, no stderr output.
  - Task 2 follow-ups: all four confirmed in code and pinned by tests — per-registration `Subscription` entries (`DeckStateStore.ts:10-12,29-35`), listener isolation with one `AggregateError` after all listeners ran (`DeckStateStore.ts:42-59`, state/revision stay stored), frozen initial snapshot (`DeckState.ts:16`), `SyntaxError` as `cause` (`StateMessageCodec.ts:34`).

### Architecture

Compliant. Dependencies point inwards throughout: `Core/Web` holds only the two pure interfaces (no `ws`, Node or DOM type); `Application/Deck/Controller/StateStreamHandler` implements the Core `StateSocketListener` and imports only Core types plus the Application `StateMessageCodec`; `Infrastructure` implements both Core ports (`NodeStateSocket implements StateSocket`, `NodeWebServer` consumes the Core `StateSocketListener`); `ws` and `node:http` appear only under `src/Infrastructure/Deck/NodeWebServer`; `ServerMain` is the single place that names concrete classes. File placement, DDD class/directory naming, default exports and the `Request`/`Response` contract (no use case in this task) match the Task and the Feature's Technical Design. No `Task`-classes are introduced. The one architecture-adjacent gap is in the gate, not the code (finding 1).

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Verification / design claim | `tsconfig.core.json:6-10`, `MobileDeck.feature.md:218`, `04-StateStreamServer.task.md:78` | The Core purity gate does not reject `ws` in `src/Core`: `types: []` blocks Node built-ins and globals, but an explicit `import ... from 'ws'` resolves via `node_modules` and compiles (both value and `type` import verified with a probe). The code is pure today; the design sentence "keeps them free of Node, `ws` and DOM types" and the task's verification wording overstate what the gate enforces. | Harden `tsconfig.core.json` so non-Core packages cannot resolve in Core (e.g. a `paths` entry mapping `ws` to nothing, or a small boundary test asserting `src/Core` imports only relative paths and Node-builtin-free names), and correct the Feature doc sentence. Best bundled with the Task 5 toolchain touch or the next design update. |
| 2 | Minor | Security (defense in depth) | `NodeWebServer.ts:38` (`new WebSocketServer({ noServer: true })`), `NodeWebServer.ts:89-97`, `NodeStateSocket.ts:10` | `/state` accepts cross-origin browser handshakes (no `Origin`/`Host` check — WebSocket is not same-origin protected), has no connection bound and runs with ws's default `maxPayload` of 100 MiB while inbound data is ignored. Harmless in Story 1 (state is 15 slot ids, no auth on LAN is a released design decision), but Story 2 streams telemetry that includes location/credits, and a website opened on any LAN device could then read it, and one client can buffer up to 100 MiB per connection. | Set `maxPayload` small (the browser sends nothing; e.g. 1 KiB) and/or close the socket on the first inbound message; consider a client cap. Raise the `Origin`-vs-`Host` question in the Story 2/4 design — the deck page sends an `Origin` matching `Host`, so a same-origin check costs the phone nothing. |
| 3 | Minor | Tests | `NodeStateSocket.ts:13-17`, `NodeWebServer.stream.test.ts` | The non-OPEN `send` guard is not exercised by any test; both suites only broadcast while server sockets are OPEN. The guard is the reason `ws.send` cannot emit `error` on a closing socket, so it is worth pinning. | Add a focused unit test for `NodeStateSocket` (fake `ws` socket in `CLOSING`/`CLOSED` and `OPEN` state; assert `send` is called only for `OPEN`). |
| 4 | Nit | Robustness | `StateStreamHandler.ts:27-32`, `StateStreamHandler.ts:15` | `broadcast` has no per-socket isolation: a throwing `socket.send` would skip the remaining sockets and surface from `changeSlots` as the store's `AggregateError`. Not reachable today (`NodeStateSocket.send` is OPEN-guarded and returns silently). The constructor's `store.subscribe` return value is discarded — by design, the handler lives once per server. | None now; revisit if a `StateSocket` implementation can throw (wrap per socket then). |
| 5 | Nit | Tests | `StateStreamHandler.test.ts:35-39`, `NodeWebServer.stream.test.ts:120-124` | `slotsWithFirst` is duplicated in the two test files. Acceptable across the Application/Infrastructure boundary (a shared test helper would couple the layers). | None needed. |

### Risks

- Real-browser check not performed: the task's "Manual" verification was done with Node's global `WebSocket`; the real phone/browser run is Task 8's. Likelihood of a browser-specific failure is low (standard RFC 6455 upgrade, `ws` side verified; the client URL is Task 7). Reduce by exercising it in Task 7 with Playwright/Chromium and the Task 8 manual phone run.
- `changeSlots` now throws `AggregateError` after storing when a listener fails; Story 2's telemetry update loop must not let that escape and terminate the server. Today `StateStreamHandler.broadcast` cannot throw, so the likelihood is low. Reduce by catching and logging at the telemetry update site in Story 2.
- Cross-origin read of telemetry after Story 2 (finding 2). Low today, grows with Story 2. Reduce by settling the `Origin` question in the Story 2/4 design.
- `stop()` terminates clients abruptly (clients see code 1006, no close handshake). Acceptable for shutdown; Story 2's reconnect covers it.

### Recommended actions

1. Commit Task 4 as released; no code change required before commit.
2. Follow-up (Minor 1): harden `tsconfig.core.json` against npm-package imports in `src/Core` and correct the Feature doc sentence at line 218; hand to the technical-architect with the Task 5 toolchain work or the next design update.
3. Follow-up (Minor 2): restrict `maxPayload`/inbound handling on `/state`; settle `Origin` verification in the Story 2/4 design.
4. Follow-up (Minor 3): add the `NodeStateSocket.send` guard unit test.
5. Nits 4 and 5: optional, no action required.

### Open questions

- None blocking. Only the real-browser manual step of the Verification section remains unperformed here (substituted by a Node WebSocket client and assigned to Task 8 in the Implementation Notes).

Dimensions with nothing found: correctness against the task instructions and acceptance criteria (every listed file, behaviour and test case present and matching), clean-code/best practices in the changed code (names, small functions, no comments, exception-based errors, constants for strings), performance (single encode per change, synchronous in-memory broadcast, no timers or polling), documentation consistency (Implementation Notes match the code; Feature Task Breakdown checkbox synced).
