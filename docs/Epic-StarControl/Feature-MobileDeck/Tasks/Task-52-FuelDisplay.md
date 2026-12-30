# Task 52 — Fuel display rules

## Dependencies

Task 51

## Size

S

## Progress

- [ ] Not started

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
