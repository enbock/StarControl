# Task 02 — Deck palette, surfaces, contour background, tile typography and ring tokens

## Dependencies

Task 01

## Size

M

## Progress

- [ ] Not started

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
- Inside focus offsets follow the ring: `deck-button > button:focus-visible { outline-offset: calc(-1 * var(--tile-ring-width) - 4px); }` and `deck-slot > button[data-slot-edit]:focus-visible { outline-offset: calc(-1 * var(--tile-ring-width) - 4px); }` (about -6.70 px at 1080 x 490 and -10.73 px at 2700 x 1224). The Settings button keeps the default outside 2 px outline.
- Picker: `dialog { border-radius: var(--tile-radius); }` (the dialog already uses `--slot-bg`, options use `--deck-bg`, and the family is inherited). Mixed-case chrome gets its own leading: `picker-heading, picker-surface button, picker-error { line-height: 1.2; }` - with the 1.0 em Saira box, `line-height: normal` (1.0 em) would stack the two-line `Quantum Navigation` option label at 1.0 em and leave no room for lowercase descenders; 1.2 keeps two-line labels apart and descenders inside (never clip picker text with `overflow: hidden` on a single line). **Cascade**: the `picker-surface button` rule has `font: inherit;` (the shorthand resets `line-height` to the inherited 1.0 em); the `line-height: 1.2` has equal specificity, so put the rule **after** the `picker-surface button` rule in `deck.css` (or set `line-height: 1.2` inside that rule after `font: inherit`). The Tile spec's picker line-height assertion catches the wrong order.
- `deck-action-warning` and the edit-mode rules stay as they are.

### Spec updates for the focus offset

- `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts`: `OUTLINE_OFFSET = '-6px'` is replaced by a token-derived expectation - the computed `outline-offset` in px equals `-(ringWidth + 4)` within 0.05 px, where `ringWidth = Math.max(2, 0.55 * Math.min(viewportWidth, viewportHeight) / 100)` (about 2.70 px -> -6.70 px at 1080 x 490 and 6.73 px -> -10.73 px at 2700 x 1224). The existing `insetBox(rootBox, 4)` band-inside-slot check still holds (the band now sits at ring + 4 px, further inside).

### `deck-look-tile.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop, harness (plus one real-page 8429 check for the contour request). Add a small `readTypography(locator)` helper in `support/deckViewPage.ts` if it keeps the spec readable (font-family, weight, size, letter-spacing, colour, background, box-shadow).

1. **Tile darker than the page, contour served**: computed `--slot-bg` is `rgb(14, 20, 27)` and `--deck-bg` `rgb(26, 35, 45)`; relative luminance of the tile is below the page's; `getComputedStyle(deck-page).backgroundImage` contains `/assets/contour.svg`; on the real 8429 page the contour request answers `200` `image/svg+xml`; in the harness `servedAssets` contains `contour.svg`.
2. **Typography tokens**: caption font-family starts with `"Saira Condensed"`, weight 700, font-size equals the caption token at this viewport, letter-spacing > 0, line-height 1.1 (8.8 / 14.69 px, spacing 0.70 / 1.17 px); value weight 300, font-size the value token (17.64 / 44.06 px) and at least 1.5x the caption size; edit-mode indicator, picker heading, picker option and error text are Saira 700; the refusal badge text is Saira 700; the picker heading, option and error text compute `line-height` 1.2 (the caption and value keep 1.1) and the caption and value `scrollHeight` stays within `clientHeight` (1.0 em Saira font box).
3. **Ring**: the face root `box-shadow` carries the ring width (2.70 / 6.73 px ± 0.02) and the state colour for a gear-deployed face (`rgb(0, 230, 176)`); the placeholder slot carries the same width in `rgb(44, 57, 71)`; the fuel low/critical faces keep `rgb(232, 140, 40)` / `rgb(255, 90, 82)`.
4. **Focus offset**: with a focused interactive face (Tab to the gear button) the computed `outline-offset` equals `-(ringWidth + 4)`; the outline is `solid` 2 px, colour `rgb(77, 184, 255)`, and the band lies at least 4 px inside the ring inner edge and inside the slot.
5. **Surfaces follow**: the placeholder slot background is `rgb(14, 20, 27)` with opacity 0.4; the picker dialog background `rgb(14, 20, 27)` and its border radius equals the tile radius; option buttons keep `--deck-bg`; the edit-mode dashed ring stays `rgb(250, 200, 72)` with the new radius.
6. **Contrast on the new tile (both viewports)**: `contrastOnTile` with the measured colours reads value `#e8eef5` >= 4.5:1 (15.85), caption `#9fb0c2` >= 4.5:1 (8.34), muted `#7d8b99` >= 4.5:1 (5.31), cyan `#4db8ff`, green `#00e6b0`, amber `#fac848`, orange `#e88c28`, red `#ff5a52` >= 3:1 (8.48 / 11.41 / 11.83 / 7.24 / 6.03); ratio in each message.

## Constraints

- No geometry change: the grid, page layout and settings row stay as they are until Task 03; no band styling (Task 04); no QDRIVE/variant rules (Task 05).
- The semantic colours and opacities stay; only `--deck-bg` and `--slot-bg` change.
- No comment, no new dependency.

## Verification

- `npm run typecheck`, `npm test`, `npm run build` (`dist/site/assets/contour.svg` present, `dist/site/deck.css` carries the new tokens and still the Task 01 `@font-face` metric overrides), `npm run build:harness`, `npm run test:functional` 319 passed plus the new tile spec - the existing fit/contrast specs must pass unchanged at the old geometry with the new sizes (the caption/value `line-height: 1.1` and the `line-height: 1` on `fuel-value`/`fuel-end` fit because the Task 01 metric override gives Saira a 1.0 em font box; the picker chrome's `line-height: 1.2` keeps mixed-case two-line labels apart); record the measured token values in the task notes.
- Probes at both viewports: caption/value/label/secondary sizes, padding, ring, radius, focus offset as listed above.
- Mutation checks: `--slot-bg` back to a lighter value than the page fails test 1 and the contrast expectations; ring width fixed at 2 px fails test 3 and the focus-offset assertions; value weight 700 fails test 2; a contour-less background fails the background-image/asset assertions; dropping the Task 01 metric overrides fails the font-box probe and the existing fit specs, not only the tile spec; removing the picker `line-height: 1.2` fails test 2's picker line-height assertion.
