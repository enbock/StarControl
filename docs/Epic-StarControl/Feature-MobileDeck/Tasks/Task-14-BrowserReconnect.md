# Task 14 — Browser stream reconnect and mirror rework

## Dependencies

Task 9, Task 12

## Size

M

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented as specified on the task's paths; no dependency added.

- `src/Core/Web/StateStreamConnection.ts`: the single-use port with the given signatures (`onOpen`, `onMessage`, `onClose`, `connect`, `close`); plain interface, no imports, Core gate green.
- `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts`: one native `WebSocket(this.url)` per instance; a second `connect()` throws `Error('BrowserStateConnection.connect() may only be called once')` (the presence of the socket is the guard); `open` -> open listeners unless quiet; `message` -> quiet or non-string payload ignored, else every message listener; `close` event -> close listeners reported once (`closeReported`) unless quiet; `close()` sets quiet first, then closes the socket, so its own close event is not reported and no listener runs afterwards. Listener arrays stay in registration order.
- `src/Application/Deck/Adapter/StateStreamLink.ts`: options `{ createConnection, backoff, scheduler }`; `onMessage`, `start`, `stop`. `start()` is a no-op while running, otherwise resets the attempt counter and opens a connection (listeners registered before `connect()`; the connection is current before `connect()` runs, so synchronous fake events work and a superseded connection never becomes current). Per connection: `onOpen` -> if current, `attempt = 0`; `onMessage` -> if current, forwards to every listener over a copy of the list, no `try/catch` (a throwing listener propagates and the connection stays current); `onClose` -> if current and running, clears the current connection and schedules the next attempt with `backoff.delayFor(attempt++)`. `stop()` is a no-op when not running; otherwise clears running, cancels a pending retry, invalidates it with a token counter and closes the current connection (events of that connection are not current any more and ignored). The retry callback re-checks `running` and the token, so a cancelled retry that a scheduler runs anyway (also after a stop/start) opens nothing. Imports only Core (`ReconnectBackoff`, `Scheduler`, `StateStreamConnection`).
- `src/Application/Deck/Adapter/DeckStateMirror.ts`: constructor `(codec)` only; `receive(text)` decodes first (a decode error throws before the stored state or a subscriber is touched), stores the snapshot and notifies a copy of the subscriptions with failure isolation: all listeners run, failures are collected and thrown as one `AggregateError` (`N deck state listener(s) failed.`, same semantics and message shape as `DeckStateStore`). `readState()` and `subscribe(listener)` unchanged.
- `src/CompositionRoot/BrowserMain.ts`: after the element definitions and the `deck-page` check, creates `StateMessageCodec`, `DeckStateMirror(codec)`, `StateStreamLink({ createConnection: () => new BrowserStateConnection(stateStreamUrl(location)), backoff: new ReconnectBackoff(250, 2000), scheduler: new SystemScheduler() })` (delays as named constants), wires `link.onMessage((text) => mirror.receive(text))` and calls `link.start()`. Nothing subscribes to the mirror yet.
- `tsconfig.browser.json`: `src/Infrastructure/Time/**/*.ts` added to `include` (test files stay excluded by `src/**/*.test.ts`), so `SystemScheduler` compiles under the browser config.
- Tests: `StateStreamLink.test.ts` — fake connections recording calls (scripted `emitOpen`/`emitMessage`/`emitClose`, `closeCount`) and a manual scheduler collecting `(delay, run, cancelled)`; 10 tests: registration order before `connect()`, forwarding to every listener plus a second `start()` opening nothing, the 250/500/1000/2000/2000 ladder with a new connection per retry, `onOpen` resetting the counter, ignored events of a superseded connection (open/message/close), `stop()` closing the current connection and ignoring its later events, `stop()` cancelling a pending retry (cancelled task run opens nothing), a cancelled retry of an earlier run after `stop()`/`start()`, `stop()` before `start()`, and a throwing listener propagating while the connection stays current and schedules on its later close. `DeckStateMirror.test.ts` rewritten around `receive`: 8 tests (undefined before the first message, stores and notifies, second snapshot replaces, lower revision replaces, unsubscribe, self-unsubscribing listener, failure isolation with one `AggregateError` carrying both errors after the remaining listener ran, invalid payloads leaving state and subscribers untouched).
- Deviation from the task's literal test list (added coverage, no behaviour change): two extra `StateStreamLink` tests (`a cancelled retry of an earlier run opens no connection after a restart`, `stop before start does nothing`); the first covers the retry token guard the other listed test does not reach (the `running` check alone hides it).
- `BrowserStateConnection` has no automated unit test in this task (browser-scoped class, not in the task's test list); its lifecycle is exercised functionally through the deck page in Task 15 (`deck-reconnect.spec.ts`, binary-frame guard). Recorded in `.agent/MEMORY.md` follow-ups.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate + five configs, `tsconfig.browser.json` now including `SystemScheduler`).
- `npm test` -> exit 0; 213 tests, 213 pass, 0 fail (~1.1 s): 202 + 11 new (10 `StateStreamLink`, mirror 7 -> 8).
- `npm run build` -> exit 0 (`deck.js` 9.53 KiB (was 7.02, now carries the link, backoff and scheduler), `deck.css` 1.62 KiB, `index.html` 570 B).
- Mutation checks: removing `this.attempt = 0` from `handleOpen` -> 1 fail (`an open resets the attempt counter so the next close schedules 250 ms again`); dropping the retry token check -> 1 fail (`a cancelled retry of an earlier run opens no connection after a restart`); replacing the mirror's failure isolation with a plain loop -> 1 fail (`a throwing listener does not stop the others and receive throws one AggregateError after all ran`). All restored -> 213/213.
- Reconnect probe in a real Chromium (headless, built site on `127.0.0.1:8441` with `STARCONTROL_DEMO=1`, Playwright `page.on('websocket')`/`framereceived`, throwaway script outside the repo): initial socket received 4 frames; server killed (`closedAt` 1.5 s later); two failed attempts 250 ms and 500 ms after the close; server restarted; the next attempt (1000 ms after the previous one, ~130 ms after the restart) connected and received 8 frames; `framenavigated` on the main frame = 1 (no reload), 0 page errors, 15 `deck-slot` elements still rendered. Equivalent to the manual step in a real browser.
- `npm run test:functional` -> exit 1, 0/36: unchanged Task 15-owned state. The inspected failures (`deck-placeholder.spec.ts`, `workers=1`) still stop in the auto `deckStream` fixture at `test/functional/support/deckPage.ts:86` (expects `revision: 0` / offline first frame, demo source delivers live online snapshots); no functional spec or fixture was touched by this task.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `a32ad62` — `src/Core/Web/StateStreamConnection.ts`, `src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.ts`, `src/Application/Deck/Adapter/StateStreamLink.ts` (new), `src/Application/Deck/Adapter/StateStreamLink.test.ts` (new), `src/Application/Deck/Adapter/DeckStateMirror.ts`, `src/Application/Deck/Adapter/DeckStateMirror.test.ts`, `src/CompositionRoot/BrowserMain.ts`, `tsconfig.browser.json`, `Feature-MobileDeck.md` (Task 14 checkbox only), this Task document, `.agent/MEMORY.md`.
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + five configs, `tsconfig.browser.json` now including `src/Infrastructure/Time/**/*.ts` with the test file still excluded).
  - `npm test` -> exit 0, 213 tests, 213 pass, 0 fail (~1.1 s); `StateStreamLink.test.ts` has 10 tests, `DeckStateMirror.test.ts` 8, both matching the Implementation Notes.
  - `npm run build` -> exit 0 (`deck.js` 9.53 KiB, `deck.css` 1.62 KiB, `index.html` 570 B), matching the notes.
  - `npm audit --omit=dev` -> 0 vulnerabilities; no dependency added (`package.json` unchanged).
  - `npx playwright test test/functional/deck-placeholder.spec.ts --workers=1` -> exit 1, 6 failed, every failure in the auto `deckStream` teardown at `test/functional/support/deckPage.ts:86` (observed first frame `revision: 12`, `game.connection: 'online'`, `actor`/`vehicle` `null` against the pinned `revision: 0` / offline first frame). The `pageErrors` fixture passed (0 page/console errors) and 15 `deck-slot` elements rendered, so the 0/36 functional state is the known Task 15 fixture pin and not a Task 14 regression.
  - Independent reconnect probe (headless Chromium through `playwright-core`, built `dist/site`, server `STARCONTROL_DEMO=1` on `127.0.0.1:8447`, throwaway script outside the repo): first socket received 4 frames; server killed -> socket closed; retries at +250 ms and +500 ms connected and closed immediately; server restarted; the +1000 ms retry connected and received frames; 0 page errors; 15 `deck-slot` elements; 4 sockets total (start + 2 failed + 1 connected), no second page load. Reproduces the manual verification step of the task.
  - Gemini: not consulted; no architecture question and no unclear severity arose (all findings are Nits). Stored session URL unchanged.

### Architecture
Compliant. Dependency direction holds: `StateStreamConnection` is a pure interface in `Core/Web` with no imports (Core gate green), `BrowserStateConnection` and `SystemScheduler` implement Core ports from `Infrastructure`, `StateStreamLink` and `DeckStateMirror` live in `Application/Deck/Adapter` and import only `Core` and same-layer `Application` code (no `Infrastructure` import in `Application`, no `Application`/`Infrastructure` import in `Core`), and concrete classes are created only in `CompositionRoot/BrowserMain.ts` with named delay constants and the exact wiring prescribed by the Story 2 design (L350-357) and the task. File placement, DDD naming, default export per file, no comments, and the `Request`/`Response` rule (not applicable, no UseCase) are respected; no `Task`-class pattern is involved. `DeckStateMirror.receive` decodes before mutating state and notifies with the same failure-isolation semantics and `AggregateError` message shape as `DeckStateStore`; the load-bearing details (registration order before `connect()`, current-connection guard, retry token, `attempt = 0` on open, `250/500/1000/2000/2000` ladder, `stop()` closing the current connection and cancelling the retry) are all present and each is pinned by a test whose mutation would fail it.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Robustness | `src/Application/Deck/Adapter/StateStreamLink.ts:57-64` | If `createConnection()` or `connection.connect()` throws, the error escapes `start()` or the scheduler callback, `this.connection` stays assigned to a connection whose close event can never fire, and no retry is scheduled: the link is `running` but dead. Not reachable with `stateStreamUrl(location)` (a browser `WebSocket` only throws on an unparseable/forbidden URL), and the task does not specify this path. | Optional: wrap the open in `try/catch`, clear the connection and schedule the next attempt with the backoff (at most once per attempt). |
| 2 | Nit | DRY | `src/Application/Deck/Adapter/DeckStateMirror.ts:37-54` | `notify`/`collectListenerFailures` and the `N deck state listener(s) failed.` message are copied verbatim from `src/Core/Deck/DeckStateStore.ts:60-73`. Task-prescribed ("same semantics as `DeckStateStore`"), stable code. | Leave as is; if a third notifier appears, extract one Core helper. |
| 3 | Nit | Documentation consistency | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md:163, 185` | The Story 1 design table still lists `DeckStateMirror` as `start()`, `readState()`, `subscribe(listener)` and the browser data flow as `mirror.start()` — methods removed in Task 14. The Story 2 design section (L350-357) is accurate and was the implemented reference; the staleness was already recorded from the Task 9 review (the Story 1 map also omits `Core/Time`, `StateStreamLink`, `Infrastructure/Telemetry` and `Infrastructure/Time`). | Technical architect refreshes the Story 1 component table and browser data flow against the Story 2 design at the next Feature document touch. |
| 4 | Nit | Carry-over | `src/CompositionRoot/BrowserMain.ts:44`, `src/Application/Deck/Adapter/DeckStateMirror.test.ts:9` | Pre-existing and unchanged by this task: the default export is `defineDeckElements` while the module's main effect is the module-level `defineDeckElements(); startStateStream();`; `SLOT_COUNT = 15` is still duplicated beside `DeckLayout.slotCount`. | Keep in the existing follow-up list; no action for Task 14. |

### Risks
- `BrowserStateConnection`'s new single-use/quiet lifecycle (second `connect()` throws, close reported once, `close()` suppressing the socket's own close event, text-only frames) has no automated test in this task: documented deviation, the task's test list omitted it, and Task 7 review Minor 1 hands the browser-level coverage to Task 15 (`deck-reconnect.spec.ts`, binary-frame guard). Likelihood of a regression surviving Task 15 low; impact moderate (reconnect or teardown behaviour wrong in the real page). Reduce by making sure Task 15 actually exercises the second-connect throw and the `close()`-silences-events path, not only reconnect frames.
- A decode error throws from `mirror.receive` through `StateStreamLink.handleMessage` into the socket's message listener and surfaces as an uncaught page error while the connection stays open — intended by the design (L354, server is the only sender) and consistent with the existing "no page errors" fixtures.
- `npm run test:functional` is 0/36 until Task 15 (verified failure point unchanged); Story 2 is not complete until Task 15 turns it green.

### Recommended actions
1. Commit Task 14 as released.
2. (Task 15, tracked) cover the `BrowserStateConnection` lifecycle functionally as planned in the Task 7 follow-up.
3. (Technical architect, tracked) refresh the Story 1 component table and browser data flow for `DeckStateMirror`, `BrowserStateConnection` and `StateStreamLink`.
4. (Optional, Nits 1-2) guard a throwing `connect()` in `StateStreamLink.openConnection` and share the listener-failure helper if the pattern recurs.

### Open questions
- None blocking.
