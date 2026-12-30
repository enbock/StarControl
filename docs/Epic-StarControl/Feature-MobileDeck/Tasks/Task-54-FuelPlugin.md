# Task 54 — Fuel catalog, H2/QT fuel plugins, tile styles, registry entries and picker list pins

## Dependencies

Task 52, Task 53

## Size

M

## Progress

- [ ] Not started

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
