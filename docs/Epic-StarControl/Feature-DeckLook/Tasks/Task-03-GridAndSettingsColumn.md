# Task 03 — Grid arrangement, free right column and settings placement

## Dependencies

Task 02

## Size

M

## Progress

- [ ] Not started

## Goal

Arrange the 5 x 3 grid like the mobile reference: one block of fifteen equal 8:7 portrait tiles with equal gaps, clear left/top/bottom margins and a free right column, with the settings gear bottom-right in that column at 44 px or more, at the same proportions on both viewports and without scrollbars.

## Files to create / change

- `src/Application/Deck/View/deck.css` (`deck-page`, `deck-grid`, `deck-settings-button` layout)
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

- CSS layout only: no DOM change, no behaviour change, no band or variant rules (Tasks 04/05), no new server or config.
- The settings button keeps its `aria-label="Settings"`, `aria-pressed` and the gear SVG; the 44 px minimum and the focus ring inside the viewport hold.
- No comment; no new dependency.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, `npm run test:functional` all green (the fit specs run at the new narrow tiles: caption/value/art fit assertions must pass unchanged; record the measured caption and value widths for `QUANTUM NAVIGATION`, `DECOUPLED`, the fuel dial value and the operator glyph in the task notes; a clamp token moves only if the measurement says so, recorded in the notes).
- Probes: box table above at both viewports; `document.documentElement.scrollWidth/Height` equal to the viewport; settings button box and grid edge.
- Mutation checks: `--tile-width` with a different ratio fails AC 1; gap 5vmin fails the equal-gap/expected-gap assertion; settings moved into the grid row fails the free-column and no-overlap assertions; dropping the contour background fails AC 3.
