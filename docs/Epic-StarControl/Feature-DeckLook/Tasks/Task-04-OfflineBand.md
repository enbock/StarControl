# Task 04 — Offline bottom band and offline spec updates

## Dependencies

Task 03

## Size

M

## Progress

- [ ] Not started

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
