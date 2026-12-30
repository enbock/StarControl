# Task 05 — Display variants: QDRIVE, decouple, gear, operator, fuel and the muted em dash

## Dependencies

Task 04

## Size

M

## Progress

- [ ] Not started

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
