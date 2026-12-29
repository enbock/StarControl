# Task 25 — Quantum Travel display rules and formatting

## Dependencies

Task 23

## Size

S

## Progress

- [ ] Not started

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
