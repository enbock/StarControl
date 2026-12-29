# Task 36 — Shared no-data placeholder and Decouple display rules

## Dependencies

Task 35

## Size

S

## Progress

- [ ] Not started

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
