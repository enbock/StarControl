# Task 04 — Offline bottom band and offline spec updates

## Dependencies

Task 03

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Turn the offline tile into the reference's bottom band: the caption at the top and a dark full-width band along the tile's bottom edge with `OFFLINE` in pale blue-grey letters, a muted ring drawn above the band, dimmed and inert as before, and update the offline specs and helpers to the band surface and geometry.

## Files to create / change

- `src/Application/Deck/View/deck.css`
- `test/functional/support/deckViewPage.ts` (`readOfflineBanner` extension, `wordMinimumContrast`)
- `test/functional/story-3-acceptance.spec.ts` (banner test and its report helper)
- `test/functional/story-5-acceptance.spec.ts`, `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-9-acceptance.spec.ts` (offline word contrast on the band)
- `test/functional/deck-look-offline.spec.ts` (new)

## Implementation instructions

### `deck.css`

The banner DOM stays `<deck-offline-banner><button-face-caption>CAPTION</button-face-caption> <button-face-value>OFFLINE</button-face-value></deck-offline-banner>`; no JS change.

- `deck-slot[data-state="empty"], deck-slot[data-state="button"], deck-slot[data-state="offline"] { background: var(--slot-bg); }` stays; the ring rule now applies to empty slots only (the offline ring is drawn by the banner overlay):
  `deck-slot[data-state="empty"] { box-shadow: inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color); opacity: var(--slot-empty-opacity); }` (offline keeps `opacity: var(--slot-offline-opacity)` without a slot ring).
- `deck-offline-banner`: `position: relative; display: grid; grid-template-rows: auto 1fr; align-items: start; box-sizing: border-box; inline-size: 100%; block-size: 100%; padding: var(--face-padding); border-radius: inherit; color: var(--offline-color);` - the caption stays top-aligned with the same padding as a face (the banner is not vertically centred once the word leaves the flow).
- `deck-offline-banner > button-face-caption { color: var(--offline-color); }` (stays, on the tile).
- `deck-offline-banner > button-face-value` becomes the band:
  `position: absolute; inset-inline: 0; inset-block-end: 0; display: block; padding-block: var(--offline-band-padding); padding-inline: var(--face-padding); background: var(--offline-band-bg); color: var(--offline-band-color); font-size: var(--label-size); font-weight: var(--font-label-weight); letter-spacing: 0.08em; line-height: 1; white-space: nowrap; text-align: center; border-end-start-radius: inherit; border-end-end-radius: inherit;`
  (the old centred-word `font-size: clamp(1.2rem, 4.4vmin, 2rem)`, `justify-self/align-self` and colour rules go). The `line-height: 1` word fits its band box only with the Task 01 `@font-face` metric override (1.0 em Saira font box); keep the three descriptors, do not raise the line-height and do not add `overflow: hidden`.
- Ring overlay above the band: `deck-offline-banner::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color); pointer-events: none; }` (`box-shadow: inset` rather than a border, `pointer-events: none`, painted above the opaque band; `deck-slot::after` stays free for the edit-mode dashed ring, which continues to paint above it - the muted ring peeks through the dashes as on every tile).
- Keep `deck-page[data-edit-mode="on"] deck-slot[data-state="offline"] deck-offline-banner { opacity: var(--slot-offline-opacity); }` and the edit-mode `opacity: 1` slot rule.
- The old rule for `deck-offline-banner > button-face-value` was left untouched in Tasks 02/03 on purpose (the story-3/5/6/7/9 offline tests stay green until this task); it is replaced here.
- Fit: the band word `OFFLINE` stays clear of the bottom corner radius at both viewports (centred in the tile: at 2700 x 1224 the text is ~100 px wide inside a 297 px tile with a 31.8 px radius; at 1080 x 490 ~38 px inside 118.9 px with a 12.7 px radius) - assert it in `deck-look-offline.spec.ts` (word box inside the inset box of the tile by the corner radius only if it overlaps the corners; a simple `word` box inside the band box is the minimum).

Composited contrast at slot opacity 0.55 over `--deck-bg #1a232d`: band word `#d5e0ea` on `#070b10` 4.85:1 with the `contrastOnTile` helper (5.25:1 exact group compositing); dimmed caption `#dfe7ef` on the tile 5.03:1 (5.29 exact). Edit mode (slot opacity 1, banner 0.55 over the tile `#0e141b`): band word 5.06:1, caption 5.16:1.

### Support (`support/deckViewPage.ts`)

- `OfflineBannerReport` gains: `wordBackground` (computed `backgroundColor` of the word element = the band), `bandSurface: Surface` (`{ tileBackground: wordBackground, tileOpacity: Number(slot opacity), pageBackground }`), `wordFontSizePx`, `wordFontWeight`, `bannerOpacity`, and boxes `slot: Box`, `band: Box` (the word element's box - it is the band), `caption: Box`, `word: Box`. Keep `wordColor`, `captionColor`, `surface` (slot surface, for the caption).
- Export `wordMinimumContrast(fontSizePx: number, fontWeight: number): number`: `fontSizePx >= 18.66 && fontWeight >= 700 ? 3 : 4.5`. At both viewports the band word is 9.92 px or 18.36 px Bold, so the threshold is 4.5.

### Existing specs

- `story-3-acceptance.spec.ts`, test `'AC 1: the OFFLINE word is large bold single-line text at 3:1 contrast and the caption reaches 4.5:1'`: rename and rewrite to the band look, keeping the harness setup: read the banner report (`readOfflineBanner`, drop the local `compositedContrast` or route it through `contrastOnTile`): the band box spans the slot width (left/right equal to the slot's within 0.5 px) and touches the slot's bottom edge (bottom equal within 0.5 px); the band is a dark surface (`wordBackground` = `rgb(7, 11, 16)`); the word (`OFFLINE`) is one line inside the band, `whiteSpace` nowrap, font-weight 700, font-size the label token (9.92 / 18.36 px - no longer the >= 18.66 px large word), text inside the band; the caption text box lies above the band inside the slot; word contrast `contrastOnTile(wordColor, bandSurface)` >= `wordMinimumContrast(wordFontSizePx, wordFontWeight)` (4.85:1 here, >= 4.5); caption contrast `contrastOnTile(captionColor, surface)` >= 4.5 (5.03:1). The caption/word text assertions, the placeholder no-banner tests, the inert/tap tests and the reconnect test stay unchanged.
- `story-5/6/7/9-acceptance.spec.ts` offline tests: change the word contrast to the band surface and the size-dependent threshold (`contrastOnTile(report.wordColor, report.bandSurface)` >= `wordMinimumContrast(...)`), keep the caption check on `report.surface` >= 4.5, and keep the banner text, opacity, no-button, no-`<deck-button>` and inert assertions. Optionally add the band-width/bottom assertion via the shared report (the geometry is pinned in `deck-look-offline.spec.ts`).

### `deck-look-offline.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop.

1. **Harness band look**: offline snapshot on slot 0 (`stub-probe`) and slot 1 (`h2-fuel` or `quantum-travel`) -> both slots `data-state="offline"`; each banner: band box width equals the slot width and bottom equals the slot bottom (± 0.5 px), band colour `rgb(7, 11, 16)`, word colour `rgb(213, 224, 234)` single line centred inside the band, band height >= the label line height + 2 x band padding; caption box above the band inside the slot, caption colour `rgb(223, 231, 239)`; the banner `::after` ring is the placeholder ring colour with the ring width (read the pseudo-element computed style: `content` not none, `box-shadow` colour `rgb(44, 57, 71)`, width 2.70 / 6.73 px); no `<button>` and no `<deck-button>` inside; tap/click sends nothing and shows no warning; placeholder slot has no banner and keeps the slot ring.
2. **Contrast at both viewports**: word on the band >= 4.5 (this size), caption on the tile >= 4.5; ratios in the messages.
3. **Edit mode**: enter edit mode on the offline slot: slot opacity 1, banner opacity 0.55, band word >= 4.5 and caption >= 4.5 (composite the banner opacity over the tile: 5.06 / 5.16), the band still spans the width, the edit ring is on `deck-slot::after` (dashed caution) and the banner ring stays visible above the band.
4. **Online/offline flips**: online -> offline -> online in the harness: band appears and disappears, the face returns with live values, no plugin DOM offline.
5. **Real 8436**: `QDRIVE OFFLINE` banner (caption + word as before) with the band geometry and contrast; the fuel slots show `H2 FUEL OFFLINE` / `QT FUEL OFFLINE`; a tap sends no `/action`; placeholders show no band.

## Constraints

- No JS change in `DeckSlotView` or any plugin; no text change (`OFFLINE` stays in `<button-face-value>`, the caption before it with the white-space separator); no motion.
- The edit-mode slot `data-state="offline"` opacity rules and the `--slot-offline-opacity` token stay.
- No comment; no new dependency.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, `npm run test:functional` all green (story-3 banner test rewritten; story-5/6/7/9 offline contrasts on the band; the rest of those specs unchanged).
- Probes: computed band box vs slot box, `wordBackground` `rgb(7, 11, 16)`, band height 18.5 px at 1080 x 490 and 35.5 px at 2700 x 1224, word sizes 9.92 / 18.36 px, ratios 4.85 / 5.03 (helper) and edit mode 5.06 / 5.16.
- Mutation checks: keeping the old centred-word size/colour fails the band-word threshold and the band-height geometry; dropping the banner `::after` ring fails the ring overlay check; a band with side padding (not spanning the width) fails the width assertion; computing the word contrast on the slot background keeps the old surface (the spec must use `wordBackground`).

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `0f34bda` (Task 03), not committed. The task was implemented as written; no design change was needed.

### Files

- `src/Application/Deck/View/deck.css`: the slot rule pair is split - `deck-slot[data-state="empty"], [data-state="button"], [data-state="offline"]` keeps only `background: var(--slot-bg)`; the inset placeholder ring now sits on `deck-slot[data-state="empty"]` beside `opacity: var(--slot-empty-opacity)`, and `deck-slot[data-state="offline"]` keeps `opacity: var(--slot-offline-opacity)` without a slot ring. `deck-offline-banner` gets `position: relative; align-items: start; padding: var(--face-padding); border-radius: inherit` beside the existing grid/size rules; `deck-offline-banner > button-face-caption` stays on `--offline-color`; `deck-offline-banner > button-face-value` is the band (`position: absolute; inset-inline: 0; inset-block-end: 0; display: block; padding-block: var(--offline-band-padding); padding-inline: var(--face-padding); background: var(--offline-band-bg); color: var(--offline-band-color); font-size: var(--label-size); font-weight: var(--font-label-weight); letter-spacing: 0.08em; line-height: 1; white-space: nowrap; text-align: center; border-end-start-radius: inherit; border-end-end-radius: inherit`), the old centred-word `font-size: clamp(1.2rem, 4.4vmin, 2rem)`/`justify-self`/`align-self` rules gone; `deck-offline-banner::after` draws the ring overlay (`content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color); pointer-events: none`). The edit-mode `opacity: 1` slot rule and the `opacity: var(--slot-offline-opacity)` banner rule and `--slot-offline-opacity` stay. No JS, plugin, DOM or dependency change; `dist/site/deck.css` 18205 B (was 17641 B), `dist/site/deck.js` 30453 B and `build/harness/deck-view-harness.js` 32849 B unchanged.
- `test/functional/support/deckViewPage.ts`: `OfflineBannerReport` gains `wordBackground` (computed `backgroundColor` of the value element = the band), `bandSurface` (`{ tileBackground: wordBackground, tileOpacity: Number(slot opacity), pageBackground }`) beside `surface` (slot surface), `wordFontSizePx`, `wordFontWeight`, `bannerOpacity`, and the boxes `slot`, `band` (the value element's box), `caption` (the caption element's box), `word` (the text range rect of the value element). New `wordMinimumContrast(fontSizePx, fontWeight)`: 3 when `fontSizePx >= 18.66 && fontWeight >= 700`, otherwise 4.5.
- `test/functional/story-3-acceptance.spec.ts`: only the banner test changed (renamed `AC 1: the OFFLINE word spans a dark bottom band at its size-dependent contrast and the caption reaches 4.5:1`): it uses the shared `readOfflineBanner`, `contrastOnTile` and `wordMinimumContrast` (the local `readBannerReport`/`compositedContrast`/`BannerReport` helpers and the old `>= 18.66 px`/`3:1` constants are gone; a small local `readWordText` reads the word text, `white-space` and line count). Asserts: band left/right equal to the slot's and bottom equal to the slot's within 0.5 px, `wordBackground` = `rgb(7, 11, 16)`, word text `OFFLINE`, `nowrap`, one line, weight 700, font size the label token (9.92 / 18.36 px within 0.05), word text box inside the band, caption text `STUB`, caption box inside the slot and above the band, word contrast on `bandSurface` >= `wordMinimumContrast(...)`, caption contrast on `surface` >= 4.5. All other tests in the file are untouched.
- `test/functional/story-5-acceptance.spec.ts`: the offline test now uses the shared `readOfflineBanner`, `contrastOnTile(wordColor, bandSurface)` >= `wordMinimumContrast(...)` and `contrastOnTile(captionColor, surface)` >= 4.5; the local `OfflineBannerReport`, `BannerSelectors`, `readOfflineBanner`, `slotOverPageContrast` and `OFFLINE_WORD_MIN_CONTRAST` were removed (the face-contrast helper stays). All other tests untouched.
- `test/functional/story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-9-acceptance.spec.ts`: the offline contrast lines switch to `contrastOnTile(report.wordColor, report.bandSurface)` >= `wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight)`; caption stays on `report.surface` >= 4.5; `OFFLINE_WORD_MIN_CONTRAST` removed; all banner text, opacity, no-button, no-`<deck-button>` and inert assertions untouched.
- `test/functional/deck-look-offline.spec.ts` (new, 5 tests x 2 viewports = 10): own `pageErrors` fixture, `VIEWPORTS` loop, `BROWSER_ARGS`. (1) Harness band look on slot 0 `stub-probe` and slot 1 `h2-fuel`: band spans the slot width and touches its bottom (<= 0.5 px), band colour `rgb(7, 11, 16)`, word colour `rgb(213, 224, 234)`, caption `rgb(223, 231, 239)`, word weight 700 and label size, one `nowrap` line inside the band, word horizontally centred on the band (<= 0.5 px), word box clear of the tile corner radius horizontally, band height = label line + 2 x band padding (>= within 0.05 px), caption box inside the slot and above the band, banner `::after` content not `none` with inset `rgb(44, 57, 71)` ring of the ring token width and `pointer-events: none`, offline slot `box-shadow: none`, no `button`/`deck-button`/`button-face`, placeholder slot 2 keeps its inset slot ring and shows no banner, tap + click send no `/action` and no warning appears. (2) Contrast at both viewports: `wordMinimumContrast(9.92/18.36 px, 700)` = 4.5, word on `bandSurface` >= 4.5, caption on `surface` >= 4.5, ratios in the messages. (3) Edit mode on the offline slot: slot opacity 1, banner opacity 0.55, banner dimmed over the opaque tile (`contrastOnTile(wordColor, { tileBackground: wordBackground, tileOpacity: bannerOpacity, pageBackground: slot tile background })` and the same for the caption), both >= 4.5, band still spans the slot and keeps the band height, `deck-slot::after` content/`dashed`/`rgb(250, 200, 72)` and the banner `::after` ring still present, inset, placeholder colour and ring width. (4) Online -> offline -> online on `stub-probe`: face `0.9` -> banner + band, no `deck-button`/`button-face`/`button` -> face back with `0.5` and no banner. (5) Real 8436: `QDRIVE`, `H2 FUEL`, `QT FUEL` banners (`CAPTION OFFLINE`), band geometry + band colour + word/caption contrast, no `deck-button`, a tap on each sends no `/action`, banner count = the 14 assigned shared slots, the placeholder slot (index 14) is `empty` with no banner and no children.

### Probes (Chromium 161, built `deck.css`, fonts loaded)

- 1080 x 490: slot 118.91 x 135.89 at (39.19, 23.52); band = the value element at x 39.1875, y 141.484375, width 118.90625, height 17.921875, bottom 159.40625 = slot bottom; word range 33.89 x 10 at x 81.6875 (centre 98.633 vs band centre 98.641); word 9.92 px Bold, letter-spacing 0.7936 px, line-height 9.92 px; band padding 4 px block / 6.86 px inline; caption box 105.19 x 9.67 at (46.05, 30.38); banner `::after` `rgb(44, 57, 71) 0px 0px 0px 2.695px inset`, `pointer-events: none`; offline slot `box-shadow: none`; placeholder slot ring `2.695px`; corner radius 12.74 px, word 42.5 px clear of the band edge.
- 2700 x 1224: slot 297.02 x 339.45 at (97.91, 58.75); band at x 97.90625, y 362.71875, width 297.015625, height 35.484375, bottom 398.203125 = slot bottom; word range 62.72 x 18 at x 215.046875 (centre 246.406 vs band centre 246.414); word 18.36 px Bold; band padding 8.568 px block / 14.4 px inline; caption box 268.23 x 16.16 at (112.30, 73.14); banner ring `6.732px`; corner radius 31.82 px, word 117.1 px clear of the band edge.
- Band height 17.92 px at 1080 x 490 and 35.48 px at 2700 x 1224 (= label line 9.92 / 18.36 px + 2 x band padding 4 / 8.568 px; the design's ~18.5 / ~35.5 px were rounded estimates). Word text width 33.89 / 62.72 px (design estimate ~38 / ~100 px).
- Contrast with `contrastOnTile`: normal band word `rgb(213, 224, 234)` on `rgb(7, 11, 16)` at slot opacity 0.55 over `rgb(26, 35, 45)` = 4.86:1 (5.25:1 exact group compositing), caption `rgb(223, 231, 239)` on `rgb(14, 20, 27)` at 0.55 = 5.05:1 (5.29:1 exact). Edit mode (slot opacity 1, banner 0.55 over the tile): band word 4.93:1 with the helper (5.07:1 exact group), caption 5.16:1. `wordMinimumContrast(9.92, 700)` and `wordMinimumContrast(18.36, 700)` = 4.5 at both viewports (18.36 px is below 18.66 px).
- Edit mode measured: slot opacity 1, banner opacity 0.55, `deck-slot::after` content `""` `dashed` `rgb(250, 200, 72)`, banner `::after` still `rgb(44, 57, 71) ... inset` `pointer-events: none`, slot children `['deck-offline-banner', 'button']` (the edit overlay button, not inside the banner).

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 438/438.
- `npm run build` -> exit 0; `dist/site/deck.css` 18205 B (was 17641 B), `dist/site/deck.js` 30453 B, assets/fonts/icons unchanged.
- `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
- `npm run test:functional` -> exit 0; 355 passed / 0 skipped (1.5 min): 345 existing (story-3 banner test rewritten, story-5/6/7/9 offline contrasts on the band, everything else unchanged) + the 10 new `deck-look-offline.spec.ts` tests. After the mutation checks were reverted, `npm run typecheck`, `npm test` (438/438), `npm run build`, `npm run build:harness` and `npm run test:functional` (355 passed / 0 skipped) were green again.
- Mutation checks (each applied alone to `deck.css`, site + harness rebuilt, reverted):
  1. `deck-offline-banner::after` rule removed: `deck-look-offline.spec.ts` 4 failed / 6 passed (band look + edit mode at both viewports; `Unexpected computed box-shadow: "none"`).
  2. Band `inset-inline: var(--face-padding)` (side padding instead of full width): `deck-look-offline.spec.ts` 8 failed / 2 passed (band left/width assertions).
  3. Band `font-size` back to `clamp(1.2rem, 4.4vmin, 2rem)` (old centred-word size): `deck-look-offline.spec.ts` 4 failed / 6 passed (`the band word is 21.56px against the label token 9.92px` / `32px against 18.36px`, band-height geometry, `threshold ... Expected 4.5 Received 3`) and `story-3-acceptance.spec.ts` banner test 2 failed (`the band word is 21.56px against the label token 9.92px` / `32px against 18.36px`).
  4. Band `background` dropped: `deck-look-offline.spec.ts` 6 failed (band colour and contrast checks) and `story-3-acceptance.spec.ts` banner test 2 failed (band background); the story-5/9 offline contrast checks stayed green because a transparent band still reads 4.56:1 against the page at slot opacity 0.55, so the explicit `wordBackground` = `rgb(7, 11, 16)` pin in the look spec and the story-3 banner test is what catches it; `bandSurface` is derived from the measured `wordBackground` as required.

### Deviations and open points

- The design's estimated band heights (18.5 / 35.5 px) and the word contrast ratios (4.85 / 5.03 / 5.06) differ in the hundredths from the measured 17.92 / 35.48 px and 4.86 / 5.05 (helper; 5.25 / 5.29 exact) and edit mode 4.93 helper (5.07 exact) / 5.16 caption. The specs derive the expected band height from the tokens (`--label-size` + 2 x `--offline-band-padding`) and assert the thresholds (4.5 at both sizes), so no literal carries the rounded estimate; the edit-mode word ratio is 4.93:1 with the helper because `contrastOnTile` dims the tile and the text by one opacity (the exact group compositing gives 5.07:1) - both clear 4.5:1.
- `story-5-acceptance.spec.ts` had its own private banner reader and contrast helper; it now uses the shared `readOfflineBanner` and `contrastOnTile` (the Task document lists story-5 among the specs that read the shared `report.wordColor` / `report.bandSurface`).
- Working tree only; nothing committed (Project Owner commits after review).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `0f34bda` (Task 03): `src/Application/Deck/View/deck.css`, `test/functional/support/deckViewPage.ts`, `test/functional/story-3-acceptance.spec.ts`, `story-5/6/7/9-acceptance.spec.ts`, new `test/functional/deck-look-offline.spec.ts`, plus the doc updates (`.agent/MEMORY.md`, `DeckLook.feature.md` Task Breakdown checkbox, this Task document's `## Progress` + `## Implementation Notes`). No other files changed; `package.json`/lockfile untouched.
- Verification (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 438/438 pass, 0 fail.
  - `npm run build` -> exit 0; `dist/site/deck.css` 18205 B (was 17641 B), `dist/site/deck.js` 30453 B, fonts (95044 / 96428 / 4403 B), `contour.svg` 4227 B and icons unchanged.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
  - `npm run test:functional` -> exit 0; 355 passed / 0 skipped (1.5 min).
  - `npx playwright test --list` -> 355 tests in 29 files; `deck-look-offline.spec.ts` 10 tests (5 x 2 viewports); `npm audit --audit-level=high` -> 0 vulnerabilities.
  - Arithmetic re-computed independently from `contrastOnTile`: band word `rgb(213, 224, 234)` on `rgb(7, 11, 16)` at slot opacity 0.55 over page `rgb(26, 35, 45)` -> tile (15.55, 21.80, 29.05), text (124.15, 133.01, 141.77), ratio (0.23014 + 0.05) / (0.00762 + 0.05) = 4.86:1, matches the recorded probe; caption 5.05:1 helper. Edit-mode band word with banner opacity 0.55 over the tile `rgb(14, 20, 27)` reproduces 4.93:1; caption 5.16:1. `wordMinimumContrast(9.92, 700)` and `(18.36, 700)` = 4.5 (18.36 < 18.66). Band height 9.92 + 2 x 4 = 17.92 px at 1080 x 490 and 18.36 + 2 x 8.568 = 35.496 px at 2700 x 1224 (measured 17.92 / 35.48), label sizes 9.92 / 18.36 px, ring widths 2.695 / 6.732 px, tile radii 12.74 / 31.824 px: all match the token math in the Feature design and the probe table.
  - New-test strength inspected by reading every assertion (no production code was mutated, per review constraints): the assertions compare measured boxes/colours/weights/sizes against token-derived values and literals (band left/right/width against the slot box, band bottom against the slot bottom, word box inside the band, word centred, word clear of the corner radius, band height against `--label-size` + 2 x `--offline-band-padding`, band `rgb(7, 11, 16)`, word `rgb(213, 224, 234)`, caption `rgb(223, 231, 239)`, banner `::after` content/inset/colour/spread/`pointer-events`, offline slot `box-shadow: none`, placeholder slot ring, edit-mode opacities 1 / 0.55, edit ring `dashed rgb(250, 200, 72)`, contrasts with ratios in the messages); none is tautological or skippable. The four mutation checks recorded in the Implementation Notes are consistent with the code paths they claim to exercise (e.g. dropping the band background fails the `wordBackground === rgb(7, 11, 16)` pins in `deck-look-offline` and `story-3`, and a transparent band still clears 4.5:1 against the page, as the Notes state).

### Architecture

- Compliant. The production change is confined to `src/Application/Deck/View/deck.css` (View layer, presentation only); no Core, Infrastructure, Application logic, plugin, DOM/TypeScript, controller, server, config or dependency change, so the dependency direction and layer boundaries are untouched and the Core import gate is green. No `Task`-class, UseCase or Service contract is involved in this change.
- CSS matches the Task document rule for rule: slot rule split (`background` shared, inset placeholder ring and `--slot-empty-opacity` on `[data-state="empty"]` only, `--slot-offline-opacity` on `[data-state="offline"]` without a slot ring); `deck-offline-banner` `position: relative; align-items: start; padding: var(--face-padding); border-radius: inherit` beside the existing grid/size rules; caption rule kept; `deck-offline-banner > button-face-value` is the absolute full-width bottom band with the `--offline-band-*` tokens, `--label-size`, `--font-label-weight`, `0.08em`, `line-height: 1`, `nowrap`, centred, inherited end radii, old centred-word clamp/justify/align rules gone; `deck-offline-banner::after` inset `box-shadow` placeholder ring with `content: ''`, `border-radius: inherit` and `pointer-events: none`; edit-mode rules (`slot opacity: 1`, `deck-offline-banner` opacity `--slot-offline-opacity`) and `--slot-offline-opacity` untouched. Cascade checked: no later rule overrides the band, the banner or the `::after` ring; `button-face-value`'s global rule (Light weight, `--value-size`, `line-height: 1.1`) is fully overridden by the banner-scoped rule (weight, size, line-height, colour, background, `display: block`), and the band is an absolutely positioned grid child so its placement is relative to the banner's padding box (full slot width) and not the `auto 1fr` rows.
- Web application principles: newest-baseline CSS only (logical properties, custom properties, `clamp()`), no framework, no comments in the touched files, DOM (structure) unchanged and layout in CSS; the offline state still holds no plugin DOM and no button; the ring overlay has `pointer-events: none` and is not focusable, so accessibility roles/order are unchanged. Support helpers stay in `test/functional/support/deckViewPage.ts` following the existing reader pattern (`evaluate` + computed style + boxes), and `wordMinimumContrast` is a small pure exported function. The new spec follows the existing functional-spec convention (no default export, as with every other spec in `test/functional/`; own `pageErrors` fixture, `VIEWPORTS` loop, scoped `BROWSER_ARGS` launch flag).
- Clean code: token-derived expectations in the specs (no literal for the band height, label size, ring width or radius beyond the named token constants), descriptive test names and failure messages carrying the measured values, fail-fast errors in `readOfflineBanner`/`readWordText` when the banner DOM is missing, no dead CSS (`justify-self`/`align-self` and the old clamp removed), no magic numbers introduced in production CSS beyond the tokens; the band word's `letter-spacing: 0.08em` is the same literal the design/task prescribe and is shared by caption/value rules.
- Documentation cross-check: the Implementation Notes describe what the code does (checked every exported field, helper name and test file against the diff); the Feature Task Breakdown has Task 04 ticked and the `amended` note; `MEMORY.md` Task 04 facts match the measured values. The design's rounded estimates (band heights 18.5 / 35.5 px, ratios 4.85 / 5.03 / 5.06) differ from the measured 17.92 / 35.48 px and 4.86 / 5.05 / 4.93 (helper) by hundredths and are recorded as a deviation; none of the specs carries the rounded estimate as a literal.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests (DRY) | `test/functional/story-3-acceptance.spec.ts:56-59,448-470` and `test/functional/deck-look-offline.spec.ts:91-103,395-401,516-533` | `readWordText` is identical in both specs and `labelSizePx` plus the four label-size constants (`0.62`, `1.5`, `1.15`, 16 px root) are duplicated; a label-token or banner-word change now needs two edits in addition to the existing ring/radius token copies in `deck-look-tile`/`layout` and story-6/7/8. | Follow-up: move `readWordText` (or add text/whiteSpace/lineCount to `readOfflineBanner`) and a token-derived label-size helper into `support/deckViewPage.ts` and import them in both specs; no change needed for this task. |
| 2 | Minor | Tests | `test/functional/support/deckViewPage.ts:1174-1183` | The large-text branch of the new `wordMinimumContrast` (`fontSizePx >= 18.66 && fontWeight >= 700` -> 3) is never exercised: both viewports are 9.92 px and 18.36 px at weight 700, so only the 4.5 branch is proven (the size-19 px/700 case and the weight-400 case are untested; a wrong large-text branch would only surface if a future token crosses 18.66 px). | Follow-up: add boundary assertions in `deck-look-offline.spec.ts`, e.g. `wordMinimumContrast(19, 700) === 3`, `(18.66, 700) === 3`, `(18.65, 700) === 4.5`, `(18.66, 400) === 4.5`. |
| 3 | Nit | Tests | `test/functional/deck-look-offline.spec.ts:438-450` | `expectBandHeight` is one-sided (`>= expected - 0.05`), as the Task document prescribes, so a regression that only grows the band (increased block padding or line-height) would still pass the height check while the word stays inside it. | Follow-up: add an upper bound (`toBeLessThanOrEqual(expected + tolerance)` or `toBeCloseTo`). |
| 4 | Nit | Tests | `test/functional/deck-look-offline.spec.ts:242-295` | The edit-mode test proves the banner `::after` ring exists (inset, placeholder colour, token width) and the edit ring is on `deck-slot::after`, but not that the banner ring paints above the opaque band; a future stacking/z-index change putting the ring behind the band would keep the computed-style assertions green. Current CSS guarantees it (the `::after` box is generated after the absolutely positioned band in the same stacking context; the slot itself draws no other box-shadow). | No change needed now; if a paint-order regression is ever suspected, pin it (screenshot/pixel sample at the ring edge, or assert `zIndex` values). |

### Risks

- Physical-phone look of the band is not machine-verified: blue-grey `#d5e0ea` on `#070b10` at slot opacity 0.55, band height 17.9 / 35.5 px, `line-height: 1` cross-engine/DPR rounding. Likelihood medium (already a recorded manual check); the computed geometry and contrast mask any spec regression.
- The band word contrast clears 4.5:1 by a narrow margin (4.86 helper / 5.25 exact at 0.55 opacity); a later change to `--slot-offline-opacity`, `--offline-band-bg`, `--offline-band-color` or the page colour would erode it. Likelihood low; the story-3/5/6/7/9/offline-look contrast assertions fail immediately at both viewports.
- In edit mode the banner (and therefore its `::after` placeholder ring) is dimmed to 0.55 while an empty placeholder's slot ring stays at full opacity; this follows the released design (ring on the banner overlay, only the banner dimmed), but the slight ring-brightness difference between empty and offline tiles in edit mode is worth a glance on the phone.
- Finding 2: the size-dependent threshold helper's large-text branch could regress silently until a label-token bump crosses 18.66 px.

### Recommended actions

1. (Minor, follow-up) Consolidate `readWordText` and the label-size helper/constants from `story-3-acceptance.spec.ts` and `deck-look-offline.spec.ts` into `support/deckViewPage.ts`.
2. (Minor, follow-up) Add the boundary assertions for `wordMinimumContrast` (18.66 px / 700 weight -> 3; 18.65 px or weight 400 -> 4.5).
3. (Nit) Add an upper bound to the band-height assertion in `deck-look-offline.spec.ts`.
4. (Nit) Optionally pin the banner ring paint order above the band in the edit-mode test.
5. Keep the recorded manual phone check for the band look (and the existing focused-tile / font-metric checks) open. None of the above blocks the commit.

### Open questions

- None. No Gemini consultation was needed: verification was routine, the architecture is unchanged (presentation-only CSS) and the findings are Minor/Nit with clear severity.
