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

## Progress

- [x] Done (2026-12-31)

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

- [x] `:root` gains `--offline-band-line-color: #7ad0ff` and `--offline-band-line-height: clamp(2px, 0.4vmin, 4px)`; the `deck-offline-banner > button-face-value::before` strip is outside the glass `@supports` block with `pointer-events: none`; band box, band-height pin, offline-art inset, ring overlay and word text are unchanged.
- [x] `deck-button > button-face[data-state="traveling"]` overrides `--value-size: clamp(1.2rem, 4.32vmin, 3.84rem)` and `--value-secondary-size: clamp(1.02rem, 2.88vmin, 2.4rem)`; the `:root` tokens stay.
- [x] `support/deckLook.ts` gains `QDRIVE_VALUE_GROWTH`, `qdriveValueSizePx`, `qdriveSecondarySizePx` and `offlineBandLineHeightPx`; `OfflineBannerReport.bandLine` reads the band `::before`.
- [x] `deck-look-offline.spec.ts`, `story-3-acceptance.spec.ts` and `deck-look-acceptance.spec.ts` pin the band line (colour, height 2 / 4 px, top 0, full band width, word clearance, contrast >= 3 normal and edit) and keep the band height and ring pins.
- [x] `deck-look-variants.spec.ts` and `deck-look-acceptance.spec.ts` pin the QDRIVE ETA / distance at `qdriveValueSizePx` / `qdriveSecondarySizePx` plus the width pins 33.188 / 57.281 px and 82.906 / 123.703 px; state words, em dash and DECOUPLE pins stay on the base helpers.
- [x] `npm run typecheck`, `npm test`, the six named specs, the `--repeat-each=2` run and the full `npm run test:functional` pass; the mutation checks fail as described.
- [x] No file outside the ownership list changed.

## Implementation Notes

Implemented 2026-12-31 in the working tree on `d0979ad` (started on `fbd792c`; MobileDeck Task 62 committed, as this Task requires) plus the DeckLook Tasks 01-12 commits, uncommitted, awaits review. No design change, no escalation: the implementation follows this Task and the Gemini-released contract v5 notes. The parallel MobileDeck Task 63 licence work (`LICENSE`, `LICENSE-CIG-ASSETS.md`, `README.md`, `package.json`, its Task doc and `MobileDeck.feature.md`) was not touched - it was implemented in the same tree and committed as `d0979ad` while this task ran; no dependency, no new asset, no comment in CSS or tests, no `test.skip`.

### Files

- `src/Application/Deck/View/deck.css` (24056 -> 24571 B minified): `:root` gets `--offline-band-line-color: #7ad0ff;` and `--offline-band-line-height: clamp(2px, 0.4vmin, 4px);` right after `--offline-band-padding` (lines 51-52); `deck-offline-banner > button-face-value::before { content: ''; position: absolute; inset-block-start: 0; inset-inline: 0; block-size: var(--offline-band-line-height); background-color: var(--offline-band-line-color); pointer-events: none; }` right after the band rule (line 551), far above the `@supports (backdrop-filter: blur(1px))` block (line 849), so the opaque fallback gets the line too; `deck-button > button-face[data-state="traveling"] { --value-size: clamp(1.2rem, 4.32vmin, 3.84rem); --value-secondary-size: clamp(1.02rem, 2.88vmin, 2.4rem); }` right before the existing `nth-of-type(2)` rule (line 291). Nothing else: the `:root` `--value-size` / `--value-secondary-size`, the band box, `--offline-band-bg`/`-color`/`-padding`, the offline-art rules, the banner `::after` ring and the glass block are byte-identical.
- `test/functional/support/deckLook.ts` (+20): `QDRIVE_VALUE_GROWTH = 1.2`; private `OFFLINE_BAND_LINE_MIN_PX = 2`, `OFFLINE_BAND_LINE_VMIN = 0.4`, `OFFLINE_BAND_LINE_MAX_PX = 4`; `qdriveValueSizePx(viewportSize)` and `qdriveSecondarySizePx(viewportSize)` (the base helpers times `QDRIVE_VALUE_GROWTH`, 21.168 / 16.32 px at 1080 x 490 and 52.8768 / 35.2512 px at 2700 x 1224); `offlineBandLineHeightPx(viewportSize)` = `clampPx(2, 0.4 vmin, 4)` (2 / 4 px). `clampPx`/`vminOf` stay private; no other helper changed.
- `test/functional/support/deckViewPage.ts` (+17): `OfflineBannerReport.bandLine` (`content`, `position`, `topPx`, `heightPx`, `widthPx`, `backgroundColor`); `readOfflineBanner` reads `getComputedStyle(word, '::before')` and fills `content`, `position`, `Number.parseFloat(top)`, `Number.parseFloat(height)`, `Number.parseFloat(width)`, `backgroundColor`. Additive only - no spec compares a whole `OfflineBannerReport` with `toEqual`; `readBannerRing`, `readOfflineArt` and `expectOfflineBandSpansSlot` unchanged.
- `test/functional/deck-look-offline.spec.ts` (+49): `BAND_LINE_COLOUR = 'rgb(122, 208, 255)'` and `GRAPHIC_MIN_CONTRAST = 3`; local `expectBandLine(report, viewportSize, label)` (content not `'none'`, `position` `absolute`, `topPx` 0 within `BOX_TOLERANCE_PX`, `heightPx` against `offlineBandLineHeightPx` within `SIZE_TOLERANCE_PX`, `widthPx` against `report.band.width` within `BOX_TOLERANCE_PX`); the band test calls it, pins the colour and the word clearance (`report.word.y >= report.band.y + offlineBandLineHeightPx ... - BOX_TOLERANCE_PX`); the contrast test and the edit-mode test each add the line ratio through `contrastOnGlassBandWord(report.bandLine.backgroundColor, report.wordBackground, { tileOpacity, bannerOpacity })` >= `GRAPHIC_MIN_CONTRAST`. The band-height, word, caption, ring and z-index/tree-order assertions stay.
- `test/functional/story-3-acceptance.spec.ts` (+34): `BAND_LINE_COLOUR`, `GRAPHIC_MIN_CONTRAST = 3`, `BAND_LINE_TOLERANCE_PX = 0.05`; the AC 1 band test adds the same pins (content, position, top 0, height against `offlineBandLineHeightPx`, width against the band, colour, word clearance) and the line contrast >= 3. Everything else unchanged.
- `test/functional/deck-look-acceptance.spec.ts` (+30 / -6): `BAND_LINE_COLOUR`; one `bandLineHeight = offlineBandLineHeightPx(viewport.size)` before the offline AC 1 loop, per tile the content/colour/top/height/width pins; the QDRIVE AC 1 harness ETA and distance pins and the shared-demo traveling-sample pins switch to `qdriveValueSizePx(viewport.size)` / `qdriveSecondarySizePx(viewport.size)`. The distance-smaller-than-ETA check, the state-word `labelSizePx` pins, the em-dash `valueSizePx` pins and the DECOUPLE `valueSizePx` pins stay; the `secondarySizePx` import is dropped (no longer used).
- `test/functional/deck-look-variants.spec.ts` (+45 / -8): the AC 4.1 ETA / distance pins switch to `qdriveValueSizePx` / `qdriveSecondarySizePx`; new local `expectQdriveValueWidths(fit, viewportSize, label)` reading `fit.values[0].box.width` / `fit.values[1].box.width` against `QDRIVE_VALUE_WIDTHS_PX` (`'1080x490': [33.188, 57.281]`, `'2700x1224': [82.906, 123.703]`, tolerance `QDRIVE_VALUE_WIDTH_TOLERANCE_PX = 1`), called after `expectContentFits` / `expectValuesInsideContent`; `expectQdriveValueWidths` fails fast with a named error for an unpinned viewport or a missing value line. State-word `labelSizePx`, unavailable em-dash `valueSizePx` and DECOUPLE `valueSizePx` pins stay; the `secondarySizePx` import is dropped.

### Verification

- `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs); `npm test` 530/530 (no unit change, 0 failed, 0 skipped).
- `npm run build:site` + `npm run build:harness` green: `dist/site/deck.css` 24056 -> 24571 B, `dist/site/deck.js` 36225 B, `build/harness/deck-view-harness.js` 35822 B, `build/harness/live-state-harness.js` 9002 B (the three bundles unchanged).
- The six named specs (`deck-look-offline`, `story-3-acceptance`, `deck-look-acceptance`, `deck-look-variants`, `story-5-acceptance`, `quantum-travel-harness`): 115 passed (the four owned specs 11 + 18 + 41 + 16 = 86, same test count as before - assertions only, no test added or removed).
- `npx playwright test --repeat-each=2 test/functional/deck-look-offline.spec.ts test/functional/deck-look-variants.spec.ts`: 50 passed.
- `npm run test:functional`: 525 passed / 0 skipped (2.4 min, twelve servers 8429-8440), the same 525 as at `fbd792c`. The first full run showed 4 failures on the gear deck 8434 (`deck-look-offline-art.spec.ts` "offline gear deck shows the gear-up resting glyph", `story-6-acceptance.spec.ts` "the real GEAR tile shows GEAR OFFLINE"); both specs pass 25/25 in isolation (`-g gear`) and the rerun of the full suite is green - the known shared-tree webServer/build-collision flake with the parallel Task 63 work, not caused by this change.
- `git diff --check` clean; all seven changed files keep LF.

### Measured (harness page, built site, Chromium 161 / Playwright 1.66.1)

| Band line | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| `::before` content / position | `""` / `absolute` | `""` / `absolute` |
| `top` / height / width | 0 / 2 px / 112.562 px | 0 / 4 px / 281.484 px |
| colour | `rgb(122, 208, 255)` | `rgb(122, 208, 255)` |
| band box (unchanged) | 112.5625 x 17.921875 px | 281.484 x 35.484375 px |
| line share of the band height | 11.16 % | 11.27 % |
| word range-rect top above the band top | 3.0 px (1.0 px clear of the line) | 8.5625 px (4.5625 px clear) |
| contrast line vs band, normal / edit | 4.02:1 / 4.06:1 | 4.02:1 / 4.06:1 |

- The line width reads 112.562 / 281.484 px against the band 112.5625 / 281.484375 px (sub-pixel rounding inside the 0.5 px tolerance); the word clearance is 1.0 / 4.5625 px (the Task text says 4.57).
- Contrast model recomputed independently with `support/contrast.ts` arithmetic: line `#7ad0ff` on the band `#070b10` 4.023:1 normal (slot opacity 0.55) and 4.063:1 edit (banner opacity 0.55); the band word 4.850:1; the rejected accent `#4db8ff` 3.349:1 and the band colour itself 1.054:1.

| QDRIVE traveling (`0:42` / `23.50 Mm`) | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| ETA font-size / weight | 21.168 px / 300 | 52.8768 px / 300 |
| distance font-size | 16.32 px | 35.2512 px |
| ETA value box | 33.1875 x 23.28125 px | 82.90625 x 58.15625 px |
| distance value box | 57.28125 x 17.9375 px | 123.703125 x 38.765625 px |
| two-line stack | 41.21875 px | 96.921875 px |
| content box / face | 98.84375 x 89.171875 / 112.5625 px | 252.703125 x 236.546875 / 281.484 px |
| content scroll vs client | 99/99 and 89/89 | 253/253 and 237/237 |
| widest strings (`10:00:00` / `1000.00 Gm`) | 64.734375 / 69.3125 px wide | 161.734375 / 149.71875 px wide |
| widest-string side margin inside the face | 23.91 / 21.63 px | 59.875 / 65.875 px |

- The measured value-box widths match the pinned 33.188 / 57.281 and 82.906 / 123.703 px; `qdriveValueSizePx` / `qdriveSecondarySizePx` equal the computed font sizes at both viewports (exactly +20 % over 17.64 / 13.6 and 44.064 / 29.376 px); no content overflow.

### Mutation checks (each applied alone, `npm run build:site`, targeted Playwright run, reverted and rebuilt)

1. `::before` rule removed: `deck-look-offline.spec.ts` 6 failed - `slot 0: band line content` (`'none'`) and the line contrast `1.00:1` at both viewports (normal and edit).
2. `--offline-band-line-color: #4db8ff`: 2 failed on `slot 0: band line colour` (the contrast still passes at 3.35:1, as the design noted); `#070b10`: 6 failed - colour pin plus contrast `1.05:1` normal and `1.03:1` edit.
3. Line as `border-block-start` on the band instead of the `::before`: 6 failed - `band height 19.921875px stays at the 9.92px line plus twice the 4px band padding` and `39.484375px ... 18.36px ... 8.568px` in normal and edit mode (`expectBandHeight`).
4. Override with the base clamps on `[data-state="traveling"]`: `deck-look-variants.spec.ts` 2 failed (`QDRIVE traveling ETA: value size: 17.64px against 21.168px` / `44.064px against 52.8768px`). Override on every `deck-button > button-face`: the QDRIVE unavailable em-dash pin failed (`21.168px against 17.64px`, `52.8768px against 44.064px`).
5. `QDRIVE_VALUE_GROWTH = 1.1` in `deckLook.ts`: 2 failed (`21.168px against 19.404px`, `52.8768px against 48.4704px`).

### Deviations

- Mutation check 4, second half: only the QDRIVE em-dash pin fails; the DECOUPLE `valueSizePx` pins cannot fail under that mutation because DECOUPLE (like gear, operator and the request tiles) is an interactive `deck-button > button` tile and never a `button-face`, so a `button-face` token override does not reach it. The em-dash pin is the catch that proves the override is scoped to the traveling state and not to the whole QDRIVE tile; no code change.
- The now-unused `secondarySizePx` import was removed from `deck-look-acceptance.spec.ts` and `deck-look-variants.spec.ts`; the helper itself stays exported in `support/deckLook.ts` and is used by `qdriveSecondarySizePx`.
- `deck-look-variants.spec.ts` carries the per-viewport width pins in `QDRIVE_VALUE_WIDTHS_PX` keyed by `width x height` plus the local `qdriveValueWidthsPx` / `expectQdriveValueWidths` helpers (fail-fast error for an unpinned viewport or a missing value line), and `story-3-acceptance.spec.ts` uses a local `BAND_LINE_TOLERANCE_PX = 0.05` for the line height because its `FONT_SIZE_TOLERANCE_PX` is font-named. `deck-look-offline.spec.ts` reuses its own `SIZE_TOLERANCE_PX` for the line height and its `BOX_TOLERANCE_PX` for top and width.
- Sub-pixel readings inside the shared tolerances: band line width 112.562 / 281.484 px against the band 112.5625 / 281.484375 px, and the word clearance 4.5625 px at 2700 x 1224 (the Task text rounds it to 4.57).
- No DeckLook architecture document was edited in this implementation round: the contract v5 notes for change request #7 were already recorded by the Technical Architect.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `d0979ad` (`git status` / `git diff`: 10 files) — `src/Application/Deck/View/deck.css` (+17), `test/functional/support/deckLook.ts` (+20), `test/functional/support/deckViewPage.ts` (+17), `test/functional/deck-look-offline.spec.ts` (+49), `test/functional/story-3-acceptance.spec.ts` (+34/-1), `test/functional/deck-look-acceptance.spec.ts` (+34/-5), `test/functional/deck-look-variants.spec.ts` (+46/-3), `docs/StarControl/DeckLook/DeckLook.feature.md` (+1/-1), `.agent/MEMORY.md`, this Task document; cross-checked against `OfflineBannerBand.architecture.md` (band top line note), `OfflineBannerBand.story.md` AC 1, `DisplayVariants.architecture.md` (QDRIVE note), `DisplayVariants.story.md` AC 1 and art-size AC, `DeckLook.feature.md` Task 13 row, `.agent/MEMORY.md` CR#7 follow-ups.
- Verification (run by the reviewer in the working tree):
  - `npm run typecheck` -> exit 0 (Core import gate + 5 tsconfigs).
  - `npm test` -> 530/530 passed, 0 failed, 0 skipped.
  - `npm run build:site` + `npm run build:harness` -> green; `dist/site/deck.css` 24571 B (byte-identical to source; contains the two `:root` tokens, the `deck-offline-banner > button-face-value::before` rule before the `@supports` block, and the `deck-button > button-face[data-state="traveling"]` override), `dist/site/deck.js` 36225 B, `build/harness/deck-view-harness.js` 35822 B, `build/harness/live-state-harness.js` 9002 B.
  - `npx playwright test test/functional/deck-look-offline.spec.ts test/functional/story-3-acceptance.spec.ts test/functional/deck-look-acceptance.spec.ts test/functional/deck-look-variants.spec.ts test/functional/story-5-acceptance.spec.ts test/functional/quantum-travel-harness.spec.ts` -> 115 passed.
  - `npx playwright test --repeat-each=2 test/functional/deck-look-offline.spec.ts test/functional/deck-look-variants.spec.ts` -> 50 passed.
  - `npm run test:functional` -> 525 passed, 0 skipped (2.4 min), no webServer flake in this run.
  - `git diff --check` clean; all changed files LF (0 CRLF); no comments, no `test.skip`, no `console`/debug residue in the added lines.
  - Independent arithmetic: `#7ad0ff` vs `#070b10` through `contrastOnGlassBandWord` = 4.023:1 normal (tile 0.55) / 4.063:1 edit (banner 0.55); rejected accent `#4db8ff` 3.349:1; band itself 1.054:1. Scaled clamps equal base x 1.2 in all three components (`clamp(1.2rem, 4.32vmin, 3.84rem)`, `clamp(1.02rem, 2.88vmin, 2.4rem)`), giving 21.168 / 16.32 px at 1080 x 490 and 52.8768 / 35.2512 px at 2700 x 1224 — exact +20 % at any viewport since the vmin term and both bounds scale.
  - Mutation checks were not re-executed (that requires editing production code, which the reviewer must not do); the recorded results are consistent with the assertions in the tree: `content` / colour / height / width / contrast pins catch removal, recolour and border-based alternatives; `expectBandHeight` catches a band-growing variant; `qdriveValueSizePx` / `qdriveSecondarySizePx` pins catch a base-value override and a wrong growth factor; the base-helper pins on the QDRIVE em dash (variants + acceptance AC 4), DECOUPLE, gear placeholder, AC 3 typography and the story-10 unlock word catch a too-broad face override.
  - Residue: `build/playwright-layouts` absent; root `starcontrol-layout.json` is the pre-existing gitignored manual residue, unstaged.

### Architecture
- Compliant. The change is View-layer only: two token pairs and two rules in `src/Application/Deck/View/deck.css`, plus functional test support/specs — no `Core/`, `Application` TS or `Infrastructure/` change, no new dependency, no DOM/plugin change. The band line rule sits after the band rule and above the single `@supports (backdrop-filter: blur(1px))` block (verified in source and in the built `dist/site/deck.css`), so the opaque fallback path inherits it; the glass block itself is unchanged. The QDRIVE override is a scoped custom-property override on `deck-button > button-face[data-state="traveling"]`; the `:root` `--value-size` / `--value-secondary-size` are untouched and the only other consumers (`button-face-value`, the `nth-of-type(2)` distance rule) resolve through the inherited token, so nothing else on the tile or any other tile moves. Band box, band-height pin, offline-art insets, banner `::after` ring and the ring tree-order pin are unchanged. No Task-class, UseCase, Service or file-placement concern; default exports and file locations follow the existing test-support conventions.
- The developer's recorded deviations are all confirmed: (a) DECOUPLE renders under `deck-button > button` (`BUTTON_ROOT_SELECTOR` in `deck-look-variants.spec.ts`; `ButtonFace` uses `button` as the interactive root), so a `button-face` token override cannot reach it — the QDRIVE unavailable em-dash pin is the correct catch for an all-faces override; (b) the dropped `secondarySizePx` imports were unused after the switch and the helper remains exported for `qdriveSecondarySizePx`; (c) the local `expectBandLine` / `expectQdriveValueWidths` / `QDRIVE_VALUE_WIDTHS_PX` helpers with fail-fast errors match sibling-spec style; (d) 112.562 vs 112.5625 px and 4.5625 vs 4.57 px are sub-pixel readings inside the shared tolerances.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `test/functional/deck-look-glass.spec.ts` fallback test; `test/functional/deck-look-offline.spec.ts` | The design requires the band line outside the `@supports` glass block so the opaque fallback gets it, but no spec pins the band `::before` on the stripped-`@supports` fallback page (the glass fallback test only inspects slot/dialog/option surfaces and a token table). Moving the rule into the block would pass every spec while silently dropping the line on a no-`backdrop-filter` browser. | Follow-up (outside the Task 13 ownership list): in `deck-look-glass.spec.ts`'s fallback test, assert `readOfflineBanner(slot).bandLine` (`heightPx > 0`, `#7ad0ff`, full band width) on the stripped-CSS page. |
| 2 | Nit | Tests | `test/functional/support/deckViewPage.ts` (`OfflineBannerReport.bandLine`), `deck-look-offline.spec.ts` (`expectBandLine`) | `pointer-events: none` on the strip is a recorded design point (`pointer-events: none` so the line adds no hit area) but is not read or asserted, while the banner ring's `pointerEvents` is. | Add `pointerEvents` to `bandLine` and assert `'none'` in `expectBandLine`. |
| 3 | Nit | Consistency | `test/functional/story-3-acceptance.spec.ts` (`BAND_LINE_TOLERANCE_PX = 0.05`) | The file now holds two 0.05 constants (`FONT_SIZE_TOLERANCE_PX` and `BAND_LINE_TOLERANCE_PX`), while `deck-look-offline.spec.ts` reuses its `SIZE_TOLERANCE_PX` for the same line-height check. | Use one token-size tolerance name across the two specs (for example rename `FONT_SIZE_TOLERANCE_PX` or add a shared `SIZE_TOLERANCE_PX`). |
| 4 | Nit | Documentation | this Task document, Implementation Notes lines 153, 158, 159 | `deck.css` is described as "24571 B minified" but `dist/site/deck.css` is a byte-identical, unminified copy of the source (hashes equal); the quoted per-file line counts differ from `git diff --numstat` (`deck-look-acceptance.spec.ts` +34/-5, recorded +30/-6; `deck-look-variants.spec.ts` +46/-3, recorded +45/-8). | Correct the wording and counts if the notes are touched again; no rework needed. |
| 5 | Nit | Type structure | `test/functional/support/deckViewPage.ts` | `OfflineBannerReport.bandLine` is an inline anonymous object type, while other report members use named types (`Box`). The shape is Task-prescribed. | Extract a `BandLineReport` interface if the shape is reused or read from another spec. |

### Risks
- Font-metric pins: the new QDRIVE value-box width pins (33.188 / 57.281 px and 82.906 / 123.703 px, tolerance 1 px) depend on Saira Condensed 300 text shaping in the pinned Chromium. A Playwright/Chromium or font-file bump could move them past 1 px and fail the spec without a look regression. Likelihood low (font shipped, browser pinned); impact low (test maintenance). Reduce by re-probing if the Playwright version is bumped.
- Word clearance at 1080 x 490 is only 1.0 px above the line (the 2 px strip sits in the band's 4 px top padding), and the OFFLINE word now sits visually closer to the top edge of the band. Carried as a manual physical-phone glance in `.agent/MEMORY.md`; no code change is proposed.
- At 2700 x 1224 the lowest 0.34 px of the 4 px line lies in the tile's bottom-corner arc region (radius 31.82 px, band 35.48 px high, inset ring 6.73 px). The architecture arithmetic puts it behind the inset ring with ~0.002 px inset; only computed styles were probed, not rendered pixels. Likelihood low; impact cosmetic at extreme zoom. Reduce by adding a rendered-pixel check only if the phone glance shows a corner artifact.
- Parallel-tree flake: the developer recorded a four-test failure on the gear deck (8434) in one full run that passed in isolation and on rerun (the known webServer/build collision when another task builds in the same tree); the reviewer's full run was green. Likelihood low; no action while tasks share one worktree.

### Recommended actions
1. Commit the task as implemented (released).
2. Track Findings 1-5 as follow-ups in `.agent/MEMORY.md`; Finding 1 as a small test-hygiene task in the DeckLook or test-support area.
3. Complete the open manual checks already recorded for CR#7: the phone look of the 2 / 4 px light-blue band line (including the 1.0 px word clearance) and the 21.168 px QDRIVE ETA digits at 1080 x 490.

### Open questions
- None blocking the verdict.
