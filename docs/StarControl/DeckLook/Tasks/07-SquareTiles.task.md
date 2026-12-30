# Task 07 - Square tiles with the current tile height

## Dependencies

Task 06 (all DeckLook tasks done). User change request 2026-12-30: "Button quadratisch machen (aktuelle Höhe ist super)". The Story 1 acceptance text in `Stories/GridAndTileDimensions/GridAndTileDimensions.story.md` is already updated (square tiles, tile height unchanged from the previous layout); the design is `Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md` contract v4 (change-request note on the 8:7 decision).

## Size

S

## Progress

- [ ] Not started

## Goal

Make the fifteen tiles square while keeping the current tile height: `--tile-width` equals `--tile-height`, so the tiles grow from 118.91 x 135.89 px to 135.89 x 135.89 px at 1080 x 490 and from 297.02 x 339.46 px to 339.46 x 339.46 px at 2700 x 1224. The grid block widens (750.03 / 1873.54 px) and the free right column narrows (290.77 px = 26.9 % W / 728.54 px = 27.0 % W); every other DeckLook value (tile height, gaps, margins, left margin, settings button and its placement, type scale, radius, ring, focus offset, band, variants) stays. Update the measurement helpers and the spec texts that still name 8:7 / portrait or assume a width-bound fuel dial.

## Files to create / change

- `src/Application/Deck/View/deck.css` (`--tile-width`)
- `test/functional/support/deckLook.ts` (`TILE_ASPECT_RATIO`, `tileWidthPx`, `FREE_COLUMN_MIN_WIDTH_RATIO`)
- `test/functional/support/deckViewPage.ts` (`expectDialFitsContent` shared dial check, `expectFuelDialFits`)
- `test/functional/deck-look-layout.spec.ts` (AC 1 test title and ratio message)
- `test/functional/deck-look-acceptance.spec.ts` (AC 1 test title, ratio messages, the local dial check in the per-slot fit loop)

## Implementation instructions

### `deck.css`

- `:root`, line ~35: `--tile-width: calc(var(--tile-height) / 8 * 7);` becomes `--tile-width: var(--tile-height);` (square: width = height; the `/ 8 * 7` factor is dropped). Nothing else in `deck.css` changes: `deck-grid` keeps `repeat(5, var(--tile-width))` / `repeat(3, var(--tile-height))`, the gap, block margin and left margin tokens, the settings size, the type scale, radius, ring, the container-unit art rules (`fuel-art`/`gear-art`/`operator-art` use `min(100cqw, ...)` and need no change) and the band rules.

### `support/deckLook.ts`

- `TILE_ASPECT_RATIO = 1` (was `8 / 7`; it is the height/width ratio, now square).
- `tileWidthPx(viewportSize)` returns `tileHeightPx(viewportSize)` (drop the `/ 8 * 7`).
- `FREE_COLUMN_MIN_WIDTH_RATIO = 0.25` (was `0.3`; the free column is 26.92 % / 26.98 % of the width at the two viewports, so the old 30 % bound would fail; 25 % leaves about two points of margin while still catching an accidental wider grid or track growth).
- Everything else (gap, margins, grid width/height, free column, settings, radius, ring, type sizes, outline offset) is token-derived and unchanged; `gridWidthPx` and `freeColumnWidthPx` follow the new `tileWidthPx` automatically.

### `support/deckViewPage.ts` and `expectFuelDialFits`

- Add `export function expectDialFitsContent(dial: Box, content: Box, label: string): void`: the dial has a positive width and height, its width equals the **smaller** content side (`Math.abs(dial.width - Math.min(content.width, content.height)) <= BOX_TOLERANCE_PX`, message naming the dial side and the smaller content side), the dial is a square (`Math.abs(dial.width - dial.height) <= BOX_TOLERANCE_PX`) and lies inside the content box (`isInside(dial, content, BOX_TOLERANCE_PX)`).
- `expectFuelDialFits` calls `expectDialFitsContent(dial, fit.content, label)` instead of its local `dial.width === fit.content.width` check (keep the caption/content-scroll checks, the ring-hole check and the arc-thickness check).
- Why: the old assertion held only while the portrait tile made the content box wider-bound (dial = content width). With the square tile the content box is 122.17 x 112.48 px at 1080 x 490 and 310.66 x 294.52 px at 2700 x 1224, so the `min(100cqw, 100cqh)` dial is height-bound at 112.48 / 294.52 px (was 105.19 / 268.23). The smaller-side assertion expresses the contract for any tile aspect ratio.

### `deck-look-acceptance.spec.ts`

- In the per-slot fit loop (~L2492-2505, the `H2_FUEL_TYPE`/`QT_FUEL_TYPE` branch) replace the local positive-size/square/inside/width checks of the dial with `expectDialFitsContent(dial, fit.content, label)` (import it from `./support/deckViewPage.js`); keep the `fuelValue` inside the dial check.

### Spec titles and ratio messages

The AC 1 test titles must match the updated Story 1 text (square tiles, not portrait / 8:7):

- `deck-look-layout.spec.ts` (~L84): `AC 1: the deck shows one block of fifteen equal square tiles with equal gaps`; ratio message (~L99): `tile ratio ${slotBox.height / slotBox.width} against the square ratio 1`.
- `deck-look-acceptance.spec.ts` (~L1115): `AC 1: the deck page shows one 5 x 3 block of fifteen equal square tiles with equal gaps`; ratio messages (~L611, ~L1130): `against the square ratio 1`.
- No other test title, constant or message names the ratio or a derived width.

### Sweep (expected: no hits)

- `grep -nE "8:7|8 / 7|8/7|portrait|width-bound|118\.9|297\.0|665\.|1661|34\.8|105\.19|268\.23" test/functional` - only hits allowed are unrelated wording (e.g. "portrait orientation" if any) or none; fix any spec hit.
- `grep -nE "8:7|portrait|118\.9|375\.71|940\.70|665\.09|1661\.38|34\.8" docs/StarControl/DeckLook/Stories docs/StarControl/DeckLook/DeckLook.feature.md` - the living architecture docs are already updated to contract v4; only historical task docs (`Tasks/01-06` Implementation Notes/Review) and the reference description of the mobile screenshot ("portrait tiles" of the screenshot) may still contain them - leave those.

## Constraints

- CSS and test-support change only: no DOM, no plugin, no behaviour, no new token beyond the value change of `--tile-width`; every other DeckLook token can stay byte-identical.
- Do not edit the Story text (`GridAndTileDimensions.story.md` is already updated by the Project Owner); do not rewrite the historical `Implementation Notes` / `Review` sections of `Tasks/01-06`.
- Keep the sub-pixel tolerances (`BOX_TOLERANCE_PX`) in the dial check; no comment, no new dependency.

## Verification

- `npm run typecheck`; `npm test` 438/438; `npm run build` (`dist/site/deck.css` carries `--tile-width: var(--tile-height);` and no `/ 8 * 7`); `npm run build:harness`; `npm run test:functional` 413 passed / 0 skipped (no skip added; the AC 1 titles and the dial check updated).
- Measurements (probe on the built site at both viewports; record in the Implementation Notes):
  - 1080 x 490: tile 135.89 x 135.89 px, gap 17.64 px, grid block 750.03 x 442.96 px at (39.20, 23.52), grid right edge 789.23 px, free right column 290.77 px (26.9 % W), settings button 44 px at x 1012.48..1056.48, y 422.48..466.48 (223.25 px clear left of the gear), content box 122.17 x 112.48 px, fuel dial 112.48 px, gear glyph 96.73 px, operator glyph 105.13 px.
  - 2700 x 1224: tile 339.46 x 339.46 px, gap 44.06 px, grid block 1873.54 x 1106.50 px at (97.92, 58.75), grid right edge 1971.46 px, free right column 728.54 px (27.0 % W), settings button 96 px at x 2545.25..2641.25, y 1069.25..1165.25 (573.79 px clear left of the gear), content box 310.66 x 294.52 px, fuel dial 294.52 px, gear glyph 267.70 px, operator glyph 281.32 px (was the width-bound 268.23).
  - Tile height is unchanged (135.89 / 339.46 px); all six gaps, the top/bottom margins (23.52 / 58.75 px) and the left margin (39.20 / 97.92 px) are unchanged.
- Fit stays green: `QUANTUM NAVIGATION` caption one line, `DECOUPLED`, `100%` in the ring hole, the gear chevron non-intersection, the operator glyph square, the fuel/gear/operator content-scroll assertions and the offline band word clear of the corners all pass at the wider tile (`deck-look-tile`, `deck-look-layout`, `deck-look-offline`, `deck-look-variants`, `deck-look-acceptance` and `story-3/5/6/7/8/9`).
- One visual look (Playwright screenshot at both viewports or the phone): the grown fuel dial (112.48 / 294.52 px), the 281.32 px operator glyph at 2700 x 1224 and the `EDIT MODE` indicator left of the gear inside the 290.77 px free column; record it in the notes.
- Mutation check: restoring `--tile-width: calc(var(--tile-height) / 8 * 7)` fails the AC 1 ratio test in `deck-look-layout.spec.ts` and `deck-look-acceptance.spec.ts` at both viewports (tile width and ratio 1), and the AC 2 grid-width/free-column assertions.
