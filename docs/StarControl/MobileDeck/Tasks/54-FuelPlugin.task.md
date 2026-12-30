# Task 54 — Fuel catalog, H2/QT fuel plugins, tile styles, registry entries and picker list pins

## Dependencies

Task 52, Task 53

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Implement the H2 Fuel and QT Fuel buttons: the fuel catalog, one `FuelPlugin` class registered twice, the display-only tile with the conic-gradient E-F arc and its CSS, the fuel constants and reader in the support module, the fuel snapshot options, the registry entries and the two picker list pins (counts and option lists) in the existing picker specs, plus a deterministic harness spec.

## Files to create / change

- `src/Application/Deck/View/Buttons/Fuel/fuelCatalog.ts` and `fuelCatalog.test.ts` (new)
- `src/Application/Deck/View/Buttons/Fuel/FuelPlugin.ts` (new)
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`
- `src/Application/Deck/View/deck.css`
- `test/functional/support/stateSnapshots.ts`
- `test/functional/support/deckViewPage.ts`
- `test/functional/picker-harness.spec.ts`
- `test/functional/story-8-acceptance.spec.ts` (picker lists only; the layout literals and the skip are Task 55)
- `test/functional/fuel-harness.spec.ts` (new)

## Implementation instructions

### Catalog (`View/Buttons/Fuel/fuelCatalog.ts`, pure, view-tests glob)

- `export type FuelKind = 'hydrogen' | 'quantum';`
- `export interface FuelEntry { readonly kind: FuelKind; readonly type: ButtonTypeId; readonly caption: string; readonly title: string; }`
- `export const FUEL_ENTRIES: readonly FuelEntry[]` (frozen entries, hydrogen then quantum): `{ kind: 'hydrogen', type: 'h2-fuel', caption: 'H2 FUEL', title: 'H2 Fuel' }`, `{ kind: 'quantum', type: 'qt-fuel', caption: 'QT FUEL', title: 'QT Fuel' }`.
- `export const FUEL_BUTTON_TYPES: readonly ButtonTypeId[]` (the two type ids in the same order).
- default `fuelEntryFor(kind: FuelKind): FuelEntry` throwing `Unknown fuel kind "<kind>".`.
- `fuelCatalog.test.ts`: two entries in the order hydrogen, quantum; type ids, captions, titles pairwise unique and matching the table; type ids match the kebab-case rule; `FUEL_BUTTON_TYPES` mirrors the entries; `fuelEntryFor` returns each entry and throws for an unknown kind.

### `FuelPlugin` (`View/Buttons/Fuel/FuelPlugin.ts`)

- Implements `ButtonPlugin`; `constructor(entry: FuelEntry)` stores the entry and sets `type`/`caption`/`title` from it, `readonly icon = null`, `readonly command = null`.
- `create(host)`: `face = createButtonFace({ caption, interactive: false })`; the art root `artRoot = createFuelArt()` built once:
  - `<fuel-art>` with `<fuel-dial>` holding `<fuel-arc aria-hidden="true">`, `<fuel-value>` (text set on update), `<fuel-end data-end="empty" aria-hidden="true">E</fuel-end>` and `<fuel-end data-end="full" aria-hidden="true">F</fuel-end>`.
  - the cached no-data node `noDataValue` = one `<button-face-value>` with `FUEL_NO_DATA_TEXT`.
  - `host.append(face.root)`; `let lastKey: string | undefined;`.
- `update(state)`:
  - `value = entry.kind === 'hydrogen' ? state.game.vehicle?.hydrogenFuel ?? null : state.game.vehicle?.quantumFuel ?? null`;
  - `display = describeFuel(value)`; `key = fuelDisplayKey(display)`; if `key === lastKey` return;
  - `lastKey = key`; `face.setState(display.kind === 'reading' ? display.level : 'unavailable')`;
  - reading: `face.root.style.setProperty('--fuel-fill', String(display.fill))`; `text = fuelValueText(display)`; set `valueNode.textContent = text` only when it differs;
  - unavailable: `face.root.style.removeProperty('--fuel-fill')` (no stale inline fill);
  - content: `wanted = display.kind === 'reading' ? artRoot : noDataValue; if (face.content.firstElementChild !== wanted) face.content.replaceChildren(wanted);` (cold-start safe, art or `—` on the first `update`; no flag).
- `destroy()`: `face.root.remove()`. No listeners, no timers, never `disabled`/`inert`; the face root is never recreated.

### Registry (`createDeckButtonRegistry.ts`)

- After the operator mode loop: `for (const entry of FUEL_ENTRIES) registry.register(new FuelPlugin(entry));`.
- `createDeckButtonRegistry.test.ts`: append `'h2-fuel'`, `'qt-fuel'` to `EXPECTED_PLUGIN_TYPES` and retitle the order test to "registers the fourteen plugins in registration order with the two fuel buttons last"; add assertions for both fuel plugins (`type`, `caption`, `title`, `icon === null`, `command === null`).

### `deck.css`

- `:root` palette: add `--state-critical-color: #ff5a52;` beside the `--state-*` tokens (the comment-free block), and the fuel tokens after the operator tokens: `--fuel-low-color: var(--state-caution-deep-color); --fuel-critical-color: var(--state-critical-color); --fuel-track-color: var(--slot-edge); --fuel-arc-thickness: clamp(6px, 1.5vmin, 14px);`. (`--state-caution-deep-color` is the existing token name; the normal cyan is the existing `--button-accent` default `#4db8ff`, no new token.)
- Face state rules after the operator state rules (scoped to the display-only root so the ring follows the level):

```css
deck-button > button-face[data-state="normal"] {
  --fuel-color: var(--button-accent);
}

deck-button > button-face[data-state="low"] {
  --button-accent: var(--fuel-low-color);
  --fuel-color: var(--fuel-low-color);
}

deck-button > button-face[data-state="critical"] {
  --button-accent: var(--fuel-critical-color);
  --fuel-color: var(--fuel-critical-color);
}
```

- Fuel art rules (after the operator mask rules; every tag gets an explicit `display`; the fill gradient is listed before the track gradient; `--fuel-sweep` is declared on `fuel-arc`, not `:root`, so it re-evaluates the `--fuel-fill` written on the root):

```css
fuel-art { position: absolute; inset: 0; display: grid; place-items: center; }
fuel-dial { position: relative; display: grid; place-items: center; block-size: 100%; max-inline-size: 100%; max-block-size: 100%; aspect-ratio: 1; }
fuel-arc {
  grid-area: 1 / 1;
  display: block;
  inline-size: 100%;
  block-size: 100%;
  border-radius: 50%;
  --fuel-sweep: calc(var(--fuel-fill, 0) * 270deg);
  background:
    conic-gradient(from 225deg, var(--fuel-color) 0 var(--fuel-sweep), transparent var(--fuel-sweep)),
    conic-gradient(from 225deg, var(--fuel-track-color) 0 270deg, transparent 270deg);
  mask-image: radial-gradient(closest-side, transparent calc(100% - var(--fuel-arc-thickness)), #000 calc(100% - var(--fuel-arc-thickness)));
}
fuel-value { grid-area: 1 / 1; display: block; color: var(--button-value-color); font-weight: 700; font-size: clamp(0.95rem, 3vmin, 1.6rem); font-variant-numeric: tabular-nums; white-space: nowrap; line-height: 1; }
fuel-end { position: absolute; inset-block-end: 0; display: block; color: var(--button-caption-color); font-weight: 700; font-size: clamp(0.62rem, 1.6vmin, 0.9rem); line-height: 1; }
fuel-end[data-end="empty"] { inset-inline-start: 10%; }
fuel-end[data-end="full"] { inset-inline-end: 10%; }
```

- The 270-degree arc starts at bottom-left (`from 225deg`) and ends at bottom-right; the bottom quadrant is the gap with the `E` and `F` ends. The dial is a `min(content height, content width)` square inside the `position: relative` content box (the Task 35 lesson). Existing rules stay untouched.

### `support/stateSnapshots.ts`

- `OnlineStateSnapshotOptions`: `hydrogenFuel?: number | null;` and new `quantumFuel?: number | null;` (defaults stay `0.9` and `0.5`).
- Build the vehicle with `hydrogenFuel: options.hydrogenFuel === undefined ? DEFAULT_HYDROGEN_FUEL : options.hydrogenFuel` and `quantumFuel: options.quantumFuel === undefined ? QUANTUM_FUEL : options.quantumFuel` so an explicit `null` stays `null` (the existing numeric callers are unaffected; `0` stays `0`).

### `support/deckViewPage.ts` (imports the helpers moved in Task 53)

- Constants: `H2_FUEL_TYPE = 'h2-fuel'`, `QT_FUEL_TYPE = 'qt-fuel'`, `H2_FUEL_CAPTION = 'H2 FUEL'`, `QT_FUEL_CAPTION = 'QT FUEL'`, `FUEL_ART_TAG = 'fuel-art'`, `FUEL_DIAL_TAG = 'fuel-dial'`, `FUEL_ARC_TAG = 'fuel-arc'`, `FUEL_VALUE_TAG = 'fuel-value'`, `FUEL_END_TAG = 'fuel-end'`, `FUEL_END_EMPTY = 'empty'`, `FUEL_END_FULL = 'full'`, and the state names `FUEL_NORMAL_STATE = 'normal'`, `FUEL_LOW_STATE = 'low'`, `FUEL_CRITICAL_STATE = 'critical'`, `FUEL_UNAVAILABLE_STATE = 'unavailable'` (prefixed so they do not clash with the specs' local `UNAVAILABLE_STATE`).
- `export interface FuelTileReport { rootTag: string; state: string | null; caption: string; valueText: string | null; fill: number | null; sweepDegrees: number | null; arcColor: string; accent: string; valueColor: string | null; hasArt: boolean; endCount: number; ends: readonly { end: string | null; text: string | null; ariaHidden: string | null }[]; faceText: string }` and `readFuelTile(slot: Locator): Promise<FuelTileReport>`: reads `data-state`, the caption, the `<fuel-value>` text (or `<button-face-value>` of the unavailable content), `--fuel-fill` on the root (`Number(...)` when non-empty), the parsed sweep from `getComputedStyle(arc).backgroundImage` (split the two layers at `), `; in the first layer take the angle of the second colour stop, e.g. `59.4deg` for fill `0.22`), `--fuel-color` and `--button-accent` (hex, trimmed), the value colour, the art presence, the `<fuel-end>` list and the face `textContent`. Keep the serialized-format strings in the reader, not in the specs.

### Existing picker list pins (green after this task)

- `picker-harness.spec.ts`: `OPTION_COUNT = 22`; import `FUEL_ENTRIES` from the engine catalog and append `...FUEL_ENTRIES.map((entry) => ({ type: entry.type, title: entry.title, icon: null }))` to `PRODUCTION_OPTIONS`; the fit test then covers 22 options (still 3 rows of 8 at 1080 x 490) - verify no scroll and the label fit assertions still pass.
- `story-8-acceptance.spec.ts`: `HARNESS_OPTION_COUNT = 22`, `SHARED_OPTION_COUNT = 15`, append `{ type: 'h2-fuel', title: 'H2 Fuel', icon: null }` and `{ type: 'qt-fuel', title: 'QT Fuel', icon: null }` to `PRODUCTION_OPTIONS` after the operator modes, retitle the harness list test to "the production registry lists the fourteen assignable buttons in order". The shared-layout literal in the 8435 edit-mode test (`expect(SHARED_LAYOUT).toEqual([...PRODUCTION_OPTIONS.map((option) => option.type), null, null, null])`) would now break: change it to `[...PRODUCTION_OPTIONS.slice(0, TWELVE_PRODUCTION_TYPES).map((option) => option.type), null, null, null]` with a local `TWELVE_PRODUCTION_TYPES = 12` and the message "the shared layout assigns the twelve first production buttons in registry order"; Task 55 rewrites it to the fourteen-button form and deletes the transitional constant. Leave `SHARED_EDIT_LABELS` and the file-level Story 9 `test.skip` for Task 55.
- Fit after the count change (Gemini catch): the 22-option harness picker must still fit at 1080 x 490 - three rows of eight, total dialog and surface height inside the viewport (`scrollHeight <= clientHeight`), every option >= 44 px tall, labels not clipped horizontally or wrapped out of their button (`Quantum Navigation` included). Also check the 15-option shared picker on 8435 (two rows of eight) in the story-8 picker test / a 8435 probe. The existing fit assertions stay as they are; if a measurement fails, do not weaken the assertion - report the numbers (a CSS clamp change would be a separate amendment).

### `fuel-harness.spec.ts` (new)

Own `pageErrors` auto fixture, `test.use({ launchOptions: { args: BROWSER_ARGS } })`; `VIEWPORTS` loop for the geometry and contrast test; slot 0 `H2_FUEL_TYPE`, slot 1 `QT_FUEL_TYPE` unless stated; the harness registry already carries the production fuel plugins.

1. **Readings**: snapshot `hydrogenFuel: 0.7, quantumFuel: 0.42` -> slot 0 `data-state="normal"`, caption `H2 FUEL`, value `70%`, `--fuel-fill` 0.7, sweep 189 deg, `--fuel-color` `#4db8ff`, accent `#4db8ff`, art present with two `<fuel-end>` (`E` at `data-end="empty"`, `F` at `data-end="full"`, both `aria-hidden="true"`), root is `<button-face>` and the slot has no `<button>`; slot 1 the same with `42%`, fill 0.42, sweep 113.4 deg. A second identical snapshot writes nothing (see 4).
2. **Threshold table**: drive one tile through the display table with `hydrogenFuel` values and assert `{ state, valueText, fill, sweep, colour }`: `1` -> 100% normal 1 270deg `rgb(77, 184, 255)`; `0.26` -> 26% normal; `0.255` -> 26% normal; `0.25` -> 25% low 0.25 67.5deg `rgb(232, 140, 40)`; `0.11` -> 11% low; `0.105` -> 11% low; `0.10` -> 10% critical 0.1 27deg `rgb(255, 90, 82)`; `0.006` -> 1% critical; `0.004` -> 0% critical 0 0deg (the first layer's sweep is `0deg`, no sliver); `0` -> 0% critical. Ring accent follows the level (`#4db8ff`, `#e88c28`, `#ff5a52`). Name the two hydrogen layers apart in the test titles: `hydrogenFuel: 0` is the mapper's "absent `hydrogen_fuel` in a present `instruments` message" case (`0%` critical), while `hydrogenFuel: null` is the no-vehicle / non-finite case (`—`, test 3/4) - the plugin cannot tell them apart and must not.
3. **Unavailable**: `quantumFuel: null, hydrogenFuel: 0.9` -> slot 1 state `unavailable`, content one `<button-face-value>` `—` (em dash), no `fuel-art`, computed `--fuel-fill` empty and `root.style.getPropertyValue('--fuel-fill') === ''` (no stale inline fill), accent `#2c3947`, value colour `rgb(125, 139, 153)`; slot 0 still `90%` normal. Then `withVehicle: false` -> both `—`; then `hydrogenFuel: null, quantumFuel: 0.5` -> slot 0 `—`, slot 1 `50%` normal. Cold start on a fresh harness page/context with `withVehicle: false` -> `—` on both (placeholder rendered on the first `update`), then a reading snapshot -> art rendered; a further cold start with a reading -> art on the first `update`.
4. **DOM skip**: slot `data-state` barrier as in the other harness specs; observers on the root (`attributes: true`) and the content (`childList`/`characterData`/`subtree`); identical snapshot -> 0 root and 0 content records; `0.701` -> `0.704` (same key `normal:70`) -> 0 and 0; `0.70` -> `0.72` -> the same `<fuel-art>` element handle is still connected and is still `content.firstElementChild` (no `replaceChildren` teardown), the `<fuel-value>` text becomes `72%`, sweep becomes `72% * 270 = 194.4deg`, root records only `data-state` and `style`; `0.30` -> `0.25` -> state `low`, value `25%`, sweep 67.5deg; reading -> unavailable -> content swap (`fuel-art` <-> `button-face-value`) and `--fuel-fill` removed; pin the measured root/content record counts.
5. **Tap and focus**: with `mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }))` (or `recordActionRequests`), click and tap both fuel tiles -> zero `/action` requests after the negative settle, no `<deck-action-warning>`; `Tab` from Settings never focuses a fuel slot (`expectTabNeverFocusesSlots`); the slot contains no `button` and the face is not focusable at the end.
6. **Fit, geometry and contrast at both viewports**: for `hydrogenFuel` 1 / 0.7 / 0.25 / 0.10 / 0 / null: caption one line inside the face; dial a non-zero square inside the content box; arc box equals the dial box; `<fuel-value>` inside the dial box shrunk by `--fuel-arc-thickness` (the ring hole) for the widest `100%`; both `<fuel-end>` boxes inside the dial; content without scroll overflow; the glyph box does not change between states. Contrast via `contrastOnTile(rgbStringOf(...), surface)`: arc colour >= 3:1 for normal/low/critical (7.35/6.27/5.22), value `#e8eef5` >= 4.5:1 (13.73), caption >= 4.5:1 (7.23), unavailable value `#7d8b99` >= 4.5:1 (4.60); ratio in each message.
7. **Offline banner and reconnect**: offline snapshot with slot 0/1 fuel -> `<deck-offline-banner>` with caption `H2 FUEL` + word `OFFLINE` (text `H2 FUEL OFFLINE`) and `QT FUEL OFFLINE`, no `deck-button`/`button-face`; back online -> fresh face with the current values and state.

## Constraints

- No server, config, layout, router or picker component change; the picker picks the two entries up from the registry. No `SHARED_LAYOUT` change and no Story 9 skip removal in this task (Task 55).
- No comments; no new dependency; the view-tests glob still covers `View/Buttons/**` only.
- Do not hardcode the serialized gradient string in the spec body: keep the parsing in `readFuelTile`.

## Verification

- `npm run typecheck`, `npm test` (catalog, registry, fuel display tests), `npm run build` (`dist/site/deck.js` carries `h2-fuel`/`qt-fuel`, `H2 FUEL`/`QT FUEL`; `dist/site/deck.css` carries `--state-critical-color`, `--fuel-sweep` and the conic-gradient rules) and `npm run build:harness` green.
- `npm run test:functional` green with the new `fuel-harness.spec.ts` and the updated `picker-harness`/`story-8-acceptance` counts (the Story 9 skip still present); the picker fit tests pass with 22 options at both viewports.
- Mutation checks: filling the arc from the raw value (`--fuel-fill` from a number not the percent) fails test 2's `0.004` row; removing `--fuel-sweep` from `fuel-arc` (moving it to `:root`) fails the sweep assertions; keeping `--fuel-fill` on `unavailable` fails test 3; listing the track gradient before the fill gradient fails the sweep parse; dropping the `firstElementChild` comparison (always replacing) fails test 4's zero-record assertion; dropping the key skip fails test 4's identical-snapshot assertion.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `9d967bf` (Task 53), not committed. The catalog, `FuelPlugin`, registry entries, CSS, snapshot options, fuel reader/constants and the new harness spec follow the task instructions; no server, config, layout, router, picker component, `SHARED_LAYOUT` or Story 9 skip change, no new dependency, no comment.

### Files

- `src/Application/Deck/View/Buttons/Fuel/fuelCatalog.ts` (new): `FuelKind`, `FuelEntry`, frozen `FUEL_ENTRIES` (hydrogen `h2-fuel`/`H2 FUEL`/`H2 Fuel`, quantum `qt-fuel`/`QT FUEL`/`QT Fuel`), frozen `FUEL_BUTTON_TYPES`, default `fuelEntryFor(kind)` throwing `Unknown fuel kind "<kind>".`; built from a tuple source table like `operatorModeCatalog.ts`.
- `src/Application/Deck/View/Buttons/Fuel/fuelCatalog.test.ts` (new, 9 tests): order hydrogen then quantum, the two-entry table, pairwise unique types/captions/titles, `isButtonTypeId` on both types, `FUEL_BUTTON_TYPES` mirrors the entries, `fuelEntryFor` per kind, the unknown-kind throw message, frozen entries and list, DOM-less entry build.
- `src/Application/Deck/View/Buttons/Fuel/FuelPlugin.ts` (new): one `ButtonPlugin` class; `constructor(entry)` sets `type`/`caption`/`title`, `readonly icon = null`, `readonly command = null`; `create(host)` builds the display-only `createButtonFace({ caption, interactive: false })`, the art root `<fuel-art><fuel-dial><fuel-arc aria-hidden> + <fuel-value> + <fuel-end data-end="empty" aria-hidden>E</fuel-end> + <fuel-end data-end="full" aria-hidden>F</fuel-end></fuel-dial></fuel-art>` once and the cached `<button-face-value>—</button-face-value>`; `update` reads `vehicle?.hydrogenFuel` or `vehicle?.quantumFuel` (`?? null`), skips on an equal `fuelDisplayKey`, sets the face state to the level or `unavailable`, sets `--fuel-fill` to `String(display.fill)` and `<fuel-value>` only when the text differs, removes `--fuel-fill` on `unavailable`, and swaps content only when `content.firstElementChild` differs from `artRoot` / `noDataValue`; `destroy()` removes the face root. No listeners, no timers, no `disabled`/`inert`.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`: registers `new FuelPlugin(entry)` for `FUEL_ENTRIES` after the operator modes (14 plugins).
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`: `EXPECTED_PLUGIN_TYPES` gains `'h2-fuel'`, `'qt-fuel'`; order test retitled `registers the fourteen plugins in registration order with the two fuel buttons last`; new test over `FUEL_ENTRIES` asserting `type`, `caption`, `title`, `icon === null` and `command === null`.
- `src/Application/Deck/View/deck.css`: `--state-critical-color: #ff5a52` after `--state-caution-deep-color`; `--fuel-low-color`, `--fuel-critical-color`, `--fuel-track-color`, `--fuel-arc-thickness` after the operator tokens; the three `deck-button > button-face[data-state="normal|low|critical"]` rules after the operator state rules; the `fuel-art`/`fuel-dial`/`fuel-arc`/`fuel-value`/`fuel-end` rules verbatim after the operator mask rules. Existing rules untouched.
- `test/functional/support/stateSnapshots.ts`: `hydrogenFuel?: number | null`, new `quantumFuel?: number | null` (defaults 0.9 / 0.5 kept via `=== undefined` checks so an explicit `null` stays `null` and `0` stays `0`); `QUANTUM_FUEL` renamed `DEFAULT_QUANTUM_FUEL`.
- `test/functional/support/deckViewPage.ts`: fuel constants (`H2_FUEL_TYPE`, `QT_FUEL_TYPE`, `H2_FUEL_CAPTION`, `QT_FUEL_CAPTION`, `FUEL_ART_TAG`, `FUEL_DIAL_TAG`, `FUEL_ARC_TAG`, `FUEL_VALUE_TAG`, `FUEL_END_TAG`, `FUEL_END_EMPTY`, `FUEL_END_FULL`, `FUEL_NORMAL_STATE`, `FUEL_LOW_STATE`, `FUEL_CRITICAL_STATE`, `FUEL_UNAVAILABLE_STATE`), `FuelTileReport` and `readFuelTile(slot)`; the conic-gradient parsing stays in the reader (split the two layers at `), `, top-level comma split, second colour stop's last `deg` angle; null without an arc).
- `test/functional/picker-harness.spec.ts`: `OPTION_COUNT = 22`, imports `FUEL_ENTRIES` and appends its mapped `{ type, title, icon: null }` entries to `PRODUCTION_OPTIONS`.
- `test/functional/story-8-acceptance.spec.ts`: `HARNESS_OPTION_COUNT = 22`, `SHARED_OPTION_COUNT = 15`, the two fuel entries appended to `PRODUCTION_OPTIONS` (types from `H2_FUEL_TYPE`/`QT_FUEL_TYPE`), registry list message `the production registry lists the fourteen assignable buttons in order`, transitional `TWELVE_PRODUCTION_TYPES = 12` with the `SHARED_LAYOUT` expectation `[...PRODUCTION_OPTIONS.slice(0, TWELVE_PRODUCTION_TYPES).map(type), null, null, null]` and message `the shared layout assigns the twelve first production buttons in registry order`. `SHARED_EDIT_LABELS` and the file-level Story 9 `test.skip` untouched (Task 55).
- `test/functional/fuel-harness.spec.ts` (new, 9 tests): own `pageErrors` fixture, `BROWSER_ARGS`, slots 0/1 = `h2-fuel`/`qt-fuel`; readings (70% / 42%, fills 0.7 / 0.42, sweeps 189 / 113.4 deg, `#4db8ff`, ends `E`/`F` aria-hidden, `<button-face>` root, no `<button>`, face text `H2 FUEL 70%EF`); the 10-row hydrogen threshold table (`hydrogenFuel 0` named the absent `hydrogen_fuel` layer at 0% critical; fill, sweep to 3 decimals, arc `rgb(...)`, ring accent); `quantumFuel: null`, `withVehicle: false`, `hydrogenFuel: null` (named the no-vehicle/non-finite layer) with `fill` null and `root.style.getPropertyValue('--fuel-fill') === ''` after leaving a reading; cold start on fresh pages (`withVehicle: false` -> `—`, then art; a further cold start with a reading -> art on the first update); DOM skip (`0`/`0` identical and `0.701`/`0.704`, `0.70 -> 0.72` = 2 root records `['data-state', 'style']` + 1 content record with the same `<fuel-art>` handle still connected and first child, `0.30 -> 0.25`, reading -> unavailable = 2 root + 1 content record and fill removed); click and tap with zero `/action`, no warning, `expectTabNeverFocusesSlots`, faces not focusable; fit/geometry/contrast per viewport for 1 / 0.7 / 0.25 / 0.10 / 0 / null; offline `H2 FUEL OFFLINE` / `QT FUEL OFFLINE` banners and reconnect with `25%` low and `8%` critical.

### Notes and deviations

- Geometry probe: `--fuel-arc-thickness` as an unregistered custom property computes to the token text `clamp(6px,1.5vmin,14px)`, not px; the spec-local `readFuelFit` reads the ring thickness from the computed arc `mask-image` (`calc(100% - 7.35px)` at 1080 x 490). `readFuelFit` is local to `fuel-harness.spec.ts` because `FuelTileReport` (as specified) carries no boxes, like `readOperatorFit` in `operator-mode-harness.spec.ts`.
- `FuelTileReport.faceText` is the raw `textContent`, so a reading reads `H2 FUEL 70%EF` (the aria-hidden `E`/`F` are part of the DOM text, not of the accessible text) and an unavailable tile `H2 FUEL —`.
- Mutation-check observation: the raw-value `--fuel-fill` mutation fails the table at the `0.006` row (the first row whose key changed while raw differs from percent; `0.255`/`0.105` share the previous key and skip), earlier than the task's `0.004` row.
- Task 55 hand-over: `TWELVE_PRODUCTION_TYPES` in `story-8-acceptance.spec.ts` is transitional and must be deleted with the fourteen-button `SHARED_LAYOUT` expectation; `SHARED_EDIT_LABELS` and the Story 9 skip still pin the 12-button shared layout.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 438/438 (428 before + 9 `fuelCatalog.test.ts` + 1 registry test).
- `npm run build` -> exit 0; `dist/site/deck.js` 30453 B (carries `h2-fuel`, `qt-fuel`, `H2 FUEL`, `QT FUEL`, `fuel-art`, `fuel-dial`, `fuel-arc`, `fuel-value`, `fuel-end`), `dist/site/deck.css` 14828 B (carries `--state-critical-color`, `--fuel-sweep`, `conic-gradient`, `--fuel-arc-thickness`). `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B.
- `npm run test:functional` -> exit 0; 295 passed / 1 skipped (286 before + 9 `fuel-harness.spec.ts`; the Story 9 skip still present), 1.4 min.
- Picker fit probes (temporary spec removed): shared 15 options at 1080 x 490 -> 2 rows `[8, 7]`, dialog 995.6 x 178.8 inside the viewport, surface scroll 177/177, horizontal 994/994, option height 47.19 px, every label inside its button, no overflow; harness 22 options at 1080 x 490 -> 3 rows `[8, 8, 6]`, dialog 995.6 x 229.2, scroll 227/227, min option height 44 px; at 2700 x 1224 shared 15 -> 3 rows of 5, harness 22 -> 5 rows `[5, 5, 5, 5, 2]`, dialog height 397.9, no scroll.
- Mutation checks (each applied alone, rebuilt with the affected bundle, `npx playwright test fuel-harness.spec.ts`, reverted):
  1. `--fuel-fill` from the raw value -> level-table test fails at `hydrogenFuel 0.006` (`fill` 0.006 vs 0.01).
  2. `--fuel-sweep` moved from `fuel-arc` to `:root` -> sweep assertions fail (189 vs 0, 270 vs 0, 135 vs 0, ...), 6 tests failed.
  3. no `removeProperty` on `unavailable` -> `quantumFuel: null` test fails (`fill` 0.9 instead of null) and the DOM-skip test fails (1 root record instead of 2 at the swap), 2 failed.
  4. track gradient listed before the fill gradient -> sweep parse reads 270deg for every fill; 6 tests failed.
  5. `firstElementChild` comparison dropped (always `replaceChildren`) -> DOM-skip test fails at `0.72` (content records 2 vs 1).
  6. key skip dropped -> DOM-skip test fails on the identical snapshot (1 root record, expected 0).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `9d967bf` (Task 53) — `src/Application/Deck/View/Buttons/Fuel/fuelCatalog.ts`, `fuelCatalog.test.ts`, `FuelPlugin.ts` (new); `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`, `createDeckButtonRegistry.test.ts`; `src/Application/Deck/View/deck.css`; `test/functional/support/stateSnapshots.ts`, `support/deckViewPage.ts`; `test/functional/picker-harness.spec.ts`, `story-8-acceptance.spec.ts`; `test/functional/fuel-harness.spec.ts` (new). Docs read: this Task document, `MobileDeck.feature.md` (User Story 9, its Technical Design, Task Breakdown), `.agent/MEMORY.md`. No server, config, Core, Infrastructure, router, picker component, `SHARED_LAYOUT`, `package.json`/lockfile or tsconfig change. No Gemini consultation: the Story 9 design is already released in two turns and no architecture question or unclear severity arose in this review.
- Verification (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1, reviewer run on the working tree):
  - `npm run typecheck` -> exit 0 (Core import gate + five `tsc` runs).
  - `npm test` -> exit 0; 438/438 passed, 0 failed, 0 skipped.
  - `npx tsc -p tsconfig.view-tests.json` then `node --test "build/Application/Deck/View/Buttons/Fuel/*.test.js" "build/Application/Deck/View/Buttons/createDeckButtonRegistry.test.js"` -> 27/27 passed (10 `fuelDisplay`, 9 `fuelCatalog`, 8 registry, incl. `registers the fourteen plugins in registration order with the two fuel buttons last` and the fuel metadata/icon/command test).
  - `npm run build` -> exit 0; `dist/site/deck.js` 30453 B, `dist/site/deck.css` 14828 B; string check on the artifacts: `deck.js` carries `h2-fuel`, `qt-fuel`, `H2 FUEL`, `QT FUEL`, `fuel-art`, `fuel-dial`, `fuel-arc`, `fuel-value`, `fuel-end`, `--fuel-fill`; `deck.css` carries `--state-critical-color`, `#ff5a52`, `--fuel-sweep`, `conic-gradient`, `--fuel-arc-thickness`, `--fuel-color`.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B.
  - `npm run test:functional` -> exit 0; 295 passed / 1 skipped in 1.4 min (the only skip is the Story 9 file-level `test.skip` in `story-8-acceptance.spec.ts`, left to Task 55 as instructed). `fuel-harness.spec.ts` 9/9 ok at both viewports; `picker-harness.spec.ts` fit tests ok with 22 options at 2700 x 1224 and 1080 x 490; `story-8-acceptance.spec.ts` passed at both viewports including the 14-entry registry list and the 15-option shared picker.
  - `npx playwright test --list` -> 296 tests in 24 files (287 + 9 new fuel tests).
  - `npm audit --omit=dev` -> 0 vulnerabilities.
  - Mutation checks: not re-run by the reviewer (production edits are out of scope for a review); the developer's six checks are consistent with what I see in the assertions — sweep parsed from the real computed `background-image`, fill from the computed `--fuel-fill`, `MutationObserver` record counts, ElementHandle identity for `<fuel-art>`, `getPropertyValue('--fuel-fill') === ''` after `unavailable` — so the key tests are not vacuous by inspection.

### Architecture
- Compliant. The change is pure View layer: `Fuel/fuelDisplay.ts`, `Fuel/fuelCatalog.ts`, `Fuel/FuelPlugin.ts` live in a per-responsibility directory under `src/Application/Deck/View/Buttons/` (DDD naming, same shape as `OperatorMode/`), import only Core types (`ButtonTypeId`, `OnlineDeckState`) and sibling view modules; no Core, Infrastructure or Application-service code is touched, the Core import gate passes, and the registry wiring stays in the existing view composition helper `createDeckButtonRegistry()` (no new wiring site). One `FuelPlugin` class is registered twice from the catalog, `icon: null` and `command: null` keep the tile display-only (`DeckSlotView` attaches no dispatch listener), and the module-private helpers `createFuelArt`/`createEnd`/`createHiddenPart`/`createNoDataValue`/`setValueText` are called only by `FuelPlugin` (one owner, not exported). Each new file has a default export, no comments, no framework, unknown semantic tags (`fuel-art`, `fuel-dial`, `fuel-arc`, `fuel-value`, `fuel-end`) with all layout in `deck.css` (structure separated from layout), `function`/method syntax throughout, and accessible structure (`aria-hidden` arc and `E`/`F` ends, readable percentage). Tests are colocated (`fuelCatalog.test.ts` in the view-tests glob, 9 fast pure tests) and the Playwright spec follows the harness conventions (own `pageErrors` auto fixture, `BROWSER_ARGS`, `VIEWPORTS` loop, shared readers from `support/deckViewPage.ts`, no serialized gradient string in the spec).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / Accessibility | `test/functional/fuel-harness.spec.ts:278-329`; `test/functional/support/deckViewPage.ts:779-905` (`readFuelTile`) | The design requires `<fuel-arc aria-hidden="true">` and the accessible text `H2 FUEL 70%`. The harness spec asserts `aria-hidden="true"` on the two `<fuel-end>` elements and reads the raw `faceText` (`H2 FUEL 70%EF`), but nothing pins `aria-hidden` on `<fuel-arc>` and nothing asserts the accessible text without `E`/`F`. The implementation is correct today (`src/Application/Deck/View/Buttons/Fuel/FuelPlugin.ts:96-117`), so this is a regression gap, not a defect. | In Task 56's acceptance spec assert the face's accessible text (`toHaveAccessibleName` / computed accessible text equals `H2 FUEL 70%`) and `aria-hidden="true"` on `<fuel-arc>` and both `<fuel-end>` elements, so dropping a decorative `aria-hidden` fails a test. |
| 2 | Nit | Clean code / Fail fast | `src/Application/Deck/View/Buttons/Fuel/FuelPlugin.ts:58-61` | `kind === 'hydrogen' ? state.game.vehicle?.hydrogenFuel ?? null : state.game.vehicle?.quantumFuel ?? null` maps every non-hydrogen kind to `quantumFuel`; a third `FuelKind` added to the catalog would silently read the wrong field with no compile or runtime error. (The task instructions specified this ternary; behaviour is correct for the two existing kinds.) | Use a `switch (kind)` with an exhaustive `never` default when the catalog grows, so a new kind fails fast at compile time. |
| 3 | Nit | Tests / Error handling | `test/functional/support/deckViewPage.ts:852-878` (`sweepDegreesOf`) | The sweep parser splits the computed `background-image` on the literal `'), '` and drops the first comma-separated argument (assumed to be `from 225deg`) without validating the gradient shape. A Chromium serialization change would surface as a confusing wrong angle instead of a named error (the current format parses correctly for `from` present and absent). | Check the `conic-gradient(from ` prefix and the two-layer split explicitly and throw a named `Error`, like `parseRgbColor`/`maskImagePath` do. |
| 4 | Nit | Tests / Clean code | `test/functional/fuel-harness.spec.ts:583-584` | `expect(endpoint.requests).toEqual([])` is followed by `expect(endpoint.count()).toBe(0)`; `count()` returns `requests.length` (`deckViewPage.ts:249-251`), so the second assertion adds nothing. | Keep the `requests` assertion only. |
| 5 | Nit | Tests / Hygiene | `test/functional/fuel-harness.spec.ts:829-877` (`readFuelFit`) | A ~50-line local DOM-measuring closure with its own `FuelFitSelectors` sits beside the shared readers in `support/deckViewPage.ts` (documented deviation in the Implementation Notes; mirrors the local `readOperatorFit` in `operator-mode-harness.spec.ts`). | Follow-up hygiene: move both fit readers into `support/deckViewPage.ts` with a selectors argument, like `readOperatorTile(slot, selectors)`. |

### Risks
- Harness picker fit at 1080 x 490 has no height margin: the developer's probe reports 3 rows `[8, 8, 6]`, dialog 229.2 px high, surface scroll 227/227 and a minimum option height of exactly 44 px (the `MIN_OPTION_HEIGHT_PX` floor); the shared 15-option picker has 47.19 px. Any growth in picker padding, gap or font breaks `picker-harness.spec.ts` at the phone viewport (test failure, not a product defect) — reduce likelihood by keeping picker metric changes paired with a re-run of that fit test.
- Real-game telemetry is unverified: the demo cycle and harness snapshots exercise every level, but `hydrogen_fuel`/`quantum_fuel` against the ship HUD stays manual, and a present `instruments` message without `hydrogen_fuel` shows `0%` critical by design — the two hydrogen layers are named apart in the spec titles and messages as released.
- Masked/conic-gradient art (the fuel ring) is invisible in OS forced-colors mode; the percentage stays readable. Recorded follow-up, unchanged from the design.
- `TWELVE_PRODUCTION_TYPES` in `story-8-acceptance.spec.ts` is transitional: if Task 55 forgets to delete it, the shared-layout expectation keeps pinning 12 buttons while `SHARED_LAYOUT` grows to 14 (the Task 55 test `SHARED_LAYOUT` assertion against `[...PRODUCTION_OPTIONS.map(type), null]` would then fail loudly, so the risk of a silent miss is low).
- Contents of `fuel-harness.spec.ts` rely on Chromium's serialized `conic-gradient` and `mask-image` strings (see finding 3); a browser upgrade that changes serialization fails the fit/sweep assertions rather than the product.

### Recommended actions
- Release the task for commit as it is; findings 2-5 are quality follow-ups that do not block.
- Task 55: delete `TWELVE_PRODUCTION_TYPES`, replace the shared-layout expectation with the fourteen-button form, add the two fuel labels to `SHARED_EDIT_LABELS`, and remove the file-level Story 9 `test.skip` (as already handed over in the Implementation Notes).
- Task 56: add the accessible-text and `<fuel-arc>` `aria-hidden` assertions of finding 1 to the Story 9 acceptance spec.
- Optional: record findings 2-5 as follow-ups (next hygiene task) — the declarative `FuelKind` selection, the stricter sweep parser, the redundant `count()` assertion and the shared fit reader.

### Open questions
- None that block a verdict. Not verified by the reviewer: the developer's six mutation checks (re-running them would require editing production code, which a review must not do) and the manual real-game/physical-phone checks that are recorded follow-ups.
