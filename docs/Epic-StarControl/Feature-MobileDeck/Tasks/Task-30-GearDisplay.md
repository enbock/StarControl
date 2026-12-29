# Task 30 — Gear display rules

## Dependencies

Task 28

## Size

S

## Progress

- [ ] Not started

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
