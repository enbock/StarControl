# Task 10 - Offline grey resting images

## Dependencies

Task 08 (21-slot contract, contract v5) and Task 09 (glass finish, contract v5: the offline tile surface is the glass tile and the contrast helpers `glassTileSurface` / `contrastOnGlass` live in `test/functional/support/contrast.ts`). User change request 2026-12-30 #2: offline grey images - while the game is offline, buttons that have an image keep showing it greyed: the nine operator modes show their mode glyph, GEAR the gear-up glyph (`icon_common_landing_gear.svg`), the H2/QT fuel buttons a static grey arc/dial without a value; buttons without an image (QDRIVE, DECOUPLE) stay as built (caption + OFFLINE band). Story documents already updated: `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.story.md` (new ACs 4-6) and `MobileDeck/Stories/OfflineState/OfflineState.story.md` (AC 1 "keep that image in grey"). Design: `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.architecture.md` and `MobileDeck/Stories/OfflineState/OfflineState.architecture.md` ("Offline resting image" section).

## Size

L

## Progress

- [ ] Not started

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
