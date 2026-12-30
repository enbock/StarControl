# Task 58 - Request and port button plugins, commands and picker pins

Contract version: v1

## Dependencies

Task 57 (`doorsLocked: boolean | null` on `VehicleGameState`). `UnlockAllPortsPlugin` reads `state.game.vehicle?.doorsLocked`; the task does not typecheck until Task 57 is in place.

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Register the three Story 10 buttons — two text-only request triggers (`landing-request` / `LANDING` / `Request Landing`, `docking-request` / `DOCKING` / `Request Docking`) and one text-only state tile (`unlock-all-ports` / `UNLOCK PORTS` / `Unlock All Ports`) whose active look follows `doorsLocked` — with their three command words, the `RequestAndPort` catalog, `RequestPlugin`, `unlockAllPortsDisplay`, `UnlockAllPortsPlugin`, two CSS value-colour rules, the unit tests, and the existing command/registry/picker/keyboard pins that the registry change breaks.

Out of scope: Task 59 files (`support/deckServers.ts` `REQUESTS_LAYOUT` and ports 8439/8440, `support/deckPage.ts`, `README.md`, `request-and-port-harness.spec.ts`, `story-10-acceptance.spec.ts`), any `SHARED_LAYOUT` change, any icon asset, any token/colour, any change to `CommandCatalog`, `CommandWord`, `GameActionName`, `DeckSlotView`, the picker component, the layout document or the state codec.

## Files to create / change

- `src/Core/Actions/DeckCommands.ts` and `src/Core/Actions/DeckCommands.test.ts` (modify)
- `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.ts` and `requestAndPortCatalog.test.ts` (new)
- `src/Application/Deck/View/Buttons/RequestAndPort/RequestPlugin.ts` (new)
- `src/Application/Deck/View/Buttons/RequestAndPort/unlockAllPortsDisplay.ts` and `unlockAllPortsDisplay.test.ts` (new)
- `src/Application/Deck/View/Buttons/RequestAndPort/UnlockAllPortsPlugin.ts` (new)
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts` (modify)
- `src/Application/Deck/View/deck.css` (modify)
- `test/functional/picker-harness.spec.ts` (modify)
- `test/functional/story-8-acceptance.spec.ts` (modify)
- `test/functional/story-7-acceptance.spec.ts` (modify)

## Implementation instructions

The contracts below repeat the fixed contracts of `RequestAndPortButtons.architecture.md` (contract version v1); the architecture document stays the authority and is not edited.

### Commands (`src/Core/Actions/DeckCommands.ts` and `DeckCommands.test.ts`)

- Append three entries after the eleven existing ones, in this order, and change nothing else in the file (no import change: `CommandWord` and `GameActionName` are string aliases and `ServerMain.ts` already builds `CommandCatalog` from `DECK_COMMANDS`):

```ts
  { command: 'landing-request', actionName: 'v_atc_request' },
  { command: 'docking-request', actionName: 'v_toggle_docking_request' },
  { command: 'unlock-all-ports', actionName: 'v_unlock_all_ports' },
```

- `DeckCommands.test.ts`: extend the pinned array of the first test to the 14 entries in the same order and retitle it `lists the two Story 4 commands, the nine operator mode commands and the three Story 10 commands with their game action names`. Leave the uniqueness/non-blank test and the catalog-resolution test unchanged (they now cover all 14; every command word and action name stays distinct). 3 tests in the file.

### Catalog (`src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.ts` and `requestAndPortCatalog.test.ts`)

- Imports only `type ButtonTypeId` from `../../../../../Core/Deck/ButtonTypeId.js`; no DOM, no Node import, no `document` access at module scope.
- Exact exports:
  - `export interface RequestAndPortEntry { readonly type: ButtonTypeId; readonly caption: string; readonly title: string; }`
  - `export const REQUEST_ENTRIES: readonly RequestAndPortEntry[]` — frozen list of frozen entries, landing then docking: `{ type: 'landing-request', caption: 'LANDING', title: 'Request Landing' }`, `{ type: 'docking-request', caption: 'DOCKING', title: 'Request Docking' }` (built like `fuelCatalog.ts`: a frozen tuple source table mapped through a module-private `createEntry` that returns `Object.freeze({ type, caption, title })`).
  - `export const REQUEST_BUTTON_TYPES: readonly ButtonTypeId[]` — frozen, derived from `REQUEST_ENTRIES` in order (`['landing-request', 'docking-request']`).
  - `export const UNLOCK_ALL_PORTS_ENTRY: RequestAndPortEntry = Object.freeze({ type: 'unlock-all-ports', caption: 'UNLOCK PORTS', title: 'Unlock All Ports' })`
  - `export default function requestAndPortEntryFor(type: ButtonTypeId): RequestAndPortEntry` — the default export, consistent with `fuelEntryFor` / `operatorModeEntryFor`: look the type up across the three entries (`REQUEST_ENTRIES` and `UNLOCK_ALL_PORTS_ENTRY`), return that entry, and throw `Error` with the exact message `` `Unknown request or port button type "${type}".` `` when the type is not one of the three.
- `requestAndPortCatalog.test.ts` (Node unit test, colocated, 9 tests):
  1. `lists the two request entries in the order landing then docking` — `REQUEST_ENTRIES` deep-equals the expected two-entry table; length 2.
  2. `pins the unlock-all-ports entry type, caption and title` — `UNLOCK_ALL_PORTS_ENTRY` deep-equals `{ type: 'unlock-all-ports', caption: 'UNLOCK PORTS', title: 'Unlock All Ports' }`.
  3. `every request and port type id is a kebab-case button type id` — `isButtonTypeId` (from `../../../../../Core/Deck/ButtonTypeId.js`) is `true` for both request types and the unlock type.
  4. `the type ids, captions and titles are pairwise unique across the three entries` — `new Set(...).size === 3` for each of types, captions, titles over `[...REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY]`.
  5. `REQUEST_BUTTON_TYPES mirrors the two request entries in order` — deep-equals `REQUEST_ENTRIES.map((entry) => entry.type)` and length 2.
  6. `the entries, the entry list, the type list and the unlock entry are frozen` — `Object.isFrozen` for `REQUEST_ENTRIES`, each request entry, `REQUEST_BUTTON_TYPES`, `UNLOCK_ALL_PORTS_ENTRY`.
  7. `requestAndPortEntryFor returns the entry of each of the three request and port types` — for every entry of `[...REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY]`, `requestAndPortEntryFor(entry.type) === entry` (same frozen instance); the three types `landing-request`, `docking-request`, `unlock-all-ports` each return their entry.
  8. `requestAndPortEntryFor throws for an unknown request or port type` — `assert.throws(() => requestAndPortEntryFor('unknown-button'), (error: unknown) => error instanceof Error && error.message === 'Unknown request or port button type "unknown-button".')`.
  9. `the catalog module builds its entries without a document` — `Object.hasOwn(globalThis, 'document') === false`; `REQUEST_ENTRIES[0]` deep-equals the landing entry; `requestAndPortEntryFor('unlock-all-ports') === UNLOCK_ALL_PORTS_ENTRY`.

### `RequestPlugin` (`src/Application/Deck/View/Buttons/RequestAndPort/RequestPlugin.ts`)

- Catalog-driven, one class registered once per `REQUEST_ENTRIES` entry (same shape as `FuelPlugin`); `export default class RequestPlugin implements ButtonPlugin`.
- Imports: `type CommandWord` from `../../../../../Core/Actions/CommandWord.js`, `type ButtonTypeId` from `../../../../../Core/Deck/ButtonTypeId.js`, `createButtonFace` from `../ButtonFace/ButtonFace.js`, `type ButtonPlugin` and `type { ButtonPluginInstance, OfflineArt }` from `../ButtonPlugin.js`, `type { RequestAndPortEntry }` from `./requestAndPortCatalog.js`. No `OnlineDeckState` import is needed (`update` takes no parameter).
- Declarations and constructor:
  - `readonly type: ButtonTypeId; readonly caption: string; readonly title: string; readonly icon = null; readonly offlineArt: OfflineArt | null = null; readonly command: CommandWord;`
  - `constructor(entry: RequestAndPortEntry)` assigns `this.type = entry.type; this.caption = entry.caption; this.title = entry.title; this.command = entry.type;` (the command word equals the button type id, like gear/decouple/operator modes).
- `create(host: HTMLElement): ButtonPluginInstance`:
  - `const { caption } = this; const face = createButtonFace({ caption, interactive: true });`
  - `face.root.setAttribute('aria-label', caption);` — the accessible name is `LANDING` / `DOCKING`; the inner `<button-face-caption>` is not announced twice.
  - `host.append(face.root);`
  - return `{ update(): void {}, destroy(): void { face.root.remove(); } }`. The zero-parameter `update(): void {}` satisfies `(state: OnlineDeckState) => void`; the two triggers have no state, read nothing from the snapshot and never call `face.setState`, so the native `<button type="button">` root carries no `data-state` attribute and the base interactive face look applies (`--button-accent` `#4db8ff`, ring `rgb(77, 184, 255)`, caption `rgb(159, 176, 194)`, no `disabled`). No listeners, no timers, `aria-pressed`/`aria-live` absent; the face root is never recreated.

### `unlockAllPortsDisplay` (`src/Application/Deck/View/Buttons/RequestAndPort/unlockAllPortsDisplay.ts` and `unlockAllPortsDisplay.test.ts`)

- Pure module (no DOM, no import): the unit test runs in Node without a `document`.
  - `export type UnlockAllPortsState = 'active' | 'inactive';`
  - `export type UnlockAllPortsDisplay = { readonly kind: 'active'; readonly word: 'ACTIVE' } | { readonly kind: 'inactive'; readonly word: 'INACTIVE' };`
  - Two module-private frozen singletons: `const ACTIVE_DISPLAY: UnlockAllPortsDisplay = Object.freeze({ kind: 'active', word: 'ACTIVE' });` and `const INACTIVE_DISPLAY: UnlockAllPortsDisplay = Object.freeze({ kind: 'inactive', word: 'INACTIVE' });`.
  - `export default function describeUnlockAllPorts(doorsLocked: boolean | null | undefined): UnlockAllPortsDisplay` returns `doorsLocked === true ? ACTIVE_DISPLAY : INACTIVE_DISPLAY` — only `true` is active; `false`, `null` and `undefined` all return the same frozen inactive singleton.
  - `export function unlockAllPortsDisplayKey(display: UnlockAllPortsDisplay): string` returns `display.kind` (`'active'` / `'inactive'`).
  - `export function unlockAllPortsAccessibleName(caption: string, display: UnlockAllPortsDisplay): string` returns `` `${caption} ${display.word}` `` (`UNLOCK PORTS ACTIVE` / `UNLOCK PORTS INACTIVE`).
- `unlockAllPortsDisplay.test.ts` (colocated, shape of `decoupleDisplay.test.ts`, 6 tests):
  1. `true describes as the active display with the word ACTIVE, the key active and the name UNLOCK PORTS ACTIVE` — `describeUnlockAllPorts(true)` deep-equals `{ kind: 'active', word: 'ACTIVE' }`, key `'active'`, name `'UNLOCK PORTS ACTIVE'`.
  2. `false, null and undefined describe as the inactive display with the word INACTIVE, the key inactive and the name UNLOCK PORTS INACTIVE` — loop over the named inputs `['false', false]`, `['null', null]`, `['undefined', undefined]`: deep-equal `{ kind: 'inactive', word: 'INACTIVE' }`, key `'inactive'`, name `'UNLOCK PORTS INACTIVE'`.
  3. `the active and inactive displays are two frozen singletons and null and undefined share the inactive one` — `Object.isFrozen` for both; `describeUnlockAllPorts(true) === describeUnlockAllPorts(true)`; `describeUnlockAllPorts(null) === describeUnlockAllPorts(undefined)` and `=== describeUnlockAllPorts(false)`; `describeUnlockAllPorts(true) !== describeUnlockAllPorts(false)`.
  4. `unlockAllPortsAccessibleName keeps a multi-word caption and joins it with the word by one space` — `unlockAllPortsAccessibleName('UNLOCK PORTS', describeUnlockAllPorts(true)) === 'UNLOCK PORTS ACTIVE'` and `unlockAllPortsAccessibleName('FLIGHT MODE', describeUnlockAllPorts(false)) === 'FLIGHT MODE INACTIVE'`.
  5. `the display module describes the states in Node without a document` — `Object.hasOwn(globalThis, 'document') === false`; `describeUnlockAllPorts(true)` deep-equals the active display.
  6. `unlockAllPortsDisplayKey returns active for true and inactive for every other input` — key `'active'` for `true`; key `'inactive'` for `false`, `null`, `undefined` (the DOM skip in the plugin relies on the key changing exactly when the display changes).

### `UnlockAllPortsPlugin` (`src/Application/Deck/View/Buttons/RequestAndPort/UnlockAllPortsPlugin.ts`)

- Exact exports and members:
  - `export const UNLOCK_ALL_PORTS_BUTTON_TYPE = 'unlock-all-ports';`
  - `export const UNLOCK_ALL_PORTS_CAPTION = 'UNLOCK PORTS';`
  - `export default class UnlockAllPortsPlugin implements ButtonPlugin` with `readonly type = UNLOCK_ALL_PORTS_BUTTON_TYPE; readonly caption = UNLOCK_ALL_PORTS_CAPTION; readonly title = 'Unlock All Ports'; readonly icon = null; readonly offlineArt: OfflineArt | null = null; readonly command = 'unlock-all-ports';`.
- Imports: `type { OnlineDeckState }` from `../../../../../Core/Deck/DeckState.js`, `createButtonFace, { setFaceValues }` from `../ButtonFace/ButtonFace.js`, `type ButtonPlugin` and `type { ButtonPluginInstance, OfflineArt }` from `../ButtonPlugin.js`, `describeUnlockAllPorts, { unlockAllPortsAccessibleName, unlockAllPortsDisplayKey }` from `./unlockAllPortsDisplay.js`.
- `create(host: HTMLElement): ButtonPluginInstance`:
  - `const { caption } = this; const face = createButtonFace({ caption, interactive: true }); host.append(face.root); let lastKey: string | undefined;`
  - `update(state: OnlineDeckState): void`:
    1. `const display = describeUnlockAllPorts(state.game.vehicle?.doorsLocked ?? null);` (no vehicle, `doorsLocked: null` and `doorsLocked: undefined` all mean inactive).
    2. `const key = unlockAllPortsDisplayKey(display); if (key === lastKey) { return; }` — the DOM is not touched on equal keys (20 Hz snapshots with an unchanged lock state write nothing).
    3. `lastKey = key;`
    4. `face.setState(display.kind);` (`data-state="active"` or `"inactive"`).
    5. `face.root.setAttribute('aria-label', unlockAllPortsAccessibleName(caption, display));`
    6. `setFaceValues(face.content, [display.word]);` -> `<button-face-value>ACTIVE</button-face-value>` or `INACTIVE`.
  - `destroy(): void { face.root.remove(); }`.
- No `aria-pressed`, no `aria-live`, never `disabled`/`inert` (the command must stay pressable when telemetry is missing); the state is carried by the word text, the `aria-label` and the ring colour. No listeners, no timers, no `OnlineDeckState` field beyond the read above; no new DOM tags.

### Registry (`createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`)

- `createDeckButtonRegistry.ts`: import `RequestPlugin` from `./RequestAndPort/RequestPlugin.js`, `UnlockAllPortsPlugin` from `./RequestAndPort/UnlockAllPortsPlugin.js`, `{ REQUEST_ENTRIES }` from `./RequestAndPort/requestAndPortCatalog.js`; after the `for (const entry of FUEL_ENTRIES)` loop add:

```ts
  for (const entry of REQUEST_ENTRIES) {
    registry.register(new RequestPlugin(entry));
  }
  registry.register(new UnlockAllPortsPlugin());
```

- Resulting order (17 plugins): `quantum-travel`, `gear-toggle`, `decouple-toggle`, the nine `operator-mode-*`, `h2-fuel`, `qt-fuel`, `landing-request`, `docking-request`, `unlock-all-ports`. The picker is registry-derived: 17 production entries + `Empty` = 18 options on the shared page (8435); 17 + 7 stubs + `Empty` = 25 in the harness.
- `createDeckButtonRegistry.test.ts`:
  - Append `'landing-request'`, `'docking-request'`, `'unlock-all-ports'` to `EXPECTED_PLUGIN_TYPES` and retitle the order test to `registers the seventeen plugins in registration order with the request and port buttons last`.
  - Import `REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY` from `./RequestAndPort/requestAndPortCatalog.js`.
  - New test `registers one request plugin per catalog entry with its metadata, no icon, no offline art and the type as command`: loop `REQUEST_ENTRIES`, `registry.find(entry.type)` (throw `The production registry has no ${entry.type} plugin.` when undefined), assert `plugin.type === entry.type`, `plugin.caption === entry.caption`, `plugin.title === entry.title`, `plugin.icon === null`, `plugin.offlineArt === null`, `plugin.command === entry.type`.
  - New test `registers the unlock-all-ports plugin with caption UNLOCK PORTS, title Unlock All Ports, no icon, no offline art and the unlock-all-ports command`: `registry.find(UNLOCK_ALL_PORTS_ENTRY.type)` (throw when undefined), assert `plugin.type === 'unlock-all-ports'`, `plugin.caption === 'UNLOCK PORTS'`, `plugin.title === 'Unlock All Ports'`, `plugin.icon === null`, `plugin.offlineArt === null`, `plugin.command === 'unlock-all-ports'`.
  - Existing tests stay as they are (the fuel and operator metadata tests, the fresh-registry test, `find` returning `undefined`). 10 tests in the file.

### CSS (`src/Application/Deck/View/deck.css`)

- Add exactly these two rules immediately after the existing `[data-state="active"]`/`[data-state="inactive"]` rules (currently lines 225-233) and change nothing else:

```css
deck-button > button[data-state="active"] button-face-value {
  color: var(--operator-active-color);
}
deck-button > button[data-state="inactive"] button-face-value {
  color: var(--operator-inactive-color);
}
```

- Both tokens already exist in `:root` (`--operator-active-color: var(--state-nominal-color)` `#00e6b0`, `--operator-inactive-color: var(--state-idle-color)` `#9fb0c2`, lines 80-81); the existing active/inactive rules set `--button-accent` (and `--operator-mode-color`) on the interactive root, giving the ring `rgb(0, 230, 176)` / `rgb(159, 176, 194)` and the value colour `rgb(0, 230, 176)` / `rgb(159, 176, 194)`. Operator-mode tiles have no `button-face-value`, so the two rules affect only the unlock tile. The trigger tiles use the base interactive rule (lines 166-181: `--button-accent` `#4db8ff`, caption `--button-caption-color` `#9fb0c2`). No new token, no new colour, no edit of an existing rule.

### Spec pin updates

The registry change breaks these three existing specs; update only the pins below, keep every assertion at least as strong, and do not remove or weaken any test.

**`test/functional/picker-harness.spec.ts`**

- `OPTION_COUNT` 22 -> 25. Every use follows the constant (lines 143, 307, 324, 355, 359, 436, 462).
- `PRODUCTION_OPTIONS` (17 entries after this change): after the `...FUEL_ENTRIES.map(...)` spread append, in registry order, matching the existing `OptionExpectation` shape (`type`, `title`, `icon`):

```ts
  { type: 'landing-request', title: 'Request Landing', icon: null },
  { type: 'docking-request', title: 'Request Docking', icon: null },
  { type: 'unlock-all-ports', title: 'Unlock All Ports', icon: null },
```

- The expected option report array (line 128) and the option counts derive from `PRODUCTION_OPTIONS`, `STUB_OPTIONS` and `OPTION_COUNT` (17 + 7 + `Empty` = 25); no other edit. The first option stays `quantum-travel` and `options.nth(2)` stays `decouple-toggle`.

**`test/functional/story-8-acceptance.spec.ts`**

- `HARNESS_OPTION_COUNT` 22 -> 25; `SHARED_OPTION_COUNT` 15 -> 18.
- `PRODUCTION_OPTIONS` (17 entries): after the fuel rows append the three rows in registry order:

```ts
  { type: 'landing-request', title: 'Request Landing', icon: null },
  { type: 'docking-request', title: 'Request Docking', icon: null },
  { type: 'unlock-all-ports', title: 'Unlock All Ports', icon: null },
```

- `SHARED_PICKER_OPTIONS = [...PRODUCTION_OPTIONS, EMPTY_OPTION]` stays (now 18 options on 8435); `SHARED_EDIT_LABELS` stays unchanged (the shared layout is unchanged). The option-report helper `expectOptionReports` and all count assertions follow the constants.
- Registry list test message at line 913: `the production registry lists the fourteen assignable buttons in order` -> `the production registry lists the seventeen assignable buttons in order`.
- Shared-layout assertion at lines 1185-1191: compare `SHARED_LAYOUT` with the 14 shared-deck types + 7 nulls instead of `PRODUCTION_OPTIONS`. Add a constant near `PRODUCTION_OPTIONS` (all identifiers already imported: `QUANTUM_TRAVEL_TYPE`, `GEAR_TOGGLE_TYPE`, `DECOUPLE_TOGGLE_TYPE`, `H2_FUEL_TYPE`, `QT_FUEL_TYPE` from `./support/deckViewPage.js`, `OPERATOR_MODE_BUTTON_TYPES` from the existing operator mode catalog import):

```ts
const SHARED_LAYOUT_TYPES: readonly string[] = [
  QUANTUM_TRAVEL_TYPE,
  GEAR_TOGGLE_TYPE,
  DECOUPLE_TOGGLE_TYPE,
  ...OPERATOR_MODE_BUTTON_TYPES,
  H2_FUEL_TYPE,
  QT_FUEL_TYPE,
];
```

  and replace the expectation body with:

```ts
      expect(
        SHARED_LAYOUT,
        'the shared layout assigns the fourteen shared-deck buttons in registry order',
      ).toEqual([
        ...SHARED_LAYOUT_TYPES,
        ...new Array<string | null>(SLOT_COUNT - SHARED_LAYOUT_TYPES.length).fill(null),
      ]);
```

  (14 types + 7 nulls; `SLOT_COUNT` is 21). `expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT])` stays. No other edit in the file.

**`test/functional/story-7-acceptance.spec.ts`**

- `INTERACTIVE_PLUGINS` (line 212, `command !== null`) now yields 14 plugins (the 11 shared interactive tiles plus the two request triggers and the unlock tile), while the shared deck shows only the 11. Change the `SHARED_TAB_CAPTIONS` derivation (line 215) so it follows `SHARED_LAYOUT`:

```ts
const SHARED_TAB_CAPTIONS: readonly string[] = INTERACTIVE_PLUGINS.filter((plugin) =>
  SHARED_LAYOUT.includes(plugin.type),
).map((plugin) => plugin.caption);
```

- Do not initialise `SHARED_TAB_CAPTIONS` from `expectedTabStops()` at line 215: `expectedTabStops` (line 1017) reads `INTERACTIVE_CAPTION_BY_TYPE`, declared on the following line (line 216), which would throw a temporal-dead-zone `ReferenceError` at module load. If `expectedTabStops()` is used instead, the `SHARED_TAB_CAPTIONS` declaration must move below `INTERACTIVE_CAPTION_BY_TYPE`.
- `INTERACTIVE_CAPTION_BY_TYPE` stays derived from the registry; `expectedTabStops()` and the Tab-order test stay; the message at line 890 (`the shared layout assigns GEAR, DECOUPLE and the nine operator mode tiles; the display-only QDRIVE, H2 FUEL and QT FUEL tiles are skipped`) stays true. Both sides of the comparison are now the 11 shared interactive captions in layout order. No other edit in the file.

## Constraints

- Touch only the files listed under `## Files to create / change`. Do not touch Task 59 files (`test/functional/support/deckServers.ts`, `test/functional/support/deckPage.ts`, `README.md`, `test/functional/request-and-port-harness.spec.ts`, `test/functional/story-10-acceptance.spec.ts`), nor `support/stateSnapshots.ts`, `support/deckViewPage.ts`, `playwright.config.ts`, `webpack.config.js`, `package.json`, any Core/Application/Infrastructure file outside the list, or any other Task/Feature/Story/architecture document.
- `SHARED_LAYOUT` stays unchanged (14 assigned + 7 empty); `SHARED_EDIT_LABELS` stays unchanged; no new server or port in this task.
- No new icon asset, no new colour or `:root` token, no new CSS rule beyond the two value-colour rules, and no edit to an existing CSS rule.
- No comments in source or tests; no `test.skip`, no `.only`, no weakened or deleted assertions; no new dependency; no framework; `function`/method syntax; one default export per new file; NodeNext `.js` import specifiers; TypeScript strict.
- `DeckCommands.ts` changes only by the three appended entries; `CommandCatalog.ts`, `CommandWord.ts` and `GameActionName.ts` stay untouched.
- If a pin outside this list fails, or Task 57's `doorsLocked` contract differs from `state.game.vehicle?.doorsLocked ?? null`, stop and report instead of widening this task.

## Verification

- `npm run typecheck` -> exit 0 (Core import gate + five configs; `tsconfig.view-tests.json` includes `src/Application/Deck/View/Buttons/**/*.ts`, so the four new non-test view files are compiled). Requires Task 57 in place.
- `npm test` -> exit 0; record the measured before/after totals (run `npm test` on the clean tree first; do not hard-code the old 438 figure; Task 57 adds its own tests). New/changed unit tests: `DeckCommands.test.js` 3 tests (14-entry pinned array), `createDeckButtonRegistry.test.js` 10 tests (17-entry order + request/unlock metadata), `requestAndPortCatalog.test.js` 9 tests, `unlockAllPortsDisplay.test.js` 6 tests. Targeted check after `npm run build:view`: `node --test "build/Core/Actions/DeckCommands.test.js" "build/Application/Deck/View/Buttons/createDeckButtonRegistry.test.js" "build/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.test.js" "build/Application/Deck/View/Buttons/RequestAndPort/unlockAllPortsDisplay.test.js"` -> 28/28 pass.
- `npm run build` -> exit 0; record the changed `dist/site/deck.js` and `dist/site/deck.css` byte sizes. Check `dist/site/deck.js` gains `landing-request`, `docking-request`, `unlock-all-ports`, `LANDING`, `DOCKING`, `UNLOCK PORTS`, `ACTIVE`, `INACTIVE` (`aria-label` is already in the bundle from the other interactive plugins; the game action names live only in the server build: `build/Core/Actions/DeckCommands.js` carries `v_atc_request`, `v_toggle_docking_request`, `v_unlock_all_ports`). Check `dist/site/deck.css` carries the two new `button-face-value` rules (`color: var(--operator-active-color)` / `color: var(--operator-inactive-color)`), still carries `--operator-active-color: var(--state-nominal-color)`, `--operator-inactive-color: var(--state-idle-color)` and `--button-accent: #4db8ff`, and that no other rule text changed.
- `npm run build:harness` -> exit 0; record the `build/harness/deck-view-harness.js` byte size (it bundles the production registry).
- After both builds: `npx playwright test picker-harness.spec.ts story-8-acceptance.spec.ts story-7-acceptance.spec.ts` -> all pass at both viewports: picker list 25 options in the harness, 18 on 8435, the Story 7 Tab walk still 11 stops (GEAR, DECOUPLE, the nine operator modes).
- Full `npm run test:functional` -> record the measured total; every test passes, 0 skipped. Picker lists now 18 on 8435 and 25 in the harness; the probed fit holds: 25 options = 4 rows at 1080 x 490 in a 278.73 px dialog of 441 allowed, 5 rows at 2700 x 1224 at 397.92 px of 1101.6 allowed, no dialog/surface scroll (the existing `picker-harness` fit test pins it).
- Mutation checks (each applied alone, the affected bundle rebuilt, the targeted test run, then reverted; record the observed failure):
  1. Remove one registry registration (for example the `UnlockAllPortsPlugin()` line) -> `createDeckButtonRegistry.test` order test fails and the picker counts/option reports in `picker-harness.spec` and `story-8-acceptance.spec` fail.
  2. Swap two action names in `DeckCommands.ts` (`v_toggle_docking_request` <-> `v_unlock_all_ports`) -> `DeckCommands.test` pinned array fails.
  3. Change one caption or title in `requestAndPortCatalog.ts` (for example `DOCKING` -> `DOCK`) -> `requestAndPortCatalog.test` and `createDeckButtonRegistry.test` fail; a title change also fails the picker specs.
  4. Make `describeUnlockAllPorts(false)` active (for example `doorsLocked === false || doorsLocked === true` -> `ACTIVE_DISPLAY`, else `INACTIVE_DISPLAY`) -> `unlockAllPortsDisplay.test` fails on the `false` row and the singleton assertion, while the `true` row still passes (the `false` pin is not vacuous).
  5. Give the request plugins a `data-state="inactive"` in `create` -> not a Task 58 unit failure (the DOM plugins have no Node test): note the visual change (the trigger roots would take the slate inactive ring `rgb(159, 176, 194)` instead of the cyan `#4db8ff` base ring, caption unchanged) and record that Task 59 asserts `data-state` absence on the trigger roots.
  6. Make `UnlockAllPortsPlugin` skip `setFaceValues` or skip the `aria-label` -> not a Task 58 unit failure (`update` needs `document`); the display-level guard is `unlockAllPortsDisplay.test` (word and `UNLOCK PORTS ACTIVE`/`INACTIVE` name), and the DOM assertions are Task 59 harness tests 3, 4 and 7. Record as covered by Task 59.
  7. Remove the active value-colour CSS rule -> no Task 58 test computes `button-face-value` colour on the unlock tile; record as covered by Task 59 (harness test 4/6, acceptance test 6), and confirm the built `dist/site/deck.css` carries the rule in this task.

## Definition of Done

- [x] `DeckCommands.ts` carries the 14 entries with the three new command words and game action names, and `DeckCommands.test.ts` pins them.
- [x] `View/Buttons/RequestAndPort/` holds `requestAndPortCatalog.ts`, `RequestPlugin.ts`, `unlockAllPortsDisplay.ts`, `UnlockAllPortsPlugin.ts` and the two colocated unit tests, following the contracts above.
- [x] The production registry lists 17 plugins in order ending `landing-request`, `docking-request`, `unlock-all-ports`, and the registry test pins the order and metadata.
- [x] `deck.css` carries exactly the two new `button-face-value` value-colour rules and nothing else changed.
- [x] `picker-harness.spec.ts` (25 options), `story-8-acceptance.spec.ts` (25 harness options, 18 shared options), and `story-7-acceptance.spec.ts` (11 shared Tab captions) are updated with the three new option rows, the 14-type shared-layout assertion and the `SHARED_LAYOUT`-derived caption list.
- [x] `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, the three targeted specs and the full `npm run test:functional` pass with the measured totals, 0 skipped, and the mutation checks recorded.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `ab3c810` (design/review notes commit), not committed. Only the listed files are touched: 8 modified (`git diff --stat`: 8 files, 80 insertions, 10 deletions) plus the new `src/Application/Deck/View/Buttons/RequestAndPort/` folder with 6 files (4 source modules, 2 colocated unit tests). No comment, no `test.skip`/`describe.skip`/`.only`, no new dependency, no new CSS token or colour, no change to `CommandCatalog`, `CommandWord`, `GameActionName`, `DeckSlotView`, the picker component, `SHARED_LAYOUT` or the Task 59 files.

### Files

- `src/Core/Actions/DeckCommands.ts`: the three entries appended after the eleven existing ones in the prescribed order (`landing-request`/`v_atc_request`, `docking-request`/`v_toggle_docking_request`, `unlock-all-ports`/`v_unlock_all_ports`); nothing else in the file changed (no import change).
- `src/Core/Actions/DeckCommands.test.ts`: pinned array extended to the 14 entries in order; first test retitled to `lists the two Story 4 commands, the nine operator mode commands and the three Story 10 commands with their game action names`; the uniqueness/non-blank and catalog-resolution tests untouched (still 3 tests).
- `.../View/Buttons/RequestAndPort/requestAndPortCatalog.ts` (new): `RequestAndPortEntry`, frozen tuple source table mapped through module-private `createEntry`, `REQUEST_ENTRIES` (landing then docking), `REQUEST_BUTTON_TYPES` (derived), `UNLOCK_ALL_PORTS_ENTRY` (frozen), default export `requestAndPortEntryFor(type)` looking up across `[...REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY]` and throwing `Unknown request or port button type "<type>".`; imports only `type ButtonTypeId`, no DOM.
- `.../RequestAndPort/requestAndPortCatalog.test.ts` (new): the 9 prescribed tests (order/table/length, unlock entry literal, kebab-case ids via `isButtonTypeId`, pairwise uniqueness of types/captions/titles, `REQUEST_BUTTON_TYPES` mirror, frozen checks, same-instance lookup of all three types, exact throw message, no-`document` build).
- `.../RequestAndPort/RequestPlugin.ts` (new): catalog-driven class (`type`/`caption`/`title`/`command` from the entry, `icon = null`, `offlineArt = null`), `create` builds `createButtonFace({ caption, interactive: true })`, sets `aria-label` to the caption, appends the root and returns `{ update(): void {}, destroy() }`; no `data-state`, no listeners, no timers.
- `.../RequestAndPort/unlockAllPortsDisplay.ts` (new): `UnlockAllPortsState`, `UnlockAllPortsDisplay`, two frozen singletons `ACTIVE_DISPLAY`/`INACTIVE_DISPLAY`, default `describeUnlockAllPorts(doorsLocked)` (`true` -> active, `false`/`null`/`undefined` -> the same inactive singleton), `unlockAllPortsDisplayKey(display)` = `display.kind`, `unlockAllPortsAccessibleName(caption, display)` = `` `${caption} ${display.word}` ``; no import, no DOM.
- `.../RequestAndPort/unlockAllPortsDisplay.test.ts` (new): the 6 prescribed tests (true row, false/null/undefined loop, frozen singletons and null/undefined sharing the inactive one and active != inactive, multi-word caption join, no-`document`, key per input).
- `.../RequestAndPort/UnlockAllPortsPlugin.ts` (new): exported `UNLOCK_ALL_PORTS_BUTTON_TYPE` / `UNLOCK_ALL_PORTS_CAPTION`, class with `type`/`caption`/`title = 'Unlock All Ports'`/`icon = null`/`offlineArt = null`/`command = 'unlock-all-ports'`; `create` builds the interactive face, appends it, keeps `lastKey: string | undefined`, `update(state)` describes `state.game.vehicle?.doorsLocked ?? null`, skips the DOM on an equal key, else sets `lastKey`, `face.setState(display.kind)`, `aria-label` via `unlockAllPortsAccessibleName`, `setFaceValues(face.content, [display.word])`; `destroy` removes the root; no `aria-pressed`, no `aria-live`, never `disabled`.
- `.../View/Buttons/createDeckButtonRegistry.ts`: three imports appended (alphabetical position after `QuantumTravelPlugin`), `for (const entry of REQUEST_ENTRIES) registry.register(new RequestPlugin(entry));` then `registry.register(new UnlockAllPortsPlugin());` after the fuel loop (17 plugins).
- `.../View/Buttons/createDeckButtonRegistry.test.ts`: three type ids appended to `EXPECTED_PLUGIN_TYPES`, order test retitled to `registers the seventeen plugins in registration order with the request and port buttons last`, import of `REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY`, two new metadata tests (request entries loop with `registry.find` + `The production registry has no ${entry.type} plugin.` throw, and the unlock-all-ports literal pin); the existing tests untouched (11 tests in the file).
- `src/Application/Deck/View/deck.css`: the two `button-face-value` value-colour rules inserted immediately after the existing `[data-state="active"]`/`[data-state="inactive"]` rules (`color: var(--operator-active-color)` / `color: var(--operator-inactive-color)`); nothing else changed (8 added lines).
- `test/functional/picker-harness.spec.ts`: `OPTION_COUNT` 22 -> 25, three literal rows appended to `PRODUCTION_OPTIONS` after the fuel spread.
- `test/functional/story-8-acceptance.spec.ts`: `HARNESS_OPTION_COUNT` 25, `SHARED_OPTION_COUNT` 18, three rows appended to `PRODUCTION_OPTIONS`, new `SHARED_LAYOUT_TYPES` (14 types: quantum-travel, gear-toggle, decouple-toggle, `...OPERATOR_MODE_BUTTON_TYPES`, h2-fuel, qt-fuel), registry-list message `fourteen` -> `seventeen`, shared-layout assertion now compares `SHARED_LAYOUT` with `[...SHARED_LAYOUT_TYPES, ...new Array(SLOT_COUNT - SHARED_LAYOUT_TYPES.length).fill(null)]` and message `the shared layout assigns the fourteen shared-deck buttons in registry order`.
- `test/functional/story-7-acceptance.spec.ts`: `SHARED_TAB_CAPTIONS` is now `INTERACTIVE_PLUGINS.filter((plugin) => SHARED_LAYOUT.includes(plugin.type)).map((plugin) => plugin.caption)` (declaration position unchanged, no `expectedTabStops()` call at module scope, so no TDZ).

### Deviations

- Task text test counts were off by one: `createDeckButtonRegistry.test.ts` has **11** tests (9 existing + 2 new, not 10) and the four-file targeted run is **29/29** (3 + 11 + 9 + 6, not 28/28). The prescribed test list is implemented exactly; only the arithmetic in the Verification text was stale.
- `CommandWord` is imported as a default type import (`import type CommandWord from '../../../../../Core/Actions/CommandWord.js'`), like `OperatorModePlugin`; `CommandWord.ts` exports it only as default (`export type { CommandWord as default }`), so the named `type CommandWord` form written in the Task text does not exist.
- The `aria-label` attribute name lives in a module-private `ARIA_LABEL_ATTRIBUTE = 'aria-label'` constant in both plugins instead of an inline string literal, matching the sibling plugins (`DecoupleTogglePlugin`, `OperatorModePlugin`); no observable difference.
- Mutation check 3: changing a catalog caption (`DOCKING` -> `DOCK`) fails `requestAndPortCatalog.test` (1 of 9) only - the registry metadata test compares plugin fields against the same catalog entries and stays green (20 tests total across the two files: 19 pass, 1 fail). A catalog title change (`Request Docking` -> `Request Dock`) additionally fails the picker option-list test in `picker-harness.spec.ts` (catalog 8/9, 1 failed; Playwright: 1 failed - `opens the assignment dialog for slot 0 and lists the registry plugins in order with Empty last`). Recorded rather than pinning a duplicate literal in the registry test (the task forbids broadening the test list).
- Mutation check 4: 4 of 6 display tests fail (the false/null/undefined row, the frozen-singleton test, the accessible-name false case and the key loop); the 2 that still pass are the `true` row and the no-`document` test, which reads `describeUnlockAllPorts(true)` only - the `false` pin is not vacuous.
- Mutation check 1: 2 registry tests fail (the 17-order test and the unlock-all-ports metadata test, the latter on the `The production registry has no unlock-all-ports plugin.` throw) and 3 Playwright tests fail (the picker-harness option-list test and the story-8 shared-deck 18-option test at both viewports).

### Verification (measured on the working tree)

- `npm run typecheck` -> exit 0 (Core import gate + `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.view-tests.json --noEmit`, `tsconfig.functional.json`).
- `npm test` -> exit 0, **527 tests, 527 pass, 0 fail, 0 skipped** (before on the clean tree `ab3c810`: 510/510; +17: `requestAndPortCatalog` +9, `unlockAllPortsDisplay` +6, `createDeckButtonRegistry` +2; `DeckCommands` stays at 3).
- Targeted `node --test` on the four built test files after `npm run build:view` -> exit 0, **29 tests, 29 pass** (`DeckCommands` 3, `createDeckButtonRegistry` 11, `requestAndPortCatalog` 9, `unlockAllPortsDisplay` 6).
- `npm run build` -> exit 0; `npm run build:harness` -> exit 0. Sizes: `dist/site/deck.js` 34361 -> **35621 B** (+1260), `dist/site/deck.css` 22448 -> **22660 B** (+212), `build/harness/deck-view-harness.js` 33958 -> **35218 B** (+1260), `build/harness/live-state-harness.js` 9002 B (unchanged).
- Bundle content: `dist/site/deck.js` carries `landing-request`, `docking-request`, `unlock-all-ports`, `LANDING`, `DOCKING`, `UNLOCK PORTS`, `ACTIVE`, `INACTIVE`, `aria-label` and no game action name; `build/Core/Actions/DeckCommands.js` carries `v_atc_request`, `v_toggle_docking_request`, `v_unlock_all_ports`; `dist/site/deck.css` carries both new rules (`button[data-state="active"] button-face-value` / `button[data-state="inactive"] button-face-value`, `color: var(--operator-active-color)` / `color: var(--operator-inactive-color)`), still carries `--operator-active-color: var(--state-nominal-color)`, `--operator-inactive-color: var(--state-idle-color)` and `--button-accent: #4db8ff`, and `git diff` of `deck.css` is exactly the 8 added lines (2 rules + 2 blank separators).
- `npx playwright test picker-harness.spec.ts story-8-acceptance.spec.ts story-7-acceptance.spec.ts` -> **69 passed** (both viewports; 25 harness options, 18 on 8435, the Story 7 Tab walk 11 stops, the picker fit at 4 rows / 5 rows inside the dialog without scroll).
- `npm run test:functional` -> exit 0, **496 passed / 0 skipped** (2.9 min), run before the mutation checks and again after the reverts; same total as before the task (the picker counts were re-pinned, no functional test added - the new specs belong to Task 59).
- Mutation checks (each applied alone, affected bundle rebuilt, then reverted; `git diff --stat` and the bundle sizes after the reverts equal the values above):
  1. Remove `registry.register(new UnlockAllPortsPlugin());` -> `createDeckButtonRegistry.test` 9/11 (2 failed: 17-order test, unlock metadata throw); rebuilt site + harness: `picker-harness.spec.ts` option-list test and `story-8-acceptance.spec.ts` shared-deck test (both viewports) failed (3 failed).
  2. Swap `v_toggle_docking_request` and `v_unlock_all_ports` in `DeckCommands.ts` -> `DeckCommands.test` 2/3 (pinned array failed).
  3. `DOCKING` -> `DOCK` in `requestAndPortCatalog.ts` -> `requestAndPortCatalog.test` 8/9 (entries table failed), `createDeckButtonRegistry.test` green; `Request Docking` -> `Request Dock` -> catalog 8/9 and the `picker-harness.spec.ts` option-list test failed (see Deviations).
  4. `describeUnlockAllPorts` returns active for `true` or `false` -> `unlockAllPortsDisplay.test` 2/6 (4 failed, see Deviations).
  5. `face.root.setAttribute('data-state', 'inactive')` in `RequestPlugin.create` -> no Task 58 unit failure (29/29 still pass; the DOM plugins have no Node test). Visual consequence: the trigger roots would take the slate inactive ring `rgb(159, 176, 194)` instead of the cyan `#4db8ff` base ring, caption unchanged. Covered by Task 59 (harness test asserts the absence of `data-state` on the trigger roots).
  6. Drop `setFaceValues(face.content, [display.word])` in `UnlockAllPortsPlugin.update` -> no Task 58 unit failure (26/26 pass for the three non-DOM test files). The display-level guard is `unlockAllPortsDisplay.test` (word and accessible name); the DOM assertions are Task 59 harness tests 3, 4 and 7.
  7. Remove the active `button-face-value` colour rule -> no Task 58 test computes the value colour on the unlock tile; rebuilt `dist/site/deck.css` 22556 B without the rule and the rule present in the task's built artifact (22660 B, checked above). Covered by Task 59 (harness tests 4/6, acceptance test 6).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree on `ab3c810` - modified `src/Core/Actions/DeckCommands.ts`, `src/Core/Actions/DeckCommands.test.ts`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`, `src/Application/Deck/View/deck.css`, `test/functional/picker-harness.spec.ts`, `test/functional/story-8-acceptance.spec.ts`, `test/functional/story-7-acceptance.spec.ts`, `docs/StarControl/MobileDeck/MobileDeck.feature.md`, `.agent/MEMORY.md`, this Task document; new `src/Application/Deck/View/Buttons/RequestAndPort/` (`requestAndPortCatalog.ts`, `requestAndPortCatalog.test.ts`, `RequestPlugin.ts`, `unlockAllPortsDisplay.ts`, `unlockAllPortsDisplay.test.ts`, `UnlockAllPortsPlugin.ts`). `git diff --stat` shows exactly the 11 modified files; no Task 59 file, no config, no `package.json`/lockfile touched.
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.view-tests.json --noEmit`, `tsconfig.functional.json`).
  - `npm test` -> exit 0, **527 tests, 527 pass, 0 fail, 0 skipped** (HEAD registry test has 9 tests, now 11 = +2; new `requestAndPortCatalog.test` 9, `unlockAllPortsDisplay.test` 6; `DeckCommands.test` 3). Targeted `node --test` on the four built files -> exit 0, **29/29** (3 + 11 + 9 + 6).
  - `npm run build` -> exit 0; `npm run build:harness` -> exit 0. Measured sizes: `dist/site/deck.js` **35621 B**, `dist/site/deck.css` **22660 B**, `build/harness/deck-view-harness.js` **35218 B**, `build/harness/live-state-harness.js` **9002 B** - all as recorded.
  - Bundle content: `dist/site/deck.js` contains `landing-request`, `docking-request`, `unlock-all-ports`, `LANDING`, `DOCKING`, `UNLOCK PORTS`, `ACTIVE`, `INACTIVE`, `aria-label` and none of `v_atc_request`/`v_toggle_docking_request`/`v_unlock_all_ports`; `build/Core/Actions/DeckCommands.js` contains all three game action names; `dist/site/deck.css` contains both new `button[data-state="active"|"inactive"] button-face-value` rules plus `--operator-active-color: var(--state-nominal-color)`, `--operator-inactive-color: var(--state-idle-color)`, `--button-accent: #4db8ff`; `git diff --numstat src/Application/Deck/View/deck.css` = `8 0`.
  - `npx playwright test picker-harness.spec.ts story-8-acceptance.spec.ts story-7-acceptance.spec.ts` -> **69 passed** (both viewports).
  - `npm run test:functional` -> exit 0, **496 passed / 0 skipped** (2.9 min).
  - Residue: `build/playwright-layouts` absent; `git status` after all runs shows only the expected Task 58 files. The root `starcontrol-layout.json` is gitignored and dated 20:58 (before my runs at 21:33-21:39), i.e. the pre-existing manual-session file noted in MEMORY, not produced by this task.

### Architecture
- Compliant. `DeckCommands.ts` stays a Core data table (no import, three entries appended, `CommandCatalog`/`CommandWord`/`GameActionName` untouched); every new module lives in `Application/Deck/View/Buttons/RequestAndPort/` next to the sibling plugin folders, imports only `Core` types (`ButtonTypeId`, `CommandWord`, `OnlineDeckState`) and its own sibling view modules, and never reaches into `Infrastructure` (Core import gate passes). No `Task` classes are introduced, so the single-owner rule is untouched. Each of the four source files has exactly one default export (catalog lookup, `RequestPlugin`, display module, `UnlockAllPortsPlugin`) plus named exports alongside, matching `Fuel/` and `OperatorMode/`; tests are colocated. Dependency inversion holds: the view consumes the `ButtonPlugin` interface and the registry is composed in `createDeckButtonRegistry()` and wired at the existing composition root; no wiring was added elsewhere. `RequestPlugin` is catalog-driven over `REQUEST_ENTRIES` (same shape as `FuelPlugin`), `UnlockAllPortsPlugin` uses the pure `unlockAllPortsDisplay` module (same shape as `DecoupleTogglePlugin` + `decoupleDisplay`), `requestAndPortEntryFor` mirrors `fuelEntryFor`/`operatorModeEntryFor`. Contracts match `RequestAndPortButtons.architecture.md` v1: command word = button type id; trigger tiles caption-only with `aria-label` = caption, no `data-state`, `icon`/`offlineArt` null; unlock tile `data-state="active"|"inactive"`, `aria-label` `UNLOCK PORTS ACTIVE`/`UNLOCK PORTS INACTIVE`, value word `ACTIVE`/`INACTIVE`, `lastKey` DOM skip, never `disabled`, no `aria-pressed`/`aria-live`/`inert`; registry 17 in the prescribed order; `deck.css` gets exactly the two value-colour rules and nothing else; no comment in any new or changed source/test file; no `test.skip`/`.only`/`test.todo`.
- Deviations recorded by the Developer re-verified: `createDeckButtonRegistry.test.ts` has 11 tests (9 at `ab3c810` + 2 new) and the four-file run is 29/29 (the Task text's 10 and 28/28 are stale arithmetic); `CommandWord.ts` exports only `export type { CommandWord as default }`, so the default type import is the only compiling form; `ARIA_LABEL_ATTRIBUTE` mirrors `DecoupleTogglePlugin`/`OperatorModePlugin`; mutation 3's registry-test-green outcome follows from `RequestPlugin` reading the same catalog entries (the catalog test is the literal pin); mutations 5-7 are DOM/CSS-only and per the architecture's test strategy belong to Task 59.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Clean code (DRY) | `src/Application/Deck/View/Buttons/RequestAndPort/UnlockAllPortsPlugin.ts:10-18` vs `requestAndPortCatalog.ts:29-33` | `UNLOCK PORTS`, `Unlock All Ports` and `unlock-all-ports` exist twice (plugin constants/literals and `UNLOCK_ALL_PORTS_ENTRY`), while the architecture says `type`/`caption`/`title` come from `UNLOCK_ALL_PORTS_ENTRY`; the Task text prescribed the constant form, so this is an architecture-wording vs instruction mismatch. No behavioural risk - both copies are pinned (catalog test + registry unlock metadata test). | At the next touch, derive the plugin fields from `UNLOCK_ALL_PORTS_ENTRY` (constructing the plugin from the entry like `RequestPlugin`/`FuelPlugin`) or align the architecture wording; do not change it in this task. |
| 2 | Nit | Clean code (constants) | `src/Application/Deck/View/Buttons/RequestAndPort/UnlockAllPortsPlugin.ts:18-19` | `command = 'unlock-all-ports'` and `title = 'Unlock All Ports'` are literals next to `type = UNLOCK_ALL_PORTS_BUTTON_TYPE` / `caption = UNLOCK_ALL_PORTS_CAPTION`. | Use `UNLOCK_ALL_PORTS_BUTTON_TYPE` for `command` if the constants stay. |
| 3 | Minor | Documentation | this Task document, `## Verification` line 237 (`10 tests`, `28/28`) | The verification text still states the stale counts the Developer disclosed in `### Deviations`; measured reality is 11 registry tests and 29/29. | Refresh the Verification text at the next docs touch; no code change. |
| 4 | Nit | Tests and verification | `RequestAndPort/RequestPlugin.ts`, `UnlockAllPortsPlugin.ts` | The DOM behaviour of both plugins (trigger `aria-label`, absence of `data-state`, unlock `setFaceValues`, `aria-label`, `lastKey` DOM skip) has no Task 58 unit test, so mutations 5-7 are uncaught here (prescribed by the architecture test strategy, which puts DOM assertions in Task 59). | Keep as an explicit Task 59 follow-up: the harness/acceptance specs must assert the trigger root has no `data-state`, the value word and the accessible name. |

### Risks
- The three new tiles' rendered behaviour is exercised only from Task 59 onwards; this task proves commands, catalog, display logic, registry metadata, picker counts and bundle content. Likelihood of a gap defect: low (the plugins reuse `createButtonFace`/`setFaceValues` identically to `DecoupleTogglePlugin`, and the CSS rules reuse the existing state selectors). Mitigation: land Task 59 before Story 10 is considered complete.
- No security, performance or dependency risk added: no new dependency, no network or storage path, no user-controlled input in the new view code (constant captions/titles written through `textContent` and `setAttribute`), and the game action names stay in the server build.

### Recommended actions
- Commit the task as reviewed (released); carry Findings 1, 2 and 4 to Task 59 or the next touch of the files, Finding 3 to the next docs touch.
- Ensure Task 59 asserts the DOM behaviour the unit suite cannot reach (trigger roots without `data-state`, unlock `ACTIVE`/`INACTIVE` value word, `UNLOCK PORTS ACTIVE`/`INACTIVE` accessible name, value colours).

### Open questions
- None blocking the verdict. Gemini was not consulted: no architecture question or unclear severity arose (the story design was released at Gates 1 and 2).
