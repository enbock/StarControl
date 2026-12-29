# Task 17 — Deck view binding, online slot lifecycle and deck-view harness

## Dependencies

Task 16

## Size

L

## Progress

- [x] Done (2026-12-29)

## Goal

Wire the mirrored state into the deck view (mirror -> page -> grid -> slot -> plugin), narrow the plugin contract to the online state, and verify the online slot lifecycle with a stub plugin in a test-only deck-view harness. Offline handling in this task is transitional: an offline snapshot with a registered plugin tears the plugin down and shows the empty placeholder; Task 18 replaces that with the OFFLINE banner.

## Files to create / change

- `src/Core/Deck/DeckState.ts` (add `OnlineDeckState`, `isOnlineDeckState`), `src/Core/Deck/DeckState.test.ts` (new)
- `src/Application/Deck/View/Buttons/ButtonPlugin.ts` (`update(state: OnlineDeckState)`)
- `src/Application/Deck/View/DeckSlotView.ts`, `DeckGridView.ts`, `DeckPageView.ts`
- `src/Application/Deck/View/deck.css`
- `src/CompositionRoot/BrowserMain.ts`
- `webpack.config.js` (harness config: two entries)
- `test/functional/fixtures/stubProbePlugin.ts`, `test/functional/fixtures/deckViewHarness.ts` (new)
- `test/functional/support/stateSnapshots.ts`, `test/functional/support/deckViewPage.ts` (new)
- `test/functional/deck-view-harness.spec.ts` (new)

## Implementation instructions

### Core

- `DeckState.ts`: `export type OnlineDeckState = DeckState & { readonly game: OnlineGameState }` and `export function isOnlineDeckState(state: DeckState): state is OnlineDeckState` (`state.game.connection === 'online'`); import `OnlineGameState` as a type from `./GameState.js`.
- `DeckState.test.ts`: the guard is true for an online state (and narrows so `state.game.vehicle` is readable) and false for `createEmptyDeckState()` / an offline state.

### Plugin contract

- `ButtonPlugin.ts`: `ButtonPluginInstance.update(state: OnlineDeckState): void` (import `OnlineDeckState` instead of `DeckState`). The contract the shell guarantees: `create(host)` is called only while the game connection is online and `update(state)` is called synchronously right after it and on every later online snapshot; `destroy()` is called when the connection goes offline, the assignment changes or the slot becomes a placeholder, and the shell clears the host itself afterwards. `SlotContent.test.ts` needs no change (its `update()` takes no parameter and stays assignable).

### View

`DeckSlotView.ts` (constants `BUTTON_SLOT_STATE = 'button'` next to the existing `EMPTY_SLOT_STATE`; `DECK_BUTTON_TAG_NAME = 'deck-button'`):

- Fields: `registry: ButtonPluginRegistry | undefined`, `mounted: { plugin: ButtonPlugin; host: HTMLElement; instance: ButtonPluginInstance } | undefined`.
- `useButtonPlugins(registry: ButtonPluginRegistry): void` stores the registry.
- `showState(state: DeckState, slotIndex: number): void`:
  1. no registry -> throw `Error('DeckSlotView requires button plugins before showState')`;
  2. `const content = resolveSlotContent(state.slots[slotIndex] ?? null, registry)`;
  3. placeholder -> `clearSlot()` (destroy the instance if mounted, `replaceChildren()`, `data-state="empty"`);
  4. button and `isOnlineDeckState(state)` -> mount or update (`data-state="button"`);
  5. button and offline -> Task 17 transitional behaviour: `clearSlot()` (destroy, no plugin content, `data-state="empty"`). Task 18 replaces this branch with the banner; no plugin may be created while offline.
- `mountOrUpdate(plugin, state)`:
  - same plugin object as `mounted.plugin` -> `mounted.instance.update(state)` only (no remount per snapshot);
  - otherwise `clearSlot()`, create a `deck-button` element, append it, call `plugin.create(host)`, keep `{ plugin, host, instance }` in `mounted`, then `instance.update(state)`;
  - if `create(host)` or that first `update(state)` throws: `clearSlot()` (destroys whatever was stored, removes children, `data-state="empty"`) and rethrow - no orphan host, no half-rendered slot.
- Online button state sets `data-state="button"` after the mount/update succeeded.

`DeckGridView.ts`:

- Store the registry as well as forwarding it: `useButtonPlugins(registry)` stores it and calls `slot.useButtonPlugins(registry)` on every current `deck-slot` child (works regardless of upgrade timing).
- `showState(state)`: iterate the `DeckSlotView` children in order and call `slot.showState(state, index)`; throw a named error unless there are exactly `DeckLayout.slotCount` `deck-slot` views.

`DeckPageView.ts`:

- `useButtonPlugins(registry)` stores it and forwards to the `deck-grid` child; `showState(state)` forwards to the `deck-grid` child. A missing or mistyped child throws a named error.

### BrowserMain

- Create the registry (`new ButtonPluginRegistry()`, empty until Story 5 registers plugins).
- Wiring order: `defineDeckElements()`; get the `deck-page` element (`instanceof DeckPageView`, otherwise return without wiring - other harness pages must stay unaffected); create codec, mirror, link as today; `link.onMessage((text) => mirror.receive(text))`; `page.useButtonPlugins(registry)`; `mirror.subscribe((state) => page.showState(state))`; `link.start()`.
- The module still runs its wiring on load. Default export becomes the main entry function `startDeck` (clears the old "default export is not the main effect" nit).

### CSS (`deck.css`)

- Tile rule shared by `empty` and `button`: `deck-slot[data-state="empty"], deck-slot[data-state="button"] { background: var(--slot-bg); box-shadow: inset 0 0 0 1px var(--slot-edge); }`; keep `deck-slot[data-state="empty"] { opacity: var(--slot-empty-opacity); }`.
- `deck-button { display: block; inline-size: 100%; block-size: 100%; }` so the host fills the slot and the plugin's own content styles itself.

### Harness build and fixtures

- `webpack.config.js`, `harness` config only: `entry: { 'live-state-harness': './test/functional/fixtures/liveStateHarness.ts', 'deck-view-harness': './test/functional/fixtures/deckViewHarness.ts' }`, `output.filename: '[name].js'`; the `site` config and `dist/site` stay unchanged.
- `test/functional/fixtures/stubProbePlugin.ts`: `createStubPlugin(type, caption, counters)` where counters write `String(n)` into `output[data-probe="creates" | "updates" | "destroys" | "clicks"]` (probe elements found with a named error). `create(host)` increments `creates`, builds `<button type="button">` with the caption text and a `<span data-stub-value>` showing `-`, counts clicks on the button, appends the button to the host; `update(state)` increments `updates` and writes `String(state.game.vehicle?.hydrogenFuel ?? '-')` into the value span; `destroy()` increments `destroys`.
- `test/functional/fixtures/deckViewHarness.ts`: defines the production elements leaf first (`deck-slot`, `deck-grid`, `deck-settings-button`, `deck-page`), registers `stub-probe` (caption `STUB`) and `stub-other` (caption `OTHER`) in a real `ButtonPluginRegistry`, and wires the production browser stack like `BrowserMain` (`page.useButtonPlugins(registry)`, `mirror.subscribe(page.showState)`, `StateStreamLink` -> `DeckStateMirror`, `link.start()`), with `BrowserStateConnection` on the page's own `/state` URL. No test-only window hooks.
- `test/functional/support/stateSnapshots.ts`: pure builders and wire types only (no DOM, no Node imports, no Playwright imports - the harness bundle imports it too): `emptySlots()` (15 `null`), `offlineStateSnapshot({ revision?, slots? })`, `onlineStateSnapshot({ revision?, slots?, hydrogenFuel?, operatorMode? })` (strictly valid for `StateMessageCodec`: online snapshots carry `actor: { operatorMode }` and `vehicle: { gear: 'deployed', ifcsCoupled: true, hydrogenFuel, quantumFuel: 0.5, quantumTravel: null }`), `stateMessageText(state)` (`JSON.stringify({ type: 'state', state })`); builders throw when `slots` is not 15 entries.
- `test/functional/support/deckViewPage.ts`: the harness page URL `http://127.0.0.1:8429/__harness__/deck-view.html`, its HTML (the production `<deck-page role="main"><deck-grid role="group" aria-label="Deck slots"></deck-grid><deck-settings-button></deck-settings-button></deck-page>` plus the four probe outputs and the `/__harness__/deck-view-harness.js` module script), `openDeckViewHarness(page)` (routes the HTML and the script from `build/harness/deck-view-harness.js`, opens `page.routeWebSocket('**/state')` as a pure mock with no upstream, navigates, and returns `{ send(state): Promise<void> }` that waits for the page socket and sends the snapshot text) and `recordPageErrors(page)`.

### `deck-view-harness.spec.ts`

Base `test` from `@playwright/test` with an auto `pageErrors` fixture (not the shared `support/deckPage.ts` test: the accessibility smoke fixture expects exactly one focusable control and the stub button is focusable online). File-level `test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecksWebSockets'] } })` as in `live-state-harness.spec.ts`.

1. before any snapshot: 15 `deck-slot` with `data-state="empty"`, no `deck-button`, all counters `0`;
2. online snapshot, slot 0 = `stub-probe`: slot 0 `data-state="button"` with one `deck-button` containing a `<button>` whose text shows `STUB` and `0.9`; `creates` 1, `updates` 1; slots 1-14 `empty` with no `deck-button`;
3. a second online snapshot with `hydrogenFuel: 0.5`: the value shows `0.5`; `updates` 2, `creates` still 1 (no remount per snapshot);
4. snapshot with slot 0 = `stub-other`: caption `OTHER`, `creates` 2, `destroys` 1, still one `deck-button` in the slot;
5. snapshot with slot 0 = `null`: `data-state="empty"`, no `deck-button`, `destroys` 2;
6. snapshot with slot 0 = `not-registered`: `data-state="empty"`, no `deck-button`;
7. snapshot moving the assignment (slot 0 `null`, slot 3 `stub-probe`): slot 0 placeholder, slot 3 button, `creates` incremented once, `destroys` incremented once;
8. no console error and no page error in any test (auto fixture).

## Constraints

- The production registry stays empty; no real plugin and no assignment UI in this task.
- No timers, no test hooks in `src/`.
- `stateSnapshots.ts` and the fixtures are type-checked by `tsconfig.browser.json` (`test/functional/fixtures/**`); the spec stays covered by `tsconfig.functional.json`.

## Verification

- `npm run typecheck` green (Core purity gate included: `OnlineDeckState` and the guard live in `DeckState.ts`, no new imports outside `src/Core`).
- `npm test` green (new `DeckState.test.ts` included).
- `npm run build && npm run build:harness`: `dist/site` holds only `index.html`, `deck.css`, `deck.js` (+ map); `build/harness` holds `live-state-harness.js` and `deck-view-harness.js` (+ maps).
- `npm run test:functional` green: the new `deck-view-harness.spec.ts` plus all existing suites (the real page is unchanged: empty registry -> placeholders).

## Implementation Notes

Implemented 2026-12-29 as specified.

- Core: `src/Core/Deck/DeckState.ts` adds `export type OnlineDeckState = DeckState & { readonly game: OnlineGameState }` (type-only import of `OnlineGameState` from `./GameState.js`) and `isOnlineDeckState(state): state is OnlineDeckState` (`state.game.connection === 'online'`). `src/Core/Deck/DeckState.test.ts` (new): the guard accepts an online state and narrows so `online.game.actor?.operatorMode` and `online.game.vehicle?.hydrogenFuel` are readable (`OnlineDeckState` assignment compiles), and rejects `createEmptyDeckState()` and an offline state.
- `ButtonPlugin.ts`: `ButtonPluginInstance.update(state: OnlineDeckState)`. `SlotContent.test.ts` unchanged and still compiles.
- `DeckSlotView.ts`: constants `BUTTON_SLOT_STATE = 'button'`, `DECK_BUTTON_TAG_NAME = 'deck-button'`; private `registry` and `mounted` (`{ plugin, host, instance }`); `useButtonPlugins(registry)` stores; `showState(state, slotIndex)` requires the registry (`Error('DeckSlotView requires button plugins before showState')`), resolves via `resolveSlotContent(state.slots[slotIndex] ?? null, registry)`, placeholder -> `clearSlot()` (destroy mounted instance, `replaceChildren()`, `data-state="empty"`), button + offline -> Task 17 transitional `clearSlot()` (no `create`, `data-state="empty"`), button + online -> `mountOrUpdate` then `data-state="button"`. Same plugin object -> `update(state)` only; otherwise `clearSlot()`, append the `deck-button` host, `plugin.create(host)`, store mounted, `instance.update(state)`; a throw from `create` or the first `update` runs `clearSlot()` and rethrows. The slot never empties the host after `destroy()` (the shell's `replaceChildren()` does).
- `DeckGridView.ts`: private `registry`; `useButtonPlugins(registry)` stores it and forwards to every current `deck-slot` child that is a `DeckSlotView` (`children` filtered by `instanceof DeckSlotView`); `showState(state)` throws ``Error('<deck-grid> requires exactly 15 <deck-slot> views, found N')`` unless there are `DeckLayout.slotCount` `DeckSlotView` children and otherwise calls `slot.showState(state, index)` in order.
- `DeckPageView.ts`: private `registry`; `useButtonPlugins(registry)` stores it and forwards to the direct `DeckGridView` child (`children` filtered by `instanceof DeckGridView`); `showState(state)` forwards to it; a missing or mistyped child throws ``Error('<deck-page> requires a <deck-grid> DeckGridView child element')``. `connectedCallback` keeps the existing tag checks.
- `deck.css`: shared tile rule for `data-state="empty"` and `data-state="button"` (`--slot-bg`, inset `--slot-edge`), `empty` keeps `opacity: var(--slot-empty-opacity)`; `deck-button { display: block; inline-size: 100%; block-size: 100%; }`.
- `BrowserMain.ts`: creates the empty `ButtonPluginRegistry`; `startDeck()` runs `defineDeckElements()`, finds `deck-page` and returns without wiring unless it is a `DeckPageView` instance (the live-state harness stays untouched), then codec, mirror, link (as before), `link.onMessage` -> `mirror.receive`, `page.useButtonPlugins(registry)`, `mirror.subscribe((state) => page.showState(state))`, `link.start()`. The module still runs `startDeck()` on load; the default export is now `startDeck`.
- `webpack.config.js`: only the `harness` config changed - `entry: { 'live-state-harness': ..., 'deck-view-harness': './test/functional/fixtures/deckViewHarness.ts' }`, `output.filename: '[name].js'`; the `site` config is unchanged.
- `test/functional/fixtures/stubProbePlugin.ts` (new): `createStubCounters()` resolves the four `output[data-probe="creates" | "updates" | "destroys" | "clicks"]` elements once (a missing one throws `Deck view harness is missing the output probe "<name>".`) and returns `{ increment(name) }` writing `String(n)` into the probe; `createStubPlugin(type, caption, counters)` creates `<button type="button">` with the caption, a space and `<span data-stub-value>-</span>`, counts clicks on the button, and returns an instance whose `update(state)` counts and writes `String(state.game.vehicle?.hydrogenFuel ?? '-')` and whose `destroy()` counts (it does not empty the host).
- `test/functional/fixtures/deckViewHarness.ts` (new): defines the production elements leaf first, finds the `deck-page`, registers `stub-probe` (`STUB`) and `stub-other` (`OTHER`) with one shared counter set in a real `ButtonPluginRegistry`, mirrors the `BrowserMain` wiring order (`link.onMessage` -> `mirror.receive`, `page.useButtonPlugins(registry)`, `mirror.subscribe((state) => page.showState(state))`, `link.start()`) with `BrowserStateConnection(streamUrl(location))`, `ReconnectBackoff(250, 2000)`, `SystemScheduler`; no window hook. Default export `startHarness`, called once at module run.
- `test/functional/support/stateSnapshots.ts` (new): pure wire types and builders - `emptySlots()` (15 `null` via `DeckLayout.slotCount`), `offlineStateSnapshot({ revision?, slots? })`, `onlineStateSnapshot({ revision?, slots?, hydrogenFuel?, operatorMode? })` (actor `{ operatorMode }`, vehicle `{ gear: 'deployed', ifcsCoupled: true, hydrogenFuel, quantumFuel: 0.5, quantumTravel: null }`; defaults revision 0, hydrogenFuel 0.9, operatorMode `null`), `stateMessageText(message)`; both builders throw when `slots` is not 15 entries. No DOM, Node or Playwright import (only Core type/value imports from `src/Core/Deck`).
- `test/functional/support/deckViewPage.ts` (new): `DECK_VIEW_HARNESS_PAGE_URL` (`http://127.0.0.1:8429/__harness__/deck-view.html`), the harness HTML (production `deck-page`/`deck-grid`/`deck-settings-button` markup, four probe outputs, `/__harness__/deck-view-harness.js` module script), `openDeckViewHarness(page)` (fulfils the HTML and the script from `build/harness/deck-view-harness.js`, `page.routeWebSocket('**/state')` pure mock without upstream, navigates, asserts 200, returns `{ send(state) }` that awaits the page socket and sends `stateMessageText(state)`), `recordPageErrors(page)`, and `readProbeCounts(page)` (helper for the probe outputs, reused by Task 18).
- `test/functional/deck-view-harness.spec.ts` (new): base `test` extended with the auto `pageErrors` fixture (using `recordPageErrors`), file-level `test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecksWebSockets'] } })`; seven tests in the order of the task list. Tests 5 (`null`) and 6 (`not-registered`) send a first online snapshot with `stub-probe` so the assertion observes that the snapshot was processed (`data-state="empty"` is already true before any snapshot) and `destroys` reaches 2 in test 5 via `stub-probe` -> `stub-other` -> `null`.
- Deviation (config): `tsconfig.browser.json` `include` gained `test/functional/support/stateSnapshots.ts` so the shared builders are type-checked in the browser scope as the Constraints require (the file lives in `support/`, outside the `test/functional/fixtures/**` pattern that was already included).

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1, Chromium 161.0.8219.4):

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 215 tests, 215 pass, 0 fail (213 + the 2 new `DeckState.test.ts` tests).
- `npm run build` -> exit 0 (`dist/site/`: `index.html`, `deck.css`, `deck.js`, `deck.js.map`); `npm run build:harness` -> exit 0 (`build/harness/`: `live-state-harness.js` 8.6 KiB, `deck-view-harness.js` 12.4 KiB + maps); `dist/site/deck.js` contains no `stub-probe`/`data-probe` string and contains the slot wiring; `build/harness/deck-view-harness.js` contains both.
- `npm run test:functional` -> exit 0; 52 passed (~8.6 s: 45 existing + 7 new), second run 52 passed.
- Mutation checks: always clearing the slot before `mountOrUpdate` (no remount-by-identity) -> `updates the mounted plugin on the next snapshot without remounting` fails (6 passed / 1 failed); removing `clearSlot()` from the placeholder branch -> tests `returns the slot to an empty placeholder when the assignment is cleared`, `treats an unregistered type as a placeholder...` and `moves the assignment to another slot...` fail (4 passed / 3 failed); both restored, `git diff` of the slot view matches the implementation.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `HEAD` `5a48140` (Task 16): `src/Core/Deck/DeckState.ts`, `src/Core/Deck/DeckState.test.ts` (new), `src/Application/Deck/View/Buttons/ButtonPlugin.ts`, `src/Application/Deck/View/DeckSlotView.ts`, `DeckGridView.ts`, `DeckPageView.ts`, `deck.css`, `src/CompositionRoot/BrowserMain.ts`, `webpack.config.js`, `tsconfig.browser.json`, `test/functional/fixtures/deckViewHarness.ts` (new), `stubProbePlugin.ts` (new), `test/functional/support/stateSnapshots.ts` (new), `deckViewPage.ts` (new), `test/functional/deck-view-harness.spec.ts` (new); docs changes in the Task 17 document, the Feature Task Breakdown checkbox and `.agent/MEMORY.md`.
- Verification: `npm run typecheck` exit 0 (`CheckCoreImports` + five tsconfigs); `npm test` exit 0, 215 pass / 0 fail (213 + the 2 new `DeckState.test.ts` tests); `npm run build` exit 0 (`dist/site`: `index.html` 570 B, `deck.css` 1804 B, `deck.js` 11.4 KiB + map; grep for `stub-probe` / `data-probe` / `deck-view-harness` in `deck.js` = 0 hits); `npm run build:harness` exit 0 (`build/harness`: `live-state-harness.js` 8.6 KiB, `deck-view-harness.js` 12.4 KiB + maps; `stub-probe` / `data-probe` present only there); `npm run test:functional` exit 0, 52 passed (8.6 s), second run 52 passed (9.3 s); `npm audit` 0 vulnerabilities. Independent non-vacuity probe on the build artifact only (no production/test/config source touched): replaced `i.subscribe(e=>n.showState(e))` with `i.subscribe(()=>{})` in `build/harness/deck-view-harness.js`, ran `npx playwright test test/functional/deck-view-harness.spec.ts` -> 1 passed / 6 failed (tests 2-7 failed, test 1 placeholders passed as expected), then restored the bundle and confirmed the mutation string is gone. Gemini not consulted: no architecture question and no unclear severity arose (all findings are Minor/Nit against a compliant change).

### Architecture
Compliant.
- Dependency direction: the view classes (`Application/Deck/View`) import only `Core` types/values and their sibling `Buttons/` seam; `src/Core/Deck/DeckState.ts` imports only `Core/Deck/GameState.js` (`OnlineGameState` as a type) and the Core import gate is green; no Application/View file imports `Infrastructure`; concrete wiring happens only in the composition root `BrowserMain` (and in the test-only harness, which stands in for the composition root).
- Interfaces stay in `Core`; `ButtonPluginInstance.update(state: OnlineDeckState)` narrows the contract per the Story 3 design, `SlotContent.test.ts` still compiles unchanged (its `update()` takes no parameter).
- View binding follows the Story 3 design: `BrowserMain` order is registry creation -> `defineDeckElements()` -> `deck-page` `instanceof DeckPageView` guard -> codec/mirror/link -> `link.onMessage` -> `useButtonPlugins(registry)` -> `mirror.subscribe(page.showState)` -> `link.start()`; the module still runs `startDeck()` on load and the default export is the main entry function.
- `DeckPageView` -> `DeckGridView` -> 15 `DeckSlotView` -> `resolveSlotContent` -> plugin `create` + synchronous `update` -> `update` per snapshot (identity match on the plugin object) -> `destroy` on assignment change/placeholder, with the shell clearing the host via `replaceChildren()`; the throw path of `create`/first `update` clears the slot and rethrows (no orphan host). Offline is the prescribed Task 17 transitional branch (`clearSlot()`, `data-state="empty"`, no `create`). Fail-fast named errors for missing registry, wrong slot count and missing grid child are present.
- File placement, DDD naming, `Request`/`Response` contracts, Task-class ownership and the Core purity rules are unaffected; no `Task` classes.
- Web application principles: no framework, unknown semantic tags (`deck-page`, `deck-grid`, `deck-slot`, `deck-button`, `deck-settings-button`), harness page carries `role="main"` and `role="group"` with an accessible name, layout separated into `deck.css` (no inline styles), `function` keyword for named functions and arrow functions only for callbacks (matches the existing codebase), no comments in any changed or new file, default exports present (`BrowserMain` `startDeck`, `deckViewHarness` `startHarness`, the view classes), tests are F.I.R.S.T. (mocked socket, fresh page per test, deterministic, two consecutive green runs).
- Documented deviations are justified: `tsconfig.browser.json` including `support/stateSnapshots.ts` (enforces the file's DOM/Node/Playwright-free purity under `types: []`), the pre-snapshot in tests 5 and 6 so the assertion observes a processed snapshot, and the added `readProbeCounts` helper in `support/deckViewPage.ts`. Implementation Notes match the code; the Feature Task Breakdown shows Task 17 ticked and Task 18 open.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `src/Application/Deck/View/DeckSlotView.ts:66-77`, `DeckGridView.ts:29-39`, `DeckPageView.ts:25-33` | The fail-fast safeguards are implemented but exercised by no test: throwing `create`/first `update` (clear slot + rethrow, "no orphan host"), missing registry, wrong `deck-slot` count, missing `deck-grid` child. The harness has no failing stub plugin and the view classes have no Node tests. | Add a stub plugin that throws in `create` and in its first `update` (or Node tests for the views once the view-test scope allows it) so the no-orphan/slot-cleared guarantee is pinned; Task 18 or a follow-up. |
| 2 | Minor | Architecture / clean code | `src/Application/Deck/View/DeckGridView.ts:9,22-27`, `DeckPageView.ts:9,16-19`, `DeckSlotView.ts:14-18` | Stored state that is never read: `DeckGridView.registry` and `DeckPageView.registry` are written in `useButtonPlugins` and read nowhere, and `MountedPlugin.host` is never read. `DeckGridView.connectedCallback` (:11-20) creates its 15 slots without applying a registry stored earlier, so the "works regardless of upgrade timing" rationale holds only because `BrowserMain` and the harness call `useButtonPlugins` after the grid is connected; calling it on a detached/pre-connect grid would leave the new slots without a registry and the first `showState` throws. All three fields are prescribed by the task text, so this is not a task deviation. | In `DeckGridView.connectedCallback`, forward `this.registry` to the created slots when it is already set (or drop the unread fields with the architect's agreement); keep `host` only if a later task reads it, otherwise note it as contract documentation. |
| 3 | Minor | Correctness / robustness | `src/Application/Deck/View/DeckSlotView.ts:79-92` | `clearSlot()` calls `unmountPlugin()` before `replaceChildren()`. If a plugin's `destroy()` throws, the slot keeps the old `deck-button` host and the previous `data-state` (for example `button` on a slot that just became a placeholder), so stale plugin DOM and a stale value stay visible. The fail-fast contract covers `create` and the first `update`, not `destroy`. | Clear the DOM before calling `destroy()` (or guard `destroy()` in `unmountPlugin` so clearing always completes), or state in the plugin contract that `destroy()` must not throw; decide when the first real plugin lands (Story 5) and before the offline branch in Task 18 relies on the slot being emptied. |
| 4 | Minor | Tests | `test/functional/support/deckViewPage.ts:77-87`, `test/functional/fixtures/stubProbePlugin.ts:22-31` | `readProbeCounts` maps a missing probe to `0` (`Number(element?.textContent ?? '')` returns `0` for `''`) and the stub counters leave the probe text empty until the first increment, so test 1's all-zero expectation cannot distinguish "four probes present with 0" from "probe outputs missing or empty" (the harness itself does fail fast on a missing probe). | Write `'0'` into all four probes in `createStubCounters` at creation, or make `readProbeCounts` fail on a missing probe or non-numeric text; `readProbeCounts` is reused by Task 18, so fix it there. |
| 5 | Nit | Tests / DRY | `test/functional/support/deckViewPage.ts:64-75`, `test/functional/live-state-harness.spec.ts:110-121`, `test/functional/support/deckPage.ts:84-99` | `recordPageErrors` now exists in three copies. | Consolidate on one exported helper in a later test cleanup. |
| 6 | Nit | Code style | `src/Application/Deck/View/DeckSlotView.ts:3-4` | `ButtonPlugin` and `ButtonPluginInstance` are imported from the same module in two statements. | Merge into one type import. |
| 7 | Nit | Toolchain | `tsconfig.browser.json:15` | `test/functional/support/stateSnapshots.ts` is in the browser `include` although no browser entry imports it today (the harness imports only `stubProbePlugin.ts`), while the design says the harness bundle imports it. Harmless and the deviation is documented; it usefully enforces the file's DOM/Node/Playwright-free purity under `types: []`. | Keep as is, or let the harness import the builders when it needs them. |

### Risks
- Styled plugin content can break the rounded slot corners: `deck-slot` sets `border-radius` (`deck.css:49`) without `overflow: hidden`, while `deck-button` fills the slot 100 % x 100 % (`deck.css:62-66`) and Task 18's banner will fill it too. Low likelihood now (no real plugin; the stub paints nothing), visible impact in Stories 5-9; decide `overflow: hidden` on `deck-slot` or `deck-button` when the first styled plugin lands.
- The mount/update/destroy lifecycle is proven only through the test-only harness bundle; the production `deck.js` is only proven to hold 15 placeholders and not to contain harness strings. This is the planned Story 3 split (real-button checks are the open follow-ups for Stories 5 and 8), so the risk is tracked, not new.
- The harness spec depends on the Chromium flag `--disable-features=LocalNetworkAccessChecksWebSockets`; a Chromium rename would break it. The documented flag-free fallback (`goto('/')` + stubbed `deck.js` + `setContent`) remains the escape hatch.
- Every online snapshot rewrites `data-state` and calls `replaceChildren()` on already-empty placeholder slots (`DeckSlotView.showState` -> `clearSlot()`); at 20 Hz x 15 slots this is negligible today and would only matter if a future `MutationObserver`-based feature treats a same-value attribute write as a change.

### Recommended actions
1. Commit the task (released).
2. In Task 18: harden `readProbeCounts` (Minor 4, it is reused there) and decide how `clearSlot()` behaves for a throwing `destroy()` before the offline branch depends on it (Minor 3).
3. Carry Minor 1 into Task 18 or record it as a follow-up: a stub plugin that throws in `create` and first `update` pins the no-orphan and slot-cleared guarantees.
4. Ask the architect to confirm Minor 2: either `DeckGridView.connectedCallback` applies a stored registry to the slots it creates, or the unread `registry` fields on grid and page are dropped.
5. Nits 5-7 can wait for the next test/cleanup pass; start Task 18 from this task's state.

### Open questions
- None blocking. Minor 2 is the only point that touches the design wording ("stores the registry"): if the stored field stays unread, it is dead state; if it is meant to protect late slot creation, `connectedCallback` has to apply it.

Summary for the Project Owner: verdict **approved with recommendations**, task **released for commit** (0 Blocker, 0 Major, 4 Minor, 3 Nit). The implementation is architecturally compliant: the dependency direction, the Core import gate, the inverse injection through `useButtonPlugins` and the composition-root wiring are intact, the Story 3 design decisions implemented in Task 17 are all present in the code, and the documentation matches the code. `typecheck`, `npm test` (215/215), `build`, `build:harness` and `test:functional` (52/52 twice) all pass, `npm audit` is clean, and an independent mutation on the harness bundle confirmed the new harness tests respond to the production view wiring. No security or performance findings.
