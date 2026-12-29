# Task 25 — Quantum Travel display rules and formatting

## Dependencies

Task 23

## Size

S

## Progress

- [x] Done (2026-12-29)

## Goal

Implement the pure Quantum Travel display rules (phase to state word, ETA clock, game distance units) with unit tests covering every boundary.

## Files to create

- `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts`
- `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.ts`

Both sit inside `src/Application/Deck/View/Buttons/**`, the scope of `tsconfig.view-tests.json` (`DOM` lib + Node types), so `npm test` compiles and runs them; no DOM API is used at runtime by either file.

## Implementation instructions

### Module

- Imports: `type { QuantumTravelPhase, QuantumTravelState } from '../../../../../Core/Deck/VehicleGameState.js'` (types only).
- Constants: `QUANTUM_TRAVEL_NO_DATA_TEXT = '—'` (em dash U+2014); the state words `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`.
- Types:

```typescript
export type QuantumTravelDisplay =
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'state'; readonly state: Exclude<QuantumTravelPhase, 'traveling'>; readonly word: 'OFF' | 'IDLE' | 'ALIGNING' | 'COOLDOWN' }
  | { readonly kind: 'traveling'; readonly state: 'traveling'; readonly eta: string; readonly distance: string };
```

- `describeQuantumTravel(quantumTravel: QuantumTravelState | null | undefined): QuantumTravelDisplay` (default export):
  - `quantumTravel` null/undefined or `phase === null` -> `{ kind: 'unavailable' }`;
  - `phase === 'traveling'`: when both `etaSeconds` and `remainingDistanceM` are finite numbers -> `{ kind: 'traveling', state: 'traveling', eta: formatEta(etaSeconds), distance: formatDistance(remainingDistanceM) }`; otherwise `{ kind: 'unavailable' }`;
  - `off` / `idle` / `aligning` / `cooldown` -> `{ kind: 'state', state: phase, word: <uppercase word> }`.
- `formatEta(seconds: number): string` (reference `sc-field-catalog/src/format.rs` `duration`): `total = Math.ceil(Math.max(0, seconds))` (clamp before ceiling); `hours = floor(total / 3600)`, `minutes = floor((total % 3600) / 60)`, `secs = total % 60`; `hours > 0` -> `${hours}:${two(minutes)}:${two(secs)}` (minutes and seconds padded to two digits), otherwise `${minutes}:${two(secs)}`.
- `formatDistance(metres: number): string` (reference `format.rs` `distance`): clamp below zero to `0`; choose the unit on the unrounded value and format with JS `toFixed`: `>= 1e9` -> `Gm`, 2 decimals; `>= 1e6` -> `Mm`, 2 decimals; `>= 1e3` -> `km`, 1 decimal; otherwise `m`, 0 decimals; one space between number and unit.
- `quantumTravelDisplayKey(display: QuantumTravelDisplay): string`: `unavailable`, `state:<word>`, `traveling:<eta>|<distance>` - the formatted key the plugin compares to skip unchanged DOM writes.

### Tests (`node:test`, `node:assert/strict`)

- Phases: off -> `state/off/OFF`; idle -> `IDLE`; aligning -> `ALIGNING`; cooldown -> `COOLDOWN`.
- Traveling with both values: `describeQuantumTravel({ phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 })` -> `{ kind: 'traveling', state: 'traveling', eta: '0:42', distance: '8.39 Gm' }`.
- `formatEta`: `0` -> `0:00`; `42.2` -> `0:43`; `59.01` -> `1:00`; `3599.1` -> `1:00:00`; `3725` -> `1:02:05`; `36000` -> `10:00:00`; `-5` -> `0:00`; `42.1` and `42.2` both give `0:43` and the same display key.
- `formatDistance`: `0` -> `0 m`; `-12` -> `0 m`; `998.5` -> `999 m`; `999.6` -> `1000 m`; `1000` -> `1.0 km`; `1250` -> `1.3 km`; `999_960` -> `1000.0 km`; `999_999` -> `1000.0 km`; `1_000_000` -> `1.00 Mm`; `23_500_000` -> `23.50 Mm`; `999_999_999` -> `1000.00 Mm`; `1e9` -> `1.00 Gm`; `2.5e9` -> `2.50 Gm`; `8_390_000_000` -> `8.39 Gm`; `1e12` -> `1000.00 Gm`.
- Unavailable: `null`, `undefined`, `{ phase: null, etaSeconds: null, remainingDistanceM: null }`, `{ phase: 'traveling', etaSeconds: null, remainingDistanceM: 1000 }`, `{ phase: 'traveling', etaSeconds: 10, remainingDistanceM: null }`, a traveling value with `NaN` / `Infinity` -> `{ kind: 'unavailable' }`.
- `quantumTravelDisplayKey`: equal for 42.1 and 42.2 at the same distance; different when the distance or the state word changes; `unavailable` key.
- The words are exactly `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`; the no-data text is the em dash U+2014 (`'—'.codePointAt(0) === 0x2014`).
- The unit symbol is `Gm`/`Mm`/`km`/`m` (SI casing of the game's HUD and of CIG's StarDeck formatter); the story example `8.39 GM` is treated as an uppercase typo - name the test with the game units so nobody changes them back.

## Constraints

- Pure TypeScript with type-only imports; no DOM, no Node imports at runtime; no comments.
- No DOM, plugin, CSS or CSS-file change in this task.

## Verification

- `npm run typecheck` green (view-tests config compiles the new files).
- `npm test` green, `quantumTravelDisplay.test.js` runs from `build/`.
- Mutation checks: rounding down instead of `Math.ceil` fails the ETA boundary tests; choosing the unit after rounding fails `999.6 -> 1000 m` and `999_999 -> 1000.0 km`.

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed).

- `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts` (new): type-only import of `QuantumTravelPhase`/`QuantumTravelState` from `Core/Deck/VehicleGameState.js`; exports `QUANTUM_TRAVEL_NO_DATA_TEXT = '—'` (needed by Task 26's `unavailable` value line), the `QuantumTravelDisplay` union (`state` is `Exclude<QuantumTravelPhase, 'traveling'>`, `word` is the private `'OFF' | 'IDLE' | 'ALIGNING' | 'COOLDOWN'`), default `describeQuantumTravel` and named `formatEta`, `formatDistance`, `quantumTravelDisplayKey`.
  - `describeQuantumTravel`: null/undefined drive or `phase === null` -> the frozen `{ kind: 'unavailable' }`; `traveling` with both values present and finite -> `{ kind: 'traveling', state: 'traveling', eta: formatEta(etaSeconds), distance: formatDistance(remainingDistanceM) }`, otherwise `unavailable`; `off`/`idle`/`aligning`/`cooldown` -> `{ kind: 'state', state: phase, word }` through the `STATE_WORDS` record (exhaustive `Record` over the four phases, so the words are the only place they are defined). `Number.isFinite` runs after the explicit `null` checks because it does not narrow `number | null`.
  - `formatEta`: `Math.ceil(Math.max(0, seconds))` (clamp before ceiling); `hours = floor(total / 3600)`, `minutes = floor((total % 3600) / 60)`, `secs = total % 60`; from one hour `${hours}:${mm}:${ss}`, else `${minutes}:${ss}` with both trailing fields padded via `String(value).padStart(2, '0')`.
  - `formatDistance`: clamp below zero to `0`; unit chosen on the unrounded clamped value (`>= 1e9` -> Gm, `>= 1e6` -> Mm, `>= 1e3` -> km, else m) formatted with JS `toFixed` (2 / 2 / 1 / 0 decimals), one space before the unit.
  - `quantumTravelDisplayKey`: exhaustive switch -> `unavailable`, `state:<word>`, `traveling:<eta>|<distance>`.
  - No comments, no DOM or Node import at runtime (only the type-only Core import).
- `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.ts` (new): 11 `node:test` tests:
  - the four non-traveling phases -> `{ kind: 'state', state, word }` with the words `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`;
  - the no-data text is `'—'` and `codePointAt(0) === 0x2014`;
  - traveling `{ phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }` -> `{ kind: 'traveling', state: 'traveling', eta: '0:42', distance: '8.39 Gm' }`, plus an hour/megametre combination (`3725`, `23_500_000` -> `1:02:05`, `23.50 Mm`);
  - `formatEta` tables: `0 -> 0:00`, `42.2 -> 0:43`, `-5 -> 0:00`; `59.01 -> 1:00`, `3599.1 -> 1:00:00`, `3725 -> 1:02:05`, `36000 -> 10:00:00`; `42.1` and `42.2` both `0:43` and the same display key;
  - `formatDistance` table titled "uses the game units m, km, Mm and Gm and picks the unit on the unrounded value" with all 15 boundary values of the task (`0`, `-12`, `998.5`, `999.6`, `1000`, `1250`, `999_960`, `999_999`, `1_000_000`, `23_500_000`, `999_999_999`, `1e9`, `2.5e9`, `8_390_000_000`, `1e12`);
  - nine `unavailable` cases: `null`, `undefined`, `{ phase: null, ... }`, traveling with a `null` eta or distance, traveling with `NaN` (eta, distance), `+Infinity` eta and `-Infinity` distance;
  - exact keys (`unavailable`, `state:IDLE`, `traveling:0:42|8.39 Gm`) and key inequality for a changed state word (`off` vs `cooldown`) and a changed formatted distance (`8_390_000_000` vs `8_400_000_000`).

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + five tsconfigs; `tsconfig.view-tests.json` and `tsconfig.browser.json` compile the new module, the test compiles under `tsconfig.view-tests.json`).
- `npm test` -> exit 0; 306 tests, 306 pass, 0 fail (295 before + 11 new); `build/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.js` runs 11/11 when invoked directly.
- `npm run build` -> exit 0; `dist/site` unchanged (`deck.js` 15016 B, `deck.css` 4447 B, `index.html` 570 B) because nothing imports the module until Task 26.
- Mutation checks (applied, compiled with `tsc -p tsconfig.view-tests.json`, run on the new test file, restored; the restored tree re-ran `npm run typecheck` exit 0 and `npm test` 306/306):
  1. `Math.floor` instead of `Math.ceil` in `formatEta` -> tests 5, 6 and 7 fail (`0:42` instead of `0:43`, `0:59` instead of `1:00`).
  2. Unit chosen on the rounded kilometre value (`const kilometres = Number((clamped / 1000).toFixed(1))`, thresholds on `kilometres` against `1e6`/`1e3`/`1`) -> test 8 fails; the loop reports the first mismatch (`998.5 -> '1.0 km'` instead of `'999 m'`), and the same mutation yields `'1.0 km'` for `999.6` (instead of `1000 m`) and `'1.00 Mm'` for `999_999` (instead of `1000.0 km`).
- No comments in the new files; default export on `describeQuantumTravel`; no `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `50981f1` — new `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts` and `quantumTravelDisplay.test.ts`; doc updates `.agent/MEMORY.md`, `Feature-MobileDeck.md` (Task 25 checkbox in the Story 5 breakdown), `Task-25-QuantumTravelDisplay.md` (Progress line and Implementation Notes)
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + the five tsconfigs; the module compiles under `tsconfig.browser.json` and `tsconfig.view-tests.json`, the test under `tsconfig.view-tests.json`)
  - `npm test` -> exit 0, 306 tests / 306 pass / 0 fail; `node --test build/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.js` -> 11/11
  - `npm run build` -> exit 0; `dist/site` unchanged (`deck.js` 15016 B, `deck.css` 4447 B, `index.html` 570 B) because nothing imports the module until Task 26
  - `npm run build:harness` -> exit 0 (`deck-view-harness.js` 17.5 KiB, `live-state-harness.js` 8.6 KiB)
  - `npm run test:functional` -> exit 0, 113 passed / 3 skipped (23.7 s)
  - Own mutation checks on the compiled module (`build/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.js`, compiled artifact only, source untouched, restored afterwards and 11/11 after restore): `Math.floor` instead of `Math.ceil` -> tests 5-7 fail; unit chosen on the rounded kilometre value -> test 8 fails; distance clamp removed -> test 8 fails; `COOLDOWN` word changed to `COOLING` -> test 1 fails; key ignores the distance -> tests 10-11 fail
  - Byte-level check: `QUANTUM_TRAVEL_NO_DATA_TEXT` is U+2014 in the source and in the compiled output; no `//` or `/*` in either file; the compiled module has no runtime import (the type-only Core import is erased)
  - Gemini: not consulted (no open architecture question and no unclear severity; the implementation follows the released Story 5 design)

### Architecture
- Compliant. The module is a pure display-rules file in the view sub-layer (`Application/Deck/View/Buttons/QuantumTravel/`, next to where Task 26's `QuantumTravelPlugin` goes, per "keep files together"), with a single type-only inward dependency `import type { QuantumTravelPhase, QuantumTravelState } from '../../../../../Core/Deck/VehicleGameState.js'`. The compiled output carries no import at all, so no DOM, Node or Infrastructure dependency exists at runtime; the layer rules hold and no interface, port or composition-root change was needed.
- Default export `describeQuantumTravel` (the module's main element, as the task requires) with the task-specified named exports `QUANTUM_TRAVEL_NO_DATA_TEXT`, `QuantumTravelDisplay`, `formatEta`, `formatDistance`, `quantumTravelDisplayKey`; the test file has no default export, matching the existing view tests (`ButtonPluginRegistry.test.ts`). Both files sit inside the `tsconfig.view-tests.json` include, so `npm test` runs them.
- No Task classes, use cases or services are involved; `STATE_WORDS` is an exhaustive `Record<StatePhase, StateWord>` and `quantumTravelDisplayKey` an exhaustive switch over the union (a missing case would fail the declared `string` return type under `strict`), so the four words and three key shapes each have one authoritative place. No comments, no magic numbers (all thresholds and unit factors are named constants), single-argument pure functions, no duplication, no dead code.
- The only deviation from the task's type snippet is the two private aliases `StateWord` and `StatePhase` (structurally identical to the inline literals), which the Implementation Notes record.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.ts:11-30` | Every non-traveling phase is tested only through `stateWithPhase`, which sets `etaSeconds: null, remainingDistanceM: null`. `TelemetryFrameMapper` maps `eta_seconds` and `remaining_distance_m` whenever they are present on the frame regardless of phase, so a real frame can carry values with `phase: 'idle' | 'aligning' | 'cooldown'`. The code correctly ignores them (the word wins), but no test pins that, so a reordering of the checks could change the display silently. | Add one case with a non-traveling phase carrying non-null eta and distance and assert `{ kind: 'state', state, word }`. Can ride along with Task 26. |
| 2 | Nit | Correctness / API surface | `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts:60,75` | `formatEta` and `formatDistance` are exported (per the design) and return `"NaN:NaN"`, `"Infinity:NaN:NaN"` or `"NaN m"` when called directly with non-finite input; finiteness is enforced only inside `describeQuantumTravel`/`describeTraveling`. Task 26 consumes only `describeQuantumTravel` and `quantumTravelDisplayKey`, so there is no runtime risk today. | Optional: keep the two formatters module-internal or reject non-finite input at their entry so a later direct caller cannot format `NaN`. |
| 3 | Nit | Code quality | `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts:21,39,52` | Only the shared `UNAVAILABLE_DISPLAY` is frozen; the `state` and `traveling` results are plain objects whose immutability rests on the `readonly` types alone. | Optional: freeze all three result shapes (or none) for one consistent immutability story. |

### Risks
- Low: the module is unimported in production until Task 26 (`dist/site` is byte-identical in size), so nothing in this change can affect the served page yet; the risk lands entirely with Task 26's wiring.
- Low: the unit symbol is `Gm` while the story example writes `8.39 GM`. This is a recorded product decision (follow-up Nit); the unit strings live only in `formatDistance` and are pinned by the renamed test 8.

### Recommended actions
- None required before commit; release for commit as is.
- Optional, can be folded into Task 26: add the non-traveling-phase-with-residual-values case (Finding 1); the two Nits can be left as recorded follow-ups.

### Open questions
- None.
