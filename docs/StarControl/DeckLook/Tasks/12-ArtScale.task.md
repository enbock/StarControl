# Task 12 - Tile art 15 % smaller, centred

## Dependencies

Task 10 (offline grey resting images; committed - strictly before this task, since Task 12 edits `deck-offline-art`/`deck-offline-arc` and `deck-look-offline-art.spec.ts`) - the offline resting art scales with the same token and this task updates the Task 10 spec expectations; Task 11 (`QUANTUM NAV.` label) is disjoint and may be committed before or after. Task 09 (glass finish) committed. User change request 2026-12-30 #3: the art inside the tiles is too large and comes too close to the tile edge - shrink it by about 15 % and keep it centred; the fuel displays change too; Quantum Travel (QDRIVE) and Decouple stay unchanged. Story ACs already updated: `DeckLook/Stories/DisplayVariants/DisplayVariants.story.md` (new AC: operator/gear/fuel art about 15 % smaller, centred, clear margin; QDRIVE and Decouple unchanged; captions, values, state words and rings keep their sizes) and `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.story.md` (AC 5: the offline image sits centred between caption and band "at the same reduced art size as the live art"). Design: `DeckLook/Stories/DisplayVariants/DisplayVariants.architecture.md` ("Art squares in the content box" + the art scale change-request note), `DeckLook/Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md` (decision "Art scale change request 2026-12-30 #3"), `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.architecture.md` (resting art placement), `MobileDeck/Stories/OfflineState/OfflineState.architecture.md` (Look).

## Size

M

## Progress

- [ ] Not started

## Goal

Draw the tile art 15 % smaller with `--tile-art-scale: 0.85`, centred and with a clear margin to the tile edges: operator glyph + marker stack, gear glyph + chevrons, fuel dial + ring (with the value and `E`/`F` labels keeping their font sizes and staying centred / inside the dial), and the offline resting art (glyph and arc). Captions, values, state words, state rings, radii, the face padding, the glass block and the tile/grid geometry stay unchanged; the QDRIVE and DECOUPLE tiles are untouched.

## Files to create / change

Production:
- `src/Application/Deck/View/deck.css` (`--tile-art-scale: 0.85`, `--fuel-arc-thickness` scaled, `transform: scale(var(--tile-art-scale))` on `gear-art`, `operator-art` and `deck-offline-art[data-kind="glyph"]`, `calc(var(--tile-art-scale) * min(100cqw, 100cqh))` on `fuel-dial` and `deck-offline-arc`)

Functional support:
- `test/functional/support/deckLook.ts` (`TILE_ART_SCALE`, `fuelArcThicknessPx`, `fuelValueSizePx`, `fuelEndSizePx`)
- `test/functional/support/deckViewPage.ts` (`expectDialFitsContent` scale-aware + centred; `scaledArtBox`, `expectArtRootBox`)

Functional specs:
- `test/functional/deck-look-acceptance.spec.ts` (art-root box check in the per-slot fit loop; dial fit through the updated helper; everything else stays)
- `test/functional/gear-toggle-harness.spec.ts` (two "gear-art fills the content box" checks -> scaled stack box)
- `test/functional/deck-look-offline-art.spec.ts` (Task 10's spec: scaled visible square, scaled arc thickness, glyph element rect = scaled wrapper, wrapper geometry unchanged)
- `test/functional/deck-look-variants.spec.ts` (pin the unchanged fuel value / `E`/`F` font sizes against the new helpers)

Check only (expected green unchanged; confirm during the run): `operator-mode-harness.spec.ts`, `fuel-harness.spec.ts`, `story-6-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, `story-9-acceptance.spec.ts`, `story-5/7-acceptance.spec.ts`, `deck-look-tile.spec.ts`, `deck-look-layout.spec.ts`, `deck-look-offline.spec.ts`, `deck-look-glass.spec.ts`, `edit-mode-harness.spec.ts`.

Out of scope: the offline resting art contract/DOM of Task 10 (only its scale changes), the label rename (Task 11), captions/values/labels/state words/state rings/radii/tile geometry, the glass block, `--offline-art-color` / `--offline-art-gap` values, the contrast model (colour-based; unchanged), the Story documents, the historical Task docs.

## Implementation instructions

### `deck.css`

- `:root`: add `--tile-art-scale: 0.85;` next to `--fuel-arc-thickness`; change `--fuel-arc-thickness: clamp(6px, 1.5vmin, 14px);` to `--fuel-arc-thickness: calc(clamp(6px, 1.5vmin, 14px) * var(--tile-art-scale));` (computed 6.2475 px at 1080 x 490, 11.9 px at 2700 x 1224; the live arc and the offline arc both read this token, so the ring thickness scales once).
- `gear-art` rule (committed, around line 287): add `transform: scale(var(--tile-art-scale));` (default `transform-origin: 50% 50%` = the content-box centre; do not set `transform-origin`). The glyph, the chevrons (`gear-art-motion`) and the gaps scale together; the inner `min(100cqw, ...)` formulas and the marker/gap tokens stay.
- `operator-art` rule (committed, around line 341): add `transform: scale(var(--tile-art-scale));`. The glyph, the marker and the gap scale together around the content-box centre; the `40%` marker width and the marker/gap tokens stay.
- `fuel-dial` rule (committed, around line 423): `block-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh)); inline-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh));`. `fuel-arc` stays `100% x 100%` of the dial; `fuel-value` and `fuel-end` fonts and the `10%` end insets stay (the ends are positioned in the dial, so they move inward with it and stay inside the dial).
- `deck-offline-art[data-kind="glyph"]` rule (from Task 10): add `transform: scale(var(--tile-art-scale));` (the masked element is the wrapper box; scaling it around its centre shrinks the contained glyph and keeps it centred).
- `deck-offline-arc` rule (from Task 10): `inline-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh)); block-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh));` (the arc's ring mask keeps `--fuel-arc-thickness`, already scaled).
- Nothing else changes: the face root, caption, `button-face-content`, the state rings, the glass block, `--offline-art-gap`, `--offline-art-color`, `--offline-band-*`, `--tile-size`/grid. No comment.

Expected numbers (token; DOM probes at the end of the implementation; before -> after):

| Element | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| operator glyph | 81.82 -> 69.55 px (DOM 69.54) | 223.33 -> 189.85 px (DOM 189.84) |
| operator marker | 39.54 x 4.41 -> 33.61 x 3.75 px | 101.08 x 7.2 -> 85.92 x 6.12 px (DOM 85.92 x 6.11) |
| gear glyph | 73.43 -> 62.42 px (DOM 62.41) | 209.73 -> 178.29 px (DOM 178.27) |
| gear chevron (`gear-art-motion`) | 12.8 -> 10.88 px | 20.8 -> 17.68 px |
| fuel dial | 89.17 -> 75.79 px (DOM 75.78) | 236.55 -> 201.07 px (DOM 201.06) |
| fuel ring thickness | 7.35 -> 6.2475 px | 14 -> 11.9 px |
| fuel ring hole (dial - 2 x thickness) | 74.47 -> 63.30 px | 208.55 -> 177.27 px |
| fuel value `100%` box (font unchanged) | 28.34 x 15.2 px, inside the hole | 47.72 x 25.59 px, inside the hole |
| `E`/`F` boxes (font unchanged, inside the dial) | 4.19 x 9.92 / 3.89 x 9.92 px | 6.06 x 14.41 / 5.66 x 14.41 px |
| offline visible square (glyph and arc) | 72.23 -> 61.40 px | 203.45 -> 172.93 px |
| offline glyph element rect (transformed wrapper) | 84.02 x 61.40 px | 214.80 x 172.94 px |
| offline arc element box | 61.40 px square | 172.93 px square |

Tile-edge margins after the scale (the clear margin the change request asks for): operator glyph left/right 21.51 / 45.82 px, top 23.22 / 48.30 px, bottom 19.80 / 43.35 px (before: 15.37 / 29.11, 16.54 / 30.56, 14.20 / 27.61); gear glyph left/right 25.07 / 51.60 px, top 23.22 / 48.29 px, bottom 26.93 / 54.92 px (chevron right 14.26 / 33.34, bottom 13.54 / 32.12 px); fuel dial left/right 18.39 / 40.20 px, top 23.22 / 48.28 px, bottom 13.56 / 32.14 px; offline visible square left/right 25.58 / 54.27 px, top 24.89 / 51.81 px, bottom 26.27 / 56.74 px. Operator/gear art stack boxes (transformed roots, `getBoundingClientRect`): 84.02 x 75.80 px at 1080 x 490 and 214.80 x 201.06 px at 2700 x 1224 (0.85 x the content box, centred).

### `support/deckLook.ts`

```ts
export const TILE_ART_SCALE = 0.85;
```
plus (private constants `FUEL_ARC_THICKNESS_MIN_PX = 6`, `FUEL_ARC_THICKNESS_VMIN = 1.5`, `FUEL_ARC_THICKNESS_MAX_PX = 14`):
```ts
export function fuelArcThicknessPx(viewportSize: ViewportSize): number {
  return TILE_ART_SCALE * clampPx(FUEL_ARC_THICKNESS_MIN_PX, FUEL_ARC_THICKNESS_VMIN * vminOf(viewportSize), FUEL_ARC_THICKNESS_MAX_PX);
}
```
and the unchanged text sizes as helpers (or reuse inline): `fuelValueSizePx(viewportSize)` = `clampPx(0.95 * 16, 3 * vminOf(viewportSize), 1.6 * 16)` (15.2 / 25.6 px) and `fuelEndSizePx(viewportSize)` = `clampPx(0.62 * 16, 1.6 * vminOf(viewportSize), 0.9 * 16)` (9.92 / 14.4 px). No other helper changes (`captionLinePx`, `offlineArtGapPx`, `facePaddingPx`, `labelSizePx`, `bandPaddingPx` stay).

### `support/deckViewPage.ts`

- Import `TILE_ART_SCALE` from `./deckLook.js`.
- `export function scaledArtBox(content: Box, scale: number): Box` -> `{ x: content.x + (1 - scale) * content.width / 2, y: content.y + (1 - scale) * content.height / 2, width: content.width * scale, height: content.height * scale }`.
- `export function expectArtRootBox(art: Box, artTag: string | null, content: Box, label: string): void`: `fuel-art` -> `sameFrame(art, content, BOX_TOLERANCE_PX)` with the message `${label}: the fuel-art art box fills the content box`; `operator-art` / `gear-art` -> `sameFrame(art, scaledArtBox(content, TILE_ART_SCALE), BOX_TOLERANCE_PX)` with the message `${label}: the ${artTag} art box is the scaled stack box (${TILE_ART_SCALE} x content, centred)`; any other tag throws a named error.
- `expectDialFitsContent(dial, content, label)`: keep the positive-size, square and `isInside` checks; change the side check to `const expectedSide = TILE_ART_SCALE * Math.min(content.width, content.height);` with the message `${label}: dial side ${dial.width}px equals ${TILE_ART_SCALE} x the smaller content side ${Math.min(content.width, content.height)}px`; add a centring check: `|dial centre - content centre| <= BOX_TOLERANCE_PX` on both axes (message naming both centres).

### `deck-look-acceptance.spec.ts`

- Per-slot fit loop (around line 2485): replace the `sameFrame(fit.art, fit.content)` check with `expectArtRootBox(fit.art, fit.artTag, fit.content, label)` (import it from `./support/deckViewPage.js`). The dial check (`expectDialFitsContent`) and `expectFuelDialFits` pick up the scaled expectation through the helper; `isInside(fuelValue, dial)` stays. The content-centre check of the artefact group (~1325-1337) stays and pins the centring (the scaled operator/gear art roots keep the content-box centre; `fuel-art` is unscaled).

### `gear-toggle-harness.spec.ts`

- ~324-330 and ~342-347: replace the two `sameFrame(coldArtBox, coldContentBox, ...)` / `sameFrame(artBox, contentBox, ...)` "gear-art fills the content box" checks with `expectArtRootBox(coldArtBox, GEAR_ART_TAG, coldContentBox, 'cold start')` and `expectArtRootBox(artBox, GEAR_ART_TAG, contentBox, label)` (import the helper; keep the non-zero height check; drop `sameFrame` from the import only if nothing else in the file uses it).

### `deck-look-variants.spec.ts`

- Fuel section (~376-387): pin the unchanged fonts - after `readTypography(FUEL_VALUE_TAG)` assert `value.fontSizePx` close to `fuelValueSizePx(viewport.size)` (15.2 / 25.6 px) and for the two `fuel-end` labels `endStyle.fontSizePx` close to `fuelEndSizePx(viewport.size)` (9.92 / 14.4 px), with the existing weight/colour checks. The glyph square/inside-content and `expectFuelDialFits` checks stay (they now pin the scaled sizes through the helper).

### `deck-look-offline-art.spec.ts` (Task 10's spec)

- Import `TILE_ART_SCALE`, `fuelArcThicknessPx` from `./support/deckLook.js`.
- `ART_EXPECTATIONS`: keep the wrapper `width`/`height`/insets/gap values (the wrapper box is unchanged - the measured Task 10 baseline is 98.85 x 72.23 / 252.70 x 203.45 px; the earlier 28vmin draft 78.11 / 215.45 px was superseded when the free column moved to 30vmin, and the Task 10/OfflineBannerBand/OfflineState docs carry the 72.23 / 203.45 values); the visible `square` becomes `TILE_ART_SCALE * min(width, height)` (61.40 px at 1080 x 490, 172.93 px at 2700 x 1224); `arcThickness` becomes `fuelArcThicknessPx(viewport.size)` (6.2475 / 11.9; the computed ring stop is `calc(100% - 6.2475px)` / `calc(100% - 11.9px)` and the existing `calc\(100% - (\d+(?:\.\d+)?)px\)` regexes in `deckViewPage.ts` and this spec accept four decimals - no regex change). Do not use `expectArtRootBox` for `deck-offline-art`: it describes the live art roots only. Handle the two kinds separately: the fuel wrapper stays full size with the arc at 0.85 x min(wrapper); the glyph element rect is the scaled wrapper. Both kinds must be covered (fuel-arc scaling as well as glyph).
- Geometry test (~272-372): compute the wrapper box from the slot and the token helpers as today (width, height, top/bottom/side insets). For `data-kind="fuel-arc"` the `deck-offline-art` element rect equals the wrapper box (checks unchanged); for `data-kind="glyph"` the element is transform-scaled, so its rect equals `scaledArtBox(wrapper, TILE_ART_SCALE)` (84.02 x 61.40 / 214.80 x 172.94 px, centred on the wrapper centre) - assert the glyph rect and the wrapper centre relation instead of the wrapper equality. For both kinds the visible `square = Math.min(art.box.width, art.box.height)` equals the new `square`; the arc box (fuel) is that square and centred in the wrapper; the caption/band/word/`expectOfflineBandSpansSlot` checks stay unchanged.
- `expectArtContract` (mask URL/colour/aria/text/arc DOM) and the contrast checks stay unchanged (no size dependence).

## Constraints

- One CSS token and the size/transform formulas only: no change to the live or offline art DOM, the plugin metadata, `ButtonPlugin.offlineArt`, the state rings, the captions/values/state words/labels fonts (the fuel value and E/F fonts must stay their sizes), the glass block, `--offline-art-color`/`--offline-art-gap`, the contrast model or the tile geometry. No new asset, no dependency, no comment in source or tests.
- The operator/gear `transform` keeps the default `transform-origin: 50% 50%` (the content-box centre) - the art-centre assertions of `deck-look-acceptance` depend on it.
- Do not edit the Story documents, the architecture documents or the historical Task documents (Tasks 01-11); Task 10's `deck-look-offline-art.spec.ts` is updated here for the scale only (its contract stays). Update this Task document's `## Progress` / `## Implementation Notes` and the Feature document Task Breakdown checkbox.
- The Task 11 developer's uncommitted changes (`operatorModeCatalog.ts` caption/title, `story-8-acceptance.spec.ts`, `picker-harness.spec.ts`, `deck-look-variants.spec.ts` label) are disjoint: keep the label `QUANTUM NAV.` in any line you touch.

## Verification

- `npm run typecheck`; `npm test`; `npm run build`; `npm run build:harness`; `npm run test:functional` - all green, zero skipped (record the counts).
- Probe on the built site at both viewports (record the DOM table in the Implementation Notes): `--tile-art-scale` 0.85 and the computed `--fuel-arc-thickness` (`calc(clamp(6px, 1.5vmin, 14px) * 0.85)`; arc mask stop `calc(100% - 6.2475px)` / `calc(100% - 11.9px)`), operator glyph/marker, gear glyph/chevron, fuel dial/arc/value/ends, offline wrapper/visible square/glyph rect and the tile-edge margins listed above; `scrollWidth`/`scrollHeight` unchanged; captions, values, the QDRIVE and DECOUPLE content boxes unchanged (98.84 x 89.17 / 252.70 x 236.55 px).
- Fit checks observed green: `expectDialFitsContent` (scaled dial, centred), the `calc(100% - (\d+(?:\.\d+)?)px)` thickness regexes read the four-decimal `6.2475px` / `11.9px` stop, `getBoundingClientRect`/`boundingBox` report the scaled visual sizes (marker 3.75 px, chevron 10.88 px, art roots 84.02 x 75.80 / 214.80 x 201.06 px) while `getComputedStyle`/`clientWidth`/`scrollWidth` keep the unscaled layout values (4.41 px, 12.8 px, 98.84 x 89.17 px) - read boxes for sizes and computed styles for fonts/tokens; no existing test asserts a marker or chevron flush with the content edge (marker inside the slot, marker y >= face midpoint, marker width > 0: all still hold), fuel value inside `insetBox(dial, thickness)` (63.30 / 177.27 px hole; `100%` 28.34 x 15.2 / 47.72 x 25.59 px), `E`/`F` inside the dial (4.19 x 9.92 / 3.89 x 9.92 and 6.06 x 14.41 / 5.66 x 14.41 px, in the dial's square corners outside the ring's outer circle), operator/gear glyph square inside content, marker/chevron non-intersection with the glyph, arrow/marker below the face midpoint, content scroll <= client, offline `deck-look-offline-art.spec.ts` (new square/thickness/glyph rect).
- Visual glance: screenshots at both viewports of the shared deck (8435) and the offline shared deck (8436) normal and edit mode - operator glyph + marker, gear-up/down glyph + chevron and the fuel dial visibly ~15 % smaller with a wider clear margin, all centred; captions, values, the E/F labels and the rings look unchanged; QDRIVE and Decouple tiles unchanged. At 1080 x 490 check specifically: the clearance between the 225/135-degree arc tips (end y 64.69 px of the dial) and the E/F boxes (y 65.87..75.79 px, ~1.18 px box clearance); the crispness of the CSS-masked icons under `transform: scale(0.85)` (diagonal edges on the small glyphs); the fuel-dial bottom margin 13.56 px against the 23.22 px top margin.
- Mutation checks: (1) setting `--tile-art-scale: 1` fails `expectDialFitsContent` (dial 89.17 vs expected 75.79 px), the operator/gear `expectArtRootBox` checks and the offline-art square/thickness expectations; (2) removing the `transform` from `operator-art` or `gear-art` fails the art-root box checks (`84.02 x 75.80` expected vs `98.84 x 89.17`); (3) changing the fuel value or E/F font sizes to scale with the dial fails the new `deck-look-variants` font-size assertions; (4) scaling `fuel-art` with a transform instead of sizing `fuel-dial` fails the fuel value font-size assertion and the `fuel-art` fills-content check; (5) scaling the dial but not `--fuel-arc-thickness` fails `fuelArcThicknessPx` in the offline-art spec and the ring-hole margin; (6) applying the transform to `deck-offline-arc` instead of the size formula (with the scaled token) would double-scale the ring thickness - the offline-art `arcThickness` expectation catches it.
