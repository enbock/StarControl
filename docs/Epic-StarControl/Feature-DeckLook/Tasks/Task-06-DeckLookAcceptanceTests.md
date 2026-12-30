# Task 06 — DeckLook acceptance tests

## Dependencies

Task 05

## Size

M

## Progress

- [ ] Not started

## Goal

Pin every DeckLook acceptance criterion, AC-named, at both viewports: the grid arrangement and frame on the real deck page, the tile look and the bundled Saira Condensed, the offline bottom band and the display variants on the real pages (8429, 8435, 8436) and the harness, with every earlier functional invariant still demonstrated at the new geometry.

## Files to create / change

- `test/functional/deck-look-acceptance.spec.ts` (new)

## Implementation instructions

Spec-only task: use the support helpers (`openDeckAt`, `awaitFontsReady` inside it, `boxOf`, `boxListOf`, `viewportMetricsOf`, `contrastOnTile`, `rgbStringOf`, `readOfflineBanner`, `wordMinimumContrast`, `readTypography`, the `deck-look-*` selectors/helpers added in Tasks 01-05, `DECK_VIEW_HARNESS` session), `support/deckServers.ts` (`SHARED_LAYOUT`, `SHARED_DECK_URL`, `OFFLINE_SHARED_DECK_URL`, `layoutSlotIndex`) and no spec-local copy of a helper that lives in support (a genuinely new reader goes into `support/deckViewPage.ts` in this task and is noted).

Structure: own `pageErrors` auto fixture, file-level `BROWSER_ARGS`, `VIEWPORTS` loop with `test.use({ viewport: viewport.size })`; four `test.describe` blocks named for the four user stories; real pages with `openDeckAt` (8429 demo, 8435 shared demo, 8436 shared offline) and the harness where a state is easier to craft. The helper value tables (token-derived pixel numbers at both viewports) are imported or recomputed from the viewport size in Node (`vmin = Math.min(w, h) / 100`).

### User Story 1 — grid arrangement and tile dimensions

1. `AC 1: the deck page shows one 5 x 3 block of fifteen equal 8:7 portrait tiles with equal gaps` - 15 slot boxes, one width and one height (± 0.5 px) equal to the token values, ratio 8:7 (± 0.01), 5 distinct x and 3 distinct y, all six gaps equal to `3.6vmin`.
2. `AC 2: the grid block sits left/centre with margins and a free right column` - grid at `(8vmin, 4.8vmin)`, bottom margin `4.8vmin`, free column = `innerWidth - grid right` >= 30 % W and holding the settings row.
3. `AC 3: the page carries the contour-line background and the tiles are darker with rounded corners` - `deck-page` computed `background-image` URL `/assets/contour.svg` requested and answered 200 `image/svg+xml`; tile background luminance below the page's; slot `border-radius` = `2.6vmin` (>= 8 px) on filled, empty and offline slots.
4. `AC 4: the settings gear sits bottom-right in the free column at 44 x 44 px, no overlap` - gear box >= 44 x 44 px, left edge >= grid right edge, centre ratios above 0.75 W / 0.85 H, bottom within 0.5 px of the grid bottom, no intersection with any slot, the gear SVG visible.
5. `AC 5: no page pill or lock badges` - `deck-page` children exactly `deck-grid`, `deck-settings-button`; no text and no image-role element inside the grid; the body has the single settings SVG; no extra custom elements.
6. `AC 6: same proportions at 2700 x 1224 and 1080 x 490, no scrollbars` - `page.setViewportSize` between both sizes in one test: all tiles and the settings button inside the viewport at both; `scrollWidth <= innerWidth`, `scrollHeight <= innerHeight` at both; normalised ratios (tile aspect, gap / height, margins / height, free column / width) equal within tolerance.

### User Story 2 — tile design and typography

7. `AC 1: tiles use the StarDeck look - dark face, state ring, upper caption, centred value or art` - on 8435 (shared layout, real plugins): each slot's face background equals the tile colour, caption box above the content box, value/art centred in the content (within 1.5 px), and the ring colour per state as computed in the shared demo snapshot (for the states present at the sample).
8. `AC 2: every text uses Saira Condensed served from the site, licence shipped, no external font request` - all requests same-origin; `/fonts/SairaCondensed-Light.ttf`, `/fonts/SairaCondensed-Bold.ttf` 200 `font/ttf`; `/fonts/OFL.txt` 200 `text/plain; charset=utf-8`; `document.fonts` entries for both weights `loaded`; the family probe differs from the fallback; computed family on caption, value, state word, band word, indicator, picker heading/options starts with `"Saira Condensed"`.
9. `AC 3: the digits use the large light-weight style and captions the smaller spaced uppercase style` - on 8435 and harness: value weight 300, size `--value-size`; caption weight 700, uppercase text, letter-spacing > 0, size `--caption-size` and smaller than value at least 1.5x.
10. `AC 4: the ring follows the state colour` - harness states: fuel normal cyan, low `#e88c28`, critical `#ff5a52`, operator active green, inactive slate, gear deployed green, unavailable/placeholder `#2c3947`; each >= 3:1 on the tile for the coloured states (ratio in the message); placeholder stays muted.
11. `AC 5: the placeholder, edit mode and picker follow the look` - empty slot tile surface + muted ring + dimmed; enter edit mode on 8435: indicator text Saira 700 caution, dashed ring on `deck-slot::after` with the new radius, edit buttons focusable with the ring + 4 px outline; open the picker: dialog and options Saira 700, dialog surface `--slot-bg`, radius `--tile-radius`, option surface `--deck-bg`; close with Escape.
12. `AC 6: contrast and accessibility hold` - contrast checkpoints at the new tile colours on 8435/harness at both viewports (caption, value, muted, coloured states >= 4.5 / 3 as applicable); the keyboard focus order and accessible names of Settings and the interactive tiles unchanged (spot check); focus outline inside the slot and 4 px clear of the ring.

### User Story 3 — offline bottom band

13. `AC 1: an offline tile shows its caption at the top and the OFFLINE band across the bottom` - on 8436 (shared offline): `QDRIVE OFFLINE`, `GEAR OFFLINE`, `DECOUPLE OFFLINE`, the operator/fuel captions OFFLINE banners: caption box above the band, band spans the slot width at the bottom edge, band colour `rgb(7, 11, 16)`, word `OFFLINE` single line inside, colour `rgb(213, 224, 234)`.
14. `AC 2: the offline tile is dimmed, holds no plugin DOM or button, and tapping sends nothing` - slot opacity 0.55, no `<deck-button>`, no `<button>` in a fuel/QDRIVE slot, no `<button-face>`; tap and click send zero `/action` (record), no warning; the banner ring is drawn on `::after`.
15. `AC 3: an empty placeholder shows no band and stays a placeholder` - harness offline snapshot with an assigned and an empty slot: only the assigned slot has the banner, the empty slot stays `empty` with no banner.
16. `AC 4: a reconnect removes the band and shows the live button again` - existing Story 3 AC 5 path plus a 8436 reload check: after reload the offline band is still there; back online on the harness the face with the live value returns.
17. `AC 5: the band word meets its contrast threshold and the dimmed caption keeps 4.5:1` - word on the band (composited at 0.55) >= `wordMinimumContrast` (4.5 at both sizes: 4.85:1), caption on the tile >= 4.5 (5.03:1); edit mode (slot opacity 1, banner 0.55) word 5.06:1 and caption 5.16:1 >= 4.5.

### User Story 4 — display variants

18. `AC 1: the Quantum Travel tile shows ETA and distance in the large digit style and the state word in the label style` - harness as in `deck-look-variants.spec.ts`, plus 8435: sample the QDRIVE tile through the demo cycle: traveling shapes show `0:42` / `23.50 Mm` (first value `--value-size` 300, second `--value-secondary-size`), the four state words the label size 700 cyan; the texts still equal the agreed display shapes.
19. `AC 2: the fuel tiles keep the E-F arc style and the agreed thresholds, colours and em dash cases` - 8435 demo sampling (normal, H2 `22%` low, QT `8%` critical, no-vehicle `—`) re-checked at the new geometry: value weight 300, arc sweep/fill rules as in Story 9, `100%` and the ends fit the dial.
20. `AC 3: the gear, decouple and operator tiles follow the sheet` - on 8435 at the sampled demo values: gear art and state ring, decouple word weight 300 in the state colour, operator glyph/bar and active highlight ring, captions 700.
21. `AC 4: the muted em dash follows the sheet` - on a harness snapshot with an unavailable gear/fuel and on 8435 at the no-vehicle cycle step: `—`, Light 300, muted colour, >= 4.5:1.
22. `AC 5: every tile fits at both viewports` - on 8435 at both viewports: for all 14 assigned slots the caption is one line inside the face, the value/art box inside the face content without scroll overflow, the fuel dial and operator glyph inside the content, the offline banners on 8436 fit their word.

## Constraints

- Spec-only task: no production, CSS, config, server or support change beyond a genuinely needed reader (noted); no new test server; no `test.skip`; no comments.
- No fixed sleeps for the demo cycle (the existing sample-loop pattern: await a non-empty state, then sample in one `page.evaluate` over an 8 s window); 8435/8436 stay read-only (no picker save, no `/layout` request; close any picker with Escape).
- The earlier specs stay as delivered in Tasks 01-05; this spec adds the AC-level proof and does not weaken or duplicate their assertions beyond what each AC row lists.

## Verification

- `npm run typecheck`, `npm run test:functional` green with zero skipped, the suite growing only by this spec's tests; `npx playwright test deck-look-acceptance --repeat-each=2` passes (read-only spec).
- Record in the notes the measured values: tile/gap/margin boxes at both viewports, the settings box, the font probe difference, the contrast ratios, the band boxes and ratios, the QDRIVE/fuel/decouple/operator style values.
- Mutation checks (revert each): a lighter tile than the page fails US 1 AC 3 and US 2 AC 6; the tile ratio changed to 1:1 fails US 1 AC 1 and AC 6; the gear moved into the grid row fails US 1 AC 4; removing a `@font-face` or the body family fails US 2 AC 2; the band reverting to the centred word fails US 3 AC 1 and AC 5; the QDRIVE state word back at the value size fails US 4 AC 1; a colour change of the fuel low colour fails US 4 AC 2.
