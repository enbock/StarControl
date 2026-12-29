# Task 27 — Deck layout seed and real-page test servers

## Dependencies

Task 23

## Size

M

## Progress

- [ ] Not started

## Goal

Let the server start with an optional initial deck layout from `STARCONTROL_LAYOUT`, document it, and add two Playwright servers whose decks carry the `quantum-travel` button so the production page can be verified end to end before edit mode exists.

## Files to create / change

- `src/Infrastructure/Config/ServerConfig.ts` and `ServerConfig.test.ts`
- `src/CompositionRoot/ServerMain.ts`
- `README.md`
- `playwright.config.ts`
- `test/functional/support/deckPage.ts` (URL constants)

## Implementation instructions

### `ServerConfig`

- `ServerConfig` gains `deckLayout: readonly SlotAssignment[] | undefined` (`import type { SlotAssignment } from '../../Core/Deck/DeckState.js'`, `DeckLayout` from `../../Core/Deck/DeckLayout.js`).
- `STARCONTROL_LAYOUT`: unset or whitespace-only (after trim) -> `undefined`; otherwise split on `,`: the entry count must equal `DeckLayout.slotCount` (15), else throw `STARCONTROL_LAYOUT must list <slotCount> slots, got <n>.`; every entry is trimmed before the empty and shape checks (so `quantum-travel, , ...` yields `null` for the blank slot); an empty entry -> `null`; a non-empty entry must match `/^[a-z0-9]+(-[a-z0-9]+)*$/`, else throw naming the variable and the slot position. The server keeps **no** list of known button types (an unknown id is a placeholder on the page through `resolveSlotContent`).
- Tests (`ServerConfig.test.ts`): unset -> `undefined`; `'   '` (whitespace only) -> `undefined`; `quantum-travel,,,,,,,,,,,,,,` (14 commas) -> slot 0 `quantum-travel`, 14 `null`; 14 commas with no id -> 15 `null`; spaces around an id trimmed; 14 and 16 entries throw; an id with a space, an underscore or uppercase (`Quantum-Travel`) throws; an unknown kebab id (`not-a-known-type`) parses (no allowlist).

### `ServerMain`

- After `const store = new DeckStateStore();`: if `config.deckLayout !== undefined`, `store.changeSlots(config.deckLayout);` before the server starts and before the collector starts (the first `/state` snapshot carries the layout; later telemetry changes keep the slots).

### `README.md`

- Configuration table row: `STARCONTROL_LAYOUT` | unset | Optional starting deck layout: 15 comma-separated slots, each a button type id (for example `quantum-travel`) or empty; unset leaves all slots empty.
- One sentence next to it: the layout is an initial seed. Edit mode and saved assignments arrive later; a saved assignment always wins, the seed is only used when no saved layout exists yet and never overwrites user assignments.
- A short example: `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,` with `STARCONTROL_DEMO=1` shows the QDRIVE button on the demo deck.

### Playwright (`playwright.config.ts`, `support/deckPage.ts`)

- Keep the 8429 (demo, empty deck) and 8430 (offline, empty deck) entries unchanged.
- Add 8431: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8431`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_DEMO=1`, `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,` (build the string from one config constant, e.g. `['quantum-travel', ...Array(14).fill('')].join(',')`).
- Add 8432: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8432`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_GAME_PASSPHRASE=test-passphrase`, `STARCONTROL_GAME_PORT=1`, same `STARCONTROL_LAYOUT`.
- `support/deckPage.ts`: `export const LAYOUT_DECK_URL = 'http://127.0.0.1:8431/'` and `export const OFFLINE_LAYOUT_DECK_URL = 'http://127.0.0.1:8432/'`.
- `workers: 4` stays; each page opens one `/state` socket, so every server stays far below its cap of 8.

## Constraints

- No button-type allowlist on the server; no change to the store, the codec, the telemetry or the view.
- The two new servers must not change any existing spec (8429/8430 keep empty decks).

## Verification

- `npm run typecheck`, `npm test` green with the new config tests.
- `npm run test:functional` green with four servers started (all existing specs unchanged).
- Manual probe: `STARCONTROL_DEMO=1 STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,, npm start` -> the first `/state` snapshot has `slots[0] = "quantum-travel"` and 14 `null` entries; `STARCONTROL_LAYOUT=quantum-travel npm start` fails at startup naming the slot count.
