# Task 27 — Deck layout seed and real-page test servers

## Dependencies

Task 23

## Size

M

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed).

- `src/Infrastructure/Config/ServerConfig.ts`:
  - `ServerConfig.deckLayout: readonly SlotAssignment[] | undefined` (type-only import of `SlotAssignment` from `Core/Deck/DeckState.js`, `DeckLayout` from `Core/Deck/DeckLayout.js`).
  - `readDeckLayout(raw)`: the raw value goes through the existing `readValue` (trim, empty/whitespace-only -> `undefined`, so unset and whitespace-only both yield `undefined`); otherwise it is split on `,` and every entry is trimmed before the empty and shape checks; the count must equal `DeckLayout.slotCount`, else `STARCONTROL_LAYOUT must list 15 slots, got <n>.` (the count is the number of comma-separated entries, e.g. 14 commas = 15 entries = valid all-empty layout, 15 commas = 16 entries = throw).
  - Empty entry -> `null`; a non-empty entry must match `/^[a-z0-9]+(-[a-z0-9]+)*$/`, else `Slot <n> in STARCONTROL_LAYOUT must be a kebab-case button type id, got "<entry>".` The slot position in that message is the 0-based slot index (the same index the store and the snapshot use, `slots[n]`), not a 1-based count.
  - No button-type allowlist: any kebab-case id parses (it renders as a placeholder on the page through `resolveSlotContent` when no plugin is registered).
  - Evaluation order: `deckLayout` is read before `telemetry` in `loadServerConfig` (field order of the returned object and of the interface), so the task's probe `STARCONTROL_LAYOUT=quantum-travel npm start` (no demo flag, no passphrase) fails with the slot-count message instead of the passphrase error.
- `src/Infrastructure/Config/ServerConfig.test.ts`: 7 new tests (20 in the file, 313 total): unset/empty/whitespace-only -> `undefined` (plus a game-mode config without the variable); the 15-entry seed with `quantum-travel` at slot 0 and 14 `null`; 14 commas -> 15 `null`; spaces around ids and whitespace-only entries trimmed; 14 and 16 entries throw with the exact count message; `quantum travel`, `quantum_travel`, `Quantum-Travel` and `Quantum` at slot 1 throw naming the variable, `Slot 1` and the entry; an unknown kebab id (`not-a-known-type`) parses.
- `src/CompositionRoot/ServerMain.ts`: directly after `const store = new DeckStateStore();` - `if (config.deckLayout !== undefined) { store.changeSlots(config.deckLayout); }`, before the router, server and collector are created/started, so the first `/state` snapshot carries the seed and later telemetry changes keep the slots (store `changeGame` does not touch `slots`).
- `README.md`: `STARCONTROL_LAYOUT` row in the configuration table (task wording), the seed sentence (initial seed; edit mode and saved assignments arrive later; a saved assignment always wins; the seed is used only while no saved layout exists yet and never overwrites user assignments) and the `STARCONTROL_DEMO=1` + `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,` QDRIVE example.
- `playwright.config.ts`: 8429 (demo) and 8430 (offline) unchanged; new `LAYOUT_DEMO_SERVER_PORT = 8431` (demo, `STARCONTROL_LAYOUT: LAYOUT_SERVER_ENV`) and `LAYOUT_OFFLINE_SERVER_PORT = 8432` (passphrase `test-passphrase`, game port `1`, same layout); `LAYOUT_SERVER_ENV = ['quantum-travel', ...Array<string>(14).fill('')].join(',')` is the single config constant for the seed; `workers: 4` unchanged.
- `test/functional/support/deckPage.ts`: `LAYOUT_DECK_URL = 'http://127.0.0.1:8431/'` and `OFFLINE_LAYOUT_DECK_URL = 'http://127.0.0.1:8432/'`.
- Left untouched on purpose: the README `## Test` sentence still says the functional script starts "the server on port 8429" (four servers now run); that text was not part of this task's README instructions and is already stale since Task 15 (recorded as a follow-up).
- No store, codec, telemetry, view, plugin or registry change; no button-type list on the server; no new dependency.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + the five tsconfigs; `playwright.config.ts` and `support/deckPage.ts` are covered by `tsconfig.functional.json`).
- `npm test` -> exit 0; 313 tests, 313 pass, 0 fail (306 before + 7 new `ServerConfig` tests); `node --test build/Infrastructure/Config/ServerConfig.test.js` runs 20/20.
- `npm run build` -> exit 0.
- `npm run test:functional` -> exit 0; 113 passed / 3 skipped (25.0 s) with four web servers started (no existing spec changed; 8429/8430 still serve empty decks).
- Manual probe (built server, `STARCONTROL_HOST=127.0.0.1 STARCONTROL_PORT=8451`, WebSocket client on `/state`):
  - `STARCONTROL_DEMO=1 STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,`: first snapshot `revision: 2` (seed `changeSlots` = 1, then the first demo frame = 2), `slots` = `["quantum-travel", null x 14]`, 15 entries.
  - offline layout (`STARCONTROL_LAYOUT` + `STARCONTROL_GAME_PASSPHRASE=test-passphrase` + `STARCONTROL_GAME_PORT=1`): first snapshot `revision: 1`, `game.connection: "offline"`, `slots[0] = "quantum-travel"`, 14 `null`.
  - `STARCONTROL_LAYOUT=quantum-travel` (no demo, no passphrase): process exits 1 with `STARCONTROL_LAYOUT must list 15 slots, got 1.`

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `main` against `65bb4b4` (Task 25): `src/Infrastructure/Config/ServerConfig.ts`, `src/Infrastructure/Config/ServerConfig.test.ts`, `src/CompositionRoot/ServerMain.ts`, `playwright.config.ts`, `test/functional/support/deckPage.ts`, `README.md`, `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 27 checkbox), `.agent/MEMORY.md`, `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-27-LayoutSeedAndServers.md` (Progress + Implementation Notes). No untracked files, no other production, test or configuration file touched.
- Verification (2026-12-29, Node v24.15.0, TypeScript 7.1.2):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs)
  - `npm test` -> exit 0; 313 tests, 313 pass, 0 fail; `node --test build/Infrastructure/Config/ServerConfig.test.js` -> 20/20 in 82 ms
  - `npm run build` -> exit 0 (`build:server` + `build:site`, `deck.js` 14.7 KiB)
  - `npm run test:functional` -> exit 0; 113 passed / 3 skipped (25.5 s) with four web servers 8429-8432 started; `deck-stream` and `deck-offline` (the 8429/8430 empty-deck assertions) pass, so 8429/8430 still serve empty decks
  - `npm audit` -> 0 vulnerabilities (no dependency change)
  - Independent startup probes against the built server (`STARCONTROL_HOST=127.0.0.1`, ports 8461-8463, `ws` client on `/state`): `STARCONTROL_DEMO=1` + seed -> first snapshot `revision: 2`, 15 slots, `slots[0] = "quantum-travel"`, 14 `null`, `game.connection: "online"` (the seed survives the first demo frame); passphrase + `STARCONTROL_GAME_PORT=1` + seed -> first snapshot `revision: 1`, `connection: "offline"`, same slots; `STARCONTROL_LAYOUT=quantum-travel` (no demo, no passphrase) -> exit 1, stderr `STARCONTROL_LAYOUT must list 15 slots, got 1.`; `STARCONTROL_DEMO=1` + `Quantum-Travel` at slot 0 -> exit 1, stderr `Slot 0 in STARCONTROL_LAYOUT must be a kebab-case button type id, got "Quantum-Travel".`; `STARCONTROL_DEMO=1` + whitespace-only `STARCONTROL_LAYOUT` starts normally (treated as unset)
  - Literal check: the test seed `'quantum-travel,,,,,,,,,,,,,,'` and `',,,,,,,,,,,,,,'` each hold 14 commas / 15 entries and the first is byte-identical to `LAYOUT_SERVER_ENV` in `playwright.config.ts`
  - Ambient-env probe (evidence for finding 1): `STARCONTROL_LAYOUT` exported in the shell + `npx playwright test deck-stream.spec.ts deck-offline.spec.ts` -> 3 failed (`deck-stream` empty-slots x2, `deck-offline`), 9 passed; clean environment is green

### Architecture
- Compliant. The implementation keeps the dependency direction inwards: `ServerConfig` (Infrastructure) imports only Core (`DeckLayout` as a value, `SlotAssignment` as a type); no Core, Application, store, codec, telemetry, view, plugin or registry change. `ServerMain` (CompositionRoot) applies the seed - `store.changeSlots(config.deckLayout)` directly after `const store = new DeckStateStore();` and before the router, server (`server.start()`) and collector (`collector.start()`), so the first `/state` snapshot carries the layout and later telemetry updates keep the slots (confirmed by the revision-2 demo probe with `game.connection: "online"`).
- No new port/interface is owed: `deckLayout` is configuration consumed at the composition root, not a cross-layer contract. No Task class added, so the single-owner rule is untouched. No button-type allowlist on the server; the shape-only kebab-case rule is a named constant and appears once in `src/`.
- Clean code: `readDeckLayout` and `parseSlotAssignment` are small single-responsibility functions with meaningful names, `BUTTON_TYPE_ID_PATTERN` / `LAYOUT_SEPARATOR` are named constants, `DeckLayout.slotCount` drives the count check and the message (no magic number), errors are exceptions thrown fast at startup, no comments added, default exports unchanged (`loadServerConfig`, `defineConfig`); `support/deckPage.ts` follows the existing support-module convention (no default export, like `pageErrors.ts`, `stateSnapshots.ts`).
- Tests are colocated (`ServerConfig.test.ts` next to its class), pure (plain env objects passed to `loadServerConfig`, no `process.env` read), independent, fast (20 tests, ~82 ms) and self-validating; one concept per test; the Playwright config changes follow the existing two-server pattern and keep `workers: 4` (each server still at most 4 concurrent `/state` sockets against its cap of 8).
- Security: no new input surface beyond one startup env variable, validated before use; error messages name the variable, the slot index and the trimmed entry, never the passphrase; no dependency added (`npm audit` 0).
- Performance: nothing material; the seed is one `changeSlots` call at startup and the two extra Playwright servers only cost startup time.
- Documentation consistency: the README row, seed/reconciliation sentence and the `STARCONTROL_DEMO=1 STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,` example match the task wording and the Story 5 design (`Feature-MobileDeck.md` ~L663-664); the Feature Task Breakdown shows Task 27 as done, matching the Task document's Progress; the Implementation Notes match the code I read (evaluation order, 0-based slot index in the message, trim-before-check, revision counts); `.agent/MEMORY.md` updates are accurate.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / configuration | `playwright.config.ts` 8429 and 8430 `env` blocks (lines 32-50) | Playwright starts each web server with `{ ...process.env, ...webServer.env }` (`node_modules/playwright/lib/runner/index.js` L947-950), and the 8429/8430 entries do not pin `STARCONTROL_LAYOUT`. Now that `STARCONTROL_LAYOUT` is a documented user variable (README), a developer who exports it in their shell leaks it into the two empty-deck servers and the existing specs fail: verified 3 failed (`deck-stream` empty-slots at both viewports, `deck-offline`), 9 passed, with `STARCONTROL_LAYOUT` set; a clean environment stays green (113 passed / 3 skipped). The task instructed 8429/8430 unchanged, so this is a follow-up, not a change to request now. | Pin `STARCONTROL_LAYOUT: ''` in the 8429 and 8430 `env` blocks (`readValue` treats blank as unset, so behaviour is unchanged) in a later touch of `playwright.config.ts`. |
| 2 | Nit | Error message wording | `src/Infrastructure/Config/ServerConfig.ts:58-68` | The shape error reports the 0-based slot index as `Slot <n>`, so the second comma entry is named `Slot 1`. Intentional and documented (matches `slots[n]`), but a person counting entries in the env var reads it one off. | Optionally word it `Slot index <n>` (or use the 1-based position) in a later touch; the behaviour is correct. |
| 3 | Nit | Documentation | `README.md:71` | The `## Test` section still says the functional script starts "the server on port 8429"; four servers 8429-8432 now run. Already recorded as a follow-up in `.agent/MEMORY.md`; the task's README instructions did not cover it. | Correct the sentence in the next README touch or with Task 28 (which uses 8431/8432). |

### Risks
- Finding 1 (ambient `STARCONTROL_LAYOUT` in the shell breaks 8429/8430 specs): medium likelihood once developers set the new variable locally, low impact (fails loudly at the snapshot assertion, a one-line pin fixes it) - reduce by pinning `STARCONTROL_LAYOUT: ''` on 8429/8430.
- The 8431/8432 decks carry `quantum-travel`, but `QuantumTravelPlugin` is not registered until Task 26, so slot 0 on those two servers still renders as a placeholder until then. Expected by the plan (Task 28 depends on Task 26 and 27); the servers are reachable and carry the seed today (probed above).
- The seed's end-to-end path (`ServerConfig` -> `ServerMain` -> first `/state` snapshot on 8431/8432) is proven only by the manual probe here; Task 28's real-page specs on 8431/8432 are the automated coverage.
- Task 28 must not assume slot 0 is free of the seed: on 8431/8432 slot 0 is `quantum-travel` and 14 slots stay empty, as the design intends.
- Two more servers start with every functional run (about 1-2 s of startup); no other suite-time effect observed.

### Recommended actions
1. Commit Task 27 as reviewed; no code change is required before commit.
2. Track finding 1: pin `STARCONTROL_LAYOUT: ''` in the 8429/8430 `env` blocks of `playwright.config.ts` (or record the shell caveat next to the variable in the README) - deferrable to Task 28 or the next config touch.
3. Track findings 2 and 3 for a later touch (error wording `Slot index <n>`; README `## Test` sentence).
4. Task 26 registers `quantum-travel`; Task 28 then uses `LAYOUT_DECK_URL` / `OFFLINE_LAYOUT_DECK_URL` for the real-page QDRIVE checks this task prepared.

### Open questions
- None.
