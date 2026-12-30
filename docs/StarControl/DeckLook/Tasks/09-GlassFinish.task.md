# Task 09 - Glass finish on tiles and picker

## Dependencies

Task 08 (contract v5: 7 x 3 = 21 slots and the v5 tile sizes; the glass numbers are measured at those sizes). Story: `DeckLook/Stories/GlassFinish/GlassFinish.story.md` (added by the Project Owner). Design: `DeckLook/Stories/GlassFinish/GlassFinish.architecture.md` (tokens, selectors, fallback, worst-case contrast model and table, test strategy).

## Size

L

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 in the working tree on `f212425` (docs change request #2: Tasks 10-11), not committed. No design change and no escalation needed; the plan follows the Task instructions and the Gemini-released contract v5 glass design. Tasks 10/11 scope (offline grey resting images, `QUANTUM NAV.` label) untouched: the `quantum-navigation` caption and the offline tile rendering stay as built.

### Files

- View: `src/Application/Deck/View/deck.css` — the 8 `--glass-*` tokens in `:root` after `--slot-offline-opacity`; one `@supports (backdrop-filter: blur(1px))` block appended after `picker-error[hidden]` (slot glass fill + sheen + `backdrop-filter`, `deck-slot::before` 1 px inner edge at `calc(ring + 1px)` with concentric radius, transparent face root, dialog glass + blur + light border colour, `picker-surface button` option fill + sheen + light inset edge, no child `backdrop-filter`); every base rule byte-identical (`git diff`: 42 insertions, 0 deletions); `deck.css` 19002 -> 20344 B; no comment.
- Test support: `test/functional/support/contrast.ts` — `GLASS_FILL`, `GLASS_DIALOG_FILL`, `GLASS_OPTION_FILL`, `GLASS_SHEEN_COLOUR`, `GLASS_SHEEN_ALPHA`, `GLASS_WORST_BACKDROP`, `GLASS_DIALOG_WORST_BACKDROP`; `glassTileSurface`, `glassDialogSurface`, `glassOptionSurface`, `contrastOnGlass`, `contrastOnGlassDialog`, `contrastOnGlassOption` (option types `GlassTextOptions`, `GlassDialogOptions`, `GlassOptionOptions`, `GlassOfflineOptions`); `contrastOnTile` and every existing helper unchanged. Two additions beyond the listed functions: `contrastOnGlassBandWord(wordColour, bandColour, { tileOpacity, bannerOpacity })` and `contrastOnGlassOfflineCaption(captionColour, { tileOpacity, bannerOpacity })` — the unified offline model (effective dimming `tileOpacity * bannerOpacity`; caption on the sheened tile glass at `tileOpacity`, band word on the band at that dimming over the tile glass at `tileOpacity`), so the eight specs with offline checks share one model instead of repeating the arithmetic (normal band word 4.85 / caption 4.62, edit 4.90 / 4.92). `glassTileSurface`/`glassDialogSurface` convert the hex worst-case constants through the existing `rgbStringOf` before `parseRgbColor` (the constants stay the required `#26313d` / `#e8eef5` strings).
- New spec: `test/functional/deck-look-glass.spec.ts` — 15 tests = 7 per viewport + a module-level `withoutBackdropFilterSupports` test: tokens + computed tile layers + inner edge; every tile state (assigned GEAR with the state-derived ring, empty placeholder, offline tile, edit-mode empty and offline); picker glass (dialog, first option, Close button, disabled option while a deferred save is in flight at opacity 0.55); worst-case contrast table (measured tokens + tile model + offline model + dialog/option model + disabled option); focus ring + clear gap to the inner edge; fallback without the `@supports` block (harness reload serving stripped `dist/site/deck.css`, own `/state` socket for the reloaded page, opaque surfaces/contrast/equal layout + equal picker boxes); geometry, hit areas, scroll, page structure, picker boxes, tile tap. Local reads (`readSurfacePaint`, `readInnerEdgePaint`, `readBorderPaint`); no addition to `support/deckViewPage.ts`.
- Updated specs (surface/contrast model only; ring/text colour assertions kept): `deck-look-tile.spec.ts` (glass fill, composited "darker than page" luminance, glass checkpoint ratios, placeholder/picker surfaces), `deck-look-offline.spec.ts`, `deck-look-acceptance.spec.ts` (composited `assertTilesDarkerAndRounded`, face root transparent + slot glass fill, `expectStateRing`/`readUnavailableSample`/harness checks on `contrastOnGlass`, glass checkpoint ratios, picker surfaces, band/caption model), `deck-look-layout.spec.ts` (AC 3 composited luminance), `story-3/5/6/7/8/9-acceptance.spec.ts`, `fuel-harness.spec.ts`, `edit-mode-harness.spec.ts`. `operator-mode-harness`, `gear-toggle-harness` and `decouple-toggle-harness` were listed as "surface/contrast models only": they hold no surface/contrast model (only `rgbStringOf` colour-equality assertions), so they are unchanged. `story-5` `readFaceLayout` dropped `background`/`pageBackground` and `faceContrast` folded into `contrastOnGlass`; `deck-look-acceptance` `UnavailableTileSample.tileBackground` -> `slotBackground` (reads the slot paint, not the transparent face root).

### Verification

- `npm run typecheck` (Core import gate + 5 tsconfigs) exit 0; `npm test` 448/448 (unchanged; no production TS change); `npm run build` + `npm run build:harness` green (`dist/site/deck.css` 20344 B, was 19002 B; `dist/site/deck.js` 30563 B unchanged; `deck-view-harness.js` 32849 B, `live-state-harness.js` 8805 B unchanged); `npm run test:functional` 467 passed / 0 skipped (was 452; +15 `deck-look-glass.spec.ts`; 2.2 min, ten servers 8429-8438).
- First full functional attempt collided with a concurrent `npm test` in the same tree (it wipes `build/`, so the harness files vanished mid-run: 246 passed / many `ENOENT build/harness/deck-view-harness.js`); after `npm run build && npm run build:harness` the rerun was 467/467 green (retry rule in MEMORY).
- `npx playwright test deck-look-glass` alone: 15 passed (8.7 s).

### Computed-style probe (built site, Chromium 161 / Playwright 1.66.1, probe servers 8440 online / 8441 offline with the shared 14-type layout, `serviceWorkers: 'block'` for the stripped-CSS run)

- Tokens (`getPropertyValue`): `--glass-fill` `rgb(14 20 27 / 0.75)`, `--glass-dialog-fill` `rgb(14 20 27 / 0.86)`, `--glass-option-fill` `rgb(26 35 45 / 0.75)`, `--glass-blur` `clamp(8px, 2.4vmin, 28px)`, `--glass-saturate` `1.4`, `--glass-sheen-alpha` `0.02`, `--glass-edge` `rgb(255 255 255 / 0.12)`, `--glass-sheen` `linear-gradient(180deg, rgb(255 255 255 / 0.02) 0%, rgb(255 255 255 / 0) 32%)`.
- 1080 x 490 / 2700 x 1224: slot `backgroundColor` `rgba(14, 20, 27, 0.75)`, `backgroundImage` `linear-gradient(rgba(255, 255, 255, 0.02) 0%, rgba(255, 255, 255, 0) 32%)`, `backdropFilter` `blur(11.76px) saturate(1.4)` / `blur(28px) saturate(1.4)`, `boxShadow` `none`; face root `rgba(0, 0, 0, 0)` with ring `rgb(77, 184, 255) 0px 0px 0px 2.695px inset` / `rgb(77, 184, 255) 0px 0px 0px 6.732px inset`; `deck-slot::before` content `""`, `top`/`left`/`right`/`bottom` `3.695px` / `7.732px`, `borderTopLeftRadius` `9.045px` / `24.092px`, `boxShadow` `rgba(255, 255, 255, 0.12) 0px 0px 0px 1px inset`, `pointerEvents` `none`.
- Edit mode (shared online): empty slot opacity 1, fill `rgba(14, 20, 27, 0.75)`, `::after` content `""` `dashed` `rgb(250, 200, 72)`. Offline (shared offline): slot opacity 0.55, glass fill + sheen + blur, `boxShadow` `none`, banner ring `rgb(44, 57, 71) 0px 0px 0px 2.695px inset` / `rgb(44, 57, 71) 0px 0px 0px 6.732px inset`; edit-mode offline slot opacity 1, banner 0.55.
- Picker: dialog `rgba(14, 20, 27, 0.86)` + sheen + `blur(11.76px) saturate(1.4)` / `blur(28px) saturate(1.4)`, `borderTopColor` `rgba(255, 255, 255, 0.12)`, radius `12.74px` / `31.824px`; first option and Close button `rgba(26, 35, 45, 0.75)` + sheen, `backdropFilter` `none`, `boxShadow` `rgba(255, 255, 255, 0.12) 0px 0px 0px 1px inset`.
- Fallback (same pages with the `@supports` block stripped): slot `rgb(14, 20, 27)`, `backgroundImage` `none`, `backdropFilter` `none`, `::before` content `none` (`top auto`), face root `rgb(14, 20, 27)`; dialog `rgb(14, 20, 27)` with `rgb(44, 57, 71)` border; option and Close `rgb(26, 35, 45)` with `rgb(44, 57, 71) 0px 0px 0px 1px inset`; `--glass-*` tokens still read the same values.
- Probe script and screenshots in `C:\Users\endre\AppData\Local\Temp\` (`deck09-YIqYtq\deck09-{phone,tablet}-{normal,edit,picker,offline}.png`).

### Contrast evidence (the values the `deck-look-glass.spec.ts` run asserts; `support/contrast.ts`, tolerance 0.05, all within tolerance)

- Tile worst case over `#26313d` (no sheen / sheen): value 14.81 / 14.10, caption 7.80 / 7.42, muted 4.96 / 4.72, cyan 7.92 / 7.54, green 10.67 / 10.15, amber 11.06 / 10.52, orange 6.77 / 6.44, red 5.63 / 5.36, edge 1.47 / 1.40 (muted, < 3), focus 7.92 / 7.54; measured tokens equal the hexes; thresholds: value/caption/muted/cyan text >= 4.5, state colours/focus >= 3.
- Offline: caption normal 4.62 (un-sheened 4.77), band word normal 4.85; edit mode caption 4.92, band word 4.90; edit-mode ring `#fac848` 11.06 and focus outline `#4db8ff` 7.92 (>= 3).
- Picker (dialog worst case `#e8eef5`): heading 11.00 (sheened 10.35), error `#fac848` 8.21 (7.73), icon 5.79 (5.45), option text 12.95 (12.23), option icon 6.81 (6.44), disabled option 4.76 (option fill at 0.55 over the dialog glass, text at 0.55; over the sheened dialog 4.67, also >= 4.5).
- Fallback (`contrastOnTile`, `#0e141b` over `#1a232d`): value 15.85, caption 8.34, muted 5.31, cyan 8.48, green 11.41, amber 11.83, orange 7.24, red 6.03; disabled option 5.09 (the helper model over the page `rgb(26, 35, 45)`; within 0.05 of the table's 5.04).

### Fallback run

The harness test serves `dist/site/deck.css` through `page.route('**/deck.css', ...)` with every `@supports` block whose prelude contains `backdrop-filter` removed by the local balanced-brace helper (throws when no block was removed), asserts the served text contains no `backdrop-filter` any more, reloads the harness page, drives the state through its own `/state` socket handler and checks the opaque surfaces above, the opaque ratios and equal `measureLayout` boxes (tile, grid, all 21 slots, settings, scroll sizes) and equal picker dialog/surface/option boxes against the glass harness run before the reload.

### Visual look

Screenshots at both viewports: the tiles show the frosted dark glass with the contour softly visible through them (clearest on the dimmed empty placeholders and the offline tiles), the subtle top sheen, and the concentric 1 px light edge just inside the state ring (0.305 px / 0.268 px clear of the outline band); edit mode adds the dashed caution ring over the glass at full opacity; the picker dialog is darker glass over the dimmed deck with the lighter glass option and Close buttons carrying the light 1 px edge; the offline tiles keep the opaque band and the banner ring at 0.55. The physical-phone look (glass subtlety, picker glass) stays a manual follow-up.

### Mutation checks (each applied alone, `npm run build:site`, targeted run, reverted and rebuilt)

1. `--glass-fill` alpha 0.75 -> 0.5 in `deck.css` + `GLASS_FILL` 0.5 in `support/contrast.ts`: `deck-look-glass` ("glass tokens", "worst-case") 4 failed, `deck-look-tile` ("text and state colours") 2 failed (token/table mismatch; with 0.5 the model gives muted 4.58 and offline caption 4.49 < 4.5).
2. `@supports (backdrop-filter: blur(1px))` wrapper removed (glass rules top level): `deck-look-glass` ("without the backdrop-filter") 2 failed with `No @supports block with backdrop-filter was found in deck.css.`.
3. `--glass-sheen-alpha` 0.02 -> 0.05 + `GLASS_SHEEN_ALPHA` 0.05: `deck-look-glass` ("worst-case") 2 failed (sheened value 12.97 against 14.10; offline caption drops to 4.39).
4. Glass fill on the face root (`button-face { background: var(--glass-sheen) var(--glass-fill); }` instead of `transparent`): `deck-look-glass` ("every tile state") 2 failed (`assigned face root background` received `rgba(14, 20, 27, 0.75)`).
5. `deck-slot::before` rule removed: `deck-look-glass` ("glass tokens") 2 failed (`empty placeholder: inner edge content` received `none`).
6. `box-shadow: inset 0 0 0 1px var(--glass-edge)` added to the glass slot rule: `deck-look-glass` ("every tile state") 2 failed (placeholder ring colour received `rgba(255, 255, 255, 0.12)`), `deck-look-offline` ("offline tile puts") 2 failed (`the offline slot draws no slot ring` received the light inset shadow).
7. `backdrop-filter` added to `picker-surface button`: `deck-look-glass` ("picker dialog") 2 failed (`option backdrop filter` received `blur(28px) saturate(1.4)` / `blur(11.76px) saturate(1.4)`).

### Deviations

- `support/contrast.ts`: `parseRgbColor` accepts `rgb()/rgba()` only, so the hex worst-case constants go through the existing `rgbStringOf` before parsing (the constant values are the required `#26313d` / `#e8eef5`).
- Two model helpers beyond the Task's function list: `contrastOnGlassBandWord` and `contrastOnGlassOfflineCaption` (unified offline dimming `tileOpacity * bannerOpacity`); they produce the table's offline numbers (4.85 / 4.62 / 4.90 / 4.92) and are reused by `deck-look-offline`, `deck-look-acceptance`, `story-3/5/6/7/9` and `deck-look-glass`.
- Edit-mode offline caption: the Task line cited `contrastOnGlass(captionColor, { tileOpacity: 0.55, sheened: true })` (4.62:1, the normal-mode call); the architecture table's 4.92:1 is the caption at banner opacity 0.55 over the opacity-1 sheened tile glass, so `contrastOnGlassOfflineCaption(caption, { tileOpacity: 1, bannerOpacity: 0.55 })` is pinned at 4.92 (normal call pinned at 4.62). `contrastOnGlass(caption, { tileOpacity: 0.55, sheened: true })` is asserted equal to the normal helper value.
- Disabled picker option: the 4.76:1 table value is the option fill at 0.55 over the dialog glass (un-sheened) with the text at 0.55; over the sheened dialog it is 4.67 — the spec pins 4.76 and also asserts the sheened-dialog variant >= 4.5.
- Option sheened text 12.23 (icon 6.44) is `contrastOnGlassOption(hex, { sheened: true })` with the default `dialogSheened = false` (the dialog's own sheen sits behind the option buttons); with `dialogSheened = true` it is 12.06 / 6.35.
- Fallback disabled option: modelled with the existing option-surface arithmetic (measured option fill `rgb(26, 35, 45)` at 0.55 over the measured body background `rgb(26, 35, 45)`) = 5.09:1, within 0.05 of the table's 5.04.
- Glass spec "every tile state" uses the real shared online page 8435 for the assigned, empty and edit-mode empty tiles and the real shared offline page 8436 for the offline and edit-mode offline tiles (the Task said "shared 8435"; 8436 is the same shared layout in the offline state).
- Fallback test: `openDeckViewHarness` binds its `/state` socket before the reload, so the test registers its own `page.routeWebSocket('**/state', ...)` after it (the later route wins) and sends the same snapshot on the reloaded page's socket; `deckViewPage.ts` is unchanged.
- Picker boxes: compared glass vs fallback picker layout (dialog, surface, every option box) on the harness; the shared-page check asserts the dialog centred inside the viewport, the surface inside the dialog, every option >= 44 px and inside the surface, and no inner scrollbars.
- Added pins beyond the list: the module-level `withoutBackdropFilterSupports` test (balanced braces, refuses a CSS without the block); `--glass-sheen` / `--page-contour` = `GLASS_WORST_BACKDROP` / `--button-value-color` = `GLASS_DIALOG_WORST_BACKDROP`; the edit-mode dashed ring (`readSlotAfter`) and the edit-mode banner ring in the state test; `slotBackground` = `GLASS_FILL` assertions in `deck-look-acceptance` where the face root was previously read; `story-5`'s `readFaceLayout` no longer returns the face background / page background; the `deck-look-glass` helper for the focus test checks the clear gap between the inner edge outer side and the outline band inner edge (0.305 px / 0.268 px).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `80ae899` — `src/Application/Deck/View/deck.css`, `test/functional/support/contrast.ts`, new `test/functional/deck-look-glass.spec.ts`, `test/functional/deck-look-tile.spec.ts`, `deck-look-offline.spec.ts`, `deck-look-acceptance.spec.ts`, `deck-look-layout.spec.ts`, `story-3/5/6/7/8/9-acceptance.spec.ts`, `fuel-harness.spec.ts`, `edit-mode-harness.spec.ts`, `docs/StarControl/DeckLook/Tasks/09-GlassFinish.task.md`, `docs/StarControl/DeckLook/DeckLook.feature.md` (Task 09 checkbox), `.agent/MEMORY.md`
- Verification:
  - `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs)
  - `npm test` 448 passed / 0 failed / 0 skipped (1.6 s)
  - `npm run build` exit 0 and `npm run build:harness` exit 0; `dist/site/deck.css` 20344 B, SHA-256 equal to `src/Application/Deck/View/deck.css`; `dist/site/deck.js` 30563 B; `deck-view-harness.js` 32849 B; `live-state-harness.js` 8805 B
  - `npm run test:functional` 467 passed / 0 skipped / 0 failed (2.3 min)
  - `npx playwright test deck-look-glass --repeat-each=2` 30 passed (12.6 s) — no flake seen
  - `npx tsc -p tsconfig.functional.json --noUnusedLocals --noUnusedParameters`: only two pre-existing TS6133 (`HARNESS_PLACEHOLDER_INDEX` in `deck-look-acceptance.spec.ts`, `FULLY_OPAQUE_ALPHA` in `support/deckPage.ts`, both present at HEAD); no new unused symbol in the changed code
  - Built `dist/site/deck.css`: `--glass-*` tokens at lines 52-59 (after `--slot-offline-opacity`), the single `@supports (backdrop-filter: blur(1px))` block at lines 700-732 at the end of the file after `picker-error[hidden]`; `git diff` on `deck.css` = 42 insertions, 0 deletions (base v4 rules byte-identical); the only `backdrop-filter` occurrences in the stylesheet are inside that block (the strip helper leaves none)
  - Independent recomputation of the contrast model (standalone Node arithmetic, not the project helper): every tile checkpoint (14.81/14.10, 7.80/7.42, 4.96/4.72, 7.92/7.54, 10.67/10.15, 11.06/10.52, 6.77/6.44, 5.63/5.36, edge 1.47/1.40), the offline figures (4.62/4.77, 4.85, 4.92, 4.90) and the dialog/option figures (11.00/10.35, 8.21/7.73, 5.79/5.45, 12.95/12.23, 6.81/6.44, disabled 4.76 and 4.67 over the sheened dialog) reproduce the architecture table to the shown decimals; the fallback figures reproduce too except the disabled-option pin (finding 1)
  - Residue: `build/playwright-layouts` absent; root `starcontrol-layout.json` is the known gitignored manual-session file (mtime 16:28:41, predates Task 09's implementation and unchanged by the runs, while the Playwright servers use their own `STARCONTROL_LAYOUT_FILE`); only `test-results/.last-run.json` (gitignored) from the runs
  - Screenshots in the temp probe folder inspected (phone normal, phone picker): frosted tiles with the contour softly readable through them, concentric 1 px light edge inside every state ring, top sheen, glass dialog with lighter option and Close buttons carrying the light edge

### Architecture
Compliant. The change is presentation-only and confined to the View layer (`src/Application/Deck/View/deck.css`); no Core / Application / Infrastructure TypeScript, no plugin, no DOM, no behaviour, no server file, no dependency, no `BrowserMain` change, no Core interface or UseCase / Service / Task-class involved (not applicable to this task). One `@supports (backdrop-filter: blur(1px))` block at the end of `deck.css` holds every glass rule: the slot rule covers `data-state` empty / button / offline (edit mode only toggles the page attribute and opacity, so it is covered), the face root is transparent and keeps its ring, `deck-slot::before` carries the 1 px edge at `calc(--tile-ring-width + 1px)` with the concentric radius and `pointer-events: none` (no slot `box-shadow` touched), `dialog` gets the 0.86 fill, blur and `border-color: var(--glass-edge)`, and `picker-surface button` gets the 0.75 option fill, sheen and 1 px inset edge with no `backdrop-filter`; the v4 opaque rules outside are byte-identical and the offline band is untouched. Token names, values, placement and the contract v5 numbers match the Task and `GlassFinish.architecture.md`. No comments added; no new production module (so the default-export rule is not applicable). The recorded deviations were checked and are justified: `contrastOnGlassBandWord` / `contrastOnGlassOfflineCaption` unify the offline dimming (`tileOpacity * bannerOpacity`) and replace would-be duplicated arithmetic across eight specs and produce the table values; `rgbStringOf` reuses the existing hex converter instead of adding hex parsing; the edit-caption and disabled-option models match the DOM/CSS reality (edit mode: slot opacity 1 + banner opacity 0.55 = 4.92; disabled option: option fill and text both at 0.55 = 4.76 un-sheened, 4.67 over the sheened dialog, both >= 4.5) and the spec pins both the table value and the conservative variant.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `test/functional/deck-look-glass.spec.ts:949-961` | The fallback disabled-option ratio is pinned to the table's `5.04` while `contrastOnTile` with the measured colours (`rgb(26, 35, 45)` option at 0.55 over the same page colour) yields 5.0884: the difference is 0.0484 against `RATIO_TOLERANCE` 0.05, leaving 0.0016 of headroom. Inputs are pinned tokens so it is deterministic and not flaky, but the drift detector is effectively on its tolerance edge. | Pin the model value `5.09` (the `>= 4.5` threshold is the real requirement) and note the table's 5.04 as a doc discrepancy; track as a follow-up when test support is next touched. |
| 2 | Minor | Documentation | `docs/StarControl/DeckLook/Stories/GlassFinish/GlassFinish.architecture.md:95` (and Task 09 instruction line 133) | The edit-mode offline caption is described as `contrastOnGlass(captionColor, { tileOpacity: 0.55, sheened: true }) >= 4.5` (4.92:1), but that call yields 4.62:1; the 4.92:1 belongs to tile opacity 1 with banner opacity 0.55 (table line 71). The implementation models it correctly and documents the deviation, and architecture docs are frozen for this task. | Follow-up doc wording fix in `GlassFinish.architecture.md`; no code change. |
| 3 | Nit | Tests | `test/functional/deck-look-glass.spec.ts:262-296` | Three local computed-style readers (`readSurfacePaint`, `readInnerEdgePaint`, `readBorderPaint`); only this spec needs `backgroundImage` / `backdropFilter` / `::before`, so duplication is limited. | Lift into `support/deckViewPage.ts` only if a second glass spec appears. |
| 4 | Nit | Documentation | `docs/StarControl/DeckLook/Tasks/09-GlassFinish.task.md:162` | Implementation Notes name base commit `f212425`; the working tree is now on `80ae899` (docs-only picker-wrap commit). | No action needed for commit; correct the base reference if the doc is touched again. |
| 5 | Nit | Tests | `test/functional/deck-look-glass.spec.ts:192-195` | `VIEWPORT_EDGES` is keyed by viewport name and hardcodes the computed inset / radius / blur values; it throws clearly for an unknown viewport, so adding a viewport needs one manual row. | Defer; the hardcoded values are an intentional pin against formula drift. |

### Risks
- Physical-device rendering and GPU cost — likelihood medium, impact low-medium (visual/perf only): 21 concurrent `backdrop-filter` layers with up to 28 px blur at 2700 x 1224 plus the dialog; subtlety of the glass and picker glass can only be judged on the Fairphone. Reduce: keep the recorded manual phone check before closing DeckLook.
- Focus-outline clearance — likelihood low, impact cosmetic: the inner edge outer side (4.695 / 8.732 px) and the 2 px focus band inner edge (5 / 9 px) are 0.305 / 0.268 px apart; at some device pixel ratios the light line may visually touch the focus ring. Reduce: check on the phone; the spec asserts a positive gap.
- Analytical fallback proof — likelihood low, impact low: the fallback is proven by serving the stylesheet with the `@supports` block stripped to Chromium, not in a browser without `backdrop-filter` (architecture records the caveat). The strip helper throws when no block is removed and the test asserts no `backdrop-filter` remains, so the contract is guarded.
- Tight contrast margins — likelihood low, impact medium: muted sheened (4.72:1) and offline caption (4.62:1) are the tightest checkpoints; the model is analytical (worst-case backdrops, full sheen peak, no blur kernel or `saturate(1.4)` matrix). Any change to fill alpha, sheen, or text tokens must re-run the model; the token assertions fail loudly.
- Fallback test relies on Playwright last-registered route precedence (`page.route('**/deck.css')` over the harness CSS route and `page.routeWebSocket('**/state')` after `openDeckViewHarness`) — likelihood low, impact low; the explicit `servedCss === strippedCss` guard prevents a silent pass, and the test passed three consecutive executions.

### Recommended actions
1. Nothing to fix before commit — the task is released.
2. Track follow-up (Minor 1): align the fallback disabled-option pin with the model value (5.09) or record the table discrepancy, in the next test-support touch.
3. Track follow-up (Minor 2): correct the edit-mode offline caption wording in `GlassFinish.architecture.md` §Test strategy.
4. Keep the existing manual-phone follow-up: glass subtlety, picker glass, focus-ring / inner-edge clearance, GPU smoothness at both viewports.

### Open questions
- None blocking. The physical-phone look remains a manual follow-up by design.

