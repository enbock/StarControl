# Task 36 — Shared no-data placeholder and Decouple display rules

## Dependencies

Task 35

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Extract the em-dash placeholder into one shared constant (`NO_DATA_TEXT` in `ButtonFace.ts`, the rule of three is met with the third display module) and implement the pure Decouple display rules (coupled/decoupled state words, DOM-skip key, accessible name, no-data case) with unit tests.

## Files to create / change

- `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts` (add `NO_DATA_TEXT`)
- `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts` (alias re-export)
- `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts` (alias re-export)
- `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.ts` (new)
- `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.test.ts` (new)

## Implementation instructions

### Shared placeholder (`ButtonFace.ts`)

- Export `NO_DATA_TEXT = '—'` (em dash U+2014) next to `FACE_TEXT_SEPARATOR`.
- The module keeps no top-level DOM access: only the existing functions reference `document`, so the pure display modules can import the constant under `node --test` without a browser environment.
- `quantumTravelDisplay.ts`: `import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';` and `export const QUANTUM_TRAVEL_NO_DATA_TEXT = NO_DATA_TEXT;` (the literal `'—'` is removed; the export name stays, so `QuantumTravelPlugin` and its test are untouched).
- `gearDisplay.ts`: same pattern, `export const GEAR_NO_DATA_TEXT = NO_DATA_TEXT;`.

### `DecoupleToggle/decoupleDisplay.ts`

- Imports only `NO_DATA_TEXT` from `../ButtonFace/ButtonFace.js` (no Core import; the value is a plain boolean or null).
- Exports:
  - `export const DECOUPLE_NO_DATA_TEXT = NO_DATA_TEXT;`
  - `export type DecoupleState = 'coupled' | 'decoupled';`
  - `export type DecoupleDisplay = { readonly kind: 'unavailable'; readonly word: 'NO DATA' } | { readonly kind: 'state'; readonly state: DecoupleState; readonly word: 'COUPLED' | 'DECOUPLED' };`
  - default `describeDecouple(ifcsCoupled: boolean | null | undefined): DecoupleDisplay`
  - `decoupleDisplayKey(display: DecoupleDisplay): string`
  - `decoupleAccessibleName(caption: string, display: DecoupleDisplay): string`
- `const UNAVAILABLE_DISPLAY: DecoupleDisplay = Object.freeze({ kind: 'unavailable', word: 'NO DATA' });`
- `describeDecouple`: `ifcsCoupled === null || ifcsCoupled === undefined` -> `UNAVAILABLE_DISPLAY`; `ifcsCoupled ? { kind: 'state', state: 'coupled', word: 'COUPLED' } : { kind: 'state', state: 'decoupled', word: 'DECOUPLED' }`, frozen.
- `decoupleDisplayKey`: `unavailable` or `state:<state>`.
- `decoupleAccessibleName(caption, display)`: `${caption} ${display.word}`.

### Tests (`decoupleDisplay.test.ts`, `node:test` + `node:assert/strict`)

- `true` -> `{ kind: 'state', state: 'coupled', word: 'COUPLED' }`, key `state:coupled`, `decoupleAccessibleName('DECOUPLE', display)` = `DECOUPLE COUPLED`.
- `false` -> `{ kind: 'state', state: 'decoupled', word: 'DECOUPLED' }`, key `state:decoupled`, `DECOUPLE DECOUPLED`.
- `null` and `undefined` -> `{ kind: 'unavailable', word: 'NO DATA' }`, key `unavailable`, `DECOUPLE NO DATA`.
- Every display object is frozen (the unavailable singleton and the two state displays).
- `DECOUPLE_NO_DATA_TEXT` is the em dash U+2014 (`'—'.codePointAt(0) === 0x2014`) and equals the shared `NO_DATA_TEXT`.
- `decoupleAccessibleName` joins with one space and keeps a multi-word caption (`'FLIGHT MODE'` + decoupled -> `'FLIGHT MODE DECOUPLED'`).
- Importing the module in the Node test run touches no DOM (no fake `document` needed).
- Test titles name the words `COUPLED`, `DECOUPLED` and `NO DATA`.

## Constraints

- Pure TypeScript; no DOM API at runtime, no Node runtime imports, no comments.
- No CSS, plugin, registry or snapshot change in this task (Task 39); no new CIG asset.
- Do not edit `quantumTravelDisplay.test.ts` or `gearDisplay.test.ts`: their existing imports and assertions must stay green unchanged.

## Verification

- `npm run typecheck` green; `npm test` green with the new `decoupleDisplay.test.js` and the existing display tests (332 + new).
- Mutation checks: dropping the explicit null/undefined check (truthiness maps `null` to `decoupled`) fails the no-data tests; removing `Object.freeze` fails the frozen test; returning a constant key fails the key test; changing `NO_DATA_TEXT` to `'-'` fails the alias and em-dash assertions.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no Gemini consultation needed (the module follows the released Story 7 design without an open question). Only the five files of this task changed.

### Files

- `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts`: adds `export const NO_DATA_TEXT = '—';` next to `FACE_TEXT_SEPARATOR`. `document` is still referenced only inside the three functions, so the display tests import the constant in Node without a DOM.
- `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts`: `import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';` and `export const QUANTUM_TRAVEL_NO_DATA_TEXT = NO_DATA_TEXT;` (the literal is gone; `quantumTravelDisplay.test.ts` and `QuantumTravelPlugin.ts` untouched and green).
- `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts`: same pattern, `export const GEAR_NO_DATA_TEXT = NO_DATA_TEXT;` (`gearDisplay.test.ts` and `GearTogglePlugin.ts` untouched and green).
- `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.ts` (new): imports only `NO_DATA_TEXT` from `../ButtonFace/ButtonFace.js`; exports `DECOUPLE_NO_DATA_TEXT = NO_DATA_TEXT`, `DecoupleState` (`'coupled' | 'decoupled'`), the `DecoupleDisplay` union (inline `'COUPLED' | 'DECOUPLED'` as designed), default `describeDecouple(ifcsCoupled: boolean | null | undefined)`, `decoupleDisplayKey` (`unavailable` / `state:<state>`) and `decoupleAccessibleName` (`${caption} ${display.word}`); frozen `UNAVAILABLE_DISPLAY` singleton for `null` and `undefined`, `Object.freeze` on the state display; no Core import.
- `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.test.ts` (new): 7 `node:test` + `node:assert/strict` tests; titles name `COUPLED`, `DECOUPLED` and `NO DATA`:
  1. `true` -> `{ kind: 'state', state: 'coupled', word: 'COUPLED' }`, key `state:coupled`, `DECOUPLE COUPLED`;
  2. `false` -> `{ kind: 'state', state: 'decoupled', word: 'DECOUPLED' }`, key `state:decoupled`, `DECOUPLE DECOUPLED`;
  3. `null` and `undefined` -> `{ kind: 'unavailable', word: 'NO DATA' }`, key `unavailable`, `DECOUPLE NO DATA`;
  4. the `NO DATA` display is frozen and is the same singleton for `null` and `undefined`, both state displays are frozen;
  5. `DECOUPLE_NO_DATA_TEXT === NO_DATA_TEXT`, equals `'—'` and `codePointAt(0) === 0x2014`;
  6. `decoupleAccessibleName('FLIGHT MODE', describeDecouple(false))` -> `FLIGHT MODE DECOUPLED`;
  7. the module describes a state in Node with no `document` property on `globalThis`.

### Deviations

- None. `decoupleDisplayKey` returns `unavailable` or `state:<state>` (state, not word) as designed.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; `tsconfig.view-tests.json` compiles `DecoupleToggle/*.ts` through its `View/Buttons/**` glob).
- `npm test` -> exit 0; 339/339 (332 + 7 new; `build/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.test.js` 7/7, `gearDisplay` 7/7 and `quantumTravelDisplay` 14/14 unchanged).
- `npm run build` -> exit 0 (`dist/site/deck.js` 18424 B — 18412 B at HEAD, +12 B from the hoisted `NO_DATA_TEXT` binding in `ButtonFace.ts`; `dist/site/deck.css` 6478 B unchanged; `deck.js` holds the em dash, no `NO_DATA`/`decoupleDisplay` symbol - the display module is unimported until Task 39); `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 20783 B, 20771 B at HEAD).
- `npm run test:functional` -> exit 0; 178 passed / 5 skipped (50.1 s), unchanged (the QDRIVE and GEAR tiles still render `—`).
- Mutation checks (one at a time, rebuilt view tests, targeted run, restored):
  1. explicit `null`/`undefined` check dropped (truthiness) -> `decoupleDisplay.test.js` 5/7: the `NO DATA` description test and the frozen-singleton test fail (`null` returns a fresh `{ kind: 'state', state: 'decoupled', word: 'DECOUPLED' }`);
  2. `Object.freeze` removed from the state display -> 6/7: the frozen-singleton test fails;
  3. `decoupleDisplayKey` state branch returning the constant `'state'` -> 5/7: the `COUPLED` and `DECOUPLED` tests fail (`'state'` vs `'state:coupled'` / `'state:decoupled'`);
  4. `NO_DATA_TEXT = '-'` -> `tsc -p tsconfig.view-tests.json` fails on `codePointAt` in all three display test files (the constant's literal type no longer matches `'—'`) and the three em-dash tests fail (41 passed / 3 failed: `decoupleDisplay` test 5, `gearDisplay` and `quantumTravelDisplay` no-data-text tests).
- The final typecheck/test/build/functional runs above were made on the restored working tree. No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `HEAD` (`3cbdb35`) — `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts`, `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts`, `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts` (modified), `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.ts`, `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.test.ts` (new); plus the working-tree bookkeeping edits in `.agent/MEMORY.md`, `Feature-MobileDeck.md` (Task 36 checkbox) and this Task document.
- Verification (2026-12-30, Node v24.15.0, TypeScript 7.1.2, repository untouched):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; `tsconfig.view-tests.json` compiles the new module and test).
  - `npm test` -> exit 0, 339/339 pass; targeted run of `build/.../DecoupleToggle/decoupleDisplay.test.js` (7/7), `GearToggle/gearDisplay.test.js` (7/7) and `QuantumTravel/quantumTravelDisplay.test.js` (14/14) all green, the two existing display tests unchanged.
  - `npm run build` -> exit 0; `dist/site/deck.js` 18424 B, `dist/site/deck.css` 6478 B; `dist/site/deck.js` holds the em dash (2 occurrences) and no `decoupleDisplay`/`NO_DATA`/`COUPLED`/`DECOUPLED` symbol. Baseline rebuilt from `git archive HEAD` in a temp directory: `deck.js` 18412 B, so the bundle grew 12 B (the shared `NO_DATA_TEXT` binding hoisted into `ButtonFace.ts` and referenced by the two bundled display modules).
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 20783 B (Task 35: 20771 B, same +12 B).
  - `npm run test:functional` -> exit 0, 178 passed / 5 skipped (44.1 s), unchanged.
  - `npm audit` -> 0 vulnerabilities; no dependency change.
  - Mutation checks re-run independently on a temporary copy of the compiled `build/Application/Deck/View/Buttons` tree (repository source and tests untouched): null/undefined check dropped -> the NO DATA description and frozen-singleton tests fail; `Object.freeze` on the state display removed -> the frozen test fails; constant key `'state'` -> the COUPLED/DECOUPLED key assertions fail (`'state'` vs `'state:decoupled'`); `NO_DATA_TEXT = '-'` -> the em-dash assertions fail in all three display test files. All four match the developer's report.

### Architecture
Compliant. The change stays entirely inside `Application/Deck/View/Buttons/**` (three sibling display modules plus the shared `ButtonFace.ts`); no Core or Infrastructure change, no dependency-direction change, no interface (pure value/logic module without external collaborators), no Task classes, no composition-root or registry wiring (Task 39). Placement follows the per-responsibility folder convention (`DecoupleToggle/` holds the display rules, the test is colocated). `decoupleDisplay.ts` has a default export (`describeDecouple`), no comments, imports only `NO_DATA_TEXT`, and has no runtime DOM or Node import; the Node test runs without a `document` global.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation | `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-36-DecoupleDisplay.md` (Implementation Notes, Verification evidence) and `.agent/MEMORY.md` line 29 | The notes call `dist/site/deck.js` 18424 B "unchanged". Rebuilt from `HEAD` (`3cbdb35`) the bundle is 18412 B, so it grew by 12 B (shared `NO_DATA_TEXT` binding in `ButtonFace.ts`, referenced by the QDRIVE and GEAR display modules); only `deck.css` (6478 B) is unchanged. | Correct the wording when committing: `deck.js` 18412 -> 18424 B (+12 B, expected from the constant extraction), harness bundle 20771 -> 20783 B, `deck.css` unchanged. No code change needed. |
| 2 | Nit | Tests | `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.test.ts:55-58` | The seventh test asserts the runner precondition (`Object.hasOwn(globalThis, 'document') === false`) and repeats test 1's `describeDecouple(true)` check; the import itself already proves there is no top-level DOM access, so the test proves little on its own (it would only fail under a non-isolated runner that leaves a `document` global behind; `ButtonFace.test.ts` restores its fake `document`, so the default per-file isolation keeps it deterministic). | When the file is next touched, fold it into a DOM-free module check (or drop it); the task instruction asked for the case, so it is not a deviation. |
| 3 | Nit | Architecture / maintainability | `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.ts:1`, `GearToggle/gearDisplay.ts:2`, `QuantumTravel/quantumTravelDisplay.ts:2` | The three pure display modules now type-depend on the DOM-typed `ButtonFace.ts`. Runtime purity holds today and is pinned by the Node tests, but a future top-level DOM reference in `ButtonFace.ts` would break the Node display tests. This matches the released Story 7 design (Gemini confirmed `NO_DATA_TEXT` in `ButtonFace.ts`). | Optional: if `ButtonFace.ts` ever gains top-level DOM work, move `NO_DATA_TEXT` (and the other face text constants) into a DOM-free view text module. Deferred. |
| 4 | Nit | Process / docs | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` line 994 (working tree) | The Task Breakdown checkbox for Task 36 is `[x]` in the working tree, before review and commit; earlier stories (`Task 34`/`Task 35`) flipped the box in the commit after review. | Project Owner decides whether to keep `[x]` on commit or revert to `[ ]` until then. Not a code issue. |
| 5 | Nit | DRY / design | `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts`, `DecoupleToggle/decoupleDisplay.ts` | The two modules are now the same four-part shape (frozen `NO DATA` singleton, frozen state display, exhaustive `unavailable` / `state:<state>` key, `${caption} ${word}` accessible name); two instances, so the rule of three is not yet met. | Consider extracting a shared state-word display factory when Story 8's operator-mode buttons add the third instance. Deferred. |

### Risks
- Stale size note (Minor 1): a later task comparing bundle sizes against this document would see a 12 B delta without explanation; low impact, removed by the wording fix.
- Test 7 environment assertion (Nit 2): could fail only under a non-isolated Node test run that leaves a global `document`; the default `node --test` process-per-file isolation and `ButtonFace.test.ts`'s cleanup keep it repeatable.
- No functional, security or performance risk found: the module is total over `boolean | null | undefined`, throws nothing, allocates one small frozen object per call at most 20 Hz, handles no untrusted input and exposes no data.

### Recommended actions
1. Commit Task 36 as implemented: all gates are green and no code change is required.
2. Correct the `deck.js` "unchanged" wording in the Task 36 Implementation Notes (and the matching sentence in `.agent/MEMORY.md`) to the measured 18412 -> 18424 B growth; optional, documentation only.
3. Keep Nits 2, 3 and 5 as tracked follow-ups (no action in this task). Confirm the Task Breakdown checkbox handling (Nit 4).

### Open questions
- None that block the verdict.
