# Task 17 — Deck view binding, online slot lifecycle and deck-view harness

## Dependencies

Task 16

## Size

L

## Progress

- [ ] Not started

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
