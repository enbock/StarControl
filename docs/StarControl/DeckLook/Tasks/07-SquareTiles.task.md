# Task 07 - Square tiles with the current tile height

## Dependencies

Task 06 (all DeckLook tasks done). User change request 2026-12-30: "Button quadratisch machen (aktuelle Höhe ist super)". The Story 1 acceptance text in `Stories/GridAndTileDimensions/GridAndTileDimensions.story.md` is already updated (square tiles, tile height unchanged from the previous layout); the design is `Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md` contract v4 (change-request note on the 8:7 decision).

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Make the fifteen tiles square while keeping the current tile height: `--tile-width` equals `--tile-height`, so the tiles grow from 118.91 x 135.89 px to 135.89 x 135.89 px at 1080 x 490 and from 297.02 x 339.46 px to 339.46 x 339.46 px at 2700 x 1224. The grid block widens (750.03 / 1873.54 px) and the free right column narrows (290.77 px = 26.9 % W / 728.54 px = 27.0 % W); every other DeckLook value (tile height, gaps, margins, left margin, settings button and its placement, type scale, radius, ring, focus offset, band, variants) stays. Update the measurement helpers and the spec texts that still name 8:7 / portrait or assume a width-bound fuel dial.

## Files to create / change

- `src/Application/Deck/View/deck.css` (`--tile-width`)
- `test/functional/support/deckLook.ts` (`TILE_ASPECT_RATIO`, `tileWidthPx`, `FREE_COLUMN_MIN_WIDTH_RATIO`)
- `test/functional/support/deckViewPage.ts` (`expectDialFitsContent` shared dial check, `expectFuelDialFits`)
- `test/functional/deck-look-layout.spec.ts` (AC 1 test title and ratio message)
- `test/functional/deck-look-acceptance.spec.ts` (AC 1 test title, ratio messages, the local dial check in the per-slot fit loop)

## Implementation instructions

### `deck.css`

- `:root`, line ~35: `--tile-width: calc(var(--tile-height) / 8 * 7);` becomes `--tile-width: var(--tile-height);` (square: width = height; the `/ 8 * 7` factor is dropped). Nothing else in `deck.css` changes: `deck-grid` keeps `repeat(5, var(--tile-width))` / `repeat(3, var(--tile-height))`, the gap, block margin and left margin tokens, the settings size, the type scale, radius, ring, the container-unit art rules (`fuel-art`/`gear-art`/`operator-art` use `min(100cqw, ...)` and need no change) and the band rules.

### `support/deckLook.ts`

- `TILE_ASPECT_RATIO = 1` (was `8 / 7`; it is the height/width ratio, now square).
- `tileWidthPx(viewportSize)` returns `tileHeightPx(viewportSize)` (drop the `/ 8 * 7`).
- `FREE_COLUMN_MIN_WIDTH_RATIO = 0.25` (was `0.3`; the free column is 26.92 % / 26.98 % of the width at the two viewports, so the old 30 % bound would fail; 25 % leaves about two points of margin while still catching an accidental wider grid or track growth).
- Everything else (gap, margins, grid width/height, free column, settings, radius, ring, type sizes, outline offset) is token-derived and unchanged; `gridWidthPx` and `freeColumnWidthPx` follow the new `tileWidthPx` automatically.

### `support/deckViewPage.ts` and `expectFuelDialFits`

- Add `export function expectDialFitsContent(dial: Box, content: Box, label: string): void`: the dial has a positive width and height, its width equals the **smaller** content side (`Math.abs(dial.width - Math.min(content.width, content.height)) <= BOX_TOLERANCE_PX`, message naming the dial side and the smaller content side), the dial is a square (`Math.abs(dial.width - dial.height) <= BOX_TOLERANCE_PX`) and lies inside the content box (`isInside(dial, content, BOX_TOLERANCE_PX)`).
- `expectFuelDialFits` calls `expectDialFitsContent(dial, fit.content, label)` instead of its local `dial.width === fit.content.width` check (keep the caption/content-scroll checks, the ring-hole check and the arc-thickness check).
- Why: the old assertion held only while the portrait tile made the content box wider-bound (dial = content width). With the square tile the content box is 122.17 x 112.48 px at 1080 x 490 and 310.66 x 294.52 px at 2700 x 1224, so the `min(100cqw, 100cqh)` dial is height-bound at 112.48 / 294.52 px (was 105.19 / 268.23). The smaller-side assertion expresses the contract for any tile aspect ratio.

### `deck-look-acceptance.spec.ts`

- In the per-slot fit loop (~L2492-2505, the `H2_FUEL_TYPE`/`QT_FUEL_TYPE` branch) replace the local positive-size/square/inside/width checks of the dial with `expectDialFitsContent(dial, fit.content, label)` (import it from `./support/deckViewPage.js`); keep the `fuelValue` inside the dial check.

### Spec titles and ratio messages

The AC 1 test titles must match the updated Story 1 text (square tiles, not portrait / 8:7):

- `deck-look-layout.spec.ts` (~L84): `AC 1: the deck shows one block of fifteen equal square tiles with equal gaps`; ratio message (~L99): `tile ratio ${slotBox.height / slotBox.width} against the square ratio 1`.
- `deck-look-acceptance.spec.ts` (~L1115): `AC 1: the deck page shows one 5 x 3 block of fifteen equal square tiles with equal gaps`; ratio messages (~L611, ~L1130): `against the square ratio 1`.
- No other test title, constant or message names the ratio or a derived width.

### Sweep (expected: no hits)

- `grep -nE "8:7|8 / 7|8/7|portrait|width-bound|118\.9|297\.0|665\.|1661|34\.8|105\.19|268\.23" test/functional` - only hits allowed are unrelated wording (e.g. "portrait orientation" if any) or none; fix any spec hit.
- `grep -nE "8:7|portrait|118\.9|375\.71|940\.70|665\.09|1661\.38|34\.8" docs/StarControl/DeckLook/Stories docs/StarControl/DeckLook/DeckLook.feature.md` - the living architecture docs are already updated to contract v4; only historical task docs (`Tasks/01-06` Implementation Notes/Review) and the reference description of the mobile screenshot ("portrait tiles" of the screenshot) may still contain them - leave those.

## Constraints

- CSS and test-support change only: no DOM, no plugin, no behaviour, no new token beyond the value change of `--tile-width`; every other DeckLook token can stay byte-identical.
- Do not edit the Story text (`GridAndTileDimensions.story.md` is already updated by the Project Owner); do not rewrite the historical `Implementation Notes` / `Review` sections of `Tasks/01-06`.
- Keep the sub-pixel tolerances (`BOX_TOLERANCE_PX`) in the dial check; no comment, no new dependency.

## Verification

- `npm run typecheck`; `npm test` 438/438; `npm run build` (`dist/site/deck.css` carries `--tile-width: var(--tile-height);` and no `/ 8 * 7`); `npm run build:harness`; `npm run test:functional` 413 passed / 0 skipped (no skip added; the AC 1 titles and the dial check updated).
- Measurements (probe on the built site at both viewports; record in the Implementation Notes):
  - 1080 x 490: tile 135.89 x 135.89 px, gap 17.64 px, grid block 750.03 x 442.96 px at (39.20, 23.52), grid right edge 789.23 px, free right column 290.77 px (26.9 % W), settings button 44 px at x 1012.48..1056.48, y 422.48..466.48 (223.25 px clear left of the gear), content box 122.17 x 112.48 px, fuel dial 112.48 px, gear glyph 96.73 px, operator glyph 105.13 px.
  - 2700 x 1224: tile 339.46 x 339.46 px, gap 44.06 px, grid block 1873.54 x 1106.50 px at (97.92, 58.75), grid right edge 1971.46 px, free right column 728.54 px (27.0 % W), settings button 96 px at x 2545.25..2641.25, y 1069.25..1165.25 (573.79 px clear left of the gear), content box 310.66 x 294.52 px, fuel dial 294.52 px, gear glyph 267.70 px, operator glyph 281.32 px (was the width-bound 268.23).
  - Tile height is unchanged (135.89 / 339.46 px); all six gaps, the top/bottom margins (23.52 / 58.75 px) and the left margin (39.20 / 97.92 px) are unchanged.
- Fit stays green: `QUANTUM NAVIGATION` caption one line, `DECOUPLED`, `100%` in the ring hole, the gear chevron non-intersection, the operator glyph square, the fuel/gear/operator content-scroll assertions and the offline band word clear of the corners all pass at the wider tile (`deck-look-tile`, `deck-look-layout`, `deck-look-offline`, `deck-look-variants`, `deck-look-acceptance` and `story-3/5/6/7/8/9`).
- One visual look (Playwright screenshot at both viewports or the phone): the grown fuel dial (112.48 / 294.52 px), the 281.32 px operator glyph at 2700 x 1224 and the `EDIT MODE` indicator left of the gear inside the 290.77 px free column; record it in the notes.
- Mutation check: restoring `--tile-width: calc(var(--tile-height) / 8 * 7)` fails the AC 1 ratio test in `deck-look-layout.spec.ts` and `deck-look-acceptance.spec.ts` at both viewports (tile width and ratio 1), and the AC 2 grid-width/free-column assertions.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `1d223f2` (docs-only contract v4 commit), not committed. No design change and no escalation needed; the plan follows the Task instructions and the Gemini-released contract v4.

### Files

- `src/Application/Deck/View/deck.css`: `--tile-width: calc(var(--tile-height) / 8 * 7);` -> `--tile-width: var(--tile-height);` (only change in the file, 18772 -> 18758 B).
- `test/functional/support/deckLook.ts`: `TILE_ASPECT_RATIO = 1`, `FREE_COLUMN_MIN_WIDTH_RATIO = 0.25`, `tileWidthPx` returns `tileHeightPx(viewportSize)`.
- `test/functional/support/deckViewPage.ts`: new `expectDialFitsContent(dial, content, label)` (positive width/height, dial side equals `Math.min(content.width, content.height)` within `BOX_TOLERANCE_PX` with the message `dial side <x>px equals the smaller content side <y>px`, square within `BOX_TOLERANCE_PX`, inside the content box); `expectFuelDialFits` calls it instead of its local width/square/inside checks (caption, content-scroll, arc-thickness and ring-hole checks stay).
- `test/functional/deck-look-acceptance.spec.ts`: imports `expectDialFitsContent`; the `H2_FUEL_TYPE`/`QT_FUEL_TYPE` branch of the per-slot fit loop calls `expectDialFitsContent(dial, fit.content, `${label} fuel dial`)` instead of the local positive-size/inside/width checks (keeps the `fuelValue` inside-the-dial check; the local `expectPxClose` tolerance argument is gone, `expectPxClose` is still used by the operator glyph square); AC 1 title -> `AC 1: the deck page shows one 5 x 3 block of fifteen equal square tiles with equal gaps`; ratio messages (AC 1 and `expectNormalisedLayout`) -> `against the square ratio 1`.
- `test/functional/deck-look-layout.spec.ts`: AC 1 title -> `AC 1: the deck shows one block of fifteen equal square tiles with equal gaps`; ratio message -> `tile ratio ... against the square ratio 1`.

### Verification

- `npm run typecheck` (Core import gate + 5 tsconfigs) exit 0; `npm test` 438/438; `npm run build` green (`dist/site/deck.css` 18758 B, carries `--tile-width: var(--tile-height);`, 0 occurrences of `/ 8 * 7`; `dist/site/deck.js` 30453 B); `npm run build:harness` green (`build/harness/deck-view-harness.js` 32849 B); `npm run test:functional` 413 passed / 0 skipped (31 files, 2.1 min, ten servers 8429-8438).
- Sweep `8:7|8 / 7|8/7|portrait|width-bound|118\.9|297\.0|665\.|1661|34\.8|105\.19|268\.23` in `test/functional`: 0 hits. Same sweep over `docs/StarControl/DeckLook` (Stories, feature, Tasks): only the Task 07 doc itself, the historical Tasks 01-06 Implementation Notes/Requirements, the contract v4 change-request notes and the `portrait orientation` / mobile-screenshot wording in the Feature doc - as allowed.

### Measurements (probe on the built site, demo server with the shared 15-slot layout, 127.0.0.1:8461, Chromium 161 / Playwright 1.66.1)

DOM boxes differ from the token table by at most 0.08 px (layout-unit rounding, as in Task 03):

| Value | 1080 x 490 (DOM) | 2700 x 1224 (DOM) | token table |
| --- | --- | --- | --- |
| tile | 135.89 x 135.89 px | 339.45 x 339.45 px | 135.89 / 339.46 |
| gap | 17.62-17.63 px (columns 153.51/153.52) | 44.06 px | 17.64 / 44.06 |
| grid block at | (39.19, 23.52), 749.95 x 442.92 px | (97.91, 58.75), 1873.52 x 1106.48 px | (39.20, 23.52) 750.03 x 442.96 / (97.92, 58.75) 1873.54 x 1106.50 |
| grid right edge | 789.14 px | 1971.42 px | 789.23 / 1971.46 |
| free right column | 290.86 px (26.93 % W) | 728.58 px (26.98 % W) | 290.77 (26.9 %) / 728.54 (27.0 %) |
| settings button | 44 px at x 1012.48..1056.48, y 422.48..466.48 (223.34 px clear left of the gear) | 96 px at x 2545.25..2641.25, y 1069.25..1165.25 (573.83 px clear) | unchanged |
| content box | 122.17 x 112.50 px | 310.67 x 294.52 px | 122.17 x 112.48 / 310.66 x 294.52 |
| fuel dial | 112.50 x 112.50 px (height-bound) | 294.52 x 294.52 px (height-bound) | 112.48 / 294.52 |
| gear glyph | 96.75 x 96.75 px | 267.70 x 267.70 px | 96.73 / 267.70 |
| operator glyph (all nine modes) | 105.14 x 105.14 px | 281.31 x 281.31 px | 105.13 / 281.32 |
| EDIT MODE indicator | 55.06 x 12 px at x 949.59..1004.66, 7.83 px left of the gear, inside the free column | 80.75 x 17.59 px at x 2444.92..2525.67, 19.58 px left of the gear | - |

`document` scroll equals the viewport at both (`1080 x 490`, `2700 x 1224`). Tile height (135.89 / 339.45 px), the six gaps, the top/bottom margins (23.52 / 58.75 px) and the left margin (39.19 / 97.91 px) are unchanged.

### Visual look

Playwright screenshots of the shared-layout page in normal and edit mode at both viewports (1080 x 490 and 2700 x 1224, temp folder): square tiles with equal gaps, the fuel dial filling the content height (112.5 / 294.52 px) with `98%`/`90%` and `95%`/`86%` centred in the ring hole and the `E`/`F` ends inside the dial, the larger operator glyphs (`QUANTUM NAVIGATION` caption one line, `DECOUPLED` one line), the wider grid with the gear bottom right in the 290.86 / 728.58 px free column, and in edit mode the dashed ring on the tiles plus the `EDIT MODE` indicator left of the gear fully inside the free column with no overlap.

### Mutation check

Restoring `--tile-width: calc(var(--tile-height) / 8 * 7);` in `dist/site/deck.css` and running `npx playwright test deck-look-layout.spec.ts deck-look-acceptance.spec.ts`: 9 failed / 45 passed - the AC 1 tests of both specs at both viewports (`Error: tile width`, 42.44 / 58.81 px off), the AC 2 tests of both specs at both viewports (`Error: grid width`, free column too wide) and the cross-viewport AC 6 test (`tablet layout: tile height / width 1.1428796885685728 against the square ratio 1`). Reverted with `npm run build:site` (`dist/site/deck.css` 18758 B, `--tile-width: var(--tile-height);`).

### Deviations

None. Only the two listed dial checks asserted the width-bound dial, so no other spec needed a change; the other `deck-look-*` and story specs pass unchanged.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `c4cd91a` (contract v4 docs in `1d223f2`, PwaInstall docs in `c4cd91a`): modified `src/Application/Deck/View/deck.css` (`--tile-width`), `test/functional/support/deckLook.ts`, `test/functional/support/deckViewPage.ts`, `test/functional/deck-look-layout.spec.ts`, `test/functional/deck-look-acceptance.spec.ts`; docs: `docs/StarControl/DeckLook/DeckLook.feature.md` (Task 07 status line only), `.agent/MEMORY.md`, `docs/StarControl/DeckLook/Tasks/07-SquareTiles.task.md` (`## Progress` and appended `## Implementation Notes`). Untracked `probe-pwa.mjs` (other agent) and the gitignored root `starcontrol-layout.json` are not part of this task and were left untouched. No other file under `src/` or `test/` changed.
- Verification (run by the reviewer on the reviewed working tree; Windows, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 438 tests, 438 passed, 0 skipped.
  - `npm run build` -> exit 0; `dist/site/deck.css` 18758 B carrying `--tile-width: var(--tile-height);` with 0 occurrences of `/ 8 * 7`; `dist/site/deck.js` 30453 B.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B.
  - `npm run test:functional` -> exit 0; 413 passed / 0 skipped (2.0 min).
  - Independent DOM probe (reviewer's own throwaway script in the temp folder; shared 15-slot demo layout on 127.0.0.1:8461, built site, headless Chromium, fonts awaited): 1080 x 490 - all 15 tiles 135.89 x 135.89 px (one width, one height), grid 749.95 x 442.92 px at (39.19, 23.52), right edge 789.14 px, free column 290.86 px = 26.93 % W, settings button 44 x 44 px at (1012.48, 422.48), content box 122.17 x 112.50 px, fuel dial 112.50 x 112.50 px (equals the smaller content side), gear glyph 96.75 x 96.75 px, operator glyph 105.14 x 105.14 px; 2700 x 1224 - all 15 tiles 339.45 x 339.45 px, grid 1873.52 x 1106.48 px at (97.91, 58.75), right edge 1971.43 px, free column 728.57 px = 26.98 % W, settings button 96 x 96 px at (2545.25, 1069.25), content box 310.67 x 294.52 px, fuel dial 294.52 x 294.52 px, gear glyph 267.70 x 267.70 px, operator glyph 281.31 x 281.31 px; content `scrollWidth <= clientWidth` and `scrollHeight <= clientHeight` on fuel, gear and operator tiles; document scroll equals the viewport at both. This matches the Implementation Notes' DOM table and the contract v4 token table within the recorded <= 0.08 px layout-unit rounding (the 2700 x 1224 free column reads 728.57 vs 728.58 and grid right edge 1971.43 vs 1971.42 in the notes - rounding only).
  - Token arithmetic re-derived by the reviewer from `deckLook.ts` and the CSS tokens: gap 17.64 / 44.064 px, block margin 23.52 / 58.752 px, left margin 39.20 / 97.92 px, tile height (and width) 135.893 / 339.456 px, grid 750.027 x 442.96 / 1873.536 x 1106.496 px, grid right edge 789.227 / 1971.456 px, free column 290.773 / 728.544 px (26.92 % / 26.98 % W), settings 44 / 96 px, clearance left of the gear 223.253 / 573.792 px - all match contract v4; tile height, gaps and margins are unchanged from the 8:7 layout.
  - Sweep `8:7|8 / 7|8/7|portrait|width-bound|118\.9|297\.0|665\.|1661|34\.8|105\.19|268\.23` over `test/functional`: 0 hits. Same sweep class over `docs/StarControl/DeckLook/Stories` and `DeckLook.feature.md`: only contract v4 / change-request notes, the out-of-scope "portrait orientation" wording and the reference description of the mobile screenshot ("portrait tiles") - as allowed; historical Tasks 01-06 remain untouched.
  - Code cross-check against the Implementation Notes: `--tile-width` is the only changed line in `deck.css`; `TILE_ASPECT_RATIO = 1`, `FREE_COLUMN_MIN_WIDTH_RATIO = 0.25`, `tileWidthPx` returns `tileHeightPx`; `expectDialFitsContent(dial, content, label)` checks positive width/height, `Math.abs(dial.width - Math.min(content.width, content.height)) <= BOX_TOLERANCE_PX` with a message naming both values, square within `BOX_TOLERANCE_PX` and `isInside(dial, content, BOX_TOLERANCE_PX)`, and is called by `expectFuelDialFits` (caption, content-scroll, arc-thickness and ring-hole checks kept) and by the `H2_FUEL_TYPE`/`QT_FUEL_TYPE` branch of the acceptance per-slot fit loop (fuel value inside dial kept); AC 1 titles and ratio messages in both specs match the Task document strings (`deck-look-layout.spec.ts:84,99`; `deck-look-acceptance.spec.ts:611-612,1116,1130-1131`); no comment, no new dependency, no unused import (`expectPxClose` still used at line 2506).
  - Mutation check was not re-run by the reviewer (it requires mutating the generated `dist/site/deck.css`); the assertion logic makes the recorded failure certain: with `calc(var(--tile-height) / 8 * 7)` restored, `slotBox.width` 118.91 px against `tileWidthPx` 135.89 px and the ratio 1.1429 against 1 both exceed tolerance in `deck-look-layout.spec.ts:91-101` and `deck-look-acceptance.spec.ts:1123-1133`, the AC 2 grid-width / free-column assertions fail in both specs, and `expectNormalisedLayout` (`deck-look-acceptance.spec.ts:610-613`) fails the AC 6 ratio check.
- Architecture: Compliant. Presentation-only change inside `src/Application/Deck/View/` (one CSS token value); no Core/Infrastructure/Application boundary, no UseCase `Request`/`Response` contract, no plugin contract, no composition root, no server or config file is touched, and the Core import gate stays green. Test support stays in `test/functional/support/` (`deckLook.ts` pure token arithmetic, `deckViewPage.ts` shared assertion helper) and the assertions in the specs; the dial-fit rule exists once (`expectDialFitsContent`) and is reused by both callers instead of two copies; magic numbers stay named constants (`TILE_ASPECT_RATIO`, `FREE_COLUMN_MIN_WIDTH_RATIO`, `BOX_TOLERANCE_PX`) and the thresholds are token-derived. Clean code: no comments, small single-responsibility helper with fail-fast messages, exception-based missing-element errors, deterministic assertions at both viewports; F.I.R.S.T. unaffected (suite 413 passed / 0 skipped in 2.0 min). No architecture question required a Gemini consultation.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Documentation consistency | `docs/StarControl/DeckLook/Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md:62` versus `test/functional/deck-look-acceptance.spec.ts:1116` and `test/functional/deck-look-layout.spec.ts:84` | The living architecture doc says the AC 1 title matches the updated Story 1 text `"equally sized square tiles (tile height unchanged from the previous layout)"`; the implemented titles are the Task document's strings `AC 1: the deck page shows one 5 x 3 block of fifteen equal square tiles with equal gaps` and `AC 1: the deck shows one block of fifteen equal square tiles with equal gaps`. The "tile height unchanged" clause is proven by the tests' body (`tile height` asserted against `tileHeightPx`), not by the title. | No code change: the titles follow the Task document's explicit strings. At the next documentation touch, align the architecture doc parenthetical with the implemented titles. |

### Risks

- The grown height-bound fuel dial (112.50 / 294.52 px) and the larger operator glyph (281.31 px at 2700 x 1224) look fine in the developer's desktop screenshots and pass every fit/contrast assertion, but the look on the physical phone glass (and the recorded 16:9 free-column limitation) stays a manual follow-up - no regression in this task.
- `TILE_ASPECT_RATIO = 1` and `tileWidthPx()` returning `tileHeightPx()` encode squareness in two places in `deckLook.ts`; a future divergence is caught by the same tests that assert width against `tileWidthPx` and the ratio against `TILE_ASPECT_RATIO`, so the risk is negligible and no change is needed.
- `FREE_COLUMN_MIN_WIDTH_RATIO = 0.25` leaves about two percentage points below the actual 26.92 / 26.98 % W; a future widening of the grid or gap tokens would trip AC 2 by design, which is the intended guard against accidental column growth.
- Task 06's open review follow-ups (e.g. the `expectPxClose` copies, local in-page parse helpers) are outside Task 07 and unchanged by it; they stay tracked in the Task 06 Review and MEMORY.

### Recommended actions

1. Commit the released change set: `deck.css`, the two specs, the two support files, the Task 07 document (Progress, Implementation Notes, this Review), the `DeckLook.feature.md` Task 07 status line and `.agent/MEMORY.md`.
2. (Nit, optional) At the next documentation touch, align the `GridAndTileDimensions.architecture.md:62` parenthetical with the implemented AC 1 titles; no functional difference.
3. Keep the recorded manual follow-ups open: the physical-phone look of the square tiles and the 16:9 free-column limitation.

### Open questions

- None. No Blocker, Major or Minor finding; build, unit tests, static gates, the full functional suite (413 passed / 0 skipped) and an independent DOM probe at both viewports were verified on the reviewed tree.
