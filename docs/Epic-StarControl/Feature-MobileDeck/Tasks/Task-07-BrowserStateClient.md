# Task 7 — Browser state stream client and mirror

## Dependencies

Task 4, Task 5

## Size

M

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented as specified. No design changes.

- `src/Core/Web/StateStreamConnection.ts`: default-export interface `{ onMessage(listener: (text: string) => void): void; connect(): void; close(): void }`, no DOM or Node types (Core purity gate green).
- `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts`: implements the port over the native `WebSocket`. `constructor(url)` keeps the URL; `onMessage` appends to a per-registration listener array; `connect()` creates `new WebSocket(url)` and forwards a `message` event to every listener only when `typeof event.data === 'string'` (binary frames are ignored); `close()` calls `socket?.close()` when a socket exists. No reconnect logic.
- `src/Application/Deck/Adapter/DeckStateMirror.ts`: stores the latest `DeckState | undefined`; `start()` registers the message listener first and then calls `connect()`; the message handler decodes with the codec, replaces the state completely (no revision comparison) and notifies every subscriber over a copy of the subscription set; a decode error is not caught. Subscriptions use a per-registration `{ listener }` entry (same pattern as `DeckStateStore`), so a listener registered twice is notified twice and each unsubscribe removes only its own entry.
- `src/Application/Deck/Adapter/DeckStateMirror.test.ts` (7 tests): listener registered before `connect()` (`calls` = `['onMessage', 'connect']`); `readState()` undefined before the first message; a snapshot stores the state and notifies, a second snapshot replaces it and notifies again; a lower revision still replaces and notifies; the returned unsubscribe stops further notifications; unsubscribing inside a notification leaves the other listener notified; invalid payloads (not JSON, wrong `type`, wrong slot count) make the registered listener throw.
- `src/CompositionRoot/BrowserMain.ts`: after `defineDeckElements()` calls `startStateMirror()`, which returns immediately when `document.querySelector('deck-page')` is null; otherwise builds `StateMessageCodec`, `BrowserStateConnection(stateStreamUrl(location))` and `DeckStateMirror(connection, codec)` and calls `mirror.start()`. `stateStreamUrl(location: Location)` is a local function returning `` `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/state` ``. No view subscribes to the mirror.
- `test/functional/deckPage.ts` (new shared helper, Task 6 review Minor 1): exports `Viewport`, `VIEWPORTS`, `SLOT_COUNT`, the `test` extended with the auto `pageErrors` fixture and `openDeck`; `deck-layout.spec.ts` and `deck-placeholder.spec.ts` now import them and their duplicated copies were removed (test bodies unchanged).
- `test/functional/deck-stream.spec.ts` (3 tests per viewport, 6 total): `page.waitForEvent('websocket')` is registered before `goto`, and the `framereceived` waiter is chained onto the socket promise (Playwright's `WebSocket.waitForEvent` only observes events after it is created, so awaiting it after `openDeck` could miss the snapshot); `openDeckWithStateSocket` then opens the deck and returns the socket plus the first frame text (`string` or `Buffer` decoded as UTF-8). Tests: socket URL equals `ws://<page host>/state` (`ws://127.0.0.1:8429/state` under the test server); the first frame parses to `{ type: 'state', state: { revision: 0, slots: [15 × null] } }`; after a 1000 ms wait `socket.isClosed()` is still false.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):

- `npm run typecheck` -> exit 0 (server, Core gate, browser scope including `StateStreamConnection`, `BrowserStateConnection` and `BrowserMain`, view tests with `--noEmit`).
- `npm test` -> exit 0; 72 tests, 72 pass, 0 fail (`DeckStateMirror.test.js` adds 7; `node --test "build/Application/Deck/Adapter/DeckStateMirror.test.js"` runs 7/7).
- `npm run test:functional` -> exit 0; 24 tests, 24 pass (12 layout + 6 placeholder + 6 stream), 3.7 s.
- LAN address rule: server started with `STARCONTROL_HOST=0.0.0.0 STARCONTROL_PORT=8431`, headless Chromium opened `http://192.168.15.230:8431/` -> WebSocket `ws://192.168.15.230:8431/state` (same LAN host, not `localhost`).
- `npx tsc --ignoreConfig --noEmit --strict --target ES2024 --module NodeNext --moduleResolution NodeNext --lib ES2024,DOM,DOM.Iterable --types node playwright.config.ts test/functional/deckPage.ts test/functional/deck-layout.spec.ts test/functional/deck-placeholder.spec.ts test/functional/deck-stream.spec.ts` -> exit 0 (functional files still outside `npm run typecheck`, Task 8 follow-up).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working-tree change set against `efdeff7` — `src/Core/Web/StateStreamConnection.ts`, `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts`, `src/Application/Deck/Adapter/DeckStateMirror.ts`, `src/Application/Deck/Adapter/DeckStateMirror.test.ts`, `src/CompositionRoot/BrowserMain.ts` (diff), `test/functional/deckPage.ts` (new, Task 6 review Minor 1), `test/functional/deck-stream.spec.ts` (new), `test/functional/deck-layout.spec.ts` and `test/functional/deck-placeholder.spec.ts` (diffs, import-only), `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 7 checkbox only), `docs/.../Tasks/Task-07-BrowserStateClient.md` (Progress + Implementation Notes), `.agent/MEMORY.md`.
- Verification: `npm run typecheck` -> exit 0 (4 configs); `npm test` -> exit 0, 72/72 pass; `node --test build/Application/Deck/Adapter/DeckStateMirror.test.js` -> 7/7 pass; `npm run build` -> exit 0 (webpack `deck.js` 4.12 KiB); `npm audit` -> 0 vulnerabilities; `npm run test:functional` -> exit 0, 24 passed (12 layout + 6 placeholder + 6 stream), 3.6 s; ad-hoc `tsc` over `playwright.config.ts` and `test/functional/*.ts` -> exit 0. Independent probes: server on `0.0.0.0:8433` opened via `http://localhost:8433/` and `http://192.168.15.230:8433/` in headless Chromium -> sockets `ws://localhost:8433/state` and `ws://192.168.15.230:8433/state`, first frame `{"type":"state","state":{"revision":0,"slots":[15 x null]}}`, no page errors, socket open after 500 ms (proves the URL is derived from `location`, not hardcoded); stub `ws` server sending a binary frame, then a text snapshot, then invalid text -> binary frame ignored silently, text snapshot accepted, invalid text surfaces as an uncaught `Error: State message is not valid JSON.` page error (proves the text-only guard and the non-swallowed decode error).

### Architecture
Compliant. `StateStreamConnection` is a pure interface in `Core/Web` with no imports and no DOM/Node types (`tsconfig.core.json` gate passes). The browser implementation sits in `Infrastructure/Deck/BrowserStateConnection/` and depends only on the Core port. `DeckStateMirror` sits in `Application/Deck/Adapter/`, depends only on the Core port and the same-layer `StateMessageCodec`; no file under `src/Application` imports `Infrastructure`. Concrete classes are wired only in `CompositionRoot/BrowserMain.ts`, which is the sole caller of `BrowserStateConnection` and `DeckStateMirror`. No `Task`-class pattern is involved. File placement and DDD naming match the Feature's Technical Design and the task instructions. Web-application rules respected: no framework, DOM code stays in the browser-only file, `BrowserMain` is the only browser entry. No comments in the new code; every new production file has a default export; tests match the existing `node:test` and Playwright conventions.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / coverage | `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts:18-35` | The text-only guard (`typeof event.data !== 'string'`) and `close()` are not covered by any automated test. `deck-stream.spec.ts` drives the text path against the real server, which never sends binary frames and whose socket the page never closes. Both paths were confirmed working by a manual stub-server probe (see Verification), so this is coverage debt, not a defect. | Add a small Playwright fixture with a stub `/state` server that sends a binary frame, then a valid text snapshot, then (optionally) closes; assert no page error after the binary frame and that the socket closes after `close()`. The current `deckPage.ts` helper already makes such a spec cheap. |
| 2 | Minor | Consistency / robustness | `src/Application/Deck/Adapter/DeckStateMirror.ts:38-44` | Subscriber notification is not failure-isolated: a throwing subscriber aborts the loop and later subscribers are skipped (the state is stored before notifying). `DeckStateStore.notify` (`src/Core/Deck/DeckStateStore.ts:42-59`) deliberately catches per-listener failures and rethrows one `AggregateError` after all listeners ran. Behaviour is unobservable today (no subscriber exists), but the first view that subscribes inherits the difference. | Align the mirror with the store pattern (collect failures, notify all, rethrow) or deliberately record the difference in the task note when the first view subscribes. |
| 3 | Minor | Lifecycle trap for Story 2 | `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts:18-26` | `connect()` overwrites `this.socket` without closing or clearing a previous socket and `close()` does not clear `this.socket`. Called once today; a reconnect implementation that re-invokes `connect()` (as Story 2 will) would leave the first socket's `message` listener attached and, if `close()` is not called first, leak the open socket. | Settle the reconnect lifecycle in the Story 2 design (reuse the instance vs. create a new one) and either make `connect()` fail fast on an existing socket or close the previous one first. No change needed in this task. |
| 4 | Nit | YAGNI / port surface | `src/Core/Web/StateStreamConnection.ts:4` | `close()` is part of the port but has no caller anywhere (`DeckStateMirror` never closes the connection), and the port carries no close/error signal. Prescribed by the task instructions, so delivered as designed. | Leave as-is; let the Story 2 reconnect design settle the full port lifecycle (`onClose`/`onOpen`) instead of extending it now. |
| 5 | Nit | Naming / DRY | `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts:3` | Local alias `StateStreamMessageListener = (text: string) => void` repeats the port's inline listener signature; the contract lives in two places. | Export a named `StateStreamMessageListener` type from `StateStreamConnection.ts` and use it in the port and the implementation. |
| 6 | Nit | DRY | `test/functional/deckPage.ts:9`, `src/Application/Deck/Adapter/DeckStateMirror.test.ts:9` | `SLOT_COUNT = 15` is now defined in three places alongside `DeckLayout.slotCount` (same debt as the already-tracked duplicated `slotsWithFirst` helper). | Fold into the existing duplicated-test-helper follow-up; keep `DeckLayout.slotCount` as the single authority where the layer allows importing it. |
| 7 | Nit | Composition root | `src/CompositionRoot/BrowserMain.ts:33` | The default export is `defineDeckElements`, which is no longer the module's main effect now that `startStateMirror()` runs alongside it. Pre-existing from Task 5, not introduced by this change. | Optional: export the entry point (or a function that runs both steps) when the composition root is next reshaped. |

### Risks
- Story 2 reconnect builds on `BrowserStateConnection` whose `connect()`/`close()` lifecycle is currently single-shot (finding 3). Likelihood medium, impact low today (a leaked socket per reconnect attempt and duplicate listeners would cause repeated handler calls). Reduce by deciding the lifecycle in the Story 2 design before adding reconnect.
- A malformed frame from the server becomes an uncaught page error in the WebSocket `message` handler (intended by the task: the decode error is not swallowed). The mirror keeps its previous state and the socket stays open, so a corrupt frame does not break the page, but in-page error monitoring (Playwright `pageErrors`) will flag it. Likelihood low (the server encodes its own frames), impact low. Reduce by keeping the decode-error propagation as the explicit contract and, when a view subscribes, deciding whether it logs rather than crashes.
- The stream is plain `ws://` on the LAN. Story 1 exchanges only slot assignments, but from Story 2 telemetry values travel over the same unencrypted stream. This is the design's accepted Story 1 decision; flag it in the Story 2 design review (privacy/data on the player's LAN). Likelihood certain (by design), impact low on a trusted LAN, higher if telemetry leaves the device as the Developer Terms care about.
- The decode/notify path inside the page is only exercised against the real server's one initial snapshot; a server that pushes repeated snapshots in the browser has not been driven end-to-end in this task (covered at the unit level in `DeckStateMirror.test.ts` and at the server level in `NodeWebServer.stream.test.ts`). Likelihood low, impact low. Task 8's acceptance tests for Story 2 will close this.
- Findings 2, 5, 6 are quality debt without functional impact today. Likelihood certain to persist, impact low. Reduce by taking them with the follow-up list below.

### Recommended actions
1. Release Task 7 for commit as is; nothing blocks.
2. Track finding 1 (binary-frame/`close()` coverage) and finding 2 (subscriber failure isolation) as follow-ups; the first subscriber story or Task 8 can pick them up.
3. Carry finding 3 and 4 into the Story 2 reconnect design (port lifecycle, `connect()`/`close()` reuse).
4. Take findings 5-7 with the next refactor of these files; no separate task needed.
5. The Task 6 review Minor 1 follow-up is confirmed resolved: `test/functional/deckPage.ts` holds `Viewport`, `VIEWPORTS`, `SLOT_COUNT`, the extended `test` with the auto `pageErrors` fixture and `openDeck`; `deck-layout.spec.ts` and `deck-placeholder.spec.ts` import them with unchanged test bodies (12 + 6 tests still pass), `deck-stream.spec.ts` uses the same helper. The Feature document Task Breakdown checkbox for Task 7 is updated as required.

### Open questions
- None blocking the verdict. The manual LAN address check was reported by the Developer and independently reproduced here on `0.0.0.0:8433` via `localhost` and `192.168.15.230`; the physical-phone check remains the manual step tracked for Task 8.
- Gemini consultation: not used for this review; no architecture question or unclear severity arose (all findings are Minor/Nit below the release threshold, the design was already released, and every point was verifiable in the repository).
