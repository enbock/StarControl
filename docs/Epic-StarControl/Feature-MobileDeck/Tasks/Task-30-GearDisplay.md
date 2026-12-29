# Task 30 — Gear display rules

## Dependencies

Task 28

## Size

S

## Progress

- [x] Done (2026-12-29)

## Goal

Implement the pure Gear display rules (gear deployment state to state word, DOM-skip key and accessible name) with unit tests covering every state and the no-data case.

## Files to create

- `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts`
- `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.test.ts`

Both sit inside `src/Application/Deck/View/Buttons/**`, the scope of `tsconfig.view-tests.json` (DOM lib + Node types), so `npm test` compiles and runs them; neither file uses a DOM API at runtime.

## Implementation instructions

### Module (`gearDisplay.ts`)

- Type-only import: `import type { GearDeployment } from '../../../../../Core/Deck/VehicleGameState.js';`
- Exports:
  - `export const GEAR_NO_DATA_TEXT = '—';` (em dash U+2014)
  - `export type GearDisplay = { readonly kind: 'unavailable'; readonly word: 'NO DATA' } | { readonly kind: 'state'; readonly state: GearDeployment; readonly word: StateWord };` with `type StateWord = 'RETRACTED' | 'DEPLOYING' | 'DEPLOYED' | 'RETRACTING';`
  - default `describeGear(gear: GearDeployment | null | undefined): GearDisplay`
  - `gearDisplayKey(display: GearDisplay): string`
  - `gearAccessibleName(caption: string, display: GearDisplay): string`
- `const STATE_WORDS: Readonly<Record<GearDeployment, StateWord>> = { retracted: 'RETRACTED', deploying: 'DEPLOYING', deployed: 'DEPLOYED', retracting: 'RETRACTING' };`
- `const UNAVAILABLE_DISPLAY: GearDisplay = Object.freeze({ kind: 'unavailable', word: 'NO DATA' });`
- `describeGear`: `gear === null || gear === undefined` -> `UNAVAILABLE_DISPLAY`; otherwise the frozen `{ kind: 'state', state: gear, word: STATE_WORDS[gear] }`.
- `gearDisplayKey`: `unavailable` or `state:<state>` (the key the plugin compares to skip unchanged DOM writes).
- `gearAccessibleName(caption, display)`: `${caption} ${display.word}` - `GEAR RETRACTED`, `GEAR DEPLOYING`, `GEAR DEPLOYED`, `GEAR RETRACTING`, `GEAR NO DATA`.
- The module keeps its own em-dash constant (like `quantumTravelDisplay.ts`); no shared constant is extracted until a third button needs it.

### Tests (`gearDisplay.test.ts`, `node:test` + `node:assert/strict`)

- The four states: `describeGear(state)` -> `{ kind: 'state', state, word }` with the word table above; `gearDisplayKey` -> `state:<state>`; `gearAccessibleName('GEAR', display)` -> `GEAR <WORD>` (one test per state or a table test naming all four).
- No data: `null` and `undefined` -> `{ kind: 'unavailable', word: 'NO DATA' }`; key `unavailable`; `gearAccessibleName('GEAR', display)` -> `GEAR NO DATA`.
- Every display is frozen (the unavailable object and all four state objects).
- `GEAR_NO_DATA_TEXT` is the em dash U+2014 (`'—'.codePointAt(0) === 0x2014`).
- `gearAccessibleName` joins with a single space and keeps a multi-word caption (`'LANDING GEAR'` + deployed -> `'LANDING GEAR DEPLOYED'`).
- The module's test title names the words `RETRACTED`, `DEPLOYING`, `DEPLOYED`, `RETRACTING` and `NO DATA`.

## Constraints

- Pure TypeScript with a type-only Core import; no DOM, no Node runtime imports, no comments.
- No DOM, CSS, plugin, registry or snapshot change in this task.
- Do not import or edit `quantumTravelDisplay.ts`.

## Verification

- `npm run typecheck` green (the view-tests config compiles the new files).
- `npm test` green; `build/Application/Deck/View/Buttons/GearToggle/gearDisplay.test.js` runs.
- Mutation checks: dropping `Object.freeze` on the state displays fails the frozen test; mapping `retracting` to `DEPLOYED` fails the word test; making `gearDisplayKey` return a constant fails the key test.

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed). Only the two new files exist; no other file, CSS, plugin, registry, snapshot, Core or server change.

### Files

- `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts` (new) - type-only `GearDeployment` import from `Core/Deck/VehicleGameState.js`; exports `GEAR_NO_DATA_TEXT` (em dash U+2014), the `GearDisplay` union (unexported `StateWord`), default `describeGear`, `gearDisplayKey` and `gearAccessibleName`; `STATE_WORDS: Readonly<Record<GearDeployment, StateWord>>`, frozen `UNAVAILABLE_DISPLAY` singleton returned for `null`/`undefined`, frozen state display per call, exhaustive `switch` in `gearDisplayKey` (`unavailable` / `state:<state>`), accessible name `${caption} ${display.word}`. Own em-dash constant; `quantumTravelDisplay.ts` neither imported nor edited.
- `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.test.ts` (new) - 7 `node:test` + `node:assert/strict` tests; titles name `RETRACTED, DEPLOYING, DEPLOYED or RETRACTING` and `NO DATA`. Table-driven per state (display shape, key, accessible name `GEAR <WORD>`), `null` and `undefined` -> `{ kind: 'unavailable', word: 'NO DATA' }` with key `unavailable` and `GEAR NO DATA`, frozen check for the unavailable object and all four state objects, em dash `codePointAt(0) === 0x2014`, single space join and multi-word caption `LANDING GEAR DEPLOYED`.

### Deviations

None. No Gemini consultation was needed: the module follows the released Story 6 design without an open question.

### Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs; `tsconfig.view-tests.json` compiles the two new files).
- `npm test` 331/331 (324 + 7 new); `node --test build/Application/Deck/View/Buttons/GearToggle/gearDisplay.test.js` runs 7/7.
- `npm run build` and `npm run build:harness` green; `dist/site/deck.js` 17277 B and `deck.css` 4447 B unchanged (the module is unimported until Task 31).
- `npm run test:functional` 141 passed / 4 skipped (33.7 s), unchanged.
- Mutation checks, all three confirmed and reverted:
  1. `return display;` instead of `Object.freeze(display)` -> `every gear display is frozen` fails.
  2. `retracting: 'DEPLOYED'` -> the state word test fails (`actual word: 'DEPLOYED'`, expected `'RETRACTING'`) and the accessible-name test fails (`GEAR DEPLOYED` vs `GEAR RETRACTING`).
  3. `gearDisplayKey` returning the constant `'state'` -> `gearDisplayKey names the unavailable display and each state as state:<state>` fails (`actual 'state'`, expected `'state:retracted'`).
  The final typecheck/test/build/functional runs were made on the restored module.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: working tree against `9cac252` - new `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts` and `gearDisplay.test.ts`; doc changes in this Task document, the Feature task checkbox and `.agent/MEMORY.md`; no other file touched.
- Verification (re-run by the Reviewer, 2026-12-29):
  - `npm run typecheck` - exit 0 (Core import gate + 5 tsconfigs, including `tsconfig.browser.json` and `tsconfig.view-tests.json`).
  - `npm test` - exit 0, 331/331 pass.
  - `node --test build/Application/Deck/View/Buttons/GearToggle/gearDisplay.test.js` - 7/7 pass.
  - `npm run build` - exit 0; `dist/site/deck.js` 17277 B, `dist/site/deck.css` 4447 B (both unchanged, the module is unimported until Task 31).
  - `npm run build:harness` - exit 0.
  - `npm run test:functional` - exit 0, 141 passed / 4 skipped (33.4 s).
  - `npm audit --omit=dev` - 0 vulnerabilities.
  - Mutation checks not re-run: the Reviewer does not edit production code; the tests were verified by inspection to pin the words, keys, frozen flag and em dash against literals independent of the module's tables and constants.

### Architecture
- Compliant. The module is a pure `Application/Deck/View` helper with a type-only import from `Core/Deck/VehicleGameState.js`; dependency direction is inward only, no DOM or Node imports at runtime, no `Infrastructure` or `Application` dependency in `Core`. File placement and DDD naming match the design (`View/Buttons/GearToggle/gearDisplay.ts`, test colocated), inside the `tsconfig.view-tests.json` glob, and it compiles under the browser config too. Export surface matches the Story 6 Technical Design exactly (`GEAR_NO_DATA_TEXT`, `GearDisplay`, default `describeGear`, `gearDisplayKey`, `gearAccessibleName`); no Task classes involved. No comments, no magic values beyond named constants, default export present (tests follow the existing `node:test` files without one).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| - | - | - | - | No findings. | - |

### Risks
- Low: the module is not imported until Task 31, so it is only exercised by its unit tests today. This is the planned order; Task 31 covers it through the plugin and harness specs.
- Low: each `describeGear(state)` call allocates a small frozen object (20 Hz snapshots); negligible and the same pattern as `quantumTravelDisplay.ts`.

### Recommended actions
- None needed. Release for commit.

### Open questions
- None. No Gemini consultation was needed: the code follows the released Story 6 design with no open architecture question and no unclear severity.
