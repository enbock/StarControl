# Task 52 — Fuel display rules

## Dependencies

Task 51

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Define the pure display rules both fuel buttons share: the unavailable placeholder, the clamped and rounded percentage, the arc fill, the normal/low/critical level and colour keys, the DOM-skip display key and the value text.

## Files to create / change

- `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.ts` (new)
- `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.test.ts` (new)

## Implementation instructions

### `fuelDisplay.ts` (pure; view-tests glob, so `npm test` runs it)

- Imports only `NO_DATA_TEXT` from `../ButtonFace/ButtonFace.js`; no DOM, no Core import, no other module.
- Exports:
  - `export type FuelLevel = 'normal' | 'low' | 'critical';`
  - `export interface FuelReading { readonly kind: 'reading'; readonly level: FuelLevel; readonly percent: number; readonly fill: number; }`
  - `export interface FuelUnavailable { readonly kind: 'unavailable'; }`
  - `export type FuelDisplay = FuelReading | FuelUnavailable;`
  - `export const LOW_FUEL_PERCENT = 25;` and `export const CRITICAL_FUEL_PERCENT = 10;`
  - `export const FUEL_NO_DATA_TEXT = NO_DATA_TEXT;` (em dash U+2014)
  - default `describeFuel(value: number | null | undefined): FuelDisplay`
  - `export function fuelDisplayKey(display: FuelDisplay): string`
  - `export function fuelValueText(display: FuelDisplay): string`
- `describeFuel`:
  - `value === null || value === undefined || !Number.isFinite(value)` -> the frozen `unavailable` display singleton (`Object.freeze({ kind: 'unavailable' })`).
  - otherwise `clamped = Math.min(1, Math.max(0, value))`; `percent = Math.round(clamped * 100)`; `fill = percent / 100`; `level = percent <= CRITICAL_FUEL_PERCENT ? 'critical' : percent <= LOW_FUEL_PERCENT ? 'low' : 'normal'`; return `Object.freeze({ kind: 'reading', level, percent, fill })`.
  - The level is decided on the rounded percent, never on the raw value: the printed number and the colour must not disagree (`0.254` -> `25%` low; `0.255` -> `26%` normal because `0.255 * 100` is `25.5` and `Math.round` rounds up; `0.104` -> `10%` critical; `0.105` -> `11%` low; `0.004` -> `0%` critical with `fill` `0`).
- `fuelDisplayKey`: `'unavailable'` for the unavailable display, otherwise `${display.level}:${display.percent}` (so `0.701` and `0.704` share `normal:70` and the plugin writes nothing).
- `fuelValueText`: `FUEL_NO_DATA_TEXT` for unavailable, otherwise `${display.percent}%`.

### `fuelDisplay.test.ts` (Node tests, one concept per test)

- `null`, `undefined`, `Number.NaN`, `Number.POSITIVE_INFINITY`, `Number.NEGATIVE_INFINITY` all return the frozen unavailable display; `fuelValueText` gives the em dash (assert `codePointAt(0) === 0x2014`); `fuelDisplayKey` gives `'unavailable'`.
- Boundary table with the exact values the module must return (title names the thresholds):

| value | percent | level | fill |
| --- | --- | --- | --- |
| `1` | 100 | normal | 1 |
| `0.74` | 74 | normal | 0.74 |
| `0.26` | 26 | normal | 0.26 |
| `0.255` | 26 | normal | 0.26 |
| `0.25` | 25 | low | 0.25 |
| `0.254` | 25 | low | 0.25 |
| `0.11` | 11 | low | 0.11 |
| `0.105` | 11 | low | 0.11 |
| `0.10` | 10 | critical | 0.10 |
| `0.104` | 10 | critical | 0.10 |
| `0.006` | 1 | critical | 0.01 |
| `0.004` | 0 | critical | 0 |
| `0` | 0 | critical | 0 |
| `-0.5` | 0 | critical | 0 |
| `1.5` | 100 | normal | 1 |

- Every reading display is frozen (`Object.isFrozen`), `fill === percent / 100`, and the key equals `${level}:${percent}`.
- Repeated-key pairs share a key: `0.701` and `0.704` -> `normal:70`; `0.70` and `0.72` differ (`normal:70` vs `normal:72`); `0.30` (`normal:30`) and `0.25` (`low:25`) differ.
- `fuelValueText` returns `70%`, `0%`, `100%` and the em dash.

## Constraints

- No DOM, no CSS, no plugin, catalog, registry or spec file change in this task (Tasks 54-56).
- No new dependency, no comment; names carry intent.
- The module stays under `src/Application/Deck/View/Buttons/Fuel/` (inside the view-tests glob).

## Verification

- `npm run typecheck` (Core import gate + five configs) and `npm test` green with the new tests.
- Mutation checks (revert each after confirming): deciding the level on the raw value instead of the percent -> the `0.254`/`0.104` table rows fail; setting `fill = clamped` instead of `percent / 100` -> the `0.006` row fails; dropping the clamp -> the `-0.5`/`1.5` rows fail; returning unfrozen objects -> the frozen test fails.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `cb85b8d` (Story 9 design + task plan), not committed. No deviation from the task instructions: no dependency, no comment, no change outside the two new files (production bundle and CSS byte-identical).

### Files

- `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.ts` (new, 61 lines): imports only `NO_DATA_TEXT` from `../ButtonFace/ButtonFace.js`; exports `LOW_FUEL_PERCENT = 25`, `CRITICAL_FUEL_PERCENT = 10`, `FUEL_NO_DATA_TEXT = NO_DATA_TEXT`, `FuelLevel`, `FuelReading`, `FuelUnavailable`, `FuelDisplay`, default `describeFuel(value: number | null | undefined): FuelDisplay`, `fuelDisplayKey(display)`, `fuelValueText(display)`.
  - `describeFuel`: `null` / `undefined` / `!Number.isFinite(value)` return the frozen `UNAVAILABLE_DISPLAY` singleton (`Object.freeze({ kind: 'unavailable' })`); otherwise `clamped = Math.min(1, Math.max(0, value))`, `percent = Math.round(clamped * 100)`, `fill = percent / 100`, level from `levelFor(percent)` (`<= 10` critical, `<= 25` low, else normal), returned as a frozen `{ kind: 'reading', level, percent, fill }`.
  - `fuelDisplayKey`: `'unavailable'` or `${level}:${percent}`; `fuelValueText`: `FUEL_NO_DATA_TEXT` or `${percent}%` (both exhaustive `switch` on `display.kind`).
- `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.test.ts` (new, 10 tests): thresholds pinned (`25` / `10`); the five unavailable inputs (`null`, `undefined`, `NaN`, `±Infinity`) return the same frozen singleton; the unavailable key `unavailable` and the em dash value text with `codePointAt(0) === 0x2014`; `FUEL_NO_DATA_TEXT === NO_DATA_TEXT === '—'`; the 15-row boundary table (`1`, `0.74`, `0.26`, `0.255`, `0.25`, `0.254`, `0.11`, `0.105`, `0.10`, `0.104`, `0.006`, `0.004`, `0`, `-0.5`, `1.5`, message = input value); every reading frozen with `fill === percent / 100` and key `${level}:${percent}`; repeated-key pairs (`0.701`/`0.704` -> `normal:70`, `0.70` vs `0.72`, `0.30` `normal:30` vs `0.25` `low:25`); value texts `70%`, `0%`, `100%`, `100%` (clamped `1.5`) and the em dash; reading keys are exactly `fill`, `kind`, `level`, `percent`; the module runs in Node without a `document` (same check as the sibling display modules).

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; `fuelDisplay.ts` also compiles under `tsconfig.browser.json`, the test under `tsconfig.view-tests.json`).
- `npm test` -> exit 0; 428/428 (418 before + 10 new); `node --test build/Application/Deck/View/Buttons/Fuel/fuelDisplay.test.js` -> 10/10 passed.
- `npm run build` -> exit 0; `dist/site/deck.js` 28423 B, `dist/site/deck.css` 12980 B, identical to Task 51 (the module is not imported by the bundle until Task 54). `npm run test:functional` was not re-run: no functional source, spec, config or support file changed and the built bundle bytes are identical.
- Mutation checks (each applied alone to `fuelDisplay.ts`, `npx tsc -p tsconfig.view-tests.json` + `node --test build/.../fuelDisplay.test.js`, then reverted; final tree byte-identical to the intended module):
  1. `levelFor(clamped * 100)` (raw ratio) -> boundary-table test fails at `0.254` (`level: 'normal'`, expected `'low'`; `0.104` would follow).
  2. `fill = clamped` -> boundary-table test fails at `0.255` (`fill: 0.255`, expected `0.26`) and the `fill === percent / 100` test fails (`0.006` row's `fill: 0.006` vs `0.01`).
  3. clamp dropped (`percent = Math.round(value * 100)`, `fill = percent / 100`) -> boundary-table test fails at `-0.5` (`fill: -0.5`, expected `0`; `1.5` would follow) and the value-text test fails (`100%` from `1.5` becomes `150%`).
  4. both `Object.freeze` calls removed -> the unavailable-singleton test fails (`Object.isFrozen` false) and the frozen-reading test fails.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: new `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.ts` (61 lines) and `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.test.ts` (10 tests); working-tree diff against `cb85b8d` (the only other changes are the Task 52 Progress/Implementation Notes, the Task 52 checkbox in `Feature-MobileDeck.md` and the `.agent/MEMORY.md` entry).
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + five configs).
  - `npm test` -> exit 0, 428/428 (418 before + 10 new); `node --test build/Application/Deck/View/Buttons/Fuel/fuelDisplay.test.js` -> 10/10.
  - `npm run build` -> exit 0; `dist/site/deck.js` 28423 B, `dist/site/deck.css` 12980 B (identical to Task 51; the module is not bundled yet).
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 30819 B (unchanged).
  - `npm run test:functional` -> exit 0 on re-run, 286 passed / 1 skipped (Task 51 baseline). The first run failed once in `test/functional/story-8-assignment.spec.ts` (AC 10 reload test; serial chain, 4 did not run, 281 passed / 1 skipped); `npx playwright test story-8-assignment.spec.ts` passed 7/7 in isolation. See Risks.
  - Non-invasive mutation check on a temp copy of the compiled `fuelDisplay.js` (repo untouched): baseline 10/10; level on the raw ratio -> boundary-table test fails; `fill = clamped` -> boundary-table and frozen/fill tests fail; clamp dropped -> boundary-table and value-text tests fail; both freezes removed -> unavailable-singleton and frozen-reading tests fail. All four mutations from the task's Verification list are caught.
  - Node probe of the boundary arithmetic: all 15 table rows match (`0.255` -> 26, `0.254` -> 25, `0.105` -> 11, `0.104` -> 10, `0.006` -> 1, `0.004` -> 0, `-0.5` -> 0, `1.5` -> 100, `0.704` -> 70).

### Architecture
Compliant. `fuelDisplay.ts` is a pure module in the view sub-layer (`Application/Deck/View/Buttons/Fuel/`), inside the `tsconfig.view-tests.json` scope, with one import (`NO_DATA_TEXT` from sibling `../ButtonFace/ButtonFace.js`), no Core or Infrastructure import and no DOM use. The default export is the main function `describeFuel`; the named type and constant exports match the task and the Story 9 design. No comments, no class or Task extraction, tests colocated under the view-tests glob. The display types live in the module like the sibling display modules (`quantumTravelDisplay`, `gearDisplay`, `decoupleDisplay`), the layout accepted in Stories 5-8. The implementation notes describe the code accurately (exports, singleton, level on rounded percent, key and value text, 10 tests, gate results and bundle sizes reproduced here).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Clean code | `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.ts` L29-30 | The percent scale `100` is a literal in `Math.round(clamped * 100)` and `percent / 100`, while the sibling `quantumTravelDisplay.ts` names its unit factors (`SECONDS_PER_MINUTE`, `METRES_PER_MEGAMETRE`, ...). | Optional: introduce a named `PERCENT_SCALE = 100`. The task prescribes these exact expressions, so deferring is fine. |
| 2 | Nit | Tests | `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.test.ts` L112-115 | The last test's `Object.hasOwn(globalThis, 'document')` assertion checks the Node environment, not the module; the signal comes from the `describeFuel(0.7)` call in that DOM-less process. Same pattern as the sibling display tests. | Optional: keep as is; the pattern is consistent across the display tests. |

### Risks
- Pre-existing flake outside this task's surface: the first `npm run test:functional` run of this review failed once in `test/functional/story-8-assignment.spec.ts` (AC 10 reload test) and skipped the remaining serial-chain tests; the spec passed 7/7 in isolation and the full suite re-run was 286 passed / 1 skipped. Task 52 changes no spec, config or bundle byte (`deck.js`, `deck.css` and the harness bundle are identical to Task 51), so the flake is not attributable to this change. Likelihood low, impact CI noise; reduce by capturing the assertion message on the next occurrence (the serial assignment spec flake note is already recorded in `.agent/MEMORY.md`).
- `fuelDisplay.ts` is not imported by the bundle or a plugin until Task 54, so its behaviour is proven only at unit level here. Task 54's harness spec (DOM skip, fill, level, value text) closes that gap; risk is low because the display rules, key and text are pinned by the mutation-checked table.

### Recommended actions
- None required for this task; release for commit.
- Optional follow-ups (not blocking): Findings 1 and 2 as Nits, and the assignment-spec flake note under Risks.

### Open questions
- None blocking. (No Gemini consultation was needed for this review: no architecture question or unclear severity arose, and the Story 9 design is released in `.agent/MEMORY.md`.)
