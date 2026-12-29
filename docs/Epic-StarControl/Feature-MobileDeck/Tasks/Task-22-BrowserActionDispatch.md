# Task 22 — Browser action dispatch, warning sign and view services

## Dependencies

Task 19, Task 21

## Size

L

## Progress

- [ ] Not started

## Goal

Give the browser the write path: plugins declare a command word, the slot shell delegates the tap to the Action endpoint, shows a short warning sign on a refusal, and the page receives its collaborators through one `useDeckServices` object.

## Files to create / change

- `src/Core/Actions/ActionClient.ts`, `ActionTransport.ts` are in place since Task 21; add nothing to Core in this task.
- `src/Application/Deck/ActionSender/ActionSender.ts` and `.test.ts` (new)
- `src/Infrastructure/Deck/BrowserActionTransport/BrowserActionTransport.ts` (new)
- `tsconfig.browser.json` (include `src/Infrastructure/Deck/BrowserActionTransport/**/*.ts`), `tsconfig.json` (exclude `src/Infrastructure/Deck/BrowserActionTransport/**`)
- `src/Application/Deck/View/DeckViewServices.ts` (new)
- `src/Application/Deck/View/Buttons/ButtonPlugin.ts` (`command`)
- `src/Application/Deck/View/DeckPageView.ts`, `DeckGridView.ts`, `DeckSlotView.ts`
- `src/Application/Deck/View/deck.css`
- `src/CompositionRoot/BrowserMain.ts`
- `test/functional/fixtures/stubProbePlugin.ts`, `deckViewHarness.ts`; `test/functional/support/deckViewPage.ts`
- `test/functional/deck-view-harness.spec.ts` (message expectation), new `test/functional/deck-action-harness.spec.ts`
- other tests/fixtures that build a `ButtonPlugin` (the `SlotContent.test.ts` / `ButtonPluginRegistry.test.ts` fakes need `command`)

## Implementation instructions

### Browser sender (`ActionSender`, `BrowserActionTransport`)

- `ActionSender` (Application, implements Core `ActionClient`): constructor `(transport: ActionTransport, codec: ActionMessageCodec)`; `sendAction(command)`: `const response = await this.transport.post(this.codec.encodeRequest(command))`; `!response.ok` -> `refused`/`failed`; else `codec.parseOutcome(response.text)`; any thrown/rejected error (transport, codec) -> `refused`/`failed`. Never throws. Tests (fake transport): accepted and refused pass through; ok=false -> failed; transport rejection -> failed; invalid JSON / unknown reason -> failed; the request text sent is `{"command":"..."}`.
- `BrowserActionTransport` (Infrastructure, implements Core `ActionTransport`): constructor `(endpointUrl: string)`; `post(requestText)` -> `fetch(this.endpointUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: requestText })` and returns `{ ok: response.ok, text: await response.text() }`. Browser-only: add the browser `include` and server `exclude` entries listed above.

### View services

- `DeckViewServices.ts`: `export default interface DeckViewServices { readonly buttonPlugins: ButtonPluginRegistry; readonly actionClient: ActionClient; readonly scheduler: Scheduler }`.
- `DeckPageView.useDeckServices(services)`: forwards to the `deck-grid` child (no stored field). `DeckGridView.useDeckServices(services)`: forwards to the current `deck-slot` children (no stored field). `DeckSlotView.useDeckServices(services)`: stores them; `showState` before `useDeckServices` throws `Error('DeckSlotView requires deck services before showState')` (update the expectation in `deck-view-harness.spec.ts`).
- Drop the previously unread stored registry fields on page and grid (Task 17 review Minor 2). `MountedPlugin` keeps `plugin`, `host`, `instance`; `host` is now read by the click delegation and listener cleanup.
- `BrowserMain`: one `SystemScheduler` instance (link and services), `stateCodec = new StateMessageCodec()`, `actionCodec = new ActionMessageCodec()`, `actionClient = new ActionSender(new BrowserActionTransport('/action'), actionCodec)`; `page.useDeckServices({ buttonPlugins: new ButtonPluginRegistry(), actionClient, scheduler })`; `mirror.subscribe((state) => page.showState(state))`; `link.start()` - order unchanged.

### Plugin contract and slot tap delegation (`DeckSlotView`)

- `ButtonPlugin`: add `readonly command: CommandWord | null` (`null` = display only).
- Constants in `DeckSlotView.ts`: `DECK_ACTION_WARNING_TAG_NAME = 'deck-action-warning'`, `ACTION_REFUSED_TEXT = 'Action refused'`, `ACTION_WARNING_SYMBOL = '!'`, `ACTION_WARNING_DURATION_MS = 2000`.
- On mount (`mountPlugin`), when `plugin.command !== null`, attach one click listener to the `host`; remove it in `clearSlot()`.
- Click handler: ignore when `event.isTrusted !== true`; resolve `const button = event.target instanceof Element ? event.target.closest('button') : null`; ignore when `button === null || !host.contains(button)`; otherwise start the dispatch for this tap, captured with the mounted instance object. Several taps run concurrently (no waiting for an earlier response).
- Dispatch: `let outcome: ActionOutcome; try { outcome = await services.actionClient.sendAction(command); } catch { outcome = { status: 'refused', reason: 'failed' }; }`; on `outcome.status === 'refused'` show the warning only when `this.mounted?.instance === instance` (a late refusal after the slot changed, went offline or was re-mounted is ignored).
- Warning: cancel a pending warning timer first; remove an existing warning element; append `<deck-action-warning role="status">` with children `<span aria-hidden="true">!</span>` and `<span class="visually-hidden">Action refused</span>`; schedule the removal with `services.scheduler.schedule(ACTION_WARNING_DURATION_MS, ...)` and keep the cancel handle. `clearSlot()` cancels the timer and removes the warning. Online snapshots do not touch the warning.
- Accepted outcome changes nothing: no warning, no re-mount, no `update` call; the plugin's next `update` comes only with the next snapshot.

### CSS (`deck.css`)

- `deck-slot { position: relative; }` (add to the existing rule) and `deck-action-warning { position: absolute; inset-block-start: 6%; inset-inline-end: 6%; display: grid; place-items: center; inline-size: clamp(1.6rem, 3.2vmin, 2.4rem); block-size: clamp(1.6rem, 3.2vmin, 2.4rem); border-radius: 50%; pointer-events: none; background: var(--action-warning-bg); color: var(--action-warning-color); font-weight: 700; font-size: clamp(0.9rem, 1.8vmin, 1.3rem); }`; add `--action-warning-bg` (e.g. `#ffb020`) and `--action-warning-color` (dark, e.g. `#1a1205`) to `:root`; add a `.visually-hidden` utility (1 px clipped, absolute, nowrap). The badge stays out of the layout flow (`pointer-events: none`, absolute) so the grid never shifts and rapid follow-up taps still hit the button.

### Harness and specs

- `stubProbePlugin.ts`: `createStubPlugin(type, caption, command, counters)` and `createFailingStubPlugin(type, failure, counters)` with `command: null`; `deckViewHarness.ts` registers `stub-probe` with command `'gear-toggle'`, `stub-other` with `'decouple-toggle'` and a new `stub-display` (caption `DISPLAY`, command `null`); the harness builds the same services as `BrowserMain` (`ActionSender(new BrowserActionTransport('/action'), new ActionMessageCodec())`, one `SystemScheduler`), and keeps `page.useDeckServices(...)` before `mirror.subscribe`.
- `support/deckViewPage.ts`: add action helpers, e.g. `ACTION_ROUTE = '**/action'`, `mockActionEndpoint(page, answer)` where `answer: (request) => { status?, body }` records `{ method, contentType, body }` for every request and fulfils JSON (`Content-Type: application/json`); plus `readActionRequests()` / poll-friendly counters.
- `deck-view-harness.spec.ts`: update the fail-fast message expectation (`DeckSlotView requires deck services before showState`); the other tests keep passing because their stubs' commands are never tapped.
- New `deck-action-harness.spec.ts` (own `pageErrors` fixture, the file-level Chromium flag `--disable-features=LocalNetworkAccessChecksWebSockets`, harness page + mocked `/state`):
  1. online stub with command, accepted answer: tap -> exactly one `POST /action` with `content-type: application/json` and body `{"command":"gear-toggle"}`; no `deck-action-warning`; `creates`/`updates` unchanged, `clicks` 1; two taps -> two POSTs;
  2. refused answer (`{"status":"refused","reason":"not-available"}`): warning element visible with text `Action refused` (the glyph span is `aria-hidden`), `role=status`; it disappears after about 2 s (expect count 0 with a timeout above 2000 ms); a second refusal while visible cancels the old timer and keeps a fresh warning;
  3. keyboard: focus the stub button and press `Enter` -> one POST (the click is trusted);
  4. synthetic click: `page.evaluate` calling `button.click()` -> no new POST;
  5. display-only stub (`stub-display`): tap -> no POST, no warning, `clicks` increments only;
  6. failure answers: `500` with text body, and `200` with invalid JSON -> warning shown, no page error; 
  7. accepted answer leaves the snapshot-driven value untouched until the next snapshot (value still the previous `hydrogenFuel`; after the next snapshot the new value shows).

## Constraints

- Infrastructure depends on Core only (`BrowserActionTransport` imports the Core port, not the Application codec).
- `tsconfig.view-tests.json` (`View/Buttons/**`) stays green: `ButtonPlugin` only gains a `CommandWord | null` type import.
- No server code change in this task.

## Verification

- `npm run typecheck` green (browser config includes `BrowserActionTransport`, server config excludes it); `npm test` green; `npm run build` + `npm run build:harness` green with no harness string in `dist/site`.
- `npm run test:functional` green: the new `deck-action-harness.spec.ts` plus all existing suites (check that any existing harness test that taps does so only offline or on a command-less stub).
- Mutation checks: remove the `event.isTrusted` check -> test 4 fails; drop the closest-`button`/host containment check -> a click on a non-button host child sends a POST; do not cancel the old warning timer -> test 2 fails; remove the mounted-instance guard -> double-mount test (probe -> offline -> online) shows a stale warning.
