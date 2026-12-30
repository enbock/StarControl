# Task 09 - Glass finish on tiles and picker

## Dependencies

Task 08 (contract v5: 7 x 3 = 21 slots and the v5 tile sizes; the glass numbers are measured at those sizes). Story: `DeckLook/Stories/GlassFinish/GlassFinish.story.md` (added by the Project Owner). Design: `DeckLook/Stories/GlassFinish/GlassFinish.architecture.md` (tokens, selectors, fallback, worst-case contrast model and table, test strategy).

## Size

L

## Progress

- [ ] Not started

## Goal

Give every tile (assigned button, empty placeholder, offline tile, edit-mode tile) and the assignment picker (dialog, option and Close buttons) the frosted glass finish: a translucent dark fill (`--slot-bg` at 75 % on tiles, 86 % on the dialog, picker options `--deck-bg` at 75 % over the dialog glass) with `backdrop-filter: blur(clamp(8px, 2.4vmin, 28px)) saturate(1.4)` over the contour background, a subtle top sheen (2 % white fading by 32 % of the height) and a 1 px light inner edge inside the state ring, while every state ring, state colour, text, the offline band, the active edit-mode look, the focus ring, the radius, the hit areas and the scroll behaviour stay as built; browsers without `backdrop-filter` fall back to the previous opaque surfaces, and the contrast thresholds hold at the defined worst-case backdrops (`#26313d` for tiles, the value text `#e8eef5` for the dialog) for every state, the offline band and the disabled picker options, with the focus ring still recognizable.

## Files to create / change

- `src/Application/Deck/View/deck.css` (`--glass-*` tokens, one `@supports (backdrop-filter: blur(1px))` block with the glass overrides, the `deck-slot::before` light inner edge; the existing opaque rules stay as the fallback)
- `test/functional/support/contrast.ts` (glass constants and `glassTileSurface`, `glassDialogSurface`, `glassOptionSurface`, `contrastOnGlass`, `contrastOnGlassDialog`, `contrastOnGlassOption`; `contrastOnTile` stays for the opaque fallback)
- `test/functional/deck-look-glass.spec.ts` (new)
- `test/functional/deck-look-tile.spec.ts`
- `test/functional/deck-look-offline.spec.ts`
- `test/functional/deck-look-acceptance.spec.ts`
- `test/functional/deck-look-layout.spec.ts` (AC 3 tile background)
- `test/functional/story-3-acceptance.spec.ts`, `story-5-acceptance.spec.ts`, `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, `story-9-acceptance.spec.ts` (surface/contrast models only)
- `test/functional/fuel-harness.spec.ts`, `operator-mode-harness.spec.ts`, `gear-toggle-harness.spec.ts`, `decouple-toggle-harness.spec.ts`, `edit-mode-harness.spec.ts` (surface/contrast models only)
- `test/functional/support/deckViewPage.ts` only if a read helper needs a glass field (prefer using the existing computed-style reads; note any addition)

Out of scope: any DOM change, any text/state colour token change, the settings gear button (not a tile), the action-warning badge, the offline band colour, `dialog::backdrop`, animation, a JS feature detection, any new asset, any `-webkit-backdrop-filter` alias (older Safari is not a target today). No change to `deckLook.ts`, the geometry, `BrowserMain` or any server file.

## Implementation instructions

### `deck.css`

1. `:root` tokens (place them after the surface tokens `--slot-empty-opacity` / `--slot-offline-opacity`; `--slot-bg` and `--deck-bg` stay):

```css
--glass-fill: rgb(14 20 27 / 0.75);
--glass-dialog-fill: rgb(14 20 27 / 0.86);
--glass-option-fill: rgb(26 35 45 / 0.75);
--glass-blur: clamp(8px, 2.4vmin, 28px);
--glass-saturate: 1.4;
--glass-sheen-alpha: 0.02;
--glass-sheen: linear-gradient(180deg, rgb(255 255 255 / var(--glass-sheen-alpha)) 0%, rgb(255 255 255 / 0) 32%);
--glass-edge: rgb(255 255 255 / 0.12);
```

2. Keep every existing surface rule unchanged (the fallback): `deck-slot[data-state="empty"|"button"|"offline"] { background: var(--slot-bg); }`, `deck-button > button, button-face { background: var(--slot-bg); ... }`, `dialog { ... background: var(--slot-bg); border: 1px solid var(--slot-edge); ... }`, `picker-surface button { ... background: var(--deck-bg); box-shadow: inset 0 0 0 1px var(--slot-edge); ... }`.

3. Append one block at the end of `deck.css` (after the picker rules, so the overrides win):

```css
@supports (backdrop-filter: blur(1px)) {
  deck-slot[data-state="empty"],
  deck-slot[data-state="button"],
  deck-slot[data-state="offline"] {
    background: var(--glass-sheen) var(--glass-fill);
    backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  }

  deck-slot::before {
    content: '';
    position: absolute;
    inset: calc(var(--tile-ring-width) + 1px);
    border-radius: calc(var(--tile-radius) - var(--tile-ring-width) - 1px);
    box-shadow: inset 0 0 0 1px var(--glass-edge);
    pointer-events: none;
  }

  deck-button > button,
  button-face {
    background: transparent;
  }

  dialog {
    background: var(--glass-sheen) var(--glass-dialog-fill);
    backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
    border-color: var(--glass-edge);
  }

  picker-surface button {
    background: var(--glass-sheen) var(--glass-option-fill);
    box-shadow: inset 0 0 0 1px var(--glass-edge);
  }
}
```

4. The picker options and the Close button declare **no** `backdrop-filter`: the dialog's `backdrop-filter` makes the dialog the backdrop root, so a child blur would only sample the dialog's own fill; they get the lighter fill, the sheen and the 1 px edge over the dialog's already-blurred glass.
5. Expected computed values (probed on Chromium 161; the tests pin them): `deck-slot` (every state) `backgroundColor` `rgba(14, 20, 27, 0.75)`, `backgroundImage` `linear-gradient(rgba(255, 255, 255, 0.02) 0%, rgba(255, 255, 255, 0) 32%)`, `backdropFilter` `blur(11.76px) saturate(1.4)` at 1080 x 490 and `blur(28px) saturate(1.4)` at 2700 x 1224; face root `backgroundColor` `rgba(0, 0, 0, 0)` with its ring `box-shadow` unchanged; `deck-slot::before` `content: ""`, `top`/`left` `3.695px` / `7.732px`, `borderTopLeftRadius` `9.045px` / `24.092px`, `boxShadow` `rgba(255, 255, 255, 0.12) 0px 0px 0px 1px inset`, `pointerEvents: none`; `dialog` `rgba(14, 20, 27, 0.86)`, the sheen, `backdropFilter` as the tile, `borderTopColor` `rgba(255, 255, 255, 0.12)`; `picker-surface button` `rgba(26, 35, 45, 0.75)`, the sheen, `backdropFilter` `none`, `boxShadow` `rgba(255, 255, 255, 0.12) 0px 0px 0px 1px inset`. The `::before` edge sits inside the state ring (ring 2.695 / 6.732 px; edge at `ring + 1px`, 3.70..4.70 px and 7.73..8.73 px, outside the -7 px / -11 px focus outline band at 5..7 px / 9..11 px), never on a slot `box-shadow` (so `deck-slot[data-state="offline"]` keeps `box-shadow: none` and `parseRing` keeps reading the state rings).
6. Nothing else changes: state ring rules, colours, opacities, band, edit overlay (`deck-slot::after`), focus outlines, `dialog::backdrop`, settings button (no `padding-inline-start`), `deck-action-warning`, `--tile-size` and the layout. No comment.

### `support/contrast.ts`

- Add (keep `contrastOnTile`, `compositeOver`, `withOpacity`, `parseRgbColor`, `rgbStringOf`, `contrastRatio`, `relativeLuminance`):

```ts
export const GLASS_FILL = 'rgba(14, 20, 27, 0.75)';
export const GLASS_DIALOG_FILL = 'rgba(14, 20, 27, 0.86)';
export const GLASS_OPTION_FILL = 'rgba(26, 35, 45, 0.75)';
export const GLASS_SHEEN_COLOUR = 'rgb(255, 255, 255)';
export const GLASS_SHEEN_ALPHA = 0.02;
export const GLASS_WORST_BACKDROP = '#26313d';
export const GLASS_DIALOG_WORST_BACKDROP = '#e8eef5';

export function glassTileSurface(tileOpacity = 1, sheened = false): RgbColor
export function glassDialogSurface(sheened = false): RgbColor
export function glassOptionSurface(dialogSheened = false, sheened = false): RgbColor
export function contrastOnGlass(textColour: string, options?: { readonly tileOpacity?: number; readonly sheened?: boolean }): number
export function contrastOnGlassDialog(textColour: string, options?: { readonly sheened?: boolean }): number
export function contrastOnGlassOption(textColour: string, options?: { readonly dialogSheened?: boolean; readonly sheened?: boolean }): number
```

  `glassTileSurface`: `compositeOver(withOpacity(parseRgbColor(GLASS_FILL), tileOpacity), parseRgbColor(GLASS_WORST_BACKDROP))`, then the sheen `compositeOver(parseRgbColor('rgba(255, 255, 255, 0.02)'), surface)` when `sheened`. `glassDialogSurface`: `compositeOver(withOpacity(parseRgbColor(GLASS_DIALOG_FILL), 1), parseRgbColor(GLASS_DIALOG_WORST_BACKDROP))`, optionally sheened. `glassOptionSurface`: `compositeOver(withOpacity(parseRgbColor(GLASS_OPTION_FILL), 1), glassDialogSurface(dialogSheened))`, optionally sheened. `contrastOnGlass`: `tile = glassTileSurface(tileOpacity, sheened)`; `text = compositeOver(withOpacity(parseRgbColor(textColour), tileOpacity), tile)`; `contrastRatio(text, tile)`. `contrastOnGlassDialog` / `contrastOnGlassOption`: the text at full opacity over the dialog / option surface. No comment lines; the names carry the model.

### `deck-look-glass.spec.ts` (new)

Own `pageErrors` auto fixture (the `recordPageErrors` pattern of `deck-look-*.spec.ts`), `VIEWPORTS` loop with `test.use({ viewport: viewport.size })`, real demo server 8429 via `openDeck` for the layout/contrast checks and the shared deck 8435 for the assigned states where needed (follow the existing specs' patterns: `openDeck`, `readStyleTokens`, `readTypography`, `readTileLook`, `readPickerSurfaces`, `readSlotAfter`, `readOutline`, `expectInsideOutlineOffset`, `readSurfaceStyles`, `slotStatesOf`, `mockLayoutEndpoint` before opening the picker).

1. **Glassy tokens and computed layers** (both viewports, empty placeholder on 8429): `readStyleTokens` returns `--glass-fill` `rgb(14 20 27 / 0.75)`, `--glass-dialog-fill` `rgb(14 20 27 / 0.86)`, `--glass-option-fill` `rgb(26 35 45 / 0.75)`, `--glass-blur` `clamp(8px, 2.4vmin, 28px)`, `--glass-saturate` `1.4`, `--glass-sheen-alpha` `0.02`, `--glass-edge` `rgb(255 255 255 / 0.12)` and the `GLASS_*` constants equal them; the slot computes `backgroundColor` `rgba(14, 20, 27, 0.75)`, `backgroundImage` `linear-gradient(rgba(255, 255, 255, 0.02) 0%, rgba(255, 255, 255, 0) 32%)`, `backdropFilter` `blur(11.76px) saturate(1.4)` / `blur(28px) saturate(1.4)`; `deck-slot::before` computes `content: ""`, the 1 px `rgba(255, 255, 255, 0.12)` inset shadow, `pointerEvents: none`, the `ring + 1px` inset and radius (`3.695` / `9.045` px at 1080 x 490, `7.732` / `24.092` px at 2700 x 1224).
2. **Every tile state** (shared 8435, both viewports): an assigned button tile (face root `backgroundColor` `rgba(0, 0, 0, 0)`, ring `box-shadow` intact via `parseRing`), an empty placeholder (`rgba(14, 20, 27, 0.75)`, opacity 0.4, placeholder ring intact), an offline tile (`rgba(14, 20, 27, 0.75)`, opacity 0.55, `box-shadow: none`, banner `::after` ring intact), and in edit mode an empty and an offline tile (slot opacity 1, banner 0.55): all show the glass fill, the sheen and the backdrop filter above.
3. **Picker glass** (edit mode on 8435, with `mockLayoutEndpoint`): open the picker for slot 0; `dialog` `backgroundColor` `rgba(14, 20, 27, 0.86)`, the sheen, `backdropFilter` as the tile, `borderTopColor` `rgba(255, 255, 255, 0.12)`, `borderTopLeftRadius` `tileRadiusPx(viewport)`; the first option and the Close button `rgba(26, 35, 45, 0.75)`, the sheen, `backdropFilter` `none`, the 1 px `rgba(255, 255, 255, 0.12)` inset shadow; a disabled option (while a save is in flight with a deferred mock answer) keeps `opacity: 0.55`.
4. **Worst-case contrast** (both viewports): for the token checkpoints `value #e8eef5` (>= 4.5), `caption #9fb0c2` (>= 4.5), `muted #7d8b99` (>= 4.5), `cyan #4db8ff` (>= 4.5 as text, >= 3 as ring), `green #00e6b0` (>= 3), `amber #fac848` (>= 3), `orange #e88c28` (>= 3), `red #ff5a52` (>= 3), `edge #2c3947` (< 3, muted) and `focus #4db8ff` (>= 3): measured token equals the hex; `contrastOnGlass(hex) >= threshold` and `contrastOnGlass(hex, { sheened: true }) >= threshold` for the caption; the ratios are within 0.05 of the architecture table (value 14.81 / 14.10, caption 7.80 / 7.42, muted 4.96 / 4.72, cyan 7.92 / 7.54, green 10.67 / 10.15, amber 11.06 / 10.52, orange 6.77 / 6.44, red 5.63 / 5.36, edge 1.47 / 1.40). Offline: normal-mode caption `contrastOnGlass(caption, { tileOpacity: 0.55, sheened: true })` 4.62:1 (un-sheened 4.77:1), band word `#d5e0ea` over the band at 0.55 over the tile glass 4.85:1; edit mode caption 4.92:1 and band word 4.90:1; edit-mode ring `#fac848` and focus outline colour on the glass tile 11.06 / 7.92 >= 3:1. Picker: dialog heading `contrastOnGlassDialog` 11.00 (sheened 10.35), error `#fac848` 8.21 (7.73), option text `contrastOnGlassOption` 12.95 (12.23) and a disabled option (option fill at 0.55 over the sheened dialog) 4.76 >= 4.5.
5. **Focus ring stays recognizable**: focused tile `outline.style` `solid`, width `2px`, colour `rgb(77, 184, 255)`, `expectInsideOutlineOffset` (-7 / -11 px, band inner edge and clear gap invariants), outline band inside the slot.
6. **Fallback without backdrop-filter** (harness page, both viewports): `page.route('**/deck.css', ...)` serves `dist/site/deck.css` with every `@supports` block whose prelude contains `backdrop-filter` removed by a local balanced-brace helper (`withoutBackdropFilterSupports(css)`; throw when no block was removed, and assert the served text contains no `backdrop-filter` declaration any more); on the harness the computed styles are the v4 opaque surfaces: `deck-slot` `rgb(14, 20, 27)`, face root `rgb(14, 20, 27)`, `backdropFilter` `none`, `::before` content `none`, `dialog` `rgb(14, 20, 27)` with `rgb(44, 57, 71)` border and `picker-surface button` `rgb(26, 35, 45)` with the `rgb(44, 57, 71)` inset; the opaque contrast checkpoints hold (`contrastOnTile` on `#0e141b` over `#1a232d`: value 15.85, caption 8.34, muted 5.31, cyan 8.48, green 11.41, amber 11.83, orange 7.24, red 6.03; disabled option 5.04) and the layout boxes (`measureLayout`) equal the glass page's boxes.
7. **No geometry, hit-area or scroll change** (8429/8435, both viewports): grid/slot/settings boxes equal the v5 geometry (tile `tileSizePx`, grid top `gridTopPx`, free column `freeColumnWidthPx`), `scrollWidth <= innerWidth`, `scrollHeight <= innerHeight`, the edit button is the hit target at the tile centre, a tile tap still sends its action, the body text walk is empty and the body imagery is the Settings SVG only; the picker dialog/option boxes equal the v5 picker boxes.

### Existing specs to update (surface/contrast model only; text and ring colours stay)

- `deck-look-tile.spec.ts`: `tileBackground` expectations become `rgba(14, 20, 27, 0.75)`; the "tile is darker than the page" check composites the slot background over the page (`relativeLuminance(compositeOver(parseRgbColor(tileBackground), parseRgbColor(pageBackground))) < relativeLuminance(parseRgbColor(pageBackground))`); `CONTRAST_TOKENS` expected ratios become the worst-case glass values (value 14.81, caption 7.80, muted 4.96, cyan 7.92, green 10.67, amber 11.06, orange 6.77, red 5.63; tolerance 0.05) measured with `contrastOnGlass(rgbStringOf(hex)) >= minimum`; placeholder background `rgba(14, 20, 27, 0.75)`; `readPickerSurfaces` dialog `rgba(14, 20, 27, 0.86)`, option `rgba(26, 35, 45, 0.75)`; the `--slot-bg` `#0e141b` / `--deck-bg` `#1a232d` token assertions and the ring/outline/typography assertions stay.
- `deck-look-offline.spec.ts`: the caption contrast is `contrastOnGlass(captionColor, { tileOpacity: 0.55, sheened: true }) >= 4.5` (4.62:1); the band-word contrast uses the band colour at `bannerOpacity` over the tile glass surface (4.85:1 normal, 4.90:1 edit mode); the edit-mode caption `contrastOnGlass(captionColor, { tileOpacity: 0.55, sheened: true }) >= 4.5` (4.92:1); `wordBackground`, `wordColor`, `captionColor`, the opacities, the ring checks and `slotPaint.boxShadow === 'none'` stay.
- `deck-look-acceptance.spec.ts`: `assertTilesDarkerAndRounded` composites `slotBackground` over `pageBackground` before the luminance comparison; the `look.faceBackground` checks read the slot glass fill (`rgba(14, 20, 27, 0.75)`, face root `rgba(0, 0, 0, 0)`); `expectStateRing`, `readUnavailableSample` and the harness surface checks use `contrastOnGlass`; the `CONTRAST_CHECKPOINTS` ratios become the glass values above; the picker surface expectations become the glass fills.
- `story-3-acceptance.spec.ts`: the offline contrast (word on `bandSurface`, caption on `surface`) uses `contrastOnGlass` with `tileOpacity: 0.55` (caption sheened) and the band colour over the glass tile for the word; the opacity checks and the `wordBackground`/`wordColor` assertions stay.
- `story-5-acceptance.spec.ts`: `readFaceLayout`/`faceContrast` use the glass surface for the QDRIVE caption/value checkpoints; the offline half uses the glass model as in `story-3`.
- `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-9-acceptance.spec.ts`: the surfaces built from `getComputedStyle(slot).backgroundColor` move to `contrastOnGlass` (tileOpacity = the slot opacity; sheened only for captions/top text); the ring/glyph/text colour assertions stay.
- `story-8-acceptance.spec.ts`: `readOperatorTile.surface` and the picker option contrast use `contrastOnGlass` / `contrastOnGlassOption` (the option colour over the option glass, >= 4.5).
- `fuel-harness.spec.ts`, `operator-mode-harness.spec.ts`, `gear-toggle-harness.spec.ts`, `decouple-toggle-harness.spec.ts`: the harness contrast checks move to `contrastOnGlass` with the same thresholds and the glass table values.
- `edit-mode-harness.spec.ts`: the edit-mode rendered-contrast check (ring `#fac848` and `--focus-color` on the empty and offline tile) uses `contrastOnGlass(..., { tileOpacity: 1 }) >= 3`; the box-unchanged and opacity checks stay.
- `deck-look-layout.spec.ts` AC 3: `slotBackgrounds` are composited over `pageBackground` before the luminance comparison (the radii checks stay).
- Every other spec keeps its assertions; the ring `parseRing`/`ringColourOf` reads, the state colours, the text colours, the opacities, the focus offsets and all geometry checks are unchanged.

## Constraints

- CSS, `support/contrast.ts` and specs only: no DOM change, no plugin, no behaviour, no new asset, no dependency, no server file, no JS feature detection, no comment in the source or tests.
- All glass rules live in the single `@supports (backdrop-filter: blur(1px))` block; the base rules outside it stay byte-identical to the v4 opaque surfaces (the fallback). Do not add a `box-shadow` to `deck-slot` (the placeholder ring and the offline `box-shadow: none` stay), do not touch `deck-slot::after` (edit ring) or the banner `::after` ring, do not put `backdrop-filter` on `picker-surface button`, do not change any `--slot-*`, `--deck-bg`, text, state or band colour token, do not touch the settings button padding and do not change the opacity values.
- Do not edit the Story documents, the architecture documents or the historical Task documents; update this Task document's `## Progress` / `## Implementation Notes` and the Feature document Task Breakdown checkbox.
- Keep the contrast model constants tied to the token table (the spec asserts the `--glass-*` tokens against the constants, so a token change fails loudly).

## Verification

- `npm run typecheck`; `npm test`; `npm run build`; `npm run build:harness`; `npm run test:functional` - all green, zero skipped (record the counts; `deck-look-glass.spec.ts` adds the new tests).
- Computed-style probe on the built site at both viewports (record in the Implementation Notes): the token strings, the slot/dialog/face/picker computed values listed under `deck.css` point 5, the `::before` inset/radius values, and the fallback values with the `@supports` block stripped.
- Contrast evidence in the Implementation Notes: the measured ratios of the `deck-look-glass.spec.ts` run against the architecture table (value 14.81 / sheened 14.10, caption 7.80 / 7.42, muted 4.96 / 4.72, cyan 7.92 / 7.54, green 10.67 / 10.15, amber 11.06 / 10.52, orange 6.77 / 6.44, red 5.63 / 5.36, edge 1.47 / 1.40; offline caption 4.62, band word 4.85, edit 4.92 / 4.90; dialog heading 11.00 / 10.35, error 8.21, option text 12.95 / 12.23, disabled option 4.76).
- Fallback run: harness with the `@supports` block stripped shows the opaque surfaces and the opaque ratios (15.85 / 8.34 / 5.31 / ... / disabled 5.04) and identical boxes.
- Visual look: Playwright screenshots at both viewports (normal, edit mode, picker, offline) - the frosted look with the contour softly visible through the tiles, the concentric 1 px light edge inside the state ring and its ~0.3 px clear gap to the -7 / -11 px focus outline, the subtle top sheen, the glass dialog with lighter glass options; record the glance. The physical-phone look (glass subtlety, picker glass) stays a manual follow-up.
- Mutation checks: (1) `--glass-fill` alpha 0.75 -> 0.5 fails the muted and offline-caption contrast checks; (2) moving the glass rules out of the `@supports` block (or removing the block) fails the fallback test (the stripped CSS would still contain `backdrop-filter` / glass fills) and the token/fallback expectations; (3) `--glass-sheen-alpha` 0.02 -> 0.05 fails the offline-caption worst-case check (~4.4:1); (4) the glass fill on the face root instead of the slot fails the empty/offline tile state test; (5) removing `deck-slot::before` fails the inner-edge check; (6) giving `deck-slot` the inner edge through `box-shadow` fails the offline `boxShadow === 'none'` assertion and the ring parse; (7) adding `backdrop-filter` to `picker-surface button` fails the option `backdropFilter: none` assertion.
