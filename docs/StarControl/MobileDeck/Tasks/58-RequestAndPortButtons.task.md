# Task 58 - Request and port button plugins, commands and picker pins

Contract version: v1

## Dependencies

Task 57 (`doorsLocked: boolean | null` on `VehicleGameState`). `UnlockAllPortsPlugin` reads `state.game.vehicle?.doorsLocked`; the task does not typecheck until Task 57 is in place.

## Size

M

## Progress

- [ ] Not started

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

- [ ] `DeckCommands.ts` carries the 14 entries with the three new command words and game action names, and `DeckCommands.test.ts` pins them.
- [ ] `View/Buttons/RequestAndPort/` holds `requestAndPortCatalog.ts`, `RequestPlugin.ts`, `unlockAllPortsDisplay.ts`, `UnlockAllPortsPlugin.ts` and the two colocated unit tests, following the contracts above.
- [ ] The production registry lists 17 plugins in order ending `landing-request`, `docking-request`, `unlock-all-ports`, and the registry test pins the order and metadata.
- [ ] `deck.css` carries exactly the two new `button-face-value` value-colour rules and nothing else changed.
- [ ] `picker-harness.spec.ts` (25 options), `story-8-acceptance.spec.ts` (25 harness options, 18 shared options), and `story-7-acceptance.spec.ts` (11 shared Tab captions) are updated with the three new option rows, the 14-type shared-layout assertion and the `SHARED_LAYOUT`-derived caption list.
- [ ] `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, the three targeted specs and the full `npm run test:functional` pass with the measured totals, 0 skipped, and the mutation checks recorded.
