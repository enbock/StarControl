# Task-13 — OFFLINE band top line and QDRIVE value growth

Contract version: v5 (change request 2026-12-31 #7; the DeckLook architecture docs keep contract v5 and record change requests as notes, as for #2 and #3)

## Objective

Two small look tweaks on the DeckLook surfaces:

1. The OFFLINE bottom band gets a thin light-blue line along its top edge: `--offline-band-line-color: #7ad0ff`, `--offline-band-line-height: clamp(2px, 0.4vmin, 4px)`, a `::before` strip inside the band.
2. The Quantum Travel (QDRIVE) tile's traveling values (ETA line 1, distance line 2) grow by exactly 20 % through a scoped token override on `deck-button > button-face[data-state="traveling"]`.

No DOM change, no plugin, no Core/server/build change; the band height, the offline-art geometry, the ring overlay, the QDRIVE state words and em dash and every other tile stay as built.

## Dependencies

- MobileDeck Task 62 (unlock-all-ports icon) is being implemented in the same tree and also edits `deck.css`; implement this task after Task 62 is committed (the files are otherwise disjoint: Task 62 owns the unlock icon, the plugin, the catalog and the Story 10 specs). DeckLook Tasks 01-12 are committed. No other open dependency.
- Existing code prerequisites: `src/Application/Deck/View/deck.css` (`:root` tokens `--offline-band-bg`, `--offline-band-color`, `--offline-band-padding`, `--value-size`, `--value-secondary-size`, `--label-size`; `deck-offline-banner > button-face-value` (the band), `deck-offline-banner::after` (the ring overlay), `deck-offline-art`, `button-face-value`, the `deck-button > button-face[data-state="traveling"] button-face-value:nth-of-type(2)` rule, the `@supports` glass block at the end), `test/functional/support/deckLook.ts` (`valueSizePx`, `secondarySizePx`, `bandPaddingPx`, `labelSizePx`, `clampPx`, `vminOf`), `test/functional/support/deckViewPage.ts` (`OfflineBannerReport`, `readOfflineBanner`), and the specs named below.
- Story documents already updated (owner): `docs/StarControl/DeckLook/Stories/OfflineBannerBand/OfflineBannerBand.story.md` AC 1 (the dark band along the bottom edge carries a thin light-blue line along its top edge and the word `OFFLINE` in blue-grey letters), `docs/StarControl/DeckLook/Stories/DisplayVariants/DisplayVariants.story.md` AC 1 (the QDRIVE ETA and distance render about 20 % larger than before and still fit inside the tile at both viewports) and the art-size AC (QDRIVE and Decouple have no art and are not changed by the art rule; the QDRIVE value growth is the agreed exception).

## Size

M — two independent CSS additions, one support reader extension and three spec updates.

## Implementation Instructions

### Files to create / change (target ownership)

- modify `src/Application/Deck/View/deck.css`
- modify `test/functional/support/deckLook.ts`
- modify `test/functional/support/deckViewPage.ts`
- modify `test/functional/deck-look-offline.spec.ts`
- modify `test/functional/story-3-acceptance.spec.ts`
- modify `test/functional/deck-look-acceptance.spec.ts`
- modify `test/functional/deck-look-variants.spec.ts`

Do NOT change: any `src/` file other than `deck.css`; any other spec (`story-5-acceptance.spec.ts`, `quantum-travel-harness.spec.ts`, `deck-look-offline-art.spec.ts`, `deck-look-glass.spec.ts`, `deck-look-tile.spec.ts`, `deck-look-layout.spec.ts`, `story-10-acceptance.spec.ts`, `request-and-port-harness.spec.ts` stay as they are); `src/Application/Deck/View/Icons/**`, `README.md`, `Icons/LICENSE.md`, `MobileDeck/**`; the `@supports` glass block; no DOM or plugin change.

### CSS (`src/Application/Deck/View/deck.css`)

1. In `:root` next to the offline band tokens (`--offline-band-bg`, `--offline-band-color`, `--offline-band-padding`) add:
```css
--offline-band-line-color: #7ad0ff;
--offline-band-line-height: clamp(2px, 0.4vmin, 4px);
```
2. After the `deck-offline-banner > button-face-value` rule add the line strip (outside the `@supports` glass block so the opaque fallback gets it too):
```css
deck-offline-banner > button-face-value::before {
  content: '';
  position: absolute;
  inset-block-start: 0;
  inset-inline: 0;
  block-size: var(--offline-band-line-height);
  background-color: var(--offline-band-line-color);
  pointer-events: none;
}
```
3. After the existing `deck-button > button-face[data-state="traveling"] button-face-value:nth-of-type(2)` rule add the scoped QDRIVE value token override:
```css
deck-button > button-face[data-state="traveling"] {
  --value-size: clamp(1.2rem, 4.32vmin, 3.84rem);
  --value-secondary-size: clamp(1.02rem, 2.88vmin, 2.4rem);
}
```
No other CSS change: the base `:root` `--value-size` / `--value-secondary-size` stay, no new colour token beyond the two offline-band line tokens, no change to the band box, the offline art rules, the ring overlay or the glass block.

### Why these values (measured with the real `deck.css` and Saira Condensed, Chromium 161 / Playwright 1.66.1)

- Band line: the strip sits in the band's top padding, so the band box (112.563 x 17.922 px at 1080 x 490, 281.484 x 35.484 px at 2700 x 1224), the band-height pin (`label-size + 2 * band padding` = 17.92 / 35.48 px), the offline-art bottom inset formula and its 2.94 / 6 px gap, and the word `toHaveText` all stay. The line spans the full band width at the band's straight top edge (the 12.74 / 31.82 px tile radius sits on the band's bottom corners; the top 3.66 px of the 2700 band is straight, the lowest 0.34 px of the 4 px line lies at the arc start with ~0.002 px inset and under the 6.73 px inset ring). The banner `::after` ring still paints above the band (both `z-index: auto`, the existing tree-order pin in `deck-look-offline.spec.ts` stays). The band word's range rect top is `band.y + 3.0 px` at 1080 x 490 (line bottom `band.y + 2 px`) and `band.y + 8.568 px` at 2700 x 1224 (line bottom `band.y + 4 px`): 1.0 / 4.57 px clear of the line; `::before` adds no text content. Height: 2 px at 1080 x 490 (`0.4vmin` = 1.96 -> min 2), 4 px at 2700 x 1224 (`4.896` -> max 4) = 11.2 / 11.3 % of the band height. Colour `#7ad0ff` = `rgb(122, 208, 255)`; contrast with `support/contrast.ts` (`contrastOnGlassBandWord`): against the band `#070b10` 4.02:1 normal (slot opacity 0.55), 4.06:1 edit (banner opacity 0.55); against the dimmed glass tile behind 3.66:1 sheened / 3.77:1 un-sheened — non-text threshold >= 3:1 with >= 0.6 margin. Rejected: the accent cyan `#4db8ff` (only 3.35 / 3.38 vs the band and 3.06 vs the tile, and it reads as the accent, not a light blue), `#9fe0ff` (too close to the band word `#d5e0ea`), a `border-block-start` on the band (grows the band box, breaks the band-height pin and needs the offline-art formula changed), an inset `box-shadow` (less explicit, not readable as a `::before` strip).
- QDRIVE: only the traveling face uses `data-state="traveling"` (interactive buttons are `deck-button > button`, not `button-face`). The scaled clamps are the base clamps x 1.2 in all three components, so the growth is exactly +20 % at every viewport; `valueSizePx(viewport) * 1.2` equals the scaled clamp. Measured: ETA 21.168 px (1080 x 490, was 17.64) and 52.8768 px (2700 x 1224, was 44.064); distance 16.32 px (was 13.6) and 35.2512 px (was 29.376). The two-line stack is 41.219 / 96.921 px (was 34.344 / 80.781) inside the content 89.172 / 236.547 px; value line boxes 23.281 / 17.938 px (1080) and 58.156 / 38.766 px (2700); content scroll == client (99/99, 89/89 and 253/253, 237/237); values inside the content and the face. Harness shape (`0:42` / `23.50 Mm`, ETA / distance box widths): 33.188 / 57.281 px at 1080 x 490 and 82.906 / 123.703 px at 2700 x 1224. Widest formatted strings (`10:00:00` / `1000.00 Gm`): 64.734 / 69.313 px (1080) and 161.734 / 149.719 px (2700) -> at least 14.77 / 45.48 px side margin. Light 300, line-height 1.1, colour `#e8eef5` unchanged. The base tokens stay, so the QDRIVE state words (`--label-size` 9.92 / 18.36 px), the QDRIVE unavailable `—` (base `--value-size`), the DECOUPLE word, the unlock-all-ports value word and every other tile keep their sizes.

### `test/functional/support/deckLook.ts`

- Add `export const QDRIVE_VALUE_GROWTH = 1.2;` and
  `export function qdriveValueSizePx(viewportSize: ViewportSize): number { return valueSizePx(viewportSize) * QDRIVE_VALUE_GROWTH; }`,
  `export function qdriveSecondarySizePx(viewportSize: ViewportSize): number { return secondarySizePx(viewportSize) * QDRIVE_VALUE_GROWTH; }` (21.168 / 16.32 px at 1080 x 490, 52.8768 / 35.2512 px at 2700 x 1224).
- Add `export function offlineBandLineHeightPx(viewportSize: ViewportSize): number { return clampPx(OFFLINE_BAND_LINE_MIN_PX, OFFLINE_BAND_LINE_VMIN * vminOf(viewportSize), OFFLINE_BAND_LINE_MAX_PX); }` with the local constants 2 / 0.4 / 4 named in the file's style (2 px at 1080 x 490, 4 px at 2700 x 1224).

### `test/functional/support/deckViewPage.ts`

Extend `OfflineBannerReport` with:
```ts
readonly bandLine: {
  readonly content: string;
  readonly position: string;
  readonly topPx: number;
  readonly heightPx: number;
  readonly widthPx: number;
  readonly backgroundColor: string;
};
```
fill it in `readOfflineBanner` from `const bandLine = getComputedStyle(word, '::before')`: `content: bandLine.content` (serialises as `'""'`), `position: bandLine.position`, `topPx: Number.parseFloat(bandLine.top)`, `heightPx: Number.parseFloat(bandLine.height)`, `widthPx: Number.parseFloat(bandLine.width)`, `backgroundColor: bandLine.backgroundColor`. No other support change.

### `test/functional/deck-look-offline.spec.ts`

- Add constants `BAND_LINE_COLOUR = 'rgb(122, 208, 255)'` and a graphic threshold `3` (reuse an existing constant if the file has one).
- First band test (`the offline tile puts the caption at the top and the OFFLINE word in a dark bottom band under the ring overlay`): add the line assertions: `content` not `'none'`, `position === 'absolute'`, `topPx` 0 within `BOX_TOLERANCE_PX`, `heightPx` within `SIZE_TOLERANCE_PX` of `offlineBandLineHeightPx(viewport.size)`, `widthPx` within `BOX_TOLERANCE_PX` of `report.band.width`, `backgroundColor === BAND_LINE_COLOUR`, `report.word.y >= report.band.y + heightPx - BOX_TOLERANCE_PX` (word clear of the line). The existing band height, word, caption and ring assertions stay.
- Contrast test (`the band word clears its size-dependent threshold and the dimmed caption keeps 4.5:1`): add the line ratio `contrastOnGlassBandWord(report.bandLine.backgroundColor, report.wordBackground, { tileOpacity: report.surface.tileOpacity, bannerOpacity: report.bannerOpacity })` >= 3 (4.02:1), and the same in the edit-mode test (4.06:1; keep `expectBandHeight` there).
- Ring overlay test (`readBannerRing` z-index auto/tree order) stays unchanged.

### `test/functional/story-3-acceptance.spec.ts`

In the AC 1 test (`the OFFLINE word spans a dark bottom band ...`) add the band line checks: content present, `position === 'absolute'`, `topPx` 0, `heightPx` within tolerance of `offlineBandLineHeightPx(viewport.size)`, `widthPx` within `BOX_TOLERANCE_PX` of `report.band.width`, `backgroundColor === 'rgb(122, 208, 255)'`, `report.word.y >= report.band.y + heightPx - BOX_TOLERANCE_PX`, and the line contrast via `contrastOnGlassBandWord(report.bandLine.backgroundColor, report.wordBackground, { tileOpacity: report.surface.tileOpacity, bannerOpacity: report.bannerOpacity })` >= 3. Everything else stays.

### `test/functional/deck-look-acceptance.spec.ts`

- Offline AC 1 test (`an offline tile shows its caption at the top and the OFFLINE band across the bottom`): per tile add `report.bandLine.backgroundColor === 'rgb(122, 208, 255)'`, `heightPx` within tolerance of `offlineBandLineHeightPx(viewport.size)`, `topPx` 0, `widthPx` within `BOX_TOLERANCE_PX` of `report.band.width`, content present.
- QDRIVE AC 1 test (`the Quantum Travel tile shows ETA and distance in the large digit style and the state word in the label style`): the harness traveling pins (currently `valueSizePx(viewport.size)` and `secondarySizePx(viewport.size)`) and the shared-demo traveling-sample pins (same two helpers) switch to `qdriveValueSizePx(viewport.size)` and `qdriveSecondarySizePx(viewport.size)`. The "distance smaller than the ETA" check, the state-word `labelSizePx` pins, the AC 4 em-dash `valueSizePx` pins and the DECOUPLE `valueSizePx` pins stay (they guard that only the QDRIVE traveling values grow).

### `test/functional/deck-look-variants.spec.ts`

- AC 4.1 QDRIVE traveling test (`QDRIVE traveling shows the ETA in the value style and the distance smaller on its own line`): ETA pin `valueSizePx` -> `qdriveValueSizePx(viewport.size)`, distance pin `secondarySizePx` -> `qdriveSecondarySizePx(viewport.size)`; add value-box width pins for the harness shape (`0:42` / `23.50 Mm`, tolerance 1 px): ETA 33.188 px (1080 x 490) / 82.906 px (2700 x 1224), distance 57.281 / 123.703 px, from `fit.values[0].box.width` / `fit.values[1].box.width`; `expectContentFits` / `expectValuesInsideContent` stay. State words (`labelSizePx`) and the unavailable em dash (`valueSizePx`) pins stay.

### Constraints

- No comments in CSS or tests; no `test.skip`; the band line rule stays outside the `@supports` glass block; no global `--value-size` / `--value-secondary-size` change in `:root`.

## Verification

Run from the repository root after MobileDeck Task 62 is committed:

1. `npm run typecheck` -> clean.
2. `npm test` -> green (no unit change expected).
3. `npm run build:site` and `npm run build:harness`, then `npx playwright test test/functional/deck-look-offline.spec.ts test/functional/story-3-acceptance.spec.ts test/functional/deck-look-acceptance.spec.ts test/functional/deck-look-variants.spec.ts test/functional/story-5-acceptance.spec.ts test/functional/quantum-travel-harness.spec.ts` -> all green; the band line reads 2 / 4 px, `rgb(122, 208, 255)`, full band width, top 0; the QDRIVE values measure 21.168 / 16.32 px (1080 x 490) and 52.8768 / 35.2512 px (2700 x 1224).
4. `npx playwright test --repeat-each=2 test/functional/deck-look-offline.spec.ts test/functional/deck-look-variants.spec.ts` -> green.
5. `npm run test:functional` -> the complete suite is green (deck-look glass/tile/layout, story-10 and the harness specs stay untouched and pass).
6. Mutation checks (each must fail; revert after):
   - remove the `::before` rule -> the band line assertions fail (`content` none);
   - set `--offline-band-line-color` to `#4db8ff` -> the colour pin fails; set it to `#070b10` -> colour pin and the contrast check fail;
   - move the line to `border-block-start` on the band -> `expectBandHeight` fails and the word clearance check;
   - put the override with the base values on `[data-state="traveling"]` -> the QDRIVE size pins fail; put the override on `deck-button > button-face` (all faces) -> the DECOUPLE `valueSizePx` pins (deck-look-tile / deck-look-acceptance AC 3) and the QDRIVE em-dash pin fail;
   - change `QDRIVE_VALUE_GROWTH` to 1.1 in `deckLook.ts` -> the size pins disagree with the CSS and fail.

## Definition of Done

- [ ] `:root` gains `--offline-band-line-color: #7ad0ff` and `--offline-band-line-height: clamp(2px, 0.4vmin, 4px)`; the `deck-offline-banner > button-face-value::before` strip is outside the glass `@supports` block with `pointer-events: none`; band box, band-height pin, offline-art inset, ring overlay and word text are unchanged.
- [ ] `deck-button > button-face[data-state="traveling"]` overrides `--value-size: clamp(1.2rem, 4.32vmin, 3.84rem)` and `--value-secondary-size: clamp(1.02rem, 2.88vmin, 2.4rem)`; the `:root` tokens stay.
- [ ] `support/deckLook.ts` gains `QDRIVE_VALUE_GROWTH`, `qdriveValueSizePx`, `qdriveSecondarySizePx` and `offlineBandLineHeightPx`; `OfflineBannerReport.bandLine` reads the band `::before`.
- [ ] `deck-look-offline.spec.ts`, `story-3-acceptance.spec.ts` and `deck-look-acceptance.spec.ts` pin the band line (colour, height 2 / 4 px, top 0, full band width, word clearance, contrast >= 3 normal and edit) and keep the band height and ring pins.
- [ ] `deck-look-variants.spec.ts` and `deck-look-acceptance.spec.ts` pin the QDRIVE ETA / distance at `qdriveValueSizePx` / `qdriveSecondarySizePx` plus the width pins 33.188 / 57.281 px and 82.906 / 123.703 px; state words, em dash and DECOUPLE pins stay on the base helpers.
- [ ] `npm run typecheck`, `npm test`, the six named specs, the `--repeat-each=2` run and the full `npm run test:functional` pass; the mutation checks fail as described.
- [ ] No file outside the ownership list changed.
