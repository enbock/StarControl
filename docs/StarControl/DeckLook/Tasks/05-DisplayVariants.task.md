# Task 05 — Display variants: QDRIVE, decouple, gear, operator, fuel and the muted em dash

## Dependencies

Task 04

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Align each tile's value presentation with the StarDeck reference sheet without touching the agreed content: QDRIVE's ETA and distance in the large Light digit style with its state word in the sheet's label style, the decouple word in the value style, gear/operator/fuel under the new ring and type tokens, and the muted `—` in the value style.

## Files to create / change

- `src/Application/Deck/View/deck.css` (QDRIVE state-word and distance rules; confirm the base value/fuel/decouple rules)
- `test/functional/deck-look-variants.spec.ts` (new)

## Implementation instructions

### QDRIVE (`<button-face>` on `deck-button`, states `off` / `idle` / `aligning` / `traveling` / `cooldown` / `unavailable`)

- Content and display keys are unchanged (`quantumTravelDisplay.ts` untouched): traveling shows two `button-face-value` lines (ETA first, distance second, separated by a white-space text node); the four non-traveling states show the single state word; `unavailable` shows `—`.
- Traveling: the first value keeps the base `button-face-value` style (Light, `--value-size`, value colour, white); the distance line takes the secondary size:
  `deck-button > button-face[data-state="traveling"] button-face-value:nth-of-type(2) { font-size: var(--value-secondary-size); line-height: 1.1; }`
  (`nth-of-type` counts the two `button-face-value` elements; the text-node separator does not affect it.)
- Non-traveling state words in the sheet's label style (set `font-weight: var(--font-label-weight)` explicitly - the override must not inherit the 300 of `button-face-value`):
  `deck-button > button-face[data-state="off"] button-face-value, ... [data-state="idle"] ..., ... [data-state="aligning"] ..., ... [data-state="cooldown"] ... { color: var(--button-accent); font-size: var(--label-size); font-weight: var(--font-label-weight); letter-spacing: 0.08em; line-height: 1.2; }`
  (cyan accent, Bold, spaced - the words stay centred under the caption.)
- `unavailable` keeps `--button-value-color: var(--button-muted-color)` from the shared rule: `—` in the value style (Light, `--value-size`, muted `#7d8b99`).
- No `TRAVELING` word is added (agreed content; the reading note is recorded in the feature design).

### Other tiles (confirm; no new DOM or display logic)

- Decouple: the word is the face value in the base value style (Light, `--value-size`); the existing `button-face-value` colour rules keep `#00e6b0` (coupled) and `#fac848` (decoupled); `unavailable` stays muted. No decouple-specific font rule.
- Gear: unchanged DOM/art; ring colour rules unchanged; caption/value styles from the base rules.
- Operator: unchanged DOM (caption, glyph mask, active bar); colours unchanged; base caption/value styles apply.
- Fuel: the arc, value and ends keep their rules; `fuel-value` is Light (set in Task 02), `fuel-end` Bold; thresholds and colours unchanged; the dial square is already width-bound at the content width by the Task 03 container-unit sizing.
- The muted `—` on any tile: Light, `--value-size`, `#7d8b99` (shared `unavailable` rule).
- Task 04/05 leave the Task 03 portrait art sizing alone (design amendment 2026-12-30): `fuel-art`, `gear-art` and `operator-art` are size containers; `fuel-dial`, `gear-art-glyph` and `operator-art-glyph` are `min(100cqw, ...)` squares; `gear-art` top-aligns the glyph (`align-items: start`) and reserves the bottom chevron row through `--gear-art-marker-size` / `--gear-art-chevron-gap`. Do not restore `place-items: center`, `block-size: 100%` or `aspect-ratio: 1` on the three arts; Task 05 only adds the QDRIVE rules and asserts the fuel, gear and operator looks.

### `deck-look-variants.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop, harness (slot 0 QDRIVE, slot 1 decouple, slot 2 gear, slot 3 operator flight, slot 4 H2 fuel, slot 5 empty), snapshot builder with the telemetry values per case. Read computed font family/weight/size/letter-spacing/colour with the support typography reader or locally.

1. **AC 4.1 QDRIVE traveling**: snapshot `quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 23_500_000 }` -> values `0:42` and `23.50 Mm`; first value font-size = `--value-size` (17.64 / 44.06 px), weight 300, colour `rgb(232, 238, 245)`; second value font-size = `--value-secondary-size` (13.6 / 29.38 px) and smaller than the first; both inside the face; one line each.
2. **AC 4.1 QDRIVE state words**: snapshots `off`, `idle`, `aligning`, `cooldown` -> one value with `OFF` / `IDLE` / `ALIGNING` / `COOLDOWN`; font-size = `--label-size` (9.92 / 18.36 px), weight 700, letter-spacing > 0, colour `rgb(77, 184, 255)`; `unavailable` (no vehicle) -> `—`, weight 300, font-size `--value-size`, colour `rgb(125, 139, 153)`.
3. **AC 4.3 decouple**: `ifcsCoupled: true/false` -> `COUPLED` / `DECOUPLED`, weight 300, font-size `--value-size`, colours `rgb(0, 230, 176)` / `rgb(250, 200, 72)`; missing coupled -> `—` muted, weight 300.
4. **AC 4.3 gear and operator**: gear `deployed` -> art present, face ring colour `rgb(0, 230, 176)` (accent), caption weight 700; operator flight active -> glyph/marker `rgb(0, 230, 176)`, ring the same; both captions inside the face.
5. **AC 4.2 fuel**: `hydrogenFuel: 0.7` -> arc, `70%` value weight 300 and colour `rgb(232, 238, 245)`, `E`/`F` ends Bold; a low and a critical snapshot keep the Story 9 colours (spot-check only; the full table stays in `fuel-harness.spec.ts`).
6. **AC 4.4 muted em dash**: gear placeholder (`gear: null`) -> one `—`, weight 300, font-size `--value-size`, colour `rgb(125, 139, 153)`, no art.
7. **AC 4.5 fit at both viewports**: for every harness tile above: caption one line inside the face; each value box inside the face content box with no scroll overflow (`scrollWidth <= clientWidth`, `scrollHeight <= clientHeight` on the content); QDRIVE traveling two lines fit; fuel dial inside the content (it is width-bound at the 105.2 px content width at 1080 x 490: the dial box equals the content width and stays a square) with `70%` and `100%` inside the ring hole; operator glyph square inside the content; measure and record `QUANTUM NAVIGATION`'s caption width against the 105.2 px content box with the real Saira Bold metrics (the fit assertion is the proof; if it does not fit, only the caption clamp moves and the measurement is recorded).

## Constraints

- CSS only: no plugin, display-module, key or content change; no behaviour, accessibility-name or role change; no comment; no new dependency.
- The agreed fuel thresholds/colours (Story 9) and the QDRIVE state words stay exactly as delivered.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, `npm run test:functional` all green (the existing story-5/6/7/8/9 and harness specs keep their assertions and pass; record any measurement in the notes).
- Probes at both viewports: QDRIVE state-word size 9.92 / 18.36 px and distance 13.6 / 29.38 px; decouple word 17.64 / 44.06 px weight 300; `100%` in the dial; `ALIGNING` width vs the content box.
- Mutation checks: dropping the QDRIVE label rule fails test 2 (size/weight/colour); removing the `:nth-of-type(2)` rule fails the distance size; a 700-weight decouple word fails test 3; a 700-weight `—` fails test 6.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `10baa87` (Task 04), not committed. The task was implemented as written; no design change was needed.

### Files

- `src/Application/Deck/View/deck.css`: two QDRIVE rules added right after the `button-face-value` base rule (16 lines): `deck-button > button-face[data-state="traveling"] button-face-value:nth-of-type(2) { font-size: var(--value-secondary-size); line-height: 1.1; }` and the four-selector non-traveling state-word rule `deck-button > button-face[data-state="off"|"idle"|"aligning"|"cooldown"] button-face-value { color: var(--button-accent); font-size: var(--label-size); font-weight: var(--font-label-weight); letter-spacing: 0.08em; line-height: 1.2; }` (one full selector per line). Nothing else changed: `unavailable` keeps the shared muted rule (`—` in the value style), the decouple/gear/operator/fuel rules and the Task 03 art sizing (`container-type: size`, `min(100cqw, ...)` squares, gear top-alignment and chevron reservation) are untouched, no DOM/JS/display-module/key/accessibility-name change, no comment, no dependency. `dist/site/deck.css` 18772 B (was 18205 B); `dist/site/deck.js` 30453 B and `build/harness/deck-view-harness.js` 32849 B unchanged.
- `test/functional/deck-look-variants.spec.ts` (new, 7 tests x 2 viewports = 14): own `pageErrors` fixture, `VIEWPORTS` loop, scoped `BROWSER_ARGS`, harness with slot 0 QDRIVE, slot 1 decouple, slot 2 gear, slot 3 operator flight, slot 4 H2 fuel, slot 5 empty, `variantsSnapshot(revision, options, operatorType)` over `onlineStateSnapshot`. Local readers `readTileFit(slot, rootSelector)` (face/content/caption boxes, caption line count and caption text width via Range rects, value boxes with per-value line count, content scroll metrics), `readPartStyle`, `ringColourOf`; support `readTypography`, `readFuelTile`, `readFuelFit`.
  1. AC 4.1 traveling: `quantumTravel { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 23_500_000 }` -> `0:42`, `23.50 Mm`; ETA Saira Condensed, weight 300, `--value-size` (17.64 / 44.064 px), `rgb(232, 238, 245)`; distance weight 300, `--value-secondary-size` (13.6 / 29.376 px), smaller than the ETA; both one line, boxes inside the face and content; empty slot 5 stays `empty`.
  2. AC 4.1 state words: `off`/`idle`/`aligning`/`cooldown` -> one value `OFF`/`IDLE`/`ALIGNING`/`COOLDOWN`, Saira 700, `--label-size` (9.92 / 18.36 px), letter-spacing > 0, `rgb(77, 184, 255)`; `withVehicle: false` -> `unavailable`, `—`, weight 300, `--value-size`, `rgb(125, 139, 153)`.
  3. AC 4.3 decouple: `ifcsCoupled` true -> `COUPLED` `rgb(0, 230, 176)`; false -> `DECOUPLED` `rgb(250, 200, 72)`; null -> `—` muted; all Saira 300, `--value-size`; caption `DECOUPLE`.
  4. AC 4.3 gear/operator: gear `deployed` -> `gear-art` present, ring `rgb(0, 230, 176)`, caption `GEAR` 700 inside the face; operator flight active -> `operator-art` present, glyph and marker `rgb(0, 230, 176)`, marker visible, ring `rgb(0, 230, 176)`, caption `FLIGHT` 700 inside the face.
  5. AC 4.2 fuel: `hydrogenFuel 0.7` -> `fuel-art` + `fuel-arc`, `70%` Saira 300 `rgb(232, 238, 245)`, ends `E`/`F` 700; `0.22` -> `low` `22%`, accent `#e88c28`, arc `rgb(232, 140, 40)`; `0.08` -> `critical` `8%`, accent `#ff5a52`, arc `rgb(255, 90, 82)`.
  6. AC 4.4: gear `gear: null` -> `unavailable`, one `—`, weight 300, `--value-size`, `rgb(125, 139, 153)`, no `gear-art`.
  7. AC 4.5 fit (per viewport, three snapshots): every caption one line, inside the face, caption text width <= content width; content `scrollWidth <= clientWidth` and `scrollHeight <= clientHeight`; values one line inside the content (QDRIVE traveling two lines, QDRIVE off, `COUPLED`, `DECOUPLED`, gear placeholder `—`); gear deployed has no value child; operator glyph square inside the content; fuel dial inside the content, equal to the content width and square with `70%` and `100%` inside the ring hole (`readFuelFit` `arcThickness`); `QUANTUM NAVIGATION` caption (slot 3 switched to `operator-mode-quantum-navigation`, mode `quantum-navigation`, in a third snapshot): one line, inside the face, caption text width 84.953 px inside the 105.188 px content box at 1080 x 490 and 141.719 px inside 268.234 px at 2700 x 1224 - it fits, so the caption clamp did not move.

### Probes (Chromium 161, built `deck.css`, fonts loaded)

- 1080 x 490 (content 105.188 x 112.5, face 118.906 x 135.891, face padding 6.86): QDRIVE traveling ETA 27.672 x 19.391 at 17.64 px / line 19.404 px, weight 300; distance 47.734 x 14.953 at 13.6 px / line 14.96 px, weight 300; both `rgb(232, 238, 245)`. `ALIGNING` 39.953 x 11.906 at 9.92 px, weight 700, line 11.904 px, letter-spacing 0.7936 px, `rgb(77, 184, 255)`. `DECOUPLED` 73.078 x 19.391 at 17.64 px, weight 300, `rgb(250, 200, 72)`. Gear placeholder `—` 14.547 x 19.391 at 17.64 px, weight 300, `rgb(125, 139, 153)`. Operator `FLIGHT` caption text 25.688 px, glyph 105.141 px square. Fuel dial 105.188 px square (= content width), `70%` 22.938 x 15.203 at 15.2 px, `100%` 28.344 x 15.203, ends 9.92 px weight 700, ring thickness 7.35 px. `QUANTUM NAVIGATION` caption text 84.953 px (8.8 px, weight 700, letter-spacing 0.704 px) against 105.188 px content.
- 2700 x 1224 (content 268.234 x 294.516, face 297.016 x 339.453, face padding 14.4): QDRIVE traveling ETA 69.094 x 48.469 at 44.064 px / line 48.4704 px; distance 103.063 x 32.313 at 29.376 px / line 32.3136 px. `ALIGNING` 73.922 x 22.031 at 18.36 px, weight 700, line 22.032 px, letter-spacing 1.4688 px. `DECOUPLED` 182.5 x 48.469 at 44.064 px, weight 300. Gear placeholder `—` 36.313 x 48.469 at 44.064 px, weight 300. Operator `FLIGHT` caption text 42.844 px, glyph 268.234 px square. Fuel dial 268.234 px square, `70%` 38.641 x 25.594 at 25.6 px, `100%` 47.719 x 25.594, ends 14.4 px weight 700, ring thickness 14 px. `QUANTUM NAVIGATION` caption text 141.719 px (14.688 px, weight 700, letter-spacing 1.17504 px) against 268.234 px content.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 438/438.
- `npm run build` -> exit 0; `dist/site/deck.css` 18772 B (was 18205 B), `dist/site/deck.js` 30453 B, fonts (95044 / 96428 / 4403 B) and `contour.svg` 4227 B unchanged.
- `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
- `npm run test:functional` -> exit 0; 369 passed / 0 skipped (1.6 min): 355 existing + the 14 new `deck-look-variants.spec.ts` tests; `npx playwright test --list` 369 tests in 30 files. After the mutation checks were reverted, `npm run typecheck`, `npm test` (438/438), `npm run build`, `npm run build:harness` and `npm run test:functional` (369 passed / 0 skipped) were green again.
- Mutation checks (each applied alone to `deck.css`, `npm run build:site`, `deck-look-variants.spec.ts`, reverted):
  1. State-word rule removed: 2 failed / 12 passed (test 2 at both viewports; `Bold weight: Expected "700", Received "300"`).
  2. `:nth-of-type(2)` distance rule removed: 2 failed / 12 passed (test 1 at both viewports; distance value size 17.64 px against 13.6 px and 44.064 px against 29.376 px).
  3. Weight 700 added to the coupled/decoupled value rules: 2 failed / 12 passed (test 3 at both viewports; `decouple coupled: Light weight: Expected "300", Received "700"`).
  4. Weight 700 added to the unavailable `button-face-value`: 6 failed / 8 passed (tests 2, 3 and 6 at both viewports; `gear placeholder: Light weight: Expected "300", Received "700"`).

### Deviations and open points

- No deviation in the production change; the Task 03 portrait art sizing is left in place as prescribed.
- The fit test switches slot 3 to `operator-mode-quantum-navigation` (mode `quantum-navigation`) in a third snapshot only to measure the `QUANTUM NAVIGATION` caption width; the base harness keeps slot 3 as `operator-mode-flight`.
- `QUANTUM NAVIGATION` fits (84.953 px in the 105.188 px content box at 1080 x 490; 141.719 px in 268.234 px at 2700 x 1224), so no caption clamp moved.
- Measured content width is 105.188 px at 1080 x 490 (design's 105.2 px) and 268.234 px at 2700 x 1224 (design's 268.23 px); sizes match the token math (44.064 px reserves the design's 44.06 px).
- Working tree only; nothing committed (Project Owner commits after review).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `10baa87` (Task 04) - `git status`: modified `src/Application/Deck/View/deck.css` (+16 lines, two rules), new `test/functional/deck-look-variants.spec.ts` (760 lines, 7 tests x 2 viewports), and doc updates (`.agent/MEMORY.md`, `DeckLook.feature.md` Task Breakdown checkbox, this Task document's `## Progress` + `## Implementation Notes`). No other files changed; `package.json`/lockfile untouched; no existing test file modified.
- Verification (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 438/438 pass, 0 fail.
  - `npm run build` -> exit 0; `dist/site/deck.css` 18772 B (was 18205 B), `dist/site/deck.js` 30453 B, fonts (95044 / 96428 / 4403 B), `contour.svg` 4227 B and icons unchanged.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
  - `npm run test:functional` -> exit 0; 369 passed / 0 skipped (1.6 min).
  - `npx playwright test --list` -> 369 tests in 30 files; `deck-look-variants.spec.ts` lists 14 tests (7 x 2 viewports), no `.skip`/`.only`.
  - `npx playwright test deck-look-variants --repeat-each=3` -> 42/42 passed (14.3 s), repeatable.
  - `npm audit --audit-level=high` -> 0 vulnerabilities.
  - Token arithmetic re-computed independently from `:root`: value `clamp(16, 0.036 * 490 = 17.64, 51.2)` / `clamp(16, 44.064, 51.2)` -> 17.64 / 44.064 px; secondary `clamp(13.6, 11.76, 32)` / `clamp(13.6, 29.376, 32)` -> 13.6 / 29.376 px; label `clamp(9.92, 7.35, 18.4)` / `clamp(9.92, 18.36, 18.4)` -> 9.92 / 18.36 px; all match the probes and the spec's derived sizes within its 0.05 px tolerance.
  - New-test strength inspected by reading every assertion (production/dist not mutated, per the review constraints): test 1 compares computed ETA weight/size/colour against `--value-size` and the distance against `--value-secondary-size` and asserts distance < ETA (17.64 vs 13.6 and 44.064 vs 29.376 differ far beyond the 0.05 px tolerance); test 2 pins Bold 700, label size, positive tracking and cyan `rgb(77, 184, 255)` for all four words and Light 300, value size, muted `rgb(125, 139, 153)` for the unavailable `—`; test 3 pins Light 300, value size and the three decouple colours; test 4 pins the deployed/active ring colours from the computed `box-shadow`, the active glyph/marker colours and marker visibility, caption weight 700 and caption inside the face; test 5 pins fuel Light value, Bold ends, and the low/critical accent `#e88c28` / `#ff5a52` and arc `rgb(232, 140, 40)` / `rgb(255, 90, 82)`; test 6 pins the gear placeholder's muted Light value and absent `gear-art`; test 7 measures real boxes (face/content/caption/value boxes, per-value line counts, Range rect text widths, content scroll metrics, dial-vs-content width and squareness, `fuel-value` inside the inset ring hole, glyph square, `QUANTUM NAVIGATION` caption text width <= content width). No assertion is tautological; the four mutation results in the notes are consistent with the assertion order and the cascade (the first failing check in test 2 is the Bold weight, test 1's is the distance size, test 3's is the decouple weight).

### Architecture

- Compliant. The production change is confined to `src/Application/Deck/View/deck.css` (View layer, presentation only, two rules totalling 16 lines): no Core, Infrastructure, Application logic, plugin, DOM/TypeScript, controller, server, config or dependency change, so the dependency direction and layer boundaries are untouched; the Core import gate is green. No `Task` class, UseCase or Service contract is involved.
- CSS matches the Task document and the Feature design rule for rule, placed right after the `button-face-value` base rule: `deck-button > button-face[data-state="traveling"] button-face-value:nth-of-type(2) { font-size: var(--value-secondary-size); line-height: 1.1; }` and the four-selector `off`/`idle`/`aligning`/`cooldown` state-word rule with `color: var(--button-accent)`, `font-size: var(--label-size)`, explicit `font-weight: var(--font-label-weight)`, `letter-spacing: 0.08em`, `line-height: 1.2`.
- DOM selectors cross-checked against the View code: `QuantumTravelPlugin` uses `interactive: false`, so the root is `<button-face>` inside `<deck-button>` and `setFaceValues` puts the two `button-face-value` elements as siblings in `button-face-content` (the whitespace text node is not an element and does not affect `nth-of-type`, nor is it a grid item), so the `:nth-of-type(2)` rule targets the distance line and the state-word rule targets the single state value; `DecoupleTogglePlugin`, `GearTogglePlugin` and `OperatorModePlugin` use the interactive `<button>` root, so the `button-face` selectors cannot leak onto them; `FuelPlugin` uses `<button-face>` with states `normal`/`low`/`critical`/`unavailable`, none of which match the four new state selectors.
- Cascade checked against the whole stylesheet: the state-word rule overrides the base `button-face-value` weight (300 -> 700 explicitly), size, colour, tracking and leading; the traveling distance keeps the inherited value colour `#e8eef5` and Light weight from the base rule; `unavailable` is unmatched by both new rules and keeps the shared `--button-value-color: var(--button-muted-color)` rule (lines 165-169) plus the base value style; decouple colour rules (lines 199-205) and the `coupled`/`decoupled`/`unavailable` accent rules are untouched; `fuel-value`, `fuel-end`, `fuel-arc`, `fuel-dial` and the Task 03 container-unit art sizing (lines 275-427) are untouched; no `TRAVELING` word, no content/display-key change (`quantumTravelDisplay.ts` and all plugins unchanged); fuel low still resolves through `--fuel-low-color: var(--state-caution-deep-color)` = `#e88c28`.
- Web application principles: CSS only, no browser framework, newest-baseline CSS, no comments in the touched files, DOM structure unchanged and layout kept in CSS; no legacy fallback added. No new production TypeScript module, so the default-export rule is not exercised; the new spec follows the existing functional-spec convention (no default export, as with every spec in `test/functional/`).
- Clean code: the spec derives every expected size from named token constants (`ROOT_FONT_SIZE_PX`, `VALUE_SIZE_*`, `SECONDARY_SIZE_*`, `LABEL_SIZE_*`), uses named colour/word/state constants, descriptive test names and failure messages that print the measured values, fail-fast errors in `readTileFit`/`expectFuelDialFits` when the face, content, caption, dial, arc thickness or fuel value is missing, and has no comments or dead code. The Implementation Notes match what the code does: files, byte sizes, test counts, probes and deviations (the third snapshot switching slot 3 to `operator-mode-quantum-navigation`, the unchanged caption clamp because `QUANTUM NAVIGATION` fits) were checked against the diff and my run.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests (AC 4.5 coverage) | `test/functional/deck-look-variants.spec.ts:700-717` (and test 2 at `:474`) | The fit test's second snapshot uses QDRIVE `off` (`OFF`, the shortest state word); the widest state words `ALIGNING`/`COOLDOWN` are style-checked in test 2 but never measured for fit, and test 2 asserts only `letterSpacingPx > 0` rather than the computed `0.08em` (0.7936 / 1.4688 px). `ALIGNING` measures 39.953 / 73.922 px against the 105.188 / 268.234 px content today (notes), so nothing overflows; but a later tracking or label-token regression on the state-word rule could grow past the content box without failing the fit test, since the `OFF` snapshot would still fit. | Switch the fit test's snapshot 2 QDRIVE phase from `off` to `aligning` (assert `ALIGNING`), or add an `aligning` snapshot; optionally assert `letterSpacingPx` within tolerance of `0.08 * fontSizePx` in test 2. |
| 2 | Minor | Tests (DRY) | `test/functional/deck-look-variants.spec.ts:125-135,198-220,265-271,273-316,318-323` | The spec adds another copy of `vminOf`/`clampPx` and the token constants (`ROOT_FONT_SIZE_PX`, value/secondary/label size vmin/min/max) already duplicated in `deck-look-tile.spec.ts`, `deck-look-offline.spec.ts`, `deck-look-layout.spec.ts` and `story-3-acceptance.spec.ts` (the Task 04 review recorded the label-size duplication as an open follow-up), and keeps the generic `readTileFit`/`ringColourOf`/`readPartStyle` readers local although `support/deckViewPage.ts` holds the other tile readers and Task 06's acceptance spec will likely need the same measurements. | Follow-up (not blocking): move the viewport/clamp token helpers and the generic tile-fit reader into `test/functional/support/` and import them in the look specs; the task allowed local readers, so no change is needed for this task. |
| 3 | Nit | Tests (function syntax) | `test/functional/deck-look-variants.spec.ts:276` | `const toBox = (element: Element): Box => {...}` is a multi-statement named helper declared with arrow syntax; `web-application-principles` asks for the `function` keyword for named functions and arrows only for single-statement callbacks. It mirrors the existing `toBox` helpers in `support/deckViewPage.ts` (`readPickerLayout`, `readOperatorTile`, `readFuelFit`, `readOfflineBanner`), so consistency is preserved. | Use a `function` declaration when the readers are consolidated (Finding 2); no change needed now. |

### Risks

- Finding 1: the widest QDRIVE state word (`ALIGNING`) has no automated fit assertion; likelihood low (probe shows it fits with ~65 px margin at 1080 x 490), impact cosmetic clipping/overflow if the state-word size or tracking grows later. Reduce by taking Finding 1.
- The `:nth-of-type(2)` rule depends on the two `button-face-value` elements staying siblings in the same content parent; a future QDRIVE DOM restructure would make the rule stop matching silently. The size assertion in test 1 catches it immediately (17.64 vs 13.6 px), so likelihood/impact are low.
- Physical-phone look of the new styles (13.6 px secondary distance, 9.92 px Bold cyan state words at 1080 x 490, centring with the 0.08em trailing tracking) remains a manual check; the specs pin computed styles and geometry, not the glass. Already covered by the open DeckLook manual-check follow-up in `.agent/MEMORY.md`.

### Recommended actions

1. (Minor) Cover `ALIGNING` (the widest state word) in the AC 4.5 fit test: use `phase: 'aligning'` in snapshot 2 or add an `aligning` snapshot; optionally assert `letterSpacingPx` against `0.08em` in test 2.
2. (Minor, follow-up) Consolidate the duplicated viewport/clamp token helpers and the generic tile-fit reader into `test/functional/support/` for reuse by the Task 06 acceptance spec.
3. (Nit) Use a `function` declaration for the `toBox` helper when the readers are moved.
4. Keep the recorded manual phone check for the state-word and secondary-distance look open. None of the above blocks the commit.

### Open questions

- None. No Gemini consultation was needed: the production change is two CSS rules verified against the task and the released design, the build and tests are green, and the findings are Minor/Nit with clear severity.
