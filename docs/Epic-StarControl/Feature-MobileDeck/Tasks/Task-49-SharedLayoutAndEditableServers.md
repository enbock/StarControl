# Task 49 — Shared layout with operator modes and the editable server pair

## Dependencies

Task 43, Task 45

## Size

M

## Progress

- [ ] Not started

## Goal

Extend the shared layout with the nine operator modes, give every test server its own layout file path, add the editable server pair 8437 (demo) / 8438 (offline) with no seed, update the Story 7 keyboard-order expectation and small spec helpers, and update the README server list.

## Files to create / change

- `test/functional/support/deckServers.ts`
- `playwright.config.ts`
- `test/functional/support/deckPage.ts` (`EDIT_DECK_URL`, `OFFLINE_EDIT_DECK_URL`)
- `README.md` (`## Test`: ten servers 8429-8438)
- `test/functional/story-7-acceptance.spec.ts` (8435 keyboard order; two small helper cleanups)

## Implementation instructions

### `deckServers.ts`

- `DeckServer` gains `layout: readonly (string | null)[] | null` (`null` = no seed: env `STARCONTROL_LAYOUT: ''`) and `layoutFile: string`.
- `PLAYWRIGHT_LAYOUT_DIRECTORY = 'build/playwright-layouts'`; every server gets `layoutFile` `build/playwright-layouts/<port>.json` (so no test server reads or writes the default `starcontrol-layout.json`; `build/` is wiped by `build:server` before each run).
- `SHARED_LAYOUT` = `layoutStartingWith('quantum-travel', 'gear-toggle', 'decouple-toggle', ...OPERATOR_MODE_BUTTON_TYPES)` imported from the catalog (12 assigned, 3 empty).
- `DECK_SERVERS`: the eight existing entries keep their ports, modes and layouts plus their `layoutFile`; add `{ name: 'edit demo', port: 8437, online: true, layout: null, layoutFile: ...8437.json }` and `{ name: 'edit offline', port: 8438, online: false, layout: null, layoutFile: ...8438.json }`.

### `playwright.config.ts`

- `webServerEntry` env adds `STARCONTROL_LAYOUT_FILE: server.layoutFile` and sets `STARCONTROL_LAYOUT: server.layout === null ? '' : layoutEntries(server.layout)` (the offline entries keep `STARCONTROL_DEMO: ''`, passphrase and game port 1; the online ones `STARCONTROL_DEMO: '1'`). Ten servers; `workers: 4` unchanged.

### `support/deckPage.ts` and `README.md`

- `EDIT_DECK_URL = 'http://127.0.0.1:8437/'`, `OFFLINE_EDIT_DECK_URL = 'http://127.0.0.1:8438/'`.
- README `## Test`: "its eight test servers on ports 8429 to 8436" becomes "its ten test servers on ports 8429 to 8438".

### `story-7-acceptance.spec.ts`

- The 8435 keyboard-order test derives the expected sequence from `SHARED_LAYOUT`: skip the display-only `quantum-travel` slot; from the loaded page, `Tab` walks the remaining assigned slots in slot order (each focused element lies inside that slot and its caption equals the slot's caption text; GEAR, DECOUPLE, then the nine operator tiles) and finally lands on the Settings button; the slot indexes and placeholder indexes already derive from `SHARED_LAYOUT`.
- Small cleanups in the same file: replace `contrastOfHexToken` with `contrastOnTile(rgbStringOf(token), surface)` (drop the now unused raw contrast imports) and use one `ACCEPTED_OUTCOME_BODY` constant instead of the duplicate `ACCEPTED_BODY` alias.

## Constraints

- No production code change; no new spec file; existing specs other than story-7's keyboard order keep their expectations (8435/8436 now carry 12 assigned slots, the placeholder assertions derive from the layout).
- No `layoutFile` under `build/` is written by 8429-8436 (they never receive a `PUT /layout`); only 8437/8438 write theirs.

## Verification

- `npm run typecheck`, `npx playwright test --list` (config loads), `npm run test:functional` green with ten servers.
- Probes: 8435 first `/state` snapshot carries the twelve ids (`quantum-travel`, `gear-toggle`, `decouple-toggle`, the nine `operator-mode-*`) and three `null`; 8437 first snapshot is online with 15 `null` slots and no file in `build/playwright-layouts/` was created at startup; 8438 first snapshot is offline (`revision: 0`) with 15 `null` slots; a `PUT /layout` on 8437 creates only `build/playwright-layouts/8437.json`; a re-run of the suite without rebuilding finds 8437 reset by the assignment spec's `beforeEach` and 8429-8436 still on their seeds.
- Mutation check: removing one operator type from `SHARED_LAYOUT` fails the story-7 keyboard-order test and the Story 8 8435 tests.
