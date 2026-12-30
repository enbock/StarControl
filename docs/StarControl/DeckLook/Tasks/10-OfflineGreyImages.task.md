# Task 10 - Offline grey resting images

## Dependencies

Task 08 (21-slot contract, contract v5) and Task 09 (glass finish, contract v5: the offline tile surface is the glass tile and the contrast helpers `glassTileSurface` / `contrastOnGlass` live in `test/functional/support/contrast.ts`). User change request 2026-12-30 #2: offline grey images - while the game is offline, buttons that have an image keep showing it greyed: the nine operator modes show their mode glyph, GEAR the gear-up glyph (`icon_common_landing_gear.svg`), the H2/QT fuel buttons a static grey arc/dial without a value; buttons without an image (QDRIVE, DECOUPLE) stay as built (caption + OFFLINE band). Story documents already updated: `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.story.md` (new ACs 4-6) and `MobileDeck/Stories/OfflineState/OfflineState.story.md` (AC 1 "keep that image in grey"). Design: `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.architecture.md` and `MobileDeck/Stories/OfflineState/OfflineState.architecture.md` ("Offline resting image" section).

## Size

L

## Progress

- [x] Done (2026-12-30)

## Goal

Let every plugin declare a declarative resting image (`ButtonPlugin.offlineArt`: `{ kind: 'glyph', icon }` or `{ kind: 'fuel-arc' }` or `null`) and let the slot shell render it, greyed, inside the OFFLINE banner between the caption line and the band: operator mode glyphs (their CIG mode icon), the gear-up glyph (`icon_common_landing_gear.svg`), a static grey 270-degree fuel ring with no fill, no value and no E/F labels; the art is decorative (`aria-hidden="true"`, no text, no button, no plugin DOM, `pointer-events: none`), sits on the glass tile in `--offline-art-color: #a9b6c4` (>= 3:1 worst case: 3.20:1 normal glass, 3.38:1 edit mode, 3.64:1 opaque fallback), keeps the caption/band/ring/geometry unchanged, dims with the tile (slot opacity 0.55; edit mode banner opacity 0.55), and gives way to the live button on reconnect.

## Files to create / change

Production (`src/Application/Deck/View/`):
- `Buttons/ButtonPlugin.ts` (`OfflineArt` type, `offlineArt` field)
- `Buttons/ButtonPluginRegistry.ts` (validation of `offlineArt`)
- `Buttons/QuantumTravel/QuantumTravelPlugin.ts` (`offlineArt = null`)
- `Buttons/GearToggle/GearTogglePlugin.ts` (`GEAR_OFFLINE_ICON = 'icon_common_landing_gear.svg'`, `offlineArt = { kind: 'glyph', icon: GEAR_OFFLINE_ICON }`)
- `Buttons/DecoupleToggle/DecoupleTogglePlugin.ts` (`offlineArt = null`)
- `Buttons/OperatorMode/OperatorModePlugin.ts` (`offlineArt = { kind: 'glyph', icon: entry.icon }`)
- `Buttons/Fuel/FuelPlugin.ts` (`offlineArt = { kind: 'fuel-arc' }`)
- `DeckSlotView.ts` (`showOfflineBanner` renders the optional `<deck-offline-art>`; new tag/property constants)
- `deck.css` (`--offline-art-color`, `deck-offline-art`, `deck-offline-art[data-kind="glyph"]`, `deck-offline-arc`)

Unit tests (`src/**/*.test.ts`):
- `Buttons/ButtonPluginRegistry.test.ts` (fake plugin gains `offlineArt`; new validation cases)
- `Buttons/SlotContent.test.ts` (fake plugin gains `offlineArt`)
- `Buttons/createDeckButtonRegistry.test.ts` (per-plugin `offlineArt` values)

Functional (`test/functional/`):
- `fixtures/stubProbePlugin.ts` (`offlineArt: null` on the stub plugins)
- `support/contrast.ts` (`offlineArtContrast`)
- `support/deckLook.ts` (`CAPTION_LINE_HEIGHT = 1.1`, `captionLinePx`)
- `support/deckViewPage.ts` (`OFFLINE_ART_TAG`, `OFFLINE_ARC_TAG`, `OFFLINE_ART_KIND_ATTRIBUTE`, `readOfflineArt(slot)`)
- `deck-look-offline-art.spec.ts` (new)

Check only (expected to stay green unchanged; adjust only if the run shows a real break): `deck-look-offline.spec.ts`, `story-3/5/6/7/9-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, `story-8-assignment.spec.ts` (real offline 8438 QDRIVE: no art), `edit-mode-harness.spec.ts`, `deck-look-acceptance.spec.ts`, `fuel-harness.spec.ts`, `gear-toggle-harness.spec.ts`, `operator-mode-harness.spec.ts`, `decouple-toggle-harness.spec.ts`, `quantum-travel-harness.spec.ts`. Out of scope: the glass finish (Task 09), the label rename (Task 11), any grid/layout/typography/colour-token change other than the new `--offline-art-color`, any Core/server/telemetry change, the Story documents, historical Task docs.

## Implementation instructions

### `Buttons/ButtonPlugin.ts`

```ts
export type OfflineArt =
  | { readonly kind: 'glyph'; readonly icon: string }
  | { readonly kind: 'fuel-arc' };
```
Add `readonly offlineArt: OfflineArt | null;` to `ButtonPlugin` (next to `icon`). `icon` stays the picker icon flag (unchanged: `null` for gear, fuel, QDRIVE and decouple; set for the nine operator modes); do not reuse it for offline art.

### `Buttons/ButtonPluginRegistry.ts`

After the `icon` check, before the duplicate check:

```ts
if (!isValidOfflineArt(plugin.offlineArt)) {
  throw new Error(`Button plugin type "${plugin.type}" needs a valid offline art.`);
}
```
with `isValidOfflineArt(art: unknown): boolean` = `art === null` or an object with `kind === 'fuel-arc'`, or `kind === 'glyph'` and a string `icon` matching `/^[a-z0-9_]+\.svg$/`.

### Plugin values

- `QuantumTravelPlugin`, `DecoupleTogglePlugin`: `readonly offlineArt = null;` (type `OfflineArt | null` so the literal `null` is typed).
- `GearTogglePlugin`: `export const GEAR_OFFLINE_ICON = 'icon_common_landing_gear.svg';` and `readonly offlineArt: OfflineArt = { kind: 'glyph', icon: GEAR_OFFLINE_ICON };` (the gear-up/retracted glyph, never the `_down` file).
- `OperatorModePlugin`: `readonly offlineArt: OfflineArt;` set in the constructor to `{ kind: 'glyph', icon: entry.icon }` (each mode's own CIG icon, `quantum_travel.svg` for `quantum-navigation`).
- `FuelPlugin`: `readonly offlineArt: OfflineArt = { kind: 'fuel-arc' };` (both fuel types).

### `DeckSlotView.ts`

- New constants: `DECK_OFFLINE_ART_TAG_NAME = 'deck-offline-art'`, `DECK_OFFLINE_ARC_TAG_NAME = 'deck-offline-arc'`, `OFFLINE_ART_KIND_ATTRIBUTE = 'data-kind'`, `OFFLINE_ART_KIND_GLYPH = 'glyph'`, `OFFLINE_ART_KIND_FUEL_ARC = 'fuel-arc'`, `OFFLINE_ART_ICON_PROPERTY = '--offline-art-icon'`, `ICON_PATH_PREFIX = '/icons/'`, `ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden'`, `ARIA_HIDDEN_VALUE = 'true'`.
- `showOfflineBanner(plugin)`:

```ts
this.clearSlot();
const banner = document.createElement(DECK_OFFLINE_BANNER_TAG_NAME);
const caption = document.createElement(BUTTON_FACE_CAPTION_TAG_NAME);
caption.textContent = plugin.caption;
const word = document.createElement(BUTTON_FACE_VALUE_TAG_NAME);
word.textContent = OFFLINE_BANNER_TEXT;
banner.append(caption, FACE_TEXT_SEPARATOR, word);
const art = createOfflineArt(plugin.offlineArt);
if (art !== null) {
  banner.insertBefore(art, word);
}
this.setContent([banner]);
this.setAttribute(SLOT_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
```
  and

```ts
function createOfflineArt(art: OfflineArt | null): HTMLElement | null {
  if (art === null) {
    return null;
  }
  const element = document.createElement(DECK_OFFLINE_ART_TAG_NAME);
  element.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  if (art.kind === 'fuel-arc') {
    element.setAttribute(OFFLINE_ART_KIND_ATTRIBUTE, OFFLINE_ART_KIND_FUEL_ARC);
    element.append(document.createElement(DECK_OFFLINE_ARC_TAG_NAME));
    return element;
  }
  element.setAttribute(OFFLINE_ART_KIND_ATTRIBUTE, OFFLINE_ART_KIND_GLYPH);
  element.style.setProperty(OFFLINE_ART_ICON_PROPERTY, `url("${ICON_PATH_PREFIX}${art.icon}")`);
  return element;
}
```
- Children order: `caption`, `' '`, (art), `word` - the text stays `CAPTION OFFLINE` (single space), the caption and the word stay direct children of the banner, the art is before the word so the opaque band paints above it and the banner `::after` ring stays above both. No `create`, no `update`, no plugin call (the plugin instance stays destroyed; `contentTitle` is already `plugin.title` for the edit label). No change to `clearSlot`, `setContent`, edit mode, tap dispatch, action warning or reconnect (going online replaces the banner through `setContent`, so the art goes with it).

### `deck.css`

- `:root`, next to `--offline-color`: `--offline-art-color: #a9b6c4;` and `--offline-art-gap: clamp(2px, 0.6vmin, 6px);` (2.94 px at 1080 x 490, 6 px at 2700 x 1224 - the breathing gap between the caption line / band top and the art box; `--fuel-arc-thickness` is already a `:root` token, do not move it).
- After the `deck-offline-banner` rules:

```css
deck-offline-art {
  position: absolute;
  inset-block-start: calc(var(--face-padding) + var(--caption-size) * 1.1 + var(--offline-art-gap));
  inset-block-end: calc(var(--label-size) + 2 * var(--offline-band-padding) + var(--offline-art-gap));
  inset-inline: var(--face-padding);
  display: grid;
  place-items: center;
  container-type: size;
  pointer-events: none;
}

deck-offline-art[data-kind="glyph"] {
  background-color: var(--offline-art-color);
  mask-image: var(--offline-art-icon);
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
}

deck-offline-arc {
  display: block;
  inline-size: min(100cqw, 100cqh);
  block-size: min(100cqw, 100cqh);
  border-radius: 50%;
  background: conic-gradient(from 225deg, var(--offline-art-color) 0 270deg, transparent 270deg);
  mask-image: radial-gradient(closest-side, transparent calc(100% - var(--fuel-arc-thickness)), #000 calc(100% - var(--fuel-arc-thickness)));
}
```
- The glyph background/mask rules stay scoped to `deck-offline-art[data-kind="glyph"]`; the bare `deck-offline-art` rule sets no background, no mask and no opacity (the fuel wrapper paints nothing behind the arc, and the art is dimmed only once by the slot / banner opacity). `display: grid` on `deck-offline-art` and `display: block` on `deck-offline-arc` are explicit (custom elements are inline by default). `deck-offline-arc` inherits `--fuel-arc-thickness` from `:root`.
- Expected numbers (tokens; the spec computes them from `deckLook.ts`): art box 98.85 x 72.23 px at 1080 x 490 and 252.70 x 203.45 px at 2700 x 1224 (top `face-padding + caption-size x 1.1 + gap` = 19.48 / 36.56 px, bottom band height + gap = 20.86 / 41.50 px, sides `face-padding` 6.86 / 14.4 px); the glyph box (mask `contain`, centred) and the arc square are `min(box width, box height)` = 72.23 / 203.45 px (DOM rounding <= 0.05 px). The glyph's computed `maskImage` is `url("http://<host>/icons/<icon>")` (the shell sets `--offline-art-icon` from the file name); the arc's computed `backgroundImage` is the grey 270-degree conic gradient (no fill, no live `--fuel-color`); the inner mask uses `--fuel-arc-thickness` (7.35 / 14 px). Nothing else in `deck.css` changes (the live operator/gear/fuel art, the band, the ring, the glass block stay).

### Unit tests

- `ButtonPluginRegistry.test.ts`: the `fakePlugin` gains `offlineArt: null`; new cases: registers `{ kind: 'glyph', icon: 'icon_common_mode_scm_fly.svg' }` and `{ kind: 'fuel-arc' }`; throws `Button plugin type "<type>" needs a valid offline art.` for `{ kind: 'glyph', icon: '' }`, `{ kind: 'glyph', icon: 'foo bar.svg' }`, `{ kind: 'glyph', icon: '../x.svg' }`, `{ kind: 'glyph', icon: 'no-extension' }`, `{ kind: 'other' }` and a non-object.
- `SlotContent.test.ts`: the fake plugin gains `offlineArt: null`.
- `createDeckButtonRegistry.test.ts`: pins the `offlineArt` of every production plugin (quantum-travel `null`, gear-toggle `{ kind: 'glyph', icon: 'icon_common_landing_gear.svg' }`, decouple-toggle `null`, the nine operator modes `{ kind: 'glyph', icon: entry.icon }` i.e. `quantum_travel.svg` for `quantum-navigation`, h2-fuel and qt-fuel `{ kind: 'fuel-arc' }`), alongside the existing caption/title/icon assertions.

### Functional support

- `fixtures/stubProbePlugin.ts`: add `offlineArt: null` to the returned plugin objects of `createFaceStubPlugin` and `createFailingStubPlugin`.
- `support/deckLook.ts`: `export const CAPTION_LINE_HEIGHT = 1.1;`, `export function captionLinePx(viewportSize: ViewportSize): number { return captionSizePx(viewportSize) * CAPTION_LINE_HEIGHT; }` and `export const OFFLINE_ART_GAP_VMIN = 0.6; export const OFFLINE_ART_GAP_MIN_PX = 2; export const OFFLINE_ART_GAP_MAX_PX = 6; export function offlineArtGapPx(viewportSize: ViewportSize): number { return clampPx(OFFLINE_ART_GAP_MIN_PX, OFFLINE_ART_GAP_VMIN * vminOf(viewportSize), OFFLINE_ART_GAP_MAX_PX); }`.
- `support/contrast.ts`: `export function offlineArtContrast(colour: string, mode: 'normal' | 'edit', sheened = true): number`:
  - `'normal'`: `contrastOnGlass(colour, { tileOpacity: 0.55, sheened })` (tile glass at 0.55 over the contour backdrop and the art at 0.55 over that tile);
  - `'edit'`: `const tile = glassTileSurface(1, sheened); return contrastRatio(compositeOver(withOpacity(parseRgbColor(colour), 0.55), tile), tile);` (tile glass at opacity 1, banner/art at 0.55 over it).
  The fallback (opaque, no `backdrop-filter`) is checked with the existing `contrastOnTile`: normal `{ tileBackground: 'rgb(14, 20, 27)', tileOpacity: 0.55, pageBackground: 'rgb(26, 35, 45)' }`, edit `{ tileBackground: 'rgb(14, 20, 27)', tileOpacity: 0.55, pageBackground: 'rgb(14, 20, 27)' }`.
- `support/deckViewPage.ts`: constants `OFFLINE_ART_TAG = 'deck-offline-art'`, `OFFLINE_ARC_TAG = 'deck-offline-arc'`, `OFFLINE_ART_KIND_ATTRIBUTE = 'data-kind'` and `readOfflineArt(slot: Locator)` returning `{ count, kind, ariaHidden, role, pointerEvents, box, backgroundColor, backgroundImage, maskImage, maskPosition, maskRepeat, maskSize, arcCount, arcBox, arcBorderRadius, arcBackgroundImage, arcMaskImage, text, childTags, buttonCount, buttonFaceCount, focusableCount }` (single `slot.evaluate`, fail fast with a named error when the slot has no banner; `box` = `getBoundingClientRect` of the art element, `arcBox` of the arc when present; `text` = `element.textContent` of the art; `buttonCount` = `art.querySelectorAll('button').length`, `buttonFaceCount` = `art.querySelectorAll('button-face, deck-button, button-face-value').length`, `focusableCount` = `art.querySelectorAll('a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]').length`; `maskImage`/`arcMaskImage`/`arcBackgroundImage`/`backgroundImage` are `getComputedStyle` strings).

### `deck-look-offline-art.spec.ts` (new)

Own `pageErrors` fixture (the `recordPageErrors` pattern), `VIEWPORTS` loop with `test.use({ viewport: viewport.size })`; real pages `OFFLINE_SHARED_DECK_URL` (8436, 14 assigned tiles), `OFFLINE_GEAR_DECK_URL` (8434), the online demo 8429 for token reading and the harness (`openDeckViewHarness`) with production types for reconnect/counters. Reuse `openDeckAt`, `watchStateSocket`, `readOfflineBanner`, `expectOfflineBandSpansSlot`, `maskImagePath`, `readWordText`, `enterEditMode`/`leaveEditMode`, `slotAt`, `offlineStateSnapshot`/`onlineStateSnapshot`, `slotStatesOf`.

1. **Token and constants**: `--offline-art-color` computed on `:root` is `#a9b6c4`, `--offline-art-gap` `clamp(2px, 0.6vmin, 6px)` (computed gap 2.94 px / 6 px); the test constant `OFFLINE_ART_COLOUR = '#a9b6c4'` equals the token; `--slot-offline-opacity` stays `0.55`. Captions and titles in the spec come from `OPERATOR_MODE_ENTRIES` / the catalogs, never hardcoded (Task 11 may rename `QUANTUM NAVIGATION` to `QUANTUM NAV.` in parallel).
2. **Per-kind art on the offline shared deck 8436** (both viewports; wait for the first `/state` snapshot via `watchStateSocket` then open): for every assigned tile: the banner has exactly one `deck-offline-art` with `aria-hidden="true"`, `role === null`, `pointerEvents === 'none'`, `text === ''`, `childTags` = `[]` for glyphs or `['deck-offline-arc']` for fuel, `buttonCount === 0`, `buttonFaceCount === 0`, `focusableCount === 0`; the nine operator mode tiles and GEAR: `kind === 'glyph'`, `maskImagePath(maskImage) === '/icons/<entry.icon>'` (operator modes, from `OPERATOR_MODE_ENTRIES`) and `/icons/icon_common_landing_gear.svg` for GEAR (not the `_down` file), `backgroundColor === 'rgb(169, 182, 196)'`, `maskPosition === '50% 50%'`, `maskRepeat === 'no-repeat'`, `maskSize === 'contain'`; the H2 FUEL and QT FUEL tiles: `kind === 'fuel-arc'`, `backgroundColor === 'rgba(0, 0, 0, 0)'`, `maskImage === 'none'`, one `deck-offline-arc` with `borderRadius === '50%'` (a `conic-gradient` in `arcBackgroundImage` containing `rgb(169, 182, 196)` and `270deg`, no live fuel colours `rgb(77, 184, 255)`/`rgb(232, 140, 40)`/`rgb(255, 90, 82)`, and a `radial-gradient` ring mask in `arcMaskImage`), the arc box square; the QDRIVE and DECOUPLE tiles: `count === 0` (no `deck-offline-art` at all, and the banner text is still `QDRIVE OFFLINE` / `DECOUPLE OFFLINE`).
3. **Geometry** (both viewports): for a glyph tile and a fuel tile: art box left = slot left + `facePaddingPx`, width = slot width − 2 `facePaddingPx`; top = slot top + `facePaddingPx` + `captionLinePx` + `gap` (`offlineArtGapPx` = `clamp(2px, 0.6vmin, 6px)` computed in the spec or from a `deckLook.ts` helper); bottom = slot top + slot height − (`labelSizePx` + 2 `bandPaddingPx` + gap); height = tile − (values); within `BOX_TOLERANCE_PX` of the tokens (98.85 x 72.23 at 1080 x 490, 252.70 x 203.45 at 2700 x 1224); the glyph/arc box is square `min(width, height)` (72.23 / 203.45) and centred in the art box; the caption box and the band box are unchanged from `readOfflineBanner` (caption above the art, band below it: caption bottom <= art top, art bottom <= band top); `expectOfflineBandSpansSlot` and `readWordText` still hold; no document scroll change (`scrollWidth <= innerWidth`, `scrollHeight <= innerHeight`).
4. **Every existing banner guarantee stays**: banner `toHaveText('CAPTION OFFLINE')` for every assigned tile (no extra text from the art), caption and value counts 1 each, `slot.locator('deck-button')` 0, `slot.locator('button')` 0, `slot.locator('button-face')` 0; a tap/click on a tile with art sends no request and no warning and puts no focus inside the slot (harness or 8436 with the request recorder).
5. **Reassignment while offline** (harness with the production registry): an offline snapshot with GEAR (glyph art) then an offline snapshot with QDRIVE in the same slot: the banner is rebuilt with the QDRIVE caption, the art is gone (`count === 0`), no stale `deck-offline-art` or icon property; then an offline snapshot with H2 FUEL: the banner shows the fuel arc. This pins that the banner is rebuilt from the current plugin on every offline snapshot (`showOfflineBanner` clears and rebuilds; no update-in-place path).
6. **Contrast** (both viewports): `offlineArtContrast(OFFLINE_ART_COLOUR, 'normal', true) >= 3` (3.20:1; assert the ratio within 0.05 of 3.20, and the un-sheened 3.29), `offlineArtContrast(OFFLINE_ART_COLOUR, 'edit', true) >= 3` (3.38:1; un-sheened 3.45); the arc `backgroundImage` carries the same colour; fallback `contrastOnTile(OFFLINE_ART_COLOUR, { tileBackground: 'rgb(14, 20, 27)', tileOpacity: 0.55, pageBackground: 'rgb(26, 35, 45)' }) >= 3` (3.64:1) and edit 3.52:1.
7. **Edit mode**: enter edit mode on 8436: offline slot opacity 1, banner opacity 0.55; the art stays inside the (inert) banner, `readSlotChildren` = `[deck-offline-banner, edit button]`, the edit button is the hit target at the tile centre, no focusable element inside the banner; the art keeps its mask/arc and the contrast holds (edit model).
8. **Reconnect** (harness with the production registry, both viewports): send an offline snapshot with a GEAR tile (`gear-toggle`) and a fuel tile (`h2-fuel`): art present (`glyph` `/icons/icon_common_landing_gear.svg`; `fuel-arc`); send an online snapshot: banner and art gone, `deck-button` back with the live art (`gear-art-glyph` mask `/icons/icon_common_landing_gear_down.svg` for deployed, fuel `fuel-arc` + `fuel-value`), probe counts `creates` 1, `updates` equal to the snapshots while online, `destroys` 1 across offline -> online, and `creates` stays 1 while offline (the plugin is never created offline); send the offline snapshot again: art back, `creates` still 1, `destroys` 2.

## Constraints

- View layer and `deck.css` only: no Core, server, telemetry, state codec or layout change; no new asset (the mode icons and `icon_common_landing_gear.svg` already ship under `Icons/`); no new dependency; no comment in the code or CSS; names carry intent.
- The art is decorative: `aria-hidden="true"`, no text, no `role`, no `<button>`/`<deck-button>`/`<button-face>`/`<button-face-value>`, not focusable, `pointer-events: none`. The plugin stays destroyed offline; `create` is never called while offline; the banner stays the single offline presentation child of the slot.
- Do not change the band, the ring overlay, the caption/word colours, `--slot-offline-opacity`, the tile geometry, the glass rules, the live operator/gear/fuel art or the button captions/titles. `--offline-art-color` is the only new colour token; the state colours stay as built.
- `offlineArt` is a new plugin metadata field, separate from `icon` (the picker icon flag); the picker output and `iconCount`/`iconMaskPath` stay unchanged.
- Do not edit the Story documents, the architecture documents or the historical Task documents; update this Task document's `## Progress` / `## Implementation Notes` and the Feature document Task Breakdown checkbox.

## Verification

- `npm run typecheck`; `npm test`; `npm run build`; `npm run build:harness`; `npm run test:functional` - all green, zero skipped (record the counts; `deck-look-offline-art.spec.ts` adds the new tests).
- Probe evidence (record in the Implementation Notes): the computed strings for a glyph art (operator flight and gear-up) and the fuel arc at both viewports (`backgroundColor` `rgb(169, 182, 196)`, `maskImage` path, `backgroundImage`/`maskImage` of the arc, art box and arc box boxes, caption/band boxes unchanged), the banner `textContent` `CAPTION OFFLINE` with the art present, the offline icon requests answered 200 (`/icons/icon_common_landing_gear.svg`, `/icons/quantum_travel.svg`, …) with zero page errors on 8434 and 8436.
- The existing offline specs stay green unchanged (`deck-look-offline`, `deck-look-acceptance`, `story-3/5/6/7/8/9-acceptance`, `story-8-assignment`, `edit-mode-harness`, `fuel-/gear-toggle-/operator-mode-/decouple-toggle-/quantum-travel-harness`) - if one fails, check that the art element did not add text, a `button`/`button-face`/`button-face-value` tag, a direct slot child or a focusable element before touching the spec.
- Icon file names: every file in `src/Application/Deck/View/Icons/` matches `/^[a-z0-9_]+\.svg$/` (checked: `icon_common_landing_gear_down.svg`, `icon_common_landing_gear.svg`, `icon_common_mode_scm_fly.svg`, `icon_common_mode_scm_gun.svg`, `icon_common_turret.svg`, `missile_bomb.svg`, `icon_common_mode_sca.svg`, `icon_common_mode_scm_min.svg`, `quantum_travel.svg`, `icon_services_ship2ship_refuel.svg`, `icon_common_mode_scm_sal.svg`) - the registry check holds for all delivered icons.
- Scan note: no existing spec asserts a two-child banner (`deck-offline-banner > *` counts) or an offline `servedIcons` list; confirm with a quick grep (`deck-offline-banner` children / `servedIcons` in offline tests) and adjust only if the run shows a real break - offline gear/mode/fuel tiles now fetch their `/icons/*.svg` masks while offline (served 200 from `dist/site/icons`, recorded in the harness `servedIcons`).
- Visual glance: screenshots at both viewports of the offline shared deck (8436) normal and edit mode - grey mode glyphs, the grey gear-up glyph, the static grey fuel rings between caption and band (with the breathing gap, not touching the caption line or the band), the band and ring unchanged, captions and word readable; check the tightest-viewBox glyphs against the band top.
- Mutation checks: (1) `--offline-art-color` changed to `#7d8b99` fails the contrast checkpoints (2.3-2.6:1) and the token assertion; (2) dropping the `aria-hidden` attribute or adding a text node to the art fails the art contract test and the banner `toHaveText`; (3) the fuel art filled with a value or with the live `--fuel-color` fails the arc test (no fill, no live colours, empty text); (4) putting the art as a direct child of the slot fails `readSlotChildren`/the edit-mode report and the "art inside the banner" assertion; (5) the gear art using `icon_common_landing_gear_down.svg` fails the GEAR glyph mask assertion; (6) rendering the art from an online plugin instance (calling `create` offline) fails the probe-count assertion and the "no plugin DOM" checks.

## Implementation Notes

Implemented 2026-12-30 in the working tree (started on `c209985`, now on `a07ecd7` after the docs change request #3 arrived mid-task), uncommitted, together with the parallel Task 11 (`QUANTUM NAV.` / `Quantum Nav.` catalog row and its specs). No design change and no escalation needed; the implementation follows the Task and the Gemini-released contract v5. Task 11 files untouched; the later change request #3 (Task 12 art scale) is not applied - the offline art is at the Task 10 sizes (wrapper box 98.85 x 72.23 / 252.70 x 203.45 px, visible square 72.23 / 203.45 px); Task 12 scales it later.

### Files

- View: `src/Application/Deck/View/Buttons/ButtonPlugin.ts` - `OfflineArt` (`{ kind: 'glyph'; icon: string } | { kind: 'fuel-arc' }`) and `readonly offlineArt: OfflineArt | null` next to `icon`. `ButtonPluginRegistry.ts` - `OFFLINE_GLYPH_ICON_PATTERN = /^[a-z0-9_]+\.svg$/`, `isValidOfflineArt` (`null`, `{ kind: 'fuel-arc' }`, or `{ kind: 'glyph', icon }` with the pattern; no type assertion, `'kind' in`/`'icon' in` narrowing) checked after the `icon` check and before the duplicate check; error `Button plugin type "<type>" needs a valid offline art.`. Plugins: `QuantumTravelPlugin` / `DecoupleTogglePlugin` `readonly offlineArt: OfflineArt | null = null`; `GearTogglePlugin` `GEAR_OFFLINE_ICON = 'icon_common_landing_gear.svg'` + `offlineArt: OfflineArt = { kind: 'glyph', icon: GEAR_OFFLINE_ICON }`; `OperatorModePlugin` `offlineArt: OfflineArt` set in the constructor to `{ kind: 'glyph', icon: entry.icon }`; `FuelPlugin` `offlineArt: OfflineArt = { kind: 'fuel-arc' }`. `DeckSlotView.ts` - constants `DECK_OFFLINE_ART_TAG_NAME`, `DECK_OFFLINE_ARC_TAG_NAME`, `OFFLINE_ART_KIND_ATTRIBUTE`, `OFFLINE_ART_KIND_GLYPH`, `OFFLINE_ART_KIND_FUEL_ARC`, `OFFLINE_ART_ICON_PROPERTY`, `ICON_PATH_PREFIX`, `ARIA_HIDDEN_VALUE`; `showOfflineBanner` builds the art with the module function `createOfflineArt(plugin.offlineArt)` and `banner.insertBefore(art, word)` (no plugin call, plugin still destroyed by `clearSlot`); `createOfflineArt` builds `<deck-offline-art aria-hidden="true" data-kind="glyph">` with `--offline-art-icon: url("/icons/<icon>")` or `<deck-offline-art data-kind="fuel-arc" aria-hidden="true"><deck-offline-arc></deck-offline-arc></deck-offline-art>`. `deck.css` - `--offline-art-color: #a9b6c4;` and `--offline-art-gap: clamp(2px, 0.6vmin, 6px);` after `--offline-color`; after `deck-offline-banner::after` the three rules `deck-offline-art`, `deck-offline-art[data-kind="glyph"]`, `deck-offline-arc` exactly as specified; no existing rule edited. `deck.css` 20344 -> 21368 B, `deck.js` 30563 -> 31443 B (production metadata + shell function), `deck-view-harness.js` 32849 -> 33761 B, `live-state-harness.js` 8805 B unchanged.
- Unit tests: `ButtonPluginRegistry.test.ts` (fake plugin `offlineArt` field through an `unknown` field; new "registers a glyph offline art and a fuel-arc offline art" and "registering an invalid offline art throws ... keeps the registry empty" with 11 invalid values: empty icon, `foo bar.svg`, `../x.svg`, `no-extension`, `Icon_Upper.svg`, non-string icon, missing icon, `kind: 'other'`, a string, a number and `undefined`), `SlotContent.test.ts` (fake plugin `offlineArt: null`), `createDeckButtonRegistry.test.ts` (quantum-travel/decouple `null`, gear `{ kind: 'glyph', icon: 'icon_common_landing_gear.svg' }` + `GEAR_OFFLINE_ICON` literal pin, fuel `{ kind: 'fuel-arc' }`, operator modes `{ kind: 'glyph', icon: entry.icon }`, plus a named quantum-navigation `quantum_travel.svg` pin). `npm test` 448 -> 451 (+3).
- Functional support: `fixtures/stubProbePlugin.ts` `offlineArt: null` on both stub factories (`createFaceStubPlugin`, `createFailingStubPlugin`); `support/deckLook.ts` `CAPTION_LINE_HEIGHT = 1.1`, `OFFLINE_ART_GAP_VMIN = 0.6`, `OFFLINE_ART_GAP_MIN_PX = 2`, `OFFLINE_ART_GAP_MAX_PX = 6`, `captionLinePx`, `offlineArtGapPx`; `support/contrast.ts` `OfflineArtMode`, private `OFFLINE_ART_OPACITY = 0.55`, `offlineArtContrast` (`normal` -> `contrastOnGlass(colour, { tileOpacity: 0.55, sheened })`, `edit` -> art at 0.55 over `glassTileSurface(1, sheened)`); `support/deckViewPage.ts` `OFFLINE_ART_TAG`, `OFFLINE_ARC_TAG`, `OFFLINE_ART_KIND_ATTRIBUTE`, `OfflineArtReport` and `readOfflineArt(slot)` (one `slot.evaluate`; throws `The slot has no <deck-offline-banner> element.` when the banner is missing; returns `count: 0` with null fields and zero counts for an art-free banner; `box`/`arcBox` from `getBoundingClientRect`, computed mask/background strings, `childTags`, `buttonCount` (`button`), `buttonFaceCount` (`button-face, deck-button, button-face-value`), `focusableCount` (`a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]`)).
- New spec: `test/functional/deck-look-offline-art.spec.ts` - 18 tests (9 per viewport): tokens/gap clamp (8429); every assigned tile on the offline shared deck 8436 (14 assigned + 7 empty placeholders; banner text `CAPTION OFFLINE`, caption/value counts, no `deck-button`/`button`/`button-face`, per-kind art contract; captions/icons from `OPERATOR_MODE_ENTRIES` / `FUEL_ENTRIES`); offline gear deck 8434 gear-up (not the `_down` file); art box geometry (left/width/top/bottom/height from `deckLook` tokens, table pins, caption line height, caption-above-art/art-above-band, word text, glyph `contain`/centre, arc square/centred/thickness, no scroll); tap/click inertness on a glyph and a fuel tile (no action request, no warning, no focus in a slot); contrast (normal 3.20 / 3.29, edit 3.38 / 3.45, fallback 3.46 / 3.52); edit mode on 8436 (slot opacity 1, banner 0.55, `readSlotChildren` = `[deck-offline-banner, button]` with the banner inert, edit button hit target, art inside the banner, nothing focusable in the banner, art contract kept, edit contrast); offline reassignment on the harness (GEAR glyph -> QDRIVE `count 0`, no stale style/`data-kind` -> H2 FUEL arc; probe counts stay 0); reconnect on the harness (offline GEAR + H2 FUEL + a `stub-probe` tile in slot 3: offline art, online live `gear-art-glyph` `_down` mask + `fuel-arc`/`fuel-value` `90%`, offline art again, online retracted up mask + `50%`, offline art again, with the create/update/destroy counts below). Local helpers `ART_EXPECTATIONS`, `expectArtContract`, `arcThicknessPx`, `expectCloseTo` (0.5 px), `expectSizeCloseTo` (0.05 px), `maskImageOf`.
- Check-only specs: unchanged (`deck-look-offline`, `story-3/5/6/7/9-acceptance`, `story-8-assignment`, `edit-mode-harness`, `deck-look-acceptance`, `fuel-/gear-toggle-/operator-mode-/decouple-toggle-/quantum-travel-harness`, `deck-look-glass`, `deck-offline` all passed unmodified; `servedIcons` stays asserted only in online tests; no spec asserts a two-child banner).

### Verification

- `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs); `npm test` 451/451 (0 failed, 0 skipped); `npm run build` + `npm run build:harness` green (`dist/site/deck.css` 21368 B, `dist/site/deck.js` 31443 B, `deck-view-harness.js` 33761 B, `live-state-harness.js` 8805 B); `npm run test:functional` 485 passed / 0 skipped / 0 failed (467 + 18; 2.3 min, ten servers 8429-8438).
- Full-suite runs while the sibling Task 11 work was still active in the same tree: two runs were disturbed by a concurrent `build/` wipe / port use (first: 4 failed on 8434 only; third: 75 harness `ENOENT build/harness/*.js`); after the sibling's files stopped changing, `npm run build && npm run build:harness` and the suite ran green twice (485 passed each). The 8434 gear-deck tests and `story-6-acceptance` also passed `--repeat-each=5` (40 passed).
- `npx tsc -p tsconfig.functional.json --noUnusedLocals --noUnusedParameters`: only the two pre-existing TS6133 (`HARNESS_PLACEHOLDER_INDEX`, `FULLY_OPAQUE_ALPHA`); no unused symbol in the Task 10 code.

### Computed-style probe (built site, Chromium 161 / Playwright 1.66.1, standalone probe servers 8443 offline shared / 8444 offline gear, `dist/site`)

- Tokens on every probed page: `--offline-art-color` `#a9b6c4`, `--offline-art-gap` `clamp(2px, 0.6vmin, 6px)`, `--slot-offline-opacity` `0.55`; scroll size equals the viewport at both (`1080 x 490` / `2700 x 1224`).
- 1080 x 490 (8436): GEAR tile (slot 2) `bannerText` `GEAR OFFLINE`, slot children `[deck-offline-banner]`, art `kind` `glyph`, `ariaHidden` `true`, `role` `null`, `pointerEvents` `none`, `text` `""`, `childTags` `[]`, `backgroundColor` `rgb(169, 182, 196)`, `maskImage` `url("http://127.0.0.1:8443/icons/icon_common_landing_gear.svg")`, `maskPosition` `50% 50%`, `maskRepeat` `no-repeat`, `maskSize` `contain`, inline style `--offline-art-icon: url("/icons/icon_common_landing_gear.svg");`, box (176.234, 78) 98.844 x 72.234 (slot (169.375, 58.531) 112.563 x 112.563); FLIGHT tile `maskImage` `url(.../icons/icon_common_mode_scm_fly.svg)`, same box 98.844 x 72.234, banner `FLIGHT OFFLINE`; QUANTUM NAV. tile (Task 11 caption in this tree) `maskImage` `url(.../icons/quantum_travel.svg)`, banner `QUANTUM NAV. OFFLINE`; H2 FUEL tile: banner `H2 FUEL OFFLINE`, wrapper `backgroundColor` `rgba(0, 0, 0, 0)`, `maskImage` `none`, `backgroundImage` `none`, box (696.984, 208.188) 98.844 x 72.234, one `deck-offline-arc` at (710.281, 208.188) 72.234 x 72.234, `borderTopLeftRadius` `50%`, `backgroundImage` `conic-gradient(from 225deg, rgb(169, 182, 196) 0deg, rgb(169, 182, 196) 270deg, rgba(0, 0, 0, 0) 270deg)`, `maskImage` `radial-gradient(closest-side, rgba(0, 0, 0, 0) calc(100% - 7.35px), rgb(0, 0, 0) calc(100% - 7.35px))`; QT FUEL same (arc (840.469, 208.188) 72.234 square, `QT FUEL OFFLINE`); QDRIVE (slot 0) and DECOUPLE (slot 2) banners `QDRIVE OFFLINE` / `DECOUPLE OFFLINE` with no `deck-offline-art`, slot children `[deck-offline-banner]`; caption box y 65.391 h 9.672, band box y 153.172 h 17.922, art y 78..150.234 (2.937 px clear of caption box and band top).
- 2700 x 1224 (8436): GEAR box (437.844, 182.25) 252.703 x 203.453, FLIGHT box (1088.938, 182.25) 252.703 x 203.453, H2 FUEL box (1740.031, 507.797) 252.703 x 203.453, arc (1764.656, 507.797) 203.453 x 203.453, thickness `14px`, caption box y 160.094 h 16.156, band y 391.703 h 35.484, art row 1 y 182.25..385.703 / row 2 507.797..711.25 (6 px gaps).
- Offline gear deck 8434 (both viewports): slot 0 `GEAR OFFLINE`, art `glyph`, `maskImage` `url("http://127.0.0.1:8444/icons/icon_common_landing_gear.svg")`, same box as the shared deck (98.844 x 72.234 / 252.703 x 203.453), no `deck-button`.
- Edit mode (8436, both viewports): slot opacity `1`, banner opacity `0.55`, slot children `[deck-offline-banner, button]`, art box unchanged (98.844 x 72.234 / 252.703 x 203.453), same masks/arcs.
- Requests: all ten offline icon fetches answered 200 on 8436 at both viewports (`icon_common_landing_gear.svg`, `icon_common_mode_scm_fly.svg`, `icon_common_mode_scm_gun.svg`, `icon_common_turret.svg`, `missile_bomb.svg`, `icon_common_mode_sca.svg`, `icon_common_mode_scm_min.svg`, `quantum_travel.svg`, `icon_services_ship2ship_refuel.svg`, `icon_common_mode_scm_sal.svg`), 200 for `icon_common_landing_gear.svg` on 8434; zero console/page errors on both decks.

### Contrast evidence (`support/contrast.ts`; tolerance 0.05; the ratios the spec asserts)

- `offlineArtContrast(rgbStringOf('#a9b6c4'), ...)`: normal sheened 3.1973 (3.20, threshold 3), normal un-sheened 3.2884 (3.29); edit sheened 3.3827 (3.38), edit un-sheened 3.4506 (3.45). Effective pixels normal `#6c7783` on `#212933`, edit `#68727e` on `#192028` (matches the architecture).
- Opaque fallback `contrastOnTile(rgbStringOf('#a9b6c4'), ...)`: normal (`tileBackground rgb(14, 20, 27)`, `tileOpacity 0.55`, `pageBackground rgb(26, 35, 45)`) 3.4570 (pinned 3.46, >= 3); edit (`pageBackground rgb(14, 20, 27)`) 3.5221 (3.52 as documented).
- Arc paint equals the glyph colour: `rgb(169, 182, 196)` in the conic gradient; no live fuel colours (`rgb(77, 184, 255)`, `rgb(232, 140, 40)`, `rgb(255, 90, 82)`).

### Visual look

Playwright screenshots of 8436 at both viewports, normal and edit mode (`C:\Users\endre\AppData\Local\Temp\opencode\task10-{phone,tablet}-{normal,edit}.png`): grey mode glyphs (FLIGHT reticle, COMBAT guns, TURRET, MISSILE, SCANNING, MINING, QUANTUM NAV. ship, REFUEL, SALVAGE), the grey gear-up glyph, the two static grey 270-degree rings for H2/QT FUEL between the caption line and the band with the visible breathing gap, QDRIVE and DECOUPLE unchanged (caption + band only), the band and banner ring unchanged, captions and OFFLINE word readable; the tightest glyphs (QUANTUM NAV. ship, MISSILE) stay clear of the band top; edit mode adds the dashed caution ring at full slot opacity and dims the whole banner (art included) to 0.55.

### Mutation checks (each applied alone, `npm run build` / `build:harness`, targeted `deck-look-offline-art` run, reverted and rebuilt)

1. `--offline-art-color: #7d8b99` - tokens and contrast tests failed both viewports (4 failed; the measured token differs; the model with `#7d8b99` reads 2.248 normal / 2.307 un-sheened, 2.368 edit / 2.411 un-sheened, all < 3).
2. `aria-hidden` dropped from `createOfflineArt` - "every assigned tile ..." failed both viewports (2 failed, `the art is decorative`); adding a text node `'X'` to the art failed the same test on the banner `toHaveText('CAPTION OFFLINE')` (2 failed).
3. Arc filled with `var(--fuel-color, rgb(77, 184, 255))` up to `var(--fuel-fill, 0.5) * 270deg` plus the grey track - "every assigned tile ..." failed both viewports (2 failed, `no live fuel colour rgb(77, 184, 255)`).
4. Art appended as a second content child of the slot (`setContent([banner, art])`) - "every assigned tile ..." and "edit mode ..." failed both viewports (4 failed: missing art in the banner / `readSlotChildren` `[deck-offline-banner, deck-offline-art, button]`).
5. `GEAR_OFFLINE_ICON = 'icon_common_landing_gear_down.svg'` - gear deck test and shared-deck test failed both viewports (4 failed; mask assertions).
6. `showOfflineBanner` calling `plugin.create(host)` and mounting the host next to the banner - shared-deck test failed (`no deck-button` 1) and the reconnect test failed both viewports (`offline creates no plugin`: `creates` 1 against 0); the reassignment test passed (production plugins only, no probe counts) and its counts stay pinned against the probe.

### Deviations

- `support/contrast.ts`: `parseRgbColor` accepts `rgb()/rgba()` only (Task 09 precedent), so the spec calls `offlineArtContrast(rgbStringOf(OFFLINE_ART_COLOUR), ...)` and `contrastOnTile(rgbStringOf(OFFLINE_ART_COLOUR), ...)` against the hex token constant `OFFLINE_ART_COLOUR = '#a9b6c4'`; `offlineArtContrast` gains the exported `OfflineArtMode` type and a private `OFFLINE_ART_OPACITY = 0.55`; default `sheened = true` as specified.
- Fallback contrast normal: the architecture and this Task cite `3.64:1`, but the existing `contrastOnTile` helper with the specified arguments (`tileBackground rgb(14, 20, 27)`, `tileOpacity 0.55`, `pageBackground rgb(26, 35, 45)`) yields `3.4570:1`; the spec pins the model value `3.46` (tolerance 0.05) and the `>= 3` threshold (margin 0.46). Edit fallback `3.52` reproduces as documented. Recorded as a doc discrepancy; no helper change (same class as Task 09 review Minor 1).
- `readOfflineArt` returns `count: 0` with null fields / zero counts when the banner exists but holds no art (needed to assert QDRIVE/DECOUPLE through the same reader); only a slot without a banner throws the named error.
- `DeckSlotView.ts` already had the private `ARIA_HIDDEN_ATTRIBUTE`; reused it, added `ARIA_HIDDEN_VALUE = 'true'` and used the constant in `createActionWarning` as well (no behaviour change).
- Reconnect probe counts (Task line "creates 1, updates equal to the snapshots while online, destroys 1 across offline -> online; offline again: creates still 1, destroys 2"): the harness counters instrument the test stub plugins only, production gear/fuel tiles never touch them, and a stub cannot be destroyed without a preceding create. The test therefore adds a `stub-probe` tile in slot 3 beside the production GEAR (slot 1) and H2 FUEL (slot 2) and pins the reachable sequence: offline `creates 0 / updates 0 / destroys 0`; online `1 / 1 / 0` (deployed gear `_down` mask, fuel `fuel-arc` + `fuel-value` `90%`); offline `1 / 1 / 1`; online `2 / 2 / 1` (retracted gear up mask, fuel `50%`); offline `2 / 2 / 2`. The reassignment test pins `creates 0 / destroys 0` while offline; the "no plugin created offline" contract is proven by both.
- Extras pinned beyond the listed assertions: `--slot-offline-opacity` `0.55`, the gap token built from the four `deckLook` constants, `CAPTION_LINE_HEIGHT` 1.1; empty placeholders stay bare in the shared-deck loop; caption line height equals `captionLinePx` (0.05 px), top/bottom/side insets against the table, caption-above-art / art-above-band inequalities, `readWordText` single line; edit mode banner focusable-free check and `editButtonIsHitTarget`; reconnect retracted up-mask and `50%` value; `GET` icon fetches implicitly through the `pageErrors` fixture (a 404 icon logs a console error and fails).
- `deck-look-offline-art.spec.ts` captions/icons come from `OPERATOR_MODE_ENTRIES` / `FUEL_ENTRIES` and the `deckViewPage`/`GearToggle` caption constants; the gear icon is pinned literally (`icon_common_landing_gear.svg`, `icon_common_landing_gear_down.svg`) as the contract requires.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: the uncommitted Task 10 change set against `a07ecd7` (the Task 11 label files excluded): `src/Application/Deck/View/Buttons/ButtonPlugin.ts`, `ButtonPluginRegistry.ts` + `.test.ts`, `QuantumTravel/QuantumTravelPlugin.ts`, `GearToggle/GearTogglePlugin.ts`, `DecoupleToggle/DecoupleTogglePlugin.ts`, `OperatorMode/OperatorModePlugin.ts`, `Fuel/FuelPlugin.ts`, `createDeckButtonRegistry.test.ts`, `SlotContent.test.ts`, `src/Application/Deck/View/DeckSlotView.ts`, `src/Application/Deck/View/deck.css`, `test/functional/fixtures/stubProbePlugin.ts`, `support/contrast.ts`, `support/deckLook.ts`, `support/deckViewPage.ts`, new `test/functional/deck-look-offline-art.spec.ts`, this Task document, the DeckLook feature Task 10 checkbox.
- Verification:
  - `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs).
  - `npm test` 451/451 (0 failed, 0 skipped) - matches the recorded 448 -> 451 (+3).
  - `npm run build` + `npm run build:harness` exit 0; `dist/site/deck.css` 21368 B, `dist/site/deck.js` 31443 B, `build/harness/deck-view-harness.js` 33761 B, `build/harness/live-state-harness.js` 8805 B (all match the notes). Built `dist/site/deck.css` carries `--offline-art-color: #a9b6c4`, `--offline-art-gap: clamp(2px, 0.6vmin, 6px)`, the `deck-offline-art` / `deck-offline-art[data-kind="glyph"]` / `deck-offline-arc` rules, and no `--tile-art-scale` (Task 12 not applied).
  - `npm run test:functional` 485 passed / 0 failed / 0 skipped (2.2 min, ten servers 8429-8438), including all 18 `deck-look-offline-art` tests. A first attempt was disturbed mid-run by a concurrent sibling rebuild (`ENOENT build/harness/deck-view-harness.js` - the known `build/` collision); the clean rerun passed 485.
  - `npx playwright test deck-look-offline-art --repeat-each=2` 36 passed (no flake seen).
  - `npm audit --omit=dev` 0 vulnerabilities; no new dependency.
  - Independent contrast recomputation from the CSS tokens (fill `rgba(14,20,27,0.75)`, backdrop `#26313d`, sheen 0.02, opacity 0.55): normal 3.1973 sheened / 3.2884 un-sheened, edit 3.3827 / 3.4506, effective pixels `#6c7783` on `#212933` and `#68727e` on `#192028` - reproduces the helper, the spec pins and the architecture. Opaque fallback normal `3.4570` (independently recomputed), edit `3.5221`.
  - Icon scan: all 11 files in `src/Application/Deck/View/Icons/` match `/^[a-z0-9_]+\.svg$/`; every `OperatorModeEntry.icon` and `GEAR_OFFLINE_ICON` is one of them (`quantum_navigation` uses `quantum_travel.svg`).
  - Residue: `build/playwright-layouts` absent after the run; `test-results/` present (gitignored Playwright output); root `starcontrol-layout.json` present with mtime 17:12:16, predating every review run and unchanged by them (gitignored; manual-session file per MEMORY) - not Task 10 residue.
  - Comment scan of all changed files: none; default exports kept; no Core / Infrastructure / CompositionRoot change; the only non-Task-10 `src/` diff is the Task 11 catalog label row and its two unit tests.

### Architecture
- Compliant. `ButtonPlugin.offlineArt: OfflineArt | null` (`OfflineArt = { kind: 'glyph'; icon: string } | { kind: 'fuel-arc' }`) is View-layer plugin metadata next to `icon`; `icon` stays the picker flag (untouched, picker untouched). `ButtonPluginRegistry.register` validates `offlineArt` after the `icon` check and before the duplicate check with `Button plugin type "<type>" needs a valid offline art.`; `isValidOfflineArt` accepts `null`, `{ kind: 'fuel-arc' }` and `{ kind: 'glyph', icon }` only when `icon` matches `/^[a-z0-9_]+\.svg$/`, rejecting non-objects, `kind: 'other'`, paths, spaces and uppercase (`ButtonPluginRegistry.test.ts` covers 11 invalid values and an empty registry after the throw). Plugin values match the contract: operator modes `{ kind: 'glyph', icon: entry.icon }` (`quantum_travel.svg` for `quantum-navigation`), gear `GEAR_OFFLINE_ICON = 'icon_common_landing_gear.svg'` (never `_down`), both fuel types `{ kind: 'fuel-arc' }`, QDRIVE / DECOUPLE / both harness stub factories `null`. `DeckSlotView.showOfflineBanner` still clears and destroys the mounted instance first and never calls `create`; `createOfflineArt(plugin.offlineArt)` builds `<deck-offline-art aria-hidden="true">` (glyph: `data-kind="glyph"`, `--offline-art-icon: url("/icons/<icon>")`; fuel: `data-kind="fuel-arc"` + `<deck-offline-arc>`) and `banner.insertBefore(art, word)` keeps the text `CAPTION OFFLINE` (single space) and the caption/word as direct children; no plugin DOM, no `<button>`/`<deck-button>`/`<button-face>`/`<button-face-value>`, nothing focusable, `pointer-events: none`, no own opacity; no change to `clearSlot`, `setContent`, edit mode, tap dispatch, action warning or reconnect. `deck.css` adds exactly the two tokens and three rules (30 insertions, 0 deletions), glyph background/mask scoped to `[data-kind="glyph"]`, the bare wrapper paints nothing, `deck-offline-arc` inherits `--fuel-arc-thickness` from `:root`. No architecture violation, dependency-direction breach, naming/file-placement issue or dead code found.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation consistency | `docs/StarControl/DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.architecture.md` (lines 12, 16), `docs/StarControl/MobileDeck/Stories/OfflineState/OfflineState.architecture.md` (line 71), Task 10 Goal (line 17) and Verification (line 178) | The opaque-fallback normal-mode contrast is documented as `3.64:1`; the documented fallback model (`contrastOnTile` with `tileBackground rgb(14, 20, 27)`, `tileOpacity 0.55`, `pageBackground rgb(26, 35, 45)`) yields `3.4570:1` (recomputed independently). The implementation and spec correctly pin `3.46` (>= 3, margin 0.46) and the Implementation Notes record the discrepancy accurately | Correct `3.64:1` to `3.46:1` in the two architecture docs (and the Task 10 Goal/Verification wording) on the next documentation touch (the Task 12 docs round or a docs commit); the implementation needs no change |
| 2 | Nit | Tests (duplication) | `test/functional/deck-look-offline-art.spec.ts` lines 117-118 | `BANNER_FOCUSABLE_SELECTOR` repeats the focusable selector already held by `OFFLINE_ART_SELECTORS.focusableSelector` in `support/deckViewPage.ts` | Export one shared constant from `support/deckViewPage.ts` if a second spec needs it |
| 3 | Nit | Tests (low-value assertion) | `test/functional/deck-look-offline-art.spec.ts` lines 178-180 | `expect(rgbStringOf(OFFLINE_ART_COLOUR)).toBe(OFFLINE_ART_RGB)` compares two spec-local constants and does not exercise the application | Drop it; the token assertion (line 176) already proves the app value |

### Risks
- Analytic contrast model only: the 3.20 / 3.38 ratios assume the worst-case contour backdrop with the full sheen peak and no blur kernel; the on-device look of the grey glyphs and the grey fuel ring on the dimmed glass tile remains a manual phone check (already a recorded follow-up). Low likelihood of failing 3:1; visible-size / legibility risk only.
- Offline tiles now fetch their `/icons/*.svg` masks while offline (10 unique icons on the shared deck). "Offline" is the game connection, not the network; the masks are small and browser-cached. Low impact (already recorded as a follow-up).
- Task 12 will scale the offline glyph / arc (`--tile-art-scale: 0.85`) and update the pinned square (61.40 / 172.93 px) and ring thickness in this spec; the current pins are the pre-Task-12 sizes as documented in the Task 10 notes and the Task 12 document. Expected, not a defect.
- The developer's screenshots (`task10-*.png` in the temp folder) were not re-inspected in this review; the computed-style, geometry and contrast guarantees were verified by the passing spec and the independent recomputation above.

### Recommended actions
1. Release Task 10 for commit (together with the separately reviewed Task 11).
2. Correct the `3.64:1` fallback ratio to `3.46:1` in `OfflineBannerBand.architecture.md` (lines 12, 16) and `OfflineState.architecture.md` (line 71) on the next docs touch (the Task 12 docs update is a natural slot); no code change. No `technical-architect` delegation was made: this is a derived-number inaccuracy in the docs, the design model itself is sound and the implementation follows it (same class as the Task 09 review Minor 2 wording fix).
3. Optional Nits: share the focusable selector constant; drop the spec-local tautology.
4. Keep the recorded manual phone check of the resting art (glyph / gear-up / fuel ring size, breathing gap, contrast on the dimmed glass).

### Open questions
- None blocking a verdict. Note: the Task 10 reconnect counter sentence (`creates still 1, destroys 2`) is not literally reachable with the harness stub probe (a destroy requires a prior create); the implemented spec's extra `stub-probe` tile (0/0/0 -> 1/1/0 -> 1/1/1 -> 2/2/1 -> 2/2/2) is accepted as a documented deviation that still proves `create` is never called offline and that the gear and fuel tiles swap correctly between banner art and live art.
