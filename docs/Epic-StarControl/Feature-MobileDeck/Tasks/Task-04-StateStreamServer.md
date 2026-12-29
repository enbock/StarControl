# Task 4 — WebSocket state stream on the server

## Dependencies

Task 2, Task 3

## Size

M

## Progress

- [ ] Not started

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
