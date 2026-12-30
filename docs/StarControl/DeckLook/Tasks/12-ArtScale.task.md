# Task 12 - Tile art 15 % smaller, centred

## Dependencies

Task 10 (offline grey resting images; committed - strictly before this task, since Task 12 edits `deck-offline-art`/`deck-offline-arc` and `deck-look-offline-art.spec.ts`) - the offline resting art scales with the same token and this task updates the Task 10 spec expectations; Task 11 (`QUANTUM NAV.` label) is disjoint and may be committed before or after. Task 09 (glass finish) committed. User change request 2026-12-30 #3: the art inside the tiles is too large and comes too close to the tile edge - shrink it by about 15 % and keep it centred; the fuel displays change too; Quantum Travel (QDRIVE) and Decouple stay unchanged. Story ACs already updated: `DeckLook/Stories/DisplayVariants/DisplayVariants.story.md` (new AC: operator/gear/fuel art about 15 % smaller, centred, clear margin; QDRIVE and Decouple unchanged; captions, values, state words and rings keep their sizes) and `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.story.md` (AC 5: the offline image sits centred between caption and band "at the same reduced art size as the live art"). Design: `DeckLook/Stories/DisplayVariants/DisplayVariants.architecture.md` ("Art squares in the content box" + the art scale change-request note), `DeckLook/Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md` (decision "Art scale change request 2026-12-30 #3"), `DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.architecture.md` (resting art placement), `MobileDeck/Stories/OfflineState/OfflineState.architecture.md` (Look).

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 in the working tree on `0da0b50`, uncommitted, awaits review. No design change, no escalation; the implementation follows this Task and the Gemini-released contract v5. Task 11's `QUANTUM NAV.` label and the parallel PwaInstall Task 05 docs work are untouched; no dependency, no new asset, no comment in source or tests.

### Files

- `src/Application/Deck/View/deck.css` (21368 -> 21673 B minified): `:root` gets `--tile-art-scale: 0.85;` and `--fuel-arc-thickness: calc(clamp(6px, 1.5vmin, 14px) * var(--tile-art-scale));`; `transform: scale(var(--tile-art-scale));` appended to `gear-art` and `operator-art` (no `transform-origin`; both are `position: absolute; inset: 0` in `button-face-content`, so the default 50% 50% origin is the content-box centre); `fuel-dial` `block-size`/`inline-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh))`; `deck-offline-art[data-kind="glyph"]` `transform: scale(var(--tile-art-scale))`; `deck-offline-arc` `inline-size`/`block-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh))`. Nothing else changed: no rule on `fuel-art`, `fuel-arc`, `fuel-value`, `fuel-end`, captions, state rings, glass, `--offline-art-color`/`--offline-art-gap`, `--tile-size`/grid.
- `test/functional/support/deckLook.ts`: `TILE_ART_SCALE = 0.85`; private `FUEL_ARC_THICKNESS_MIN_PX = 6`, `FUEL_ARC_THICKNESS_VMIN = 1.5`, `FUEL_ARC_THICKNESS_MAX_PX = 14`, `FUEL_VALUE_SIZE_MIN_PX = 0.95 * ROOT_FONT_SIZE_PX`, `FUEL_VALUE_SIZE_VMIN = 3`, `FUEL_VALUE_SIZE_MAX_PX = 1.6 * ROOT_FONT_SIZE_PX`, `FUEL_END_SIZE_MIN_PX = 0.62 * ROOT_FONT_SIZE_PX`, `FUEL_END_SIZE_VMIN = 1.6`, `FUEL_END_SIZE_MAX_PX = 0.9 * ROOT_FONT_SIZE_PX`; `fuelArcThicknessPx(viewportSize)` = `TILE_ART_SCALE * clampPx(6, 1.5 vmin, 14)` (6.2475 / 11.9), `fuelValueSizePx(viewportSize)` (15.2 / 25.6), `fuelEndSizePx(viewportSize)` (9.92 / 14.4). No other helper changed.
- `test/functional/support/deckViewPage.ts`: imports `TILE_ART_SCALE` from `./deckLook.js`; `scaledArtBox(content, scale)`; `expectArtRootBox(art, artTag, content, label)` (`fuel-art` -> `sameFrame(art, content)` message `the fuel-art art box fills the content box`; `operator-art`/`gear-art` -> `sameFrame(art, scaledArtBox(content, TILE_ART_SCALE))` message `the <tag> art box is the scaled stack box (0.85 x content, centred)`; any other tag throws `unexpected art root <...>`); `expectDialFitsContent` keeps the positive-size, square and `isInside` checks, expects `dial.width` at `TILE_ART_SCALE * min(content.width, content.height)` (message `dial side Xpx equals 0.85 x the smaller content side Ypx`) and adds the two centre checks (|dial centre - content centre| <= `BOX_TOLERANCE_PX`, message naming both centres). `expectFuelDialFits` and `isInside(fuelValue, insetBox(dial, thickness))` stay.
- `test/functional/deck-look-acceptance.spec.ts`: the per-slot fit loop calls `expectArtRootBox(fit.art, fit.artTag, fit.content, label)` instead of `sameFrame(fit.art, fit.content)` (imports `expectArtRootBox`, drops the now unused `sameFrame`); the dial checks go through the updated helper; the content-centre check (`look.group` is the art-root rect) and everything else unchanged.
- `test/functional/gear-toggle-harness.spec.ts`: the two "gear-art fills the content box" checks are `expectArtRootBox(coldArtBox, GEAR_ART_TAG, coldContentBox, 'cold start')` and `expectArtRootBox(artBox, GEAR_ART_TAG, contentBox, label)`; the non-zero-height checks stay; `sameFrame` dropped from the import (unused elsewhere in the file).
- `test/functional/deck-look-variants.spec.ts`: fuel section pins the unchanged fonts - `expectPxClose(value.fontSizePx, fuelValueSizePx(viewport.size), 'fuel value size')` with the existing weight/colour checks, and `expectPxClose(endStyle.fontSizePx, fuelEndSizePx(viewport.size), 'fuel end <E|F> size')` per end; imports `fuelEndSizePx`, `fuelValueSizePx`.
- `test/functional/deck-look-offline-art.spec.ts`: imports `TILE_ART_SCALE`, `fuelArcThicknessPx`, `scaledArtBox`; `ART_EXPECTATIONS` keeps the wrapper `width`/`height`/insets/`gap`; `square` 61.4 / 172.93; `arcThickness` 6.2475 / 11.9; the token test also reads `--tile-art-scale` (`0.85`) and pins `expected.square` against `TILE_ART_SCALE * min(width, height)` and `expected.arcThickness` against `fuelArcThicknessPx(viewport.size)`; the geometry test computes the wrapper box from the slot and the token helpers and branches by kind - glyph: the element rect equals `scaledArtBox(wrapper, TILE_ART_SCALE)` and both centres equal the wrapper centre, visible square `min(element rect)` = 61.40 / 172.94; fuel: the element rect equals the wrapper box (unchanged), the arc box is the visible square (61.39 / 172.92 DOM) centred in the wrapper, the arc's own layout width (`getComputedStyle(arc).width`) equals the scaled square, ring thickness `arcThicknessPx` = `fuelArcThicknessPx`; caption/band/word/`expectOfflineBandSpansSlot` checks stay; `expectArtContract` and the contrast checks stay unchanged.

### Verification

- `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs); `npm test` 451/451 (0 failed, 0 skipped); `npm run build` + `npm run build:harness` green (`dist/site/deck.css` 21368 -> 21673 B, `dist/site/deck.js` 31443 B unchanged, `build/harness/deck-view-harness.js` 33761 B, `build/harness/live-state-harness.js` 8805 B); `npm run test:functional` 485 passed / 0 failed / 0 skipped (2.4 min, ten servers 8429-8438) - the same 485 tests (specs updated in place, none added or removed).
- Targeted runs before the full suite: `gear-toggle-harness` + `deck-look-variants` + `deck-look-offline-art` 41 passed; `deck-look-acceptance` 43 passed.
- Check-only specs all green unmodified: `operator-mode-harness`, `fuel-harness`, `story-5/6/7/8/9-acceptance`, `deck-look-tile`, `deck-look-layout`, `deck-look-offline`, `deck-look-glass`, `edit-mode-harness`.

### Probe (built site, standalone probe servers 8451 shared demo / 8452 shared offline, Chromium 161 / Playwright 1.66.1; deck-view harness page for the `100%` reading; zero page errors)

| Element | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| `--tile-art-scale` / computed `--fuel-arc-thickness` | `0.85` / `calc(clamp(6px, 1.5vmin, 14px) * 0.85)` | same |
| arc mask stop (live and offline) | `calc(100% - 6.2475px)` | `calc(100% - 11.9px)` |
| tile (unchanged) | 112.56 px | 281.48 px |
| content box (unchanged) | 98.84 x 89.17 px | 252.70 x 236.55 px |
| operator-art root | 84.02 x 75.80 px | 214.80 x 201.06 px |
| operator glyph | 69.54 x 69.54 px (expected 69.55, DOM 69.54) | 189.84 x 189.84 px (expected 189.85, DOM 189.84) |
| operator marker | 33.60 x 3.75 px | 85.92 x 6.11 px |
| gear-art root | 84.02 x 75.80 px | 214.80 x 201.06 px |
| gear glyph | 62.41 x 62.41 px (expected 62.42, DOM 62.41) | 178.27 x 178.27 px (expected 178.29, DOM 178.27) |
| gear chevron (`gear-art-motion`, deploying) | 10.88 x 10.88 px | 17.68 x 17.68 px |
| fuel-art / fuel-dial / fuel-arc | 98.84 x 89.17 / 75.78 / 75.78 px (expected dial 75.79, DOM 75.78) | 252.70 x 236.55 / 201.06 / 201.06 px (expected 201.07, DOM 201.06) |
| ring hole (dial - 2 x thickness) | 63.29 px (expected 63.30) | 177.26 px (expected 177.27) |
| `100%` value box (font unchanged) | 28.34 x 15.20 px, font 15.2, inside the hole | 47.72 x 25.59 px, font 25.6, inside the hole |
| `E` / `F` boxes (font unchanged) | 4.19 x 9.92 / 3.89 x 9.92 px, font 9.92 | 6.06 x 14.41 / 5.66 x 14.41 px, font 14.4 |
| live sample value box | `98%` 24.16 x 15.20 px | `95%` 39.33 x 25.59 px |
| QDRIVE content / DECOUPLE content | 98.84 x 89.17 px / 98.84 x 89.17 px | 252.70 x 236.55 px / 252.70 x 236.55 px |
| `scrollWidth` x `scrollHeight` | 1080 x 490 | 2700 x 1224 |
| offline glyph element rect (gear, operator) | 84.02 x 61.40 px (visible square 61.40) | 214.80 x 172.94 px (visible square 172.94) |
| offline fuel wrapper / arc | 98.84 x 72.23 px (no transform) / 61.39 x 61.39 px | 252.70 x 203.45 px (no transform) / 172.92 x 172.92 px |

- Tile-edge margins after the scale (from the element rects): operator glyph left/right 21.51 / 21.51 px (tablet 45.81 / 45.83), top 23.22 / 48.29, bottom 19.80 / 43.35; gear glyph left/right 25.07 / 25.08 (51.61 / 51.61), top 23.22 / 48.29, bottom 26.93 / 54.92; chevron right 14.27 / 33.34, bottom 13.55 / 32.13; fuel dial left/right 18.39 / 18.39 (40.20 / 40.22), top 23.22 / 48.28, bottom 13.56 / 32.14; offline visible square left/right 25.58 / 25.58 (54.27 / 54.27; fuel arc 25.58 / 25.59 and 54.28 / 54.28), top 24.89 / 51.81, bottom 26.28 / 56.74 (fuel arc 26.28 / 56.75).
- Arc tips vs `E`/`F` at 1080 x 490: dial y 211.94, height 75.78, outer radius 37.89 -> the 225/135-degree tips end at y = 249.83 + 37.89 x 0.7071 = 276.62 = 64.68 px of the dial; the `E`/`F` boxes span y 277.80..287.72 = 65.86..75.78 px of the dial -> 1.18 px box clearance (matches the design's 64.69 / 65.87 / 75.79).
- `getBoundingClientRect` reports the scaled visual sizes (marker 3.75, chevron 10.88, art roots 84.02 x 75.80 / 214.80 x 201.06) while computed styles keep the unscaled layout values; the mask stop reads the four-decimal `6.2475px` / `11.9px` through the unchanged `calc(100% - (\d+(?:\.\d+)?)px)` regexes.

### Visual look

Playwright screenshots of the shared deck and the offline shared deck at both viewports, normal and edit mode (`C:\Users\endre\AppData\Local\Temp\opencode\task12\{phone,tablet}-{shared,offline}-{normal,edit}.png`): operator glyph + marker, gear glyph + chevron and the fuel dial visibly ~15 % smaller with a wider clear margin, all centred; captions, values, the `E`/`F` labels and the state rings look unchanged; QDRIVE and DECOUPLE unchanged; offline grey glyphs and the 270-degree arcs smaller and centred between the caption and the band; edit mode (dashed rings, `EDIT MODE`, dimmed offline banner) unchanged. The CSS-masked icons stay crisp under `transform: scale(0.85)` in Chromium (the physical-phone crispness remains a manual check).

### Mutation checks (each applied alone, `npm run build:site`, targeted Playwright run, reverted and rebuilt)

1. `--tile-art-scale: 1`: offline-art tokens test (`the tile art scale token`: `"1"` against `"0.85"`), offline geometry (`visible square side` 18.96 px off), gear-toggle-harness cold start (`the gear-art art box is the scaled stack box`) and `deck-look-variants` (`fuel 70%: dial side 89.17px equals 0.85 x the smaller content side 89.17px`, and 236.55) failed at both viewports; `deck-look-acceptance` AC 5 failed at the first art tile (`gear-toggle slot 1`).
2. `transform` removed from `gear-art` and `operator-art`: gear-toggle-harness cold start failed (`the gear-art art box is the scaled stack box`), `deck-look-acceptance` AC 5 failed both viewports (`gear-toggle slot 1`).
3. Fuel fonts scaled with the dial: `deck-look-variants` `fuel value size: 12.92px against 15.2px` (21.76 against 25.6) failed both viewports; with only the `fuel-end` font scaled: `fuel end E size: 8.432px against 9.92px` (12.24 against 14.4) failed both viewports.
4. `fuel-art` transformed instead of `fuel-dial` sized (dial back to `min(100cqw, 100cqh)`, scaled token kept): `deck-look-acceptance` AC 5 failed both viewports (`h2-fuel slot 12: the fuel-art art box fills the content box`); `deck-look-variants` stayed green (the dial's rendered rect is 0.85 x its layout box, so the dial-side check still reads 75.79 / 201.07 against the same expectation, and the computed value font is unchanged) - the Task's predicted value font-size failure does not occur; the art-root box check is the catch.
5. Dial scaled, `--fuel-arc-thickness` left unscaled: `deck-look-offline-art` `arc ring thickness: 7.35px against 6.2475px` / `14px against 11.9px` failed both viewports; `fuel-harness` (9/9) and the acceptance fit checks stayed green (the `100%` value still fits the 61.08 px hole), so the ring-hole margin alone does not catch it - the `fuelArcThicknessPx` expectation does.
6. `transform: scale(var(--tile-art-scale))` on `deck-offline-arc` (size back to `min(100cqw, 100cqh)`, scaled token kept): NOT caught by the spec as first written (18/18 passed) - the arc's rect is still 61.40 / 172.94 and the computed mask stop still reads 6.2475 / 11.9 while the painted ring is 5.31 / 10.12 px (`getComputedStyle(arc).width` 72.23 / 203.45 against the rect); added the assertion `the arc element is sized to the scaled square (the ring mask paints at the token thickness)` - under the mutation it fails both viewports (`72.2344px against 61.4px`, `203.453px against 172.93px`), with the correct code it passes.

### Deviations

- Mutation checks 4 and 5 catch through a different assertion than the Task predicted (see above); no code change.
- The offline geometry test branches by kind: the wrapper box is computed from the slot and the token helpers (and pinned against the `ART_EXPECTATIONS` table), the measured element rect is checked against `scaledArtBox(wrapper, TILE_ART_SCALE)` for glyphs and against the wrapper for the fuel art; the caption/band reservation checks use the wrapper box; `min(element rect)` is the glyph visible square and the arc box the fuel visible square. `expectArtRootBox` is not used for `deck-offline-art`.
- One test-support addition beyond the Task list: the arc layout-width assertion in `deck-look-offline-art.spec.ts` (mutation check 6 needed it); `OfflineArtReport`/`readOfflineArt` are unchanged.
- The offline-art tokens test also reads `--tile-art-scale` (`0.85`) beside `--offline-art-color`/`--offline-art-gap`, and pins the `ART_EXPECTATIONS` `square`/`arcThickness` against `TILE_ART_SCALE * min(width, height)` and `fuelArcThicknessPx`.
- Sub-pixel rounding: the offline fuel arc renders 61.39 / 172.92 px and the offline glyph element rect 172.94 px at 2700 x 1224 against the table's 61.40 / 172.93 (all within the spec's 0.05 px tolerance); the DOM dial/hole read 75.78 / 63.29 and 201.06 / 177.26 against the token values 75.79 / 63.30 and 201.07 / 177.27.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted change set on `0da0b50` against the working tree: `src/Application/Deck/View/deck.css` (+8/-4), `test/functional/support/deckLook.ts` (+38), `test/functional/support/deckViewPage.ts` (+48/-2), `test/functional/deck-look-acceptance.spec.ts` (+2/-5), `test/functional/deck-look-variants.spec.ts` (+9/-1), `test/functional/gear-toggle-harness.spec.ts` (+3/-8), `test/functional/deck-look-offline-art.spec.ts` (+72/-29), `docs/StarControl/DeckLook/Tasks/12-ArtScale.task.md`, `docs/StarControl/DeckLook/DeckLook.feature.md`, `.agent/MEMORY.md`. The `docs/StarControl/PwaInstall/**` and MobileDeck architecture edits in the same tree are the parallel technical-architect work and were not reviewed.
- Verification: `npm run typecheck` exit 0 (Core import gate + five tsconfigs); `npm test` 451/451 passed, 0 failed, 0 skipped; `npm run build` green (`dist/site/deck.css` 21673 B, SHA-256 identical to `src/Application/Deck/View/deck.css`; `dist/site/deck.js` 31443 B); `npm run build:harness` green (`build/harness/deck-view-harness.js` 33761 B, `live-state-harness.js` 8805 B); `npm run test:functional` 485 passed (2.4 min), 0 failed / 0 skipped (Playwright reports only the pass count). No `test.only`, `.skip(` in `test/functional`; no comment added in the diff. Residue: `build/playwright-layouts` absent; root `starcontrol-layout.json` present (see Nit 1). Token arithmetic recomputed independently and matching the Task table and architecture doc: `1.5vmin` 7.35 / clamp 14 -> 6.2475 / 11.9 px; dial `0.85 x 89.17 = 75.79` / `0.85 x 236.55 = 201.07` px; hole 63.30 / 177.27 px; operator glyph `(89.17 - 4.41 - 2.94) x 0.85 = 69.55` / `(236.55 - 7.2 - 6) x 0.85 = 189.85` px; gear glyph `(89.17 - 12.8 - 2.94) x 0.85 = 62.42` / `(236.55 - 20.8 - 6) x 0.85 = 178.29` px; chevron 10.88 / 17.68 px; art stack 84.02 x 75.80 / 214.80 x 201.06 px; offline square `0.85 x 72.23 = 61.40` / `0.85 x 203.45 = 172.93` px; fuel value font 15.2 / 25.6 px and `E`/`F` font 9.92 / 14.4 px unchanged.

### Architecture
- Compliant. The change is confined to the View layer (`src/Application/Deck/View/deck.css`): one `:root` token, the `--fuel-arc-thickness` formula, two `transform`s (`gear-art`, `operator-art`), the `fuel-dial` size formula, the offline glyph `transform` and the `deck-offline-arc` size formula - 8 added / 4 removed lines, verified against the diff. No Core/Application/Infrastructure TypeScript, no UseCase/Service/Request/Response contract, no Task-class, no dependency direction or composition-root change; DDD and layer rules are not exercised by a CSS token plus functional-test support. `gear-art`/`operator-art` are `position: absolute; inset: 0` in `button-face-content` and carry no `transform-origin` (default 50% 50% = content-box centre); `fuel-art` and its root are untouched, so the fuel value text keeps its size; `deck-offline-art` wrapper geometry, `--offline-art-color`, `--offline-art-gap`, glass block, contrast model, rings, radii, face padding and grid tokens are unchanged. Clean-code rules hold: no comments, named constants (`TILE_ART_SCALE`, the `FUEL_ARC_THICKNESS_*` / `FUEL_VALUE_SIZE_*` / `FUEL_END_SIZE_*` tokens mirroring the CSS, matching existing helper style), small single-purpose functions, fail-fast named errors (`expectArtRootBox` unknown tag, missing dial/arc/value), no speculative generality, no duplication beyond the CSS's own `min(100cqw, 100cqh)` pattern. Test support placement (`test/functional/support/`) and reuse (`expectArtRootBox` in the acceptance fit loop and both gear-toggle harness checks; `expectDialFitsContent` centring check shared through `expectFuelDialFits`) follow the existing conventions; the new assertions are behaviour-pinning (transform scale, centred dial, scaled thresholds, unchanged fonts), not tautologies. The recorded deviations (mutation 6 caught only after the added arc layout-width assertion; mutations 4/5 caught by `fuel-art` fills-content and offline `arcThickness` instead of the predicted assertions; sub-pixel rounding within the 0.05 px tolerance) are accurate: the computed mask stop still reads `calc(100% - 6.2475px)` / `calc(100% - 11.9px)` under an arc transform, so the layout-width assertion is the right catch; the offline-art geometry test pins the real element rect (transformed wrapper for glyphs, wrapper for fuel) against the token-derived wrapper, so no coverage is lost.
- No security, performance or accessibility concerns found in the change (no new input, asset, request, DOM or dependency; three tile-local transforms and one `:root` token).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Hygiene | repo root `starcontrol-layout.json` | A 339 B, 21-slot layout file (the shared demo assignment) sits untracked/gitignored in the repo root, LastWriteTime 2026-12-30 17:12 (before this review; my `npm test` and `npm run test:functional` runs did not write it). Already acknowledged in MEMORY/follow-ups as manual/probe-session residue; no commit impact. | Delete it if the manual layout is no longer wanted; never stage it. |
| 2 | Nit | Tests | `test/functional/deck-look-offline-art.spec.ts:383-385` | The new arc layout-width read is an inline `evaluate` in the spec while the sibling offline-art reads go through `readOfflineArt` (`support/deckViewPage.ts`). Recorded as a deviation; no behaviour risk and only this spec needs it. | Leave as is; if a second spec needs the arc's layout width, expose it on `OfflineArtReport`. |

### Risks
- Masked glyph crispness under `transform: scale(0.85)` and the 1.18 px box clearance between the 225/135-degree arc tips and the `E`/`F` labels at 1080 x 490 are verified only in Chromium and on screenshots (the clearance reproduces arithmetically: tips at 64.68 px of the dial, `E`/`F` boxes 65.86..75.78 px). Likelihood low, impact cosmetic; reduce by keeping the physical-phone look (crispness, arc-tip gap, dial bottom margin 13.56 px vs top 23.22 px) on the manual-check list.
- `getBoundingClientRect`-based assertions on transformed elements depend on Chromium sub-pixel rounding (172.92 vs 172.93 px etc.); all observed gaps are within the spec's 0.05 px tolerance and deterministic in the pinned Chromium, so flake risk is minimal.

### Recommended actions
1. Commit the Task 12 change set (seven code/test files, this Task document, the `DeckLook.feature.md` Task 12 checkbox and the MEMORY entry), excluding the in-flight PwaInstall/MobileDeck architecture edits and untracked PwaInstall task docs in the same tree.
2. Delete the gitignored `starcontrol-layout.json` in the repo root if it is no longer needed (Nit 1).
3. Keep the physical-phone crispness / arc-tip clearance / dial-margin check on the manual list (already recorded in MEMORY).

### Open questions
- None blocking. The story AC wording "the fuel dial with its `E`/`F` ends ... drawn about 15 % smaller" is read per the released contract v5 design as: dial and ring shrink, `E`/`F` labels move inward with the dial and keep their font sizes (value and labels keep their sizes); the implementation follows that, and it is recorded in the architecture and MEMORY follow-ups.

Summary for the Project Owner: **approved with recommendations, released for commit.** No Blocker, Major or Minor findings; 2 Nits (gitignored root `starcontrol-layout.json` residue; one inline support read in the offline-art spec). The architecture is compliant: the change is a minimal View-layer CSS token/transform change with matching functional-test support updates. All gates were re-run by the reviewer and are green (`npm run typecheck`, `npm test` 451/451, `npm run build`, `npm run build:harness`, `npm run test:functional` 485 passed / 0 skipped), and the built `dist/site/deck.css` matches the source byte-for-byte.
