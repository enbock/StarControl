# Task 14 — Browser stream reconnect and mirror rework

## Dependencies

Task 9, Task 12

## Size

M

## Progress

- [ ] Not started

## Goal

Make the browser re-establish the `/state` stream on its own: a single-use connection port with open/close signals, a reconnect link with backoff, and a mirror that only holds and publishes state.

## Files to create / change

- `src/Core/Web/StateStreamConnection.ts` (change)
- `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts` (change)
- `src/Application/Deck/Adapter/StateStreamLink.ts` and `StateStreamLink.test.ts` (new)
- `src/Application/Deck/Adapter/DeckStateMirror.ts` and `DeckStateMirror.test.ts` (change)
- `src/CompositionRoot/BrowserMain.ts` (change)
- `tsconfig.browser.json`: add `src/Infrastructure/Time/**/*.ts` to `include`

## Implementation instructions

### Core port (`StateStreamConnection`)

```typescript
interface StateStreamConnection {
  onOpen(listener: () => void): void;
  onMessage(listener: (text: string) => void): void;
  onClose(listener: () => void): void;
  connect(): void;
  close(): void;
}
```

Contract: one instance is one connection attempt; `connect()` may be called once (a second call throws); `onOpen` fires when the socket is open; `onMessage` carries text frames only; `onClose` fires at most once, also when the attempt fails; after `close()` no listener is called again.

### BrowserStateConnection

- One native `WebSocket(this.url)` per instance; `connect()` throws `Error('BrowserStateConnection.connect() may only be called once')` when called a second time.
- `open` event -> open listeners; `message` event -> ignore when quiet or when `typeof event.data !== 'string'`, else message listeners; `close` event -> report `onClose` once unless quiet.
- `close()`: set quiet, then close the socket; the socket's own close event is not reported.

### StateStreamLink (`Application/Deck/Adapter`)

- Options `{ createConnection: () => StateStreamConnection; backoff: ReconnectBackoff; scheduler: Scheduler }`.
- `onMessage(listener: (text: string) => void): void`, `start(): void`, `stop(): void`.
- `start()`: no-op when already running; resets the attempt counter and opens a connection via the factory. For each connection: `onOpen` -> if it is the current connection, reset the attempt counter to 0; `onMessage` -> if current, hand the text to every listener (no try/catch: a decode error from a listener propagates); `onClose` -> if current and running, clear the current connection and schedule the next attempt with `backoff.delayFor(attempt++)`.
- `stop()`: no-op when not running; cancels a pending retry and calls `close()` on the current connection; events of that connection are ignored afterwards.
- Events from a superseded connection are ignored (`connection !== current`).

### DeckStateMirror

- Constructor `(codec: StateMessageCodec)` (no connection); `receive(text: string): void`, `readState(): DeckState | undefined`, `subscribe(listener): Unsubscribe` as before.
- `receive`: decode first; on a decode error the stored state and the subscribers stay untouched and the error propagates. On success store the state and notify subscribers with failure isolation: run every listener, collect failures, then throw one `AggregateError` if any (same semantics as `DeckStateStore`).
- The mirror keeps its last snapshot across a disconnect; the next snapshot replaces it.

### BrowserMain

After defining the elements and when a `deck-page` exists: `codec = new StateMessageCodec()`, `mirror = new DeckStateMirror(codec)`, `link = new StateStreamLink({ createConnection: () => new BrowserStateConnection(stateStreamUrl(location)), backoff: new ReconnectBackoff(250, 2000), scheduler: new SystemScheduler() })`, `link.onMessage((text) => mirror.receive(text))`, `link.start()`. Nothing subscribes to the mirror yet (view wiring with the first plugin, Story 5).

### Tests

`StateStreamLink.test.ts` (fake connections with scripted events, recording close calls; manual scheduler collecting `(callback, delay)`):

- `start` creates one connection and calls `connect()` once; calls to `onOpen/onMessage/onClose` were registered before `connect()`;
- a text message is forwarded to every listener; `start()` twice does not open a second connection;
- `onClose` schedules one retry with 250, then 500, 1000, 2000, 2000 (with a real `ReconnectBackoff(250, 2000)`); running the retry opens a new connection;
- `onOpen` resets the counter (close after an open -> 250 again);
- a message or close from a superseded connection is ignored;
- `stop()` cancels the pending retry, closes the current connection, and a later close event or timer run opens nothing.
- A throwing message listener propagates the error and the link stays usable (the connection stays current, a later message is still forwarded).

`DeckStateMirror.test.ts` (rewritten around `receive`): before any message `readState()` is `undefined`; `receive` stores and notifies; a second snapshot replaces; lower revision still replaces; unsubscribe works; a listener that unsubscribes itself inside the notification does not stop the other listener; a throwing listener does not stop the others and `receive` throws an `AggregateError` after all ran; invalid payloads throw and leave the previous state and the subscribers untouched.

## Constraints

- `StateStreamConnection` compiles under `tsconfig.core.json` and the import gate; `StateStreamLink` and `DeckStateMirror` are plain TypeScript (no DOM, no Node).
- The view stays untouched; no reconnect indicator in the DOM.

## Verification

- `npm run typecheck` green (browser config includes `src/Infrastructure/Time/**`); `npm test` green.
- Manual: `npm start` in one terminal (with `STARCONTROL_DEMO=1`), open the deck page, stop the server, restart it within a few seconds: the page's dev tools show the state socket reconnecting and receiving snapshots again without a reload.
