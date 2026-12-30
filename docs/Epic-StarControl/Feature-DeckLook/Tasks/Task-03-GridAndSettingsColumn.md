# Task 03 — Grid arrangement, free right column and settings placement

## Dependencies

Task 02

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Arrange the 5 x 3 grid like the mobile reference: one block of fifteen equal 8:7 portrait tiles with equal gaps, clear left/top/bottom margins and a free right column, with the settings gear bottom-right in that column at 44 px or more, at the same proportions on both viewports and without scrollbars.

## Files to create / change

- `src/Application/Deck/View/deck.css` (`deck-page`, `deck-grid`, `deck-settings-button` layout; the fuel, gear and operator art squares in the narrower content box)
- `test/functional/deck-layout.spec.ts` (the two old bottom-row assertions)
- `test/functional/deck-look-layout.spec.ts` (new)

## Implementation instructions

### Tokens and layout CSS

Add to `:root`:

```css
--tile-gap: 3.6vmin;
--deck-block-margin: 4.8vmin;
--deck-left-margin: 8vmin;
--tile-height: calc((100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 2 * var(--deck-block-margin) - 2 * var(--tile-gap)) / 3);
--tile-width: calc(var(--tile-height) / 8 * 7);
--settings-size: clamp(44px, 8vmin, 96px);
```

- `deck-page`: `display: grid; grid-template-columns: auto minmax(0, 1fr);` over the existing `inline-size: 100dvw; block-size: 100dvh; box-sizing: border-box; padding: env(...); overflow: hidden;` and the contour background. The children stay `deck-grid` (column 1) and `deck-settings-button` (column 2); no DOM change.
- `deck-grid`: `grid-template-columns: repeat(5, var(--tile-width)); grid-template-rows: repeat(3, var(--tile-height)); gap: var(--tile-gap); align-self: start; justify-self: start; margin-block: var(--deck-block-margin); margin-inline-start: var(--deck-left-margin);` (keep `min-inline-size/min-block-size: 0`; drop the old `1fr` tracks and the `clamp` gap).
- `deck-settings-button`: `display: flex; justify-content: flex-end; align-items: center; gap: clamp(6px, 1.6vmin, 20px); align-self: end; justify-self: stretch; padding: 0 var(--deck-block-margin) var(--deck-block-margin) 0;` (drop the old `padding: 4px`). Keep `align-items: center` with the gear pinned to the bottom-right padding edge: the indicator text (`white-space: nowrap`) appears to the left of the gear without changing the row height (its `min-block-size: 1em` is reserved in normal mode), so the gear never moves vertically off the grid baseline.
- `deck-settings-button button`: `inline-size: var(--settings-size); block-size: var(--settings-size); min-inline-size: 44px; min-block-size: 44px;` (keep the grid place-items, round, transparent background, `color: var(--gear-color)`).
- `deck-settings-button svg`: `inline-size: 52%; block-size: 52%;` (was fixed 28 px).
- `edit-mode-indicator`: drop `margin-inline-end: auto` (it sits directly left of the gear; the gear stays at the right edge because the row is `justify-content: flex-end`; the reserved `min-block-size: 1em` and `white-space: nowrap` keep toggling shift-free).
- Safe areas: `deck-page` keeps `padding: env(safe-area-inset-*)`; the tile-height formula subtracts the top/bottom insets, and the settings row's right/bottom padding uses the block margin inside that padding, so the gear stays clear of the insets.

Expected geometry at the two viewports (token-derived; pin them in the spec with a 0.5 px tolerance):

| | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| tile | 118.91 x 135.89 px | 297.02 x 339.46 px |
| gap | 17.64 px | 44.06 px |
| grid block | (39.20, 23.52), 665.09 x 442.96 px | (97.92, 58.75), 1661.38 x 1106.50 px |
| grid bottom / right | 466.48 / 704.29 px | 1165.25 / 1759.30 px |
| free right column | 375.71 px (34.8 % W) | 940.70 px (34.8 % W) |
| settings button | 44 px at x 1012.48..1056.48, y 422.48..466.48 | 96 px at x 2545.25..2641.25, y 1069.25..1165.25 |

### Art squares in the portrait content box

At the new 8:7 tiles the content box is taller than it is wide (1080 x 490: 105.19 x 112.48 px; 2700 x 1224: 268.23 x 294.52 px). The current height-driven squares - `fuel-dial`, `gear-art-glyph` and `operator-art-glyph` with `block-size: 100%; aspect-ratio: 1; max-inline-size: 100%` - then overflow horizontally: the dial and gear glyph become 112.48 / 294.52 px wide (`button-face-content` `scrollWidth` 112 > 105 and 295 > 268) and the operator glyph 281.33 in a 268.23 content at 2700 x 1224. The existing content `scrollWidth <= clientWidth` assertions of `story-6-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, `story-9-acceptance.spec.ts`, `gear-toggle-harness.spec.ts`, `operator-mode-harness.spec.ts` and `fuel-harness.spec.ts` fail until this is fixed here (Task 05 only asserts the result). Design amendment 2026-12-30 (Gemini): size all three art squares from container units in Task 03, with the 8:7 grid.

```css
fuel-art { container-type: size; }
fuel-dial {
  block-size: min(100cqw, 100cqh);
  inline-size: min(100cqw, 100cqh);
}

gear-art {
  --gear-art-marker-size: clamp(0.8rem, 2.2vmin, 1.3rem);
  --gear-art-chevron-gap: clamp(2px, 0.6vmin, 6px);
  container-type: size;
  align-items: start;
  justify-items: center;
}
gear-art-motion {
  inline-size: var(--gear-art-marker-size);
  block-size: var(--gear-art-marker-size);
}
gear-art-glyph {
  block-size: min(100cqw, 100cqh - var(--gear-art-marker-size) - var(--gear-art-chevron-gap));
  inline-size: min(100cqw, 100cqh - var(--gear-art-marker-size) - var(--gear-art-chevron-gap));
}

operator-art {
  --operator-art-marker-block: clamp(0.25rem, 0.9vmin, 0.45rem);
  --operator-art-gap: clamp(2px, 0.6vmin, 6px);
  container-type: size;
  row-gap: var(--operator-art-gap);
}
operator-art-marker { block-size: var(--operator-art-marker-block); }
operator-art-glyph {
  block-size: min(100cqw, 100cqh - var(--operator-art-marker-block) - var(--operator-art-gap));
  inline-size: min(100cqw, 100cqh - var(--operator-art-marker-block) - var(--operator-art-gap));
}
```

- The three rules replace the `block-size: 100%` / `aspect-ratio: 1` sizing of `fuel-dial`, `gear-art-glyph` and `operator-art-glyph` (drop `aspect-ratio: 1` from all three; `max-inline-size`/`max-block-size` may stay or go); each element keeps its display, position, mask, background and radius rules (`fuel-dial` keeps `position: relative; display: grid; place-items: center`; `gear-art-glyph` and `operator-art-glyph` keep `display: block`). `fuel-art`, `gear-art` and `operator-art` keep `position: absolute; inset: 0; display: grid` and their zero padding/border; `gear-art` replaces `place-items: center` with `align-items: start; justify-items: center`; `operator-art` keeps `grid-template-rows: 1fr auto; justify-items: center; align-items: center`. `gear-art-motion` takes both dimensions from `--gear-art-marker-size` (drop its `aspect-ratio: 1`). The two existing literals of `operator-art` (`row-gap` and the marker's `block-size`) become the custom properties so the `1fr` row and the glyph subtraction cannot drift apart; the marker's 40 % `inline-size` stays. These are the three art roots that get `container-type: size`; container units resolve against the nearest ancestor size container, so never define the `100cqw`/`100cqh` expression on the art root itself, and keep zero padding/border on all three art roots so the container box equals the content box.
- **Gear chevron**: the glyph is top-aligned in `gear-art` and reserves the marker row plus a gap, so the bottom-right chevron never intersects the glyph box (with a full-width 105.19 / 268.23 square the chevron at the bottom-right overlaps it and `intersects(markerBox, glyphBox) === false` in story-6 and `gear-toggle-harness` fails). The reservation is permanent across the four gear states, so the glyph does not jump when the chevron appears; `gear-art` still fills the content box (`sameFrame`), the marker stays inside the slot and below the face midpoint, and the glyph stays a square inside the content box. Check that no later rule in `deck.css` re-declares `block-size: 100%`, `aspect-ratio: 1` or `place-items: center` on `gear-art`, `fuel-dial`, `gear-art-glyph` or `operator-art-glyph` (cascade order).
- Measured with the Task 02 type and padding at the geometry above (Chromium 161, real CSS): fuel dial 105.19 / 268.23 px square; gear glyph 96.73 / 267.70 px square with a 2.95 / 6.02 px gap above the 12.8 / 20.8 px chevron (no intersection, marker below the face midpoint); operator glyph 105.13 / 268.23 px square; all three content boxes have `scrollWidth <= clientWidth` and `scrollHeight <= clientHeight`; the glyph boxes lie inside the content box. The gear glyph sits at the content top, flush under the caption row; the icon's own mask padding and the physical-phone look are a manual check (recorded in the feature follow-ups).

### `deck-layout.spec.ts`

Only the test `'fills the viewport without scrolling and keeps every slot inside'` changes: its two assertions `gridBox.y + gridBox.height <= settingsRowBox.y ...` describe the removed bottom settings row. Replace them with the new relation and keep everything else:

- `expect(settingsRowBox.x).toBeGreaterThanOrEqual(gridBox.x + gridBox.width - BOX_TOLERANCE_PX);` (the settings row starts at or right of the grid's right edge - the free column)
- `expect(settingsRowBox.x + settingsRowBox.width).toBeLessThanOrEqual(metrics.innerWidth + BOX_TOLERANCE_PX);`
- `expect(settingsRowBox.y + settingsRowBox.height).toBeLessThanOrEqual(metrics.innerHeight + BOX_TOLERANCE_PX);`

The five-slot-count, settings-centre-ratio, no-overlap, no-indicator and focus tests stay unchanged and keep passing (settings centre ratios 0.958 / 0.907 at 1080 x 490 and 0.960 / 0.913 at 2700 x 1224; the 4 px focus reach stays inside the viewport).

### `deck-look-layout.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop on the real demo page 8429 (`openDeck`; `awaitFontsReady` is inside `openDeckAt`). Compute the token values from the viewport size in Node (`vmin = Math.min(width, height) / 100`) and pin the table above.

1. **AC 1 - one block of fifteen equal portrait tiles with equal gaps**: 15 slot boxes; every width equals the expected tile width, every height the expected tile height (± 0.5 px); each tile's height / width = 8 / 7 (± 0.01); 5 distinct x and 3 distinct y; sort the distinct x and y: the four column gaps and the two row gaps are all equal (one value, 3.6vmin ± 0.5 px) and match the expected gap.
2. **AC 2 - margins and a free right column**: grid block box begins at (left margin 8vmin, block margin 4.8vmin) and ends at the expected right/bottom edges (± 0.5 px); top and bottom margins are equal; the free right column is `innerWidth - grid right edge`, at least 30 % of the width, and contains the settings row.
3. **AC 3 - contour background, darker tiles, rounded corners**: `getComputedStyle(deck-page).backgroundImage` contains `/assets/contour.svg`; the contour request is `200` with `image/svg+xml`; relative luminance of the tile (`--slot-bg` on the slot) is below the page's (`--deck-bg`); computed slot `border-radius` equals 2.6vmin (or >= 8 px) and the slot's border-radius is applied to the empty placeholder too.
4. **AC 4 - settings gear bottom right in the free column**: the settings button box is at least 44 x 44 px; its left edge is at or right of the grid's right edge; centre ratios above 0.75 W and 0.85 H; the bottom edge lies within 0.5 px of the grid's bottom edge; no intersection with any of the 15 slot boxes; the gear SVG is visible inside the button.
5. **AC 5 - no page pill, no lock badges**: `deck-page` children are exactly `['deck-grid', 'deck-settings-button']`; `deck-grid` innerText is empty, its children are 15 `deck-slot` elements; no text node in the body besides none (the existing Story 1 walk) and no element with an image role besides the settings SVG; no other custom element in the body.
6. **AC 6 - same proportions at both viewports, no scrollbars** (one test using `page.setViewportSize`): measure at 2700 x 1224 and then at 1080 x 490 in the same test: at both, `scrollWidth <= innerWidth`, `scrollHeight <= innerHeight`, every slot box and the settings button box lie inside the viewport; normalised values match across the two measurements - tile height / width ratio (|diff| <= 0.005), gap / height (<= 0.003), left margin / height, block margin / height, free column / width (<= 0.005).

## Constraints

- CSS layout only: no DOM change, no behaviour change, no band or variant rules (Tasks 04/05), no new server or config. The art-square rules above are geometry fitting for the new content box, not a variant restyle: no colour, weight, label or content change.
- The settings button keeps its `aria-label="Settings"`, `aria-pressed` and the gear SVG; the 44 px minimum and the focus ring inside the viewport hold.
- No comment; no new dependency.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, `npm run test:functional` all green (the fit specs run at the new narrow tiles: caption/value/art fit assertions must pass unchanged; the content `scrollWidth`/`scrollHeight` assertions of story-6/8/9 and the gear/operator/fuel harness specs pass only with the three art-square rules in place; record the measured caption and value widths for `QUANTUM NAVIGATION`, `DECOUPLED`, the fuel dial value and the operator glyph in the task notes; a clamp token moves only if the measurement says so, recorded in the notes).
- Probes: box table above at both viewports; `document.documentElement.scrollWidth/Height` equal to the viewport; settings button box and grid edge; fuel dial, gear glyph and operator glyph boxes and content scroll metrics as listed above; gear chevron disjoint from the glyph box at both viewports.
- Mutation checks: `--tile-width` with a different ratio fails AC 1; gap 5vmin fails the equal-gap/expected-gap assertion; settings moved into the grid row fails the free-column and no-overlap assertions; dropping the contour background fails AC 3; restoring `block-size: 100%` on `fuel-dial`, `gear-art-glyph` or `operator-art-glyph` (or dropping `container-type: size` on its art root) fails the existing content `scrollWidth` assertions; restoring `place-items: center` on `gear-art` or removing the chevron reservation fails the gear marker non-intersection assertion.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `d1ad1a9` (Task 02), not committed. The task, including the Contract v2 container-unit art-square amendment, was implemented as written; no design change was needed.

### Files

- `src/Application/Deck/View/deck.css`: `:root` gains `--tile-gap: 3.6vmin`, `--deck-block-margin: 4.8vmin`, `--deck-left-margin: 8vmin`, `--tile-height` (the `100dvh - env(safe-area-inset-*) - 2 * block margin - 2 * gap` / 3 formula), `--tile-width: calc(var(--tile-height) / 8 * 7)`, `--settings-size: clamp(44px, 8vmin, 96px)` after `--tile-ring-width`. `deck-page` keeps its single grid with `grid-template-columns: auto minmax(0, 1fr)` replacing `grid-template-rows: 1fr auto` (the one implicit row stretches to the page content box, so `align-self: start` on `deck-grid` and `align-self: end` on `deck-settings-button` pin them top and bottom). `deck-grid`: explicit `repeat(5, var(--tile-width))` / `repeat(3, var(--tile-height))` tracks, `gap: var(--tile-gap)`, `align-self/justify-self: start`, `margin-block: var(--deck-block-margin)`, `margin-inline-start: var(--deck-left-margin)`; `min-inline-size/min-block-size: 0` kept. `deck-settings-button`: flex with `gap: clamp(6px, 1.6vmin, 20px)`, `align-self: end`, `justify-self: stretch`, `padding: 0 var(--deck-block-margin) var(--deck-block-margin) 0` (old `padding: 4px` gone). `deck-settings-button button` gets `inline-size`/`block-size: var(--settings-size)` beside the 44 px minimums; `deck-settings-button svg` 52 % on both axes; `edit-mode-indicator` drops `margin-inline-end: auto`. Art squares: `fuel-art` `container-type: size`, `fuel-dial` `block-size`/`inline-size: min(100cqw, 100cqh)` (height-driven `block-size: 100%`, `max-*` and `aspect-ratio: 1` dropped); `gear-art` defines `--gear-art-marker-size: clamp(0.8rem, 2.2vmin, 1.3rem)` and `--gear-art-chevron-gap: clamp(2px, 0.6vmin, 6px)`, `container-type: size`, `align-items: start; justify-items: center` (was `place-items: center`), `gear-art-glyph` `min(100cqw, 100cqh - marker - gap)` on both axes, `gear-art-motion` `inline-size`/`block-size: var(--gear-art-marker-size)` (its `aspect-ratio: 1` dropped); `operator-art` defines `--operator-art-marker-block: clamp(0.25rem, 0.9vmin, 0.45rem)` and `--operator-art-gap: clamp(2px, 0.6vmin, 6px)`, `container-type: size`, `row-gap: var(--operator-art-gap)`, `operator-art-glyph` `min(100cqw, 100cqh - marker-block - gap)` on both axes, `operator-art-marker` `block-size: var(--operator-art-marker-block)` (its 40 % inline size kept). No later rule re-declares `block-size: 100%`, `aspect-ratio: 1` or `place-items: center` on these elements. No comment, no DOM, no behaviour change, no new dependency.
- `test/functional/deck-layout.spec.ts`: only `'fills the viewport without scrolling and keeps every slot inside'` changed; its two bottom-row assertions are replaced by `settingsRowBox.x >= gridBox.x + gridBox.width - BOX_TOLERANCE_PX`, `settingsRowBox.x + width <= innerWidth + tolerance` and `settingsRowBox.y + height <= innerHeight + tolerance`. Every other test untouched.
- `test/functional/deck-look-layout.spec.ts` (new, 11 tests = 5 per viewport + 1 cross-viewport AC 6): own `pageErrors` fixture, `VIEWPORTS` loop on the real 8429 demo page (`openDeck`), Node token math (`vmin = min(width, height) / 100`, the clamp/max tokens and the tile-height formula) reproduces the design table. AC 1: 15 slot boxes, each 118.91 x 135.89 / 297.02 x 339.46 px (± 0.5), per-tile ratio 8:7 (± 0.01), 5 distinct x and 3 distinct y (tolerance-clustered), the four column gaps + two row gaps = 3.6vmin (± 0.5) and equal to one value; AC 2: grid at (8vmin, 4.8vmin), size 665.09 x 442.96 / 1661.38 x 1106.50 px, bottom margin = top margin, free column = `innerWidth - grid right` = 375.71 / 940.70 px (>= 30 % W) and contains the settings row; AC 3: `backgroundImage` contains `/assets/contour.svg`, the contour response is 200 `image/svg+xml`, every slot's background luminance is below the page's, every slot (all 15 are empty placeholders on 8429) has radius `max(8px, 2.6vmin)`; AC 4: settings button >= 44 px and equal to the `--settings-size` token, left edge at/right of the grid right edge, centre ratios > 0.75 W / 0.85 H, bottom edge within 0.5 px of the grid bottom edge, no intersection with any slot, gear SVG visible and inside the button; AC 5: `deck-page` children `['deck-grid', 'deck-settings-button']`, empty grid innerText, 15 `deck-slot` children, no text node in the body, the only imagery is the settings SVG, the only custom elements are `deck-grid`, `deck-page`, `deck-settings-button`, `deck-slot`, `edit-mode-indicator`; AC 6 (one test, `page.setViewportSize` 2700 x 1224 then 1080 x 490): no scrollbars, every slot and the settings button inside the viewport, and |diff| across the two measurements for tile ratio <= 0.005, gap / height <= 0.003, left margin / height, block margin / height and free column / width <= 0.005.

### Probes (Chromium 161, real CSS, fonts loaded)

- Real 8429 page (`openDeck`), 2700 x 1224: `document` scroll 2700 x 1224 (no scrollbars); grid box (97.91, 58.75) 1661.33 x 1106.48 px (right 1759.24, bottom 1165.23); tile 297.02 x 339.45 px (grid template columns 297.016px, rows 339.453px), gap 44.064 px; settings row (1759.23, 1069.25) 940.77 x 154.75 (free column 940.77 px); settings button 96 x 96 at x 2545.25..2641.25, y 1069.25..1165.25.
- Real 8429 page, 1080 x 490: `document` scroll 1080 x 490; grid box (39.19, 23.52) 665.03 x 442.92 px (right 704.22, bottom 466.44); tile 118.91 x 135.89 px (templates 118.906px / 135.891px), gap 17.64 px; settings row (704.22, 422.48) 375.78 x 67.52 (free column 375.78 px); settings button 44 x 44 at x 1012.48..1056.48, y 422.48..466.48. DOM boxes differ from the token table by at most 0.07 px (layout-unit rounding).
- Harness (gear `deploying`, decouple `decoupled`, operator `quantum-navigation` active, h2 fuel `1` = `100%`), 1080 x 490 / 2700 x 1224: face content box 105.19 x 112.5 / 268.23 x 294.52 px; all four content boxes `scrollWidth == clientWidth` (105 = 105 / 268 = 268) and `scrollHeight == clientHeight` (113 = 113 / 295 = 295). Fuel dial 105.19 x 105.19 / 268.23 x 268.23 px; fuel value `100%` 28.34 x 15.2 / 47.72 x 25.59 px; dial scroll metrics fit. Gear art equals the content box; glyph 96.75 x 96.75 / 267.70 x 267.70 px top-aligned; chevron 12.8 / 20.8 px at the bottom-right with a 2.95 / 6.02 px gap above it, below the face midpoint, no intersection. Operator glyph 105.14 x 105.14 / 268.23 x 268.23 px, marker 42.06 x 4.41 / 107.28 x 7.19 px.
- Text widths inside the narrow content box: `QUANTUM NAVIGATION` caption 84.95 / 141.72 px (content 105.19 / 268.23); `DECOUPLED` value 73.08 / 182.50 px; fuel value `100%` 28.34 / 47.72 px; operator glyph 105.14 / 268.23 px. No clamp token moved.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 438/438.
- `npm run build` -> exit 0; `dist/site/deck.css` 17641 B (was 16418 B), `dist/site/deck.js` 30453 B and `dist/site/assets/contour.svg` 4227 B unchanged, fonts unchanged.
- `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
- `npm run test:functional` -> exit 0; 345 passed / 0 skipped (1.5 min): the 334 existing tests (only the two edited `deck-layout.spec.ts` assertions) plus the 11 new `deck-look-layout.spec.ts` tests; the fit specs pass at the new narrow tiles with the art-square rules. After the mutation checks were reverted, `npm run build`, `npm run build:harness` and `npx playwright test` -> 345 passed / 0 skipped again.
- Mutation checks (each applied alone, site rebuilt, reverted):
  1. `--tile-width` `/ 8 * 8` (square tiles): `deck-look-layout` 4 failed / 7 passed - AC 1 `tile width: 339.45px against 297.02px` and `135.89px against 118.91px`, AC 2 grid width at both viewports.
  2. `--tile-gap: 5vmin`: 4 failed (tile widths and grid width at both viewports); `deck-grid { gap: 5vmin }` alone (tile height untouched): 6 failed - AC 1 `tile gap: 61.18px against 44.06px` / `24.50px against 17.64px`, AC 2 grid width, AC 4 settings button bottom edge.
  3. Settings button moved into grid column 1 row 1: 5 failed - AC 2 left margin and free-column containment, AC 4 no-overlap, AC 6 free-column ratio.
  4. Contour URL dropped from the `deck-page` background: 2 failed - AC 3 `page background image` at both viewports.
  5. `fuel-dial` back to `block-size: 100%; max-inline-size: 100%; max-block-size: 100%; aspect-ratio: 1`: `fuel-harness` 2 failed (`100%: the content has no horizontal scroll overflow`, both viewports).
  6. `gear-art-glyph` back to `block-size: 100%; aspect-ratio: 1`: `gear-toggle-harness` 1 failed (`2700 x 1224 retracted: the glyph lies inside the content box`) and `story-6-acceptance` 2 failed (`retracted: the face content has no horizontal overflow`, both viewports).
  7. `operator-art-glyph` back to `block-size: 100%; aspect-ratio: 1`: `operator-mode-harness` 1 failed (`2700 x 1224 flight: the glyph lies inside the content box`).
  8. `container-type: size` dropped from `fuel-art`: `fuel-harness` 2 failed (content horizontal scroll overflow, both viewports).
  9. `gear-art` back to `place-items: center` (reservation kept): `gear-toggle-harness` 1 failed (`2700 x 1224 deploying: the marker does not intersect the glyph`).
  10. Chevron reservation removed (`min(100cqw, 100cqh)` on the top-aligned glyph): `gear-toggle-harness` 1 failed (`1080 x 490 deploying: the marker does not intersect the glyph`; at 2700 x 1224 the glyph is width-bound at 268.23 px and stays clear of the 20.8 px chevron, so only the phone viewport catches this mutation).

### Deviations and open points

- `deck-page` has no explicit row template any more (the instruction's `grid-template-columns: auto minmax(0, 1fr)` replaces the old `grid-template-rows: 1fr auto`); the implicit single row stretches to the page content box, so the grid and the settings row keep their top/bottom placement.
- Working tree only; nothing committed (Project Owner commits after review).
- Manual phone check (from the feature follow-ups, unchanged): the gear glyph sits flush under the caption row (content top); the icon's own mask padding and the caption breathing room are a physical-phone look check.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `d1ad1a9` (`git status`: `.agent/MEMORY.md`, `docs/Epic-StarControl/Feature-DeckLook/Feature-DeckLook.md`, `docs/Epic-StarControl/Feature-DeckLook/Tasks/Task-03-GridAndSettingsColumn.md`, `src/Application/Deck/View/deck.css`, `test/functional/deck-layout.spec.ts`, new `test/functional/deck-look-layout.spec.ts`). The Task document diff is `## Progress` + appended `## Implementation Notes` only; instructions, acceptance criteria and scope are untouched.
- Verification (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 438/438 pass, 0 fail.
  - `npm run build` -> exit 0; `dist/site/deck.css` 17641 B, `dist/site/deck.js` 30453 B, `dist/site/assets/contour.svg` 4227 B, fonts unchanged (95044 / 96428 / 4403 B), 11 icons + `LICENSE.md`.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B.
  - `npm run test:functional` -> exit 0; 345 passed / 0 skipped (1.5 min).
  - `npx playwright test --list` -> 345 tests in 28 files; `deck-look-layout.spec.ts` 11 tests (5 per viewport + AC 6).
  - `npm audit --audit-level=high` -> 0 vulnerabilities; `package.json` and lockfile unchanged.
  - Token arithmetic re-computed independently: 1080 x 490 -> tile 118.9067 x 135.8933 px, gap 17.64, grid 665.093 x 442.96 at (39.2, 23.52), grid right 704.293, free column 375.707 px (34.8 %), settings 44 px at x 1012.48..1056.48, y 422.48..466.48; 2700 x 1224 -> tile 297.024 x 339.456 px, gap 44.064, grid 1661.376 x 1106.496 at (97.92, 58.752), grid right 1759.296, free column 940.704 px (34.8 %), settings 96 px at x 2545.248..2641.248, y 1069.248..1165.248. Matches the design table and the recorded DOM measurements within the 0.07 px layout-unit rounding.

### Architecture

- Compliant. The production change is confined to `src/Application/Deck/View/deck.css` (View layer, presentation only): no Core, Infrastructure, controller, config, server or DOM/TypeScript production change, so the dependency direction and layer boundaries are untouched; Core import gate green. No new dependency, no new file outside the View stylesheet and the functional tests.
- Clean code: no comments in the touched files; layout values are named `:root` tokens (`--tile-gap`, `--deck-block-margin`, `--deck-left-margin`, `--tile-height`, `--tile-width`, `--settings-size`) and the art-root local tokens (`--gear-art-marker-size`, `--gear-art-chevron-gap`, `--operator-art-marker-block`, `--operator-art-gap`); no magic numbers beyond those tokens; rule-by-rule match with the Task document's CSS snippets (tokens, `deck-page` columns, `deck-grid` tracks/margins, `deck-settings-button` flex/gap/padding, button `--settings-size` + 44 px minimums, SVG 52 %, indicator `margin-inline-end: auto` gone, three `container-type: size` art roots, `min(100cqw, ...)` sized dial/glyphs, `gear-art` top-aligned with the permanent chevron reservation, `gear-art-motion` on the marker token, `operator-art-marker` on the marker token with its 40 % inline size kept).
- Cascade check verified against the whole stylesheet: no later rule re-declares `block-size: 100%`, `aspect-ratio: 1` or `place-items: center` on `gear-art`, `gear-art-glyph`, `fuel-dial` or `operator-art-glyph` (the remaining `place-items: center` on `button-face-content` and `block-size: 100%` on `fuel-arc`/`deck-offline-banner`, and `aspect-ratio: 1` on `picker-icon`, are other elements and out of the guarded set).
- `deck-page` without an explicit row template works as documented: the implicit auto row stretches to the page content box (`align-content: normal` behaves as `stretch`) and `align-self: start` / `align-self: end` pin the grid and the settings row; the deviation is recorded in the notes. The settings row DOM order (`edit-mode-indicator` then button, `SettingsButtonView.ts:27`) with `justify-content: flex-end` puts the indicator left of the gear, so removing `margin-inline-end: auto` does not move the gear off the right padding edge.
- Web application principles: newest-baseline CSS only (container query units, `clamp()`/`min()`, `dvh`/`dvw`, logical properties, grid/flex), no browser framework, no comments; structure (DOM) unchanged and layout stays in CSS. No new TS module, so the default-export rule is not exercised; the new spec follows the existing functional-spec convention.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `test/functional/deck-look-layout.spec.ts:466-499` | The AC 6 test never asserts that the two samples were taken at the intended viewports (`tabletSample.innerWidth/innerHeight` vs `TABLET_VIEWPORT`, `phoneSample` vs `PHONE_VIEWPORT`). The Playwright default viewport is 2700 x 1224 (`playwright.config.ts:36`), so the first `setViewportSize(TABLET_VIEWPORT)` is a no-op; if the phone resize did not apply, both samples would be measured at 2700 x 1224 and every normalised comparison would still pass, because all tokens are vmin ratios that are viewport-independent by construction (the cross-viewport claim itself is covered by the VIEWPORTS loop in ACs 1-4 at both sizes). | Assert the sampled `innerWidth`/`innerHeight` equal the intended `TABLET_VIEWPORT`/`PHONE_VIEWPORT` (or build the expected viewport box from them) before comparing the normalised values. |
| 2 | Minor | Tests (DRY) | `test/functional/deck-look-layout.spec.ts:162-166` | The private `expectPxClose` duplicates `expectClose` already exported by `test/functional/support/deckPage.ts:198-200` (used by `deck-layout.spec.ts`), and the spec already imports from that module. | Import and reuse `expectClose`; delete the local helper. |
| 3 | Nit | Tests (consistency) | `test/functional/deck-look-layout.spec.ts:97-106` | Own `pageErrors` fixture instead of the shared auto fixture of `test/functional/support/deckPage.ts:88-123`, so the shared `accessibilitySmoke` and `deckStream` fixtures do not run on this spec; matches the existing `deck-look-tile.spec.ts` / `deck-look-fonts.spec.ts` pattern. | Consolidate the deck-look specs on the shared fixture when they are next touched; no change needed for this task. |
| 4 | Nit | Docs | `docs/Epic-StarControl/Feature-DeckLook/Feature-DeckLook.md:173` | Test strategy says the replaced `deck-layout.spec.ts` assertions include "the settings button lies inside the grid's vertical span"; Task 03 (lines 105-109) and the code assert the settings row's bottom edge inside the viewport instead, and the button-in-grid-span property is covered only indirectly by `deck-look-layout.spec.ts` AC 4 (button bottom edge equals grid bottom within 0.5 px). The Task document was followed correctly. | Align the Feature doc sentence at the next architecture touch (Project Owner / architect); do not change Task 03. |

### Risks

- Container query units (`container-type: size`, `cqw`/`cqh`) need a baseline browser (Chromium 105+ / Safari 16+ / Firefox 110+); older engines fall back to the previous height-driven squares and overflow at the portrait tiles. Likelihood low on the Fairphone 6 target; already recorded as a manual/follow-up check (per-device test on the target phone).
- The gear chevron reservation only bites at the phone viewport (1080 x 490): at 2700 x 1224 the glyph is width-bound at 267.70 px and clears the 20.8 px chevron even without the reservation (the developer's mutation 10). A future change that removes the reservation or shrinks the marker token would be caught only by `gear-toggle-harness` / `story-6-acceptance` at 1080 x 490. Likelihood low; the existing specs cover it.
- AC 6 test strength (Finding 1): a regression in `page.setViewportSize` handling would not be caught by that test itself; ACs 1-4 still prove both viewports through the `VIEWPORTS` loop. Reduce by taking Finding 1.

### Recommended actions

1. (Minor, follow-up) In `deck-look-layout.spec.ts` AC 6, assert the sampled viewport dimensions match `TABLET_VIEWPORT` / `PHONE_VIEWPORT`.
2. (Minor, follow-up) Replace `expectPxClose` with the shared `expectClose` from `support/deckPage.ts`.
3. (Nit) Consolidate the `pageErrors` fixture in the `deck-look-*` specs when next touched.
4. (Nit, docs) Align the Feature doc Test strategy wording on the replaced `deck-layout.spec.ts` assertions at the next architecture touch.
5. Keep the recorded manual phone checks (gear glyph flush under the caption; container-unit baseline browser; focused-tile band at 1080 x 490). None of these block the commit.

### Open questions

- None. No architecture finding required a Gemini consultation (verification was routine and the findings are Minor/Nit with clear severity).
