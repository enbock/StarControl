# Task 7 — Browser state stream client and mirror

## Dependencies

Task 4, Task 5

## Size

M

## Progress

- [ ] Not started

## Goal

Connect the browser to the `/state` WebSocket and keep the complete snapshot in the browser-side mirror, so every later button plugin reads from one place.

## Files to create / change

- `src/Core/Web/StateStreamConnection.ts`
- `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts`
- `src/Application/Deck/Adapter/DeckStateMirror.ts` and `DeckStateMirror.test.ts`
- `src/CompositionRoot/BrowserMain.ts` (extended)
- `test/functional/deck-stream.spec.ts`

## Implementation instructions

### Core/Web/StateStreamConnection.ts (browser-side port)

```typescript
interface StateStreamConnection {
  onMessage(listener: (text: string) => void): void;
  connect(): void;
  close(): void;
}
```

Default export interface; no DOM types (the Core purity gate must stay green).

### BrowserStateConnection.ts (implements `StateStreamConnection`)

- `constructor(url: string)` — the URL is passed in by the composition root; nothing here knows host or port.
- `onMessage(listener)` adds a listener.
- `connect()`: creates `new WebSocket(url)`; on the `message` event, passes `event.data` to every listener only when it is a string (the protocol sends text frames); binary data is ignored.
- `close()`: closes the socket when one exists.
- No reconnect in Story 1: reconnection is an acceptance criterion of Story 2 and will be designed there. A closed socket stays closed until the page is reloaded.
- Browser-only file; it lives in the browser tsconfig scope and is covered by the Playwright spec, not by Node tests.

### DeckStateMirror.ts

Default export class, pure TypeScript (no DOM, no Node), unit-testable in Node.

- `constructor(connection: StateStreamConnection, codec: StateMessageCodec)`.
- `start(): void` — registers the message listener on the connection, then calls `connection.connect()`.
- `readState(): DeckState | undefined` — the latest snapshot, `undefined` before the first message.
- `subscribe(listener: DeckStateListener): Unsubscribe` — registers a listener and returns an unsubscribe function.
- On a received text: `codec.decode(text)`; store the decoded state; notify every subscriber with the new state (iterate over a copy, so unsubscribing inside a listener is safe). Every snapshot replaces the previous state completely; `revision` is never compared or used to drop a message.
- A decode error is not swallowed: it propagates from the message handler.

### BrowserMain.ts (extended)

After defining the elements, and only when a `deck-page` element exists:

- `const codec = new StateMessageCodec();`
- `const connection = new BrowserStateConnection(stateStreamUrl(location));` where `stateStreamUrl(location)` is a local `function` in this file returning `` `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/state` `` — never a hardcoded host or port, the phone must connect to the PC it loaded the page from.
- `const mirror = new DeckStateMirror(connection, codec); mirror.start();`
- No view subscribes to the mirror yet: Story 1 shows no value. The page renders its 15 placeholders independently of the state; the first story that displays state subscribes the page to the mirror.

### Tests

`DeckStateMirror.test.ts` (fake `StateStreamConnection` that records the listener and the `connect` call):

- `readState()` is `undefined` before the first message.
- `start()` registers the listener before it calls `connect()`.
- A snapshot text updates `readState()` and notifies a subscriber with the decoded state; a second snapshot replaces the first and notifies again.
- Subscribers added with `subscribe` before `start()` receive updates; the returned unsubscribe stops further notifications; unsubscribing one listener inside a notification does not stop the other listener.
- An invalid payload (not JSON, wrong `type`, wrong slot count) makes `start()`'s listener throw.

`deck-stream.spec.ts` (Playwright, same config and viewports as Task 5, console and page errors empty):

- Register `page.waitForEvent('websocket')` before `goto('/')`; the socket URL ends with `/state` and uses the page's own host (`ws://127.0.0.1:8429/state` under the test server).
- `ws.waitForEvent('framereceived')` yields a payload (string or Buffer) that parses to `{ type: 'state', state: { revision: 0, slots } }` with 15 `null` slots.
- The socket stays open for one second after the snapshot (it is not closed by the page).

## Verification

- `npm run typecheck` green, including the extended `tsconfig.browser.json` scope.
- `npm test` green (`DeckStateMirror.test.js` included in the compiled tests).
- `npm run test:functional` green: stream spec plus the earlier layout and placeholder specs.
- Manual check for the address rule: open the page through the logged LAN URL and confirm in the browser dev tools that the WebSocket connects to the same LAN IP, not to `localhost`.
