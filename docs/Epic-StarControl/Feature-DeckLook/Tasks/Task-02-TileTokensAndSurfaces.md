# Task 02 — Deck palette, surfaces, contour background, tile typography and ring tokens

## Dependencies

Task 01

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Give the deck its new StarDeck look at the current layout: darker tiles on a dark contour-line page, the sheet's tile radius and ring width, the Saira Condensed type scale (Light values, Bold captions/labels), the ring width driving the inside focus offset, and the picker/edit-mode surfaces following the tokens.

## Files to create / change

- `src/Application/Deck/View/Assets/contour.svg` (new)
- `webpack.config.js` (copy `Assets/*.svg`)
- `src/Application/Deck/View/deck.css`
- `README.md` (`## Assets`: contour note)
- `test/functional/support/deckViewPage.ts` (harness asset route + `servedAssets`, typography reader)
- `test/functional/story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts` (outline-offset pins)
- `test/functional/deck-look-tile.spec.ts` (new)

## Implementation instructions

### Contour background (`View/Assets/contour.svg`)

- An own SVG, `viewBox="0 0 1920 1080"`, about ten smooth closed contour loops (nested irregular blobs, cubic Beziers), `fill="none"`, `stroke="#26313d"`, `stroke-width="2"`, no text, no external references, a few KB. Own work (no licence needed).
- `webpack.config.js` site `CopyPlugin`: `{ context: path.resolve(viewDirectory, 'Assets'), from: '*.svg', to: 'assets/[name][ext]' }`. `FileWebAssets` already serves `.svg` as `image/svg+xml`.
- `README.md` `## Assets`: the contour background `View/Assets/contour.svg` is own work of this project.

### `deck.css` tokens

Add to `:root` (keep every existing state/text colour and opacity token):

```css
--deck-bg: #1a232d;                    /* was #0b1016 */
--page-contour: #26313d;
--slot-bg: #0e141b;                    /* was #1a222c: the tile is darker than the page */
--tile-radius: max(8px, 2.6vmin);
--tile-ring-width: max(2px, 0.55vmin);
--placeholder-ring-color: var(--slot-edge);
--font-value-weight: 300;
--font-label-weight: 700;
--caption-size: clamp(0.55rem, 1.2vmin, 1rem);
--value-size: clamp(1rem, 3.6vmin, 3.2rem);
--label-size: clamp(0.62rem, 1.5vmin, 1.15rem);
--value-secondary-size: clamp(0.85rem, 2.4vmin, 2rem);
--face-padding: clamp(0.35rem, 1.4vmin, 0.9rem);
--offline-band-bg: #070b10;
--offline-band-color: #d5e0ea;
--offline-band-padding: clamp(0.25rem, 0.7vmin, 0.6rem);
```

At 1080 x 490 / 2700 x 1224 these evaluate to: radius 12.74 / 31.82 px, ring 2.70 / 6.73 px, caption 8.8 / 14.69 px, value 17.64 / 44.06 px, label 9.92 / 18.36 px, secondary 13.6 / 29.38 px, face padding 6.86 / 14.4 px.

### `deck.css` rules (layout unchanged in this task)

- `html, body { background: var(--deck-bg); }`; `deck-page` gets `background: var(--deck-bg) url("/assets/contour.svg") center / cover no-repeat;` (the page stays the current grid until Task 03).
- `deck-slot`: `border-radius: var(--tile-radius)`; the three slot backgrounds keep `background: var(--slot-bg)`; the empty and offline slot ring becomes `box-shadow: inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color)` (Task 04 moves the offline ring onto the banner overlay).
- Face root (`deck-button > button, button-face`): `padding: var(--face-padding)`; `box-shadow: inset 0 0 0 var(--tile-ring-width) var(--button-accent)`. All state rules keep their `--button-accent` values (no colour change).
- `button-face-caption`: `font-size: var(--caption-size); font-weight: var(--font-label-weight); letter-spacing: 0.08em; line-height: 1.1;` (colour unchanged).
- `button-face-value`: `font-size: var(--value-size); font-weight: var(--font-value-weight); line-height: 1.1;` (keep `tabular-nums`, `nowrap`).
- `fuel-value`: `font-weight: var(--font-value-weight)`; `fuel-end`: `font-weight: var(--font-label-weight)`. `deck-offline-banner > button-face-value` keeps its own rule until Task 04; set no band styling yet.
- These line-heights rely on the Task 01 `@font-face` metric override (Saira font content area normalised to 1.0 em from 1.5625 em): the `line-height: 1.1` caption/value, the `line-height: 1` on `fuel-value` and `fuel-end`, and the `line-height: 1.15` still on the other value cases all contain the glyph box, so the existing `scrollHeight <= clientHeight` fit assertions pass unchanged. Do not drop or alter the three metric descriptors; keep every line-height at 1 or above.
- Keep every label/button/heading/error/indicator at 700 (`edit-mode-indicator`, `picker-heading`, `picker-surface button`, `picker-error`, refusal badge are already 700 or get `var(--font-label-weight)`); nothing visible should fall back to the nearest weight (300).
- Inside focus offsets follow the ring: `deck-button > button:focus-visible { outline-offset: calc(-1 * var(--tile-ring-width) - 5px); }` and `deck-slot > button[data-slot-edit]:focus-visible { outline-offset: calc(-1 * var(--tile-ring-width) - 5px); }` (amended contract v3, 2026-12-30). The `5px` is 2 px outline + 2 px minimum dark gap + 1 px integer-truncation allowance measured from the ring: Chromium stores and paints `outline-offset` in whole CSS px, truncated toward zero (probed on Chromium 161: `calc(-1 * 2.695px - 5px)` computes and paints as `-7px`, `calc(-1 * 6.732px - 5px)` as `-11px`; a literal `-6.695px` computes as `-6px`; the `box-shadow` ring keeps its fraction, 2.695 / 6.732 px). The 2 px outline is drawn outside the offset box, so the painted band spans `|offset| - 2 .. |offset|` px from the border edge: 5..7 px at 1080 x 490 (ring inner edge 2.695 px -> 2.31 px clear gap, band inner edge 4.31 px inside the ring inner edge) and 9..11 px at 2700 x 1224 (ring 6.732 px -> 2.27 px clear gap, band inner edge 4.27 px inside). The `5px` keeps both invariants true under any rounding mode (truncation toward zero, round-to-nearest, exact fractional): the band inner edge stays at least 4 px inside the ring inner edge and the 2 px band clears the ring by at least 2 px, the same ~2 px dark gap the old fixed `-6px` gave on the 2 px ring. At 1080 x 490 the band inner edge (7 px) crosses the 6.86 px face-padding line by 0.14 px; uppercase caption ink sits inside the `line-height: 1.1` leading and no assertion constrains the band to the padding box. The Settings button keeps the default outside 2 px outline.
- Picker: `dialog { border-radius: var(--tile-radius); }` (the dialog already uses `--slot-bg`, options use `--deck-bg`, and the family is inherited). Mixed-case chrome gets its own leading: `picker-heading, picker-surface button, picker-error { line-height: 1.2; }` - with the 1.0 em Saira box, `line-height: normal` (1.0 em) would stack the two-line `Quantum Navigation` option label at 1.0 em and leave no room for lowercase descenders; 1.2 keeps two-line labels apart and descenders inside (never clip picker text with `overflow: hidden` on a single line). **Cascade**: the `picker-surface button` rule has `font: inherit;` (the shorthand resets `line-height` to the inherited 1.0 em); the `line-height: 1.2` has equal specificity, so put the rule **after** the `picker-surface button` rule in `deck.css` (or set `line-height: 1.2` inside that rule after `font: inherit`). The Tile spec's picker line-height assertion catches the wrong order.
- `deck-action-warning` and the edit-mode rules stay as they are.

### Spec updates for the focus offset

- `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts` (the same helper in each, as today): keep `ringWidthPxOf(viewportSize)` and rewrite `expectInsideOutlineOffset` to the whole-pixel value Chromium actually computes and paints.
  - Constants: keep `OUTLINE_STYLE = 'solid'`, `OUTLINE_WIDTH = '2px'`, `OUTLINE_BAND_INSET_PX = 4`; add `OUTLINE_WIDTH_PX = 2`, `MIN_BAND_TO_RING_GAP_PX = 2`, `MIN_BAND_INNER_INSET_PX = 4`, `OUTLINE_TRUNCATION_ALLOWANCE_PX = 1`; drop `OUTLINE_GAP_PX` and `OUTLINE_OFFSET_TOLERANCE_PX`.
  - `requestedOffsetMagnitude(ringWidth) = ringWidth + OUTLINE_WIDTH_PX + MIN_BAND_TO_RING_GAP_PX + OUTLINE_TRUNCATION_ALLOWANCE_PX` (= ring + 5, the CSS `5px`).
  - Expected computed offset: `-Math.trunc(requestedOffsetMagnitude(ringWidth))` px, i.e. exactly `-7px` at 1080 x 490 and `-11px` at 2700 x 1224; assert the computed `outline-offset` string equals it exactly (`expect(offset, message).toBe(`${-Math.trunc(requestedOffsetMagnitude(ringWidth))}px`)`) - no 0.05 px tolerance, the computed value is an integer CSS px.
  - Painted invariants from `magnitude = Math.abs(Number.parseFloat(offset))`: `magnitude - ringWidth >= MIN_BAND_INNER_INSET_PX` (band inner edge at least 4 px inside the ring inner edge: 4.31 / 4.27 px) and `magnitude - OUTLINE_WIDTH_PX - ringWidth >= MIN_BAND_TO_RING_GAP_PX` (the 2 px band clears the ring by at least 2 px: 2.31 / 2.27 px).
  - Messages name the geometry, e.g. `computed ${offset} equals the whole-pixel -Math.trunc(${ringWidth}px ring + 5px)` and `band inner edge at least 4px inside the ring inner edge`.
  - The existing `insetBox(rootBox, OUTLINE_BAND_INSET_PX)` (4 px) band-inside-slot check stays (the band now spans 5..7 / 9..11 px from the border edge, further inside). The existing fit/contrast assertions stay.

### `deck-look-tile.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop, harness (plus one real-page 8429 check for the contour request). Add a small `readTypography(locator)` helper in `support/deckViewPage.ts` if it keeps the spec readable (font-family, weight, size, letter-spacing, colour, background, box-shadow).

1. **Tile darker than the page, contour served**: computed `--slot-bg` is `rgb(14, 20, 27)` and `--deck-bg` `rgb(26, 35, 45)`; relative luminance of the tile is below the page's; `getComputedStyle(deck-page).backgroundImage` contains `/assets/contour.svg`; on the real 8429 page the contour request answers `200` `image/svg+xml`; in the harness `servedAssets` contains `contour.svg`.
2. **Typography tokens**: caption font-family starts with `"Saira Condensed"`, weight 700, font-size equals the caption token at this viewport, letter-spacing > 0, line-height 1.1 (8.8 / 14.69 px, spacing 0.70 / 1.17 px); value weight 300, font-size the value token (17.64 / 44.06 px) and at least 1.5x the caption size; edit-mode indicator, picker heading, picker option and error text are Saira 700; the refusal badge text is Saira 700; the picker heading, option and error text compute `line-height` 1.2 (the caption and value keep 1.1) and the caption and value `scrollHeight` stays within `clientHeight` (1.0 em Saira font box).
3. **Ring**: the face root `box-shadow` carries the ring width (2.70 / 6.73 px ± 0.02) and the state colour for a gear-deployed face (`rgb(0, 230, 176)`); the placeholder slot carries the same width in `rgb(44, 57, 71)`; the fuel low/critical faces keep `rgb(232, 140, 40)` / `rgb(255, 90, 82)`.
4. **Focus offset**: with a focused interactive face (Tab to the gear button) the computed `outline-offset` is the whole CSS px Chromium paints for `calc(-1 * var(--tile-ring-width) - 5px)`: `-Math.trunc(ringWidth + 5)` -> `-7px` at 1080 x 490 and `-11px` at 2700 x 1224 (exact string, no tolerance); the outline is `solid`, 2 px wide, colour `rgb(77, 184, 255)`; the 2 px band spans `|offset| - 2 .. |offset|` px from the border edge (5..7 / 9..11 px), so its inner edge lies at least 4 px inside the ring inner edge (`|offset| - ringWidth >= 4`: 4.31 / 4.27 px) and it clears the ring by at least 2 px (`|offset| - 2 - ringWidth >= 2`: 2.31 / 2.27 px); the band lies inside the slot (`isInside(insetBox(rootBox, |offset| + 2), slotBox, BOX_TOLERANCE_PX)`). Name the test after the invariant, e.g. `a focused tile draws its 2 px outline band clear of the ring and at least 4 px inside the ring inner edge`. Replace `OUTLINE_OFFSET_TOLERANCE_PX` and `OUTLINE_GAP_PX` with the same named constants as the story specs (`OUTLINE_WIDTH_PX = 2`, `MIN_BAND_TO_RING_GAP_PX = 2`, `MIN_BAND_INNER_INSET_PX = 4`, `OUTLINE_TRUNCATION_ALLOWANCE_PX = 1`).
5. **Surfaces follow**: the placeholder slot background is `rgb(14, 20, 27)` with opacity 0.4; the picker dialog background `rgb(14, 20, 27)` and its border radius equals the tile radius; option buttons keep `--deck-bg`; the edit-mode dashed ring stays `rgb(250, 200, 72)` with the new radius.
6. **Contrast on the new tile (both viewports)**: `contrastOnTile` with the measured colours reads value `#e8eef5` >= 4.5:1 (15.85), caption `#9fb0c2` >= 4.5:1 (8.34), muted `#7d8b99` >= 4.5:1 (5.31), cyan `#4db8ff`, green `#00e6b0`, amber `#fac848`, orange `#e88c28`, red `#ff5a52` >= 3:1 (8.48 / 11.41 / 11.83 / 7.24 / 6.03); ratio in each message.

## Constraints

- No geometry change: the grid, page layout and settings row stay as they are until Task 03; no band styling (Task 04); no QDRIVE/variant rules (Task 05).
- The semantic colours and opacities stay; only `--deck-bg` and `--slot-bg` change.
- No comment, no new dependency.

## Verification

- `npm run typecheck`, `npm test`, `npm run build` (`dist/site/assets/contour.svg` present, `dist/site/deck.css` carries the new tokens and still the Task 01 `@font-face` metric overrides), `npm run build:harness`, `npm run test:functional` 319 passed plus the new tile spec - the existing fit/contrast specs must pass unchanged at the old geometry with the new sizes (the caption/value `line-height: 1.1` and the `line-height: 1` on `fuel-value`/`fuel-end` fit because the Task 01 metric override gives Saira a 1.0 em font box; the picker chrome's `line-height: 1.2` keeps mixed-case two-line labels apart); record the measured token values in the task notes.
- Probes at both viewports: caption/value/label/secondary sizes, padding, ring, radius, focus offset as listed above (ring `box-shadow` spread 2.695 / 6.732 px; computed `outline-offset` -7px / -11px; painted band 5..7 / 9..11 px from the border edge, clear gap 2.31 / 2.27 px, band inner edge 4.31 / 4.27 px inside the ring inner edge).
- Mutation checks: `--slot-bg` back to a lighter value than the page fails test 1 and the contrast expectations; ring width fixed at 2 px fails test 3's ring-width assertions at both viewports and the 2700 x 1224 focus-offset expectation (-7px against -11px; at 1080 x 490 the truncated offset stays -7px, so the small viewport alone does not catch it); the focus CSS back at `- 4px` computes to -6px / -10px and fails the offset expectation at both viewports (and the 2 px clear-gap invariant: 1.31 / 1.27 px); value weight 700 fails test 2; a contour-less background fails the background-image/asset assertions; dropping the Task 01 metric overrides fails the font-box probe and the existing fit specs, not only the tile spec; removing the picker `line-height: 1.2` fails test 2's picker line-height assertion.
- Manual look check (Gemini catch): focus a tile at 1080 x 490 - the outline band's inner edge crosses the 6.86 px face-padding line by 0.14 px; confirm the caption text (uppercase ink inside the `line-height: 1.1` leading) does not touch the cyan band.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `23b957b` (Task 01), not committed. The task was amended during implementation (technical architect, Gemini-released Contract v3): a probe showed Chromium 161 stores and paints `outline-offset` in whole CSS px truncated toward zero, so the inside focus offset is `calc(-1 * var(--tile-ring-width) - 5px)` (painted -7px / -11px) and the specs expect `-Math.trunc(ring + 5)` px exactly plus both geometric invariants. The amendment is implemented as written.

### Files

- `src/Application/Deck/View/Assets/contour.svg` (new, 4227 B): own SVG, `viewBox="0 0 1920 1080"`, `fill="none" stroke="#26313d" stroke-width="2"`, ten closed cubic-Bezier loops (nested irregular blobs around three centres, 4 + 3 + 3 loops), no text, no external references.
- `webpack.config.js`: site `CopyPlugin` pattern `{ context: path.resolve(viewDirectory, 'Assets'), from: '*.svg', to: 'assets/[name][ext]' }`; `dist/site/assets/contour.svg` 4227 B.
- `src/Application/Deck/View/deck.css`: the Task 02 tokens in `:root` (`--deck-bg: #1a232d`, `--page-contour: #26313d`, `--slot-bg: #0e141b`, `--tile-radius: max(8px, 2.6vmin)`, `--tile-ring-width: max(2px, 0.55vmin)`, `--placeholder-ring-color: var(--slot-edge)`, `--font-value-weight: 300`, `--font-label-weight: 700`, `--caption-size`, `--value-size`, `--label-size`, `--value-secondary-size`, `--face-padding`, `--offline-band-bg`, `--offline-band-color`, `--offline-band-padding`; every existing token kept); `deck-page` background `var(--deck-bg) url("/assets/contour.svg") center / cover no-repeat`; `deck-slot` radius `var(--tile-radius)` and the three slot backgrounds with the placeholder ring `inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color)`; face root `padding: var(--face-padding)` and ring `inset 0 0 0 var(--tile-ring-width) var(--button-accent)`; `button-face-caption` `var(--caption-size)` / `var(--font-label-weight)` / `line-height: 1.1`; `button-face-value` `var(--value-size)` / `var(--font-value-weight)` / `line-height: 1.1`; `fuel-value` Light, `fuel-end` Bold; `var(--font-label-weight)` on `deck-action-warning`, `edit-mode-indicator`, `picker-heading`, `picker-surface button`, `picker-error`; both inside focus rules `outline-offset: calc(-1 * var(--tile-ring-width) - 5px)`; `dialog` radius `var(--tile-radius)`; `picker-heading, picker-surface button, picker-error { line-height: 1.2; }` placed after the `picker-surface button` rule. Layout rules, the semantic colours/opacities, `deck-offline-banner > button-face-value` and the edit-mode rules untouched.
- `README.md` `## Assets`: the contour-line page background `View/Assets/contour.svg` is own work of this project.
- `test/functional/support/deckViewPage.ts`: harness asset route `**/assets/*.svg` (registered before `goto`, `fileNameOf` by `new URL(...).pathname`, `ASSET_FILE_NAME_PATTERN = /^[A-Za-z0-9_.-]+\.svg$/`, 404 empty otherwise, `dist/site/assets/<name>` with `image/svg+xml`, name pushed to `servedAssets` after the fulfil); `DeckViewHarnessSession.servedAssets`; `TypographyReport` + `readTypography(locator)` (fontFamily, fontWeight, fontSizePx, lineHeightPx, letterSpacingPx, color, backgroundColor, boxShadow, scrollHeight, clientHeight).
- `test/functional/story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts`: `OUTLINE_OFFSET = '-6px'` replaced by the shared helper `expectInsideOutlineOffset(offset, viewportSize, message)` in each spec with `OUTLINE_WIDTH_PX = 2`, `MIN_BAND_TO_RING_GAP_PX = 2`, `MIN_BAND_INNER_INSET_PX = 4`, `OUTLINE_TRUNCATION_ALLOWANCE_PX = 1`, `OFFSET_FROM_RING_PX = 5`, `ringWidthPxOf(viewportSize)` and `requested = ringWidth + OFFSET_FROM_RING_PX`; it asserts the computed `outline-offset` string equals `${-Math.trunc(requested)}px` exactly (-7px / -11px) and the painted invariants `magnitude - ringWidth >= 4` and `magnitude - 2 - ringWidth >= 2`. `OUTLINE_BAND_INSET_PX = 4` and the `insetBox(rootBox, 4)` band-inside-slot check stay; the other fit/contrast assertions are untouched.
- `test/functional/deck-look-tile.spec.ts` (new, 15 tests: 1 real-page + 7 per viewport): own `pageErrors` fixture with the `expectedPageErrors` option (for the intentional 500), file-level `BROWSER_ARGS` launch option, `VIEWPORTS` loop, harness slots `[gear-toggle, decouple-toggle, h2-fuel, qt-fuel, then empty]` with `hydrogenFuel 0.22` (low) / `quantumFuel 0.08` (critical). 1) real 8429 page (`openDeck`): `GET /assets/contour.svg` answers 200 `image/svg+xml`; 2) tile darker than the page: `--slot-bg` token `#0e141b`, `--deck-bg` `#1a232d`, computed slot background `rgb(14, 20, 27)`, `deck-page` `rgb(26, 35, 45)`, relative luminance tile < page, `deck-page` `backgroundImage` contains `/assets/contour.svg`, `servedAssets` contains `contour.svg`; 3) typography: caption Saira 700 at the `--caption-size` token (8.8 / 14.688 px), letter-spacing 0.08em > 0, line-height 1.1, `scrollHeight <= clientHeight`; value Saira 300 at the `--value-size` token (17.64 / 44.064 px), >= 1.5x caption, line-height 1.1, fits; face padding = `--face-padding` (6.86 / 14.4 px); refusal badge Saira 700 (refused action on the gear button); edit-mode indicator Saira 700; picker heading and option Saira 700 with line-height 1.2; 4) picker error (nested describe with `expectedPageErrors`): a mocked 500 `PUT /layout` shows the error, Saira 700, line-height 1.2; 5) rings: gear deployed face ring width in `rgb(0, 230, 176)`, placeholder slot the same width in `rgb(44, 57, 71)`, h2 low `rgb(232, 140, 40)`, qt critical `rgb(255, 90, 82)`, all inset; 6) focus: Tab focuses the gear button, outline solid 2 px `rgb(77, 184, 255)`, computed `outline-offset` exactly `-7px` / `-11px`, band inner edge >= 4 px inside the ring inner edge, 2 px band clears the ring by >= 2 px, band inside the slot; 7) surfaces: placeholder `rgb(14, 20, 27)` opacity 0.4; edit-mode dashed ring `rgb(250, 200, 72)` dashed with the tile radius; picker dialog `rgb(14, 20, 27)` with the tile radius, option `rgb(26, 35, 45)`; 8) contrast: tokens measured from `:root` via `contrastOnTile` against the measured tile surface (value 15.85, caption 8.34, muted 5.31 >= 4.5; cyan 8.48, green 11.41, amber 11.83, orange 7.24, red 6.03 >= 3; ratio in each message, ±0.05 of the expected ratio).

### Deviations and notes

- Design amendment (2026-12-30, technical architect, Gemini-released Contract v3): the inside focus offsets changed from `- 4px` to `- 5px` because Chromium 161 paints `outline-offset` in whole CSS px truncated toward zero (`calc(-1 * 2.695px - 4px)` -> -6px, gap 1.31 px; `- 5px` -> -7px / -11px, band 5..7 / 9..11 px, clear gap 2.31 / 2.27 px, band inner edge 4.31 / 4.27 px inside the ring inner edge); the spec expectation changed from a `-(ring + 4)` tolerance to the exact whole-pixel value plus the two geometric invariants. `Task-02-TileTokensAndSurfaces.md` and `Feature-DeckLook.md` (Contract v3) carry the change.
- The weight token `var(--font-label-weight)` also went onto the refusal badge (`deck-action-warning`) and the already-700 labels/heading/button/error/indicator as the instruction names them; the computed weight stays 700. The `deck-offline-banner > button-face-value` rule keeps its own literal 700 until Task 04.
- `dialog::backdrop`'s existing `rgb(11 16 22 / 0.72)` is not in the task's token list and stays unchanged.
- Line-height ratios in the tile spec are read as `lineHeightPx / fontSizePx` (the computed `line-height` resolves to px: 9.68 / 19.404 px for caption / value, 19.2 / 28.8 px for the 16 / 24 px picker chrome).
- The harness asset route mirrors the font route (same `fileNameOf`, the same harmless `..svg` Nit class of Task 01: `fileNameOf` strips separators and the file must exist under `dist/site/assets/`).
- Measured computed values at 1080 x 490 / 2700 x 1224: radius 12.74 / 31.824 px, ring `box-shadow` spread 2.695 / 6.732 px, caption 8.8 / 14.688 px (line-height 9.68 / 16.1568 px, letter-spacing 0.704 / 1.17504 px), value 17.64 / 44.064 px (line-height 19.404 / 48.4704 px), face padding 6.86 / 14.4 px, picker heading 16 / 24 px with line-height 19.2 / 28.8 px, picker option 16 px / 19.2 px, computed `outline-offset` -7px / -11px.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 438/438.
- `npm run build` -> exit 0; `dist/site/assets/contour.svg` 4227 B, `dist/site/deck.css` 16418 B (new tokens, contour URL and still both `@font-face` rules with `ascent-override: 82%`, `descent-override: 18%`, `line-gap-override: 0%`), `dist/site/deck.js` 30453 B unchanged.
- `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
- `npx playwright test deck-look-tile.spec.ts` -> 15 passed.
- `npm run test:functional` -> exit 0; 334 passed / 0 skipped (1.5 min): the 319 existing tests unchanged (only the three outline-offset pins edited) plus the 15 new tile tests; every existing fit and contrast assertion passes at the old geometry with the new sizes.
- Mutation checks (each applied alone, site rebuilt, reverted):
  1. `--slot-bg: #243040` (lighter than the page): 6 failed - tile-darker test at both viewports (`--slot-bg token`), placeholder surfaces (`placeholder background`), contrast (`value #e8eef5 contrast on the tile is 11.44:1 against 15.85:1`).
  2. `--tile-ring-width: 2px`: ring test fails at both viewports (`gear ring width: 2px against 2.695px` / `6.732px`) and the focus test fails at 2700 x 1224 (`computed -7px equals the whole-pixel -Math.trunc(6.732px ring + 5px)`; at 1080 x 490 the truncated offset stays -7px).
  3. Focus CSS back at `- 4px`: focus test fails at both viewports (`computed -6px` / `-10px` against the `-7px` / `-11px` expectation).
  4. `--font-value-weight: 700`: 2 failed - typography test at both viewports (`value weight`).
  5. Picker `line-height: 1.2` rule removed: 4 failed - typography test at both viewports (`picker heading: picker leading`) and the picker error test (`picker error: picker leading`).
  6. Contour URL removed from `deck-page`: 3 failed - real-page contour test (`the deck page answers the contour request with an SVG`) and `page background image` at both viewports.
  7. Task 01 override descriptors removed from both `@font-face` rules: `deck-look-fonts.spec.ts`, `story-5-acceptance.spec.ts`, `fuel-harness.spec.ts`, `story-9-acceptance.spec.ts` -> 8 failed / 48 passed (font-box probe 2, QDRIVE caption fit 2, fuel content overflow 4) - not only the tile spec.
- Manual look check (Gemini catch, still open): focus a tile at 1080 x 490 - the band inner edge (7 px) crosses the 6.86 px padding line by 0.14 px; confirm the caption ink does not touch the cyan band on the physical phone.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `23b957b` (Task 01): `src/Application/Deck/View/Assets/contour.svg` (new), `src/Application/Deck/View/deck.css`, `webpack.config.js`, `README.md`, `test/functional/support/deckViewPage.ts`, `test/functional/story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, `test/functional/deck-look-tile.spec.ts` (new), plus the Task 02 and Feature doc edits and `.agent/MEMORY.md`.
- Verification: `npm run typecheck` exit 0; `npm test` exit 0 (438/438); `npm run build` exit 0 (`dist/site/assets/contour.svg` 4227 B, sha256 identical to the source; `dist/site/deck.css` 16418 B carries `--deck-bg: #1a232d`, `--slot-bg: #0e141b`, `--tile-radius: max(8px, 2.6vmin)`, `--tile-ring-width: max(2px, 0.55vmin)`, the contour URL, both `ascent-override: 82%` rules, both `outline-offset: calc(-1 * var(--tile-ring-width) - 5px)` rules and `line-height: 1.2`; `deck.js` 30453 B unchanged); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 32849 B); `npm audit` 0 vulnerabilities. `npm run test:functional`: first invocation exit 1 with "125 passed" and a list of 209 tests without results (cause not captured; see Risks); two consecutive reruns exit 0 with 334 passed / 0 skipped each, including the 15 `deck-look-tile.spec.ts` tests and the story-6/7/8 outline-pin tests.

### Architecture
- Compliant. The change touches only `Application/Deck/View` static assets and CSS, the webpack copy rule, README and Playwright tests; no `Core`, `Infrastructure`, `CompositionRoot` or server code changed, so the dependency direction and the inverse-DI wiring are untouched. `FileWebAssets` already maps `.svg -> image/svg+xml` (L14), so no MIME change was needed. The asset lives under `View/Assets/` beside `View/Icons` and `View/Fonts`, matching the DDD placement. Web application principles hold: no browser framework, baseline CSS (`max()`, `clamp()`, `vmin`, no vendor prefixes), the contour is a CSS background so the DOM is unchanged, no comments in the added code, no new dependency, no new TS module (default-export rule not triggered). Harness support follows the existing `deckViewPage.ts` patterns (`fileNameOf`, `**/*` route before `goto`, `servedAssets` mirroring `servedFonts`). No Task-class ownership issue arises. Tokens that no rule consumes yet (`--label-size`, `--value-secondary-size`, `--offline-band-*`, `--page-contour`) are exactly those the task's token list prescribes for Tasks 04/05; the SVG carries the `#26313d` stroke literal as instructed.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / DRY | `test/functional/story-6-acceptance.spec.ts` L285-322, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, and `test/functional/deck-look-tile.spec.ts` L208-216 | The `ringWidthPxOf`/`expectInsideOutlineOffset` helper with `OUTLINE_WIDTH_PX`, `MIN_BAND_TO_RING_GAP_PX`, `MIN_BAND_INNER_INSET_PX`, `OUTLINE_TRUNCATION_ALLOWANCE_PX`, `RING_WIDTH_MIN_PX`, `RING_WIDTH_VMIN_FRACTION` is copied verbatim into the three story specs, and the same ring/offset formula is expressed a fourth time in the tile spec (`ringWidthPx`, `requestedOffsetMagnitudePx`). The task instruction prescribed the per-spec copy ("the same helper in each, as today"), so this is a plan/duplication follow-up, not a developer error; `test/functional/support/deckViewPage.ts` is the established home for shared readers after Task 53. | Consolidate the helper, constants and geometry into a support module (e.g. before `deck-look-acceptance.spec.ts` in Task 06 adds another copy); track it as a follow-up. |
| 2 | Minor | Documentation | `docs/Epic-StarControl/Feature-DeckLook/Feature-DeckLook.md` L240 (Task Breakdown, Task 02 line) | The Task 02 line was rewritten with ASCII hyphens (` - `) where every other task line uses em dashes, and it still says "verification at 319 tests" while the suite is 334 (319 existing + 15 new tile tests). | Restore the em-dash separators and state the actual verification count (or "319 existing plus the 15 new tile tests"). |
| 3 | Nit | Documentation | `docs/Epic-StarControl/Feature-DeckLook/Tasks/Task-02-TileTokensAndSurfaces.md` L78-83 | The amended "Spec updates" instruction says "keep `ringWidthPxOf(viewportSize)`" and "drop `OUTLINE_GAP_PX` and `OUTLINE_OFFSET_TOLERANCE_PX`", but the committed specs had none of these (only `OUTLINE_OFFSET = '-6px'`); the developer created the helper and the new constants. The implementation matches the intent; the wording is inaccurate. | Wording cleanup in the next architect doc pass. |
| 4 | Nit | Tests | `test/functional/deck-look-tile.spec.ts` L596 | `toBeCloseTo(EMPTY_OPACITY, 3)` uses an inline precision while the spec names its other precisions (`LINE_HEIGHT_RATIO_PRECISION`). | Name the opacity precision constant or use one shared precision constant. |

### Risks
- The first `npm run test:functional` invocation of this review exited 1 (125 passed, 209 tests listed without results, no failure detail captured); two immediate reruns passed 334/334. The project records that parallel agents in one working tree collide on ports 8429-8438 and `build/`; the failure is most likely that, not the implementation. Likelihood moderate while reviews run in parallel; impact a false red gate. Reduce by reviewing one functional suite at a time per tree, or by reading the `did not run`/worker-crash section when it recurs.
- The exact whole-pixel offset expectation `-Math.trunc(ring + 5)` (-7px / -11px) is pinned to Chromium 161; a Playwright/Chromium update that keeps fractional `outline-offset` would fail the three story specs and the tile spec. Already recorded as a follow-up; the geometric invariants stay valid under any rounding mode.
- The `contour.svg` is tracked as text (`git check-attr text` -> unspecified), so a checkout with `core.autocrlf=true` may serve CRLF; harmless for SVG, consistent with the existing icons.

### Recommended actions
- Commit Task 02 as released.
- Carry Finding 1 as a follow-up (helper consolidation into `test/functional/support/`, ideally in Task 06).
- Fix Finding 2 in the Feature doc's Task Breakdown line at the next doc touch (architect/Project Owner; the reviewer did not edit it).
- Findings 3 and 4 are optional tidies.

### Open questions
- None blocking the verdict. The cause of the first functional-run failure could not be captured; two clean reruns (334/334) verified the suite.
- The manual look check for a focused tile at 1080 x 490 (caption ink vs the cyan band, band inner edge crossing the padding line by 0.14 px) stays open on the physical phone, as recorded in the Implementation Notes and MEMORY.
