# Task 32 — Gear real-page test servers

## Dependencies

Task 28

## Size

S

## Progress

- [x] Done (2026-12-29)

## Goal

Add two Playwright servers whose decks carry the `gear-toggle` button in slot 0 (demo and offline), so the real gear button can be verified end to end before edit mode exists, and expose their URLs to the specs.

## Files to create / change

- `playwright.config.ts`
- `test/functional/support/deckPage.ts`
- `README.md` (`## Test` server list)

## Implementation instructions

### `playwright.config.ts`

- Add `const GEAR_DEMO_SERVER_PORT = 8433;`, `const GEAR_OFFLINE_SERVER_PORT = 8434;` and `const GEAR_LAYOUT_SERVER_ENV = ['gear-toggle', ...Array<string>(14).fill('')].join(',');`.
- Append two `webServer` entries after the 8432 entry, leaving 8429-8432 unchanged:
  - 8433: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8433`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_DEMO=1`, `STARCONTROL_LAYOUT: GEAR_LAYOUT_SERVER_ENV`, `url: http://127.0.0.1:8433/`.
  - 8434: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8434`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_GAME_PASSPHRASE=test-passphrase`, `STARCONTROL_GAME_PORT=1`, `STARCONTROL_LAYOUT: GEAR_LAYOUT_SERVER_ENV`, `url: http://127.0.0.1:8434/`.
- `workers: 4` stays; six servers start before the run, each sees at most four `/state` sockets against its cap of 8.

### `test/functional/support/deckPage.ts`

- Add `export const GEAR_DECK_URL = 'http://127.0.0.1:8433/';` and `export const OFFLINE_GEAR_DECK_URL = 'http://127.0.0.1:8434/';` next to the existing URL constants.

### `README.md`

- `## Test` names the functional test script's servers: change "its four test servers on ports 8429 to 8432" to "its six test servers on ports 8429 to 8434".

## Constraints

- No change to the 8429-8432 entries (their specs pin their layouts and env).
- No new spec in this task (Task 34); at this point 8433/8434 serve the `gear-toggle` layout and the page shows a placeholder for it until the plugin from Task 31 is registered.
- No production code change; no comments.

## Verification

- `npm run typecheck` green (`playwright.config.ts` is in the functional config).
- `npm run test:functional` green with six servers started; all existing specs keep their results (the four earlier servers are untouched).
- Manual probes: with `STARCONTROL_DEMO=1 STARCONTROL_LAYOUT=gear-toggle,,,,,,,,,,,,,,` the first `/state` snapshot has `revision: 2`, `slots[0] = "gear-toggle"` and 14 `null`; with `STARCONTROL_GAME_PASSPHRASE=test-passphrase STARCONTROL_GAME_PORT=1` and the same layout the first snapshot is `revision: 1`, `connection: "offline"`, same slots.

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed). Only the three files listed in the task were changed; no production code, no spec, no new dependency.

### Files

- `playwright.config.ts` — added `GEAR_DEMO_SERVER_PORT = 8433`, `GEAR_OFFLINE_SERVER_PORT = 8434` and `GEAR_LAYOUT_SERVER_ENV = ['gear-toggle', ...Array<string>(14).fill('')].join(',')`; appended two `webServer` entries after the 8432 entry (8433: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_DEMO=1`, `STARCONTROL_LAYOUT: GEAR_LAYOUT_SERVER_ENV`, `url: http://127.0.0.1:8433/`; 8434: same with `STARCONTROL_GAME_PASSPHRASE=test-passphrase`, `STARCONTROL_GAME_PORT=1` and `url: http://127.0.0.1:8434/`, no demo flag), both `reuseExistingServer: false` and the shared `WEB_SERVER_TIMEOUT_MS`. The 8429-8432 entries and `workers: 4` are unchanged.
- `test/functional/support/deckPage.ts` — added `GEAR_DECK_URL = 'http://127.0.0.1:8433/'` and `OFFLINE_GEAR_DECK_URL = 'http://127.0.0.1:8434/'` next to the existing URL constants.
- `README.md` (`## Test`) — the functional test sentence now reads "its six test servers on ports 8429 to 8434".

### Deviations

None. The 8433/8434 servers work with the demo and offline env exactly as specified even while Task 31 is not yet implemented: the `gear-toggle` seed validates by shape (`ServerConfig`) and the page renders a placeholder for the unregistered type. No Gemini consultation was needed.

### Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` exit 0 (Core import gate + 5 tsconfigs; `tsconfig.functional.json` covers `playwright.config.ts` and `test/functional/**`).
- `npm test` 331/331 (unchanged).
- `npm run build` green (`dist/site/deck.js` 16.9 KiB, `deck.css` 4.34 KiB, `icons/` copied).
- `npm run test:functional` exit 0, 141 passed / 4 skipped (34.5 s), with six `webServer` entries (8429-8434) started before the run; all existing specs keep their results.
- Manual probes against `build/CompositionRoot/ServerMain.js` with `STARCONTROL_LAYOUT=gear-toggle,,,,,,,,,,,,,,` (WebSocket client on `/state`, first frame):
  - demo (`STARCONTROL_PORT=8433`, `STARCONTROL_DEMO=1`): `revision: 2`, `connection: "online"`, `slots[0] = "gear-toggle"`, 14 `null`, 15 slots.
  - offline (`STARCONTROL_PORT=8434`, `STARCONTROL_GAME_PASSPHRASE=test-passphrase`, `STARCONTROL_GAME_PORT=1`): `revision: 1`, `connection: "offline"`, `slots[0] = "gear-toggle"`, 14 `null`, 15 slots.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `e61f43e` (Task 30): `playwright.config.ts`, `test/functional/support/deckPage.ts`, `README.md` (`## Test`), plus the bookkeeping in `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 32 checkbox), this Task document (`Progress`, `Implementation Notes`) and `.agent/MEMORY.md`. No production code, spec or dependency changed.
- Verification (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):
  - `npm run typecheck` — exit 0 (`scripts/CheckCoreImports.mjs` + the five `tsc` configs; `tsconfig.functional.json` covers `playwright.config.ts` and `test/functional/**`).
  - `npm test` — 331/331 pass, 0 fail (1.4 s), same as Task 30.
  - `npm run build` (run as part of `test:functional`) — green; `dist/site/deck.js` 17277 B (16.9 KiB), `dist/site/deck.css` 4447 B (4.34 KiB), `dist/site/icons/` 772 B / 722 B + `LICENSE.md` 3050 B.
  - `npm run test:functional` — 141 passed / 4 skipped (34.1 s), same counts as Task 28.
  - `DEBUG=pw:webserver npx playwright test test/functional/deck-offline.spec.ts` — all six `webServer` processes 8429, 8430, 8431, 8432, 8433, 8434 reach `WebServer available`; 2 passed.
  - Independent `/state` probes against `build/CompositionRoot/ServerMain.js` with `STARCONTROL_LAYOUT=gear-toggle,,,,,,,,,,,,,,` (first frame): 8433 (`STARCONTROL_DEMO=1`) -> `revision: 2`, `connection: "online"`, 15 slots, `slots[0] = "gear-toggle"`, 14 `null`; 8434 (`STARCONTROL_GAME_PASSPHRASE=test-passphrase`, `STARCONTROL_GAME_PORT=1`) -> `revision: 1`, `connection: "offline"`, 15 slots, `slots[0] = "gear-toggle"`, 14 `null`. Both reproduce the developer's numbers.
  - Headless Chromium probe of the pages on 8433 and 8434: 15 `<deck-slot>` elements, slot 0 `data-state="empty"`, no page or console errors — the placeholder for the not-yet-registered `gear-toggle` (Task 31), as the task expects.
  - `npm audit --audit-level=high` — 0 vulnerabilities.

### Architecture
- Compliant. No layer or dependency change: the work touches only the Playwright config (test composition), the functional test support constants, README and planning docs. No Core/Application/Infrastructure source, Core interface, UseCase or Task-class is affected, and no `src/` file was modified.
- `playwright.config.ts` matches `Feature-MobileDeck.md` (`## Technical Design — User Story 6: Gear toggle` -> `Registration, fixtures and real-page servers`) and the Task instructions: 8433 demo + gear layout, 8434 offline + gear layout, the 8429-8432 entries byte-unchanged, `workers: 4` kept, `GEAR_LAYOUT_SERVER_ENV` with 15 entries (`gear-toggle` + 14 empty).
- `test/functional/support/deckPage.ts` exposes `GEAR_DECK_URL` and `OFFLINE_GEAR_DECK_URL` as named exports next to the existing URL constants, as the design and Task 34 require; unused until Task 34 (expected, not dead code).
- Clean code: no comments added, names follow the existing `LAYOUT_*` convention, and the Task document's Progress and Implementation Notes, the Feature Task Breakdown checkbox and `.agent/MEMORY.md` agree with the code and with each other. README `## Test` reads "its six test servers on ports 8429 to 8434" as instructed and is true.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Configuration hygiene | `playwright.config.ts:99-112` (8434 entry; same exposure at `:45-58` 8430 and `:72-85` 8432) | Playwright merges `webServer.env` over `process.env`, and `readTelemetryConfig` (`src/Infrastructure/Config/ServerConfig.ts:70-79`) checks `STARCONTROL_DEMO` before the game connection. The 8434 offline entry does not pin `STARCONTROL_DEMO`, so an exported `STARCONTROL_DEMO=1` in a developer shell silently turns 8434 into a demo/online server (pre-existing for 8430/8432). Verified: the built server started with the 8434 env plus `STARCONTROL_DEMO=1` answers the first `/state` snapshot with `connection: "online"`, `revision: 2`. Task 32 prescribed this env block and left 8429-8432 untouched, so the implementation is faithful; the leak is the same class as the `STARCONTROL_LAYOUT: ''` pin Task 28 added. | Record as a tracked follow-up: pin `STARCONTROL_DEMO: ''` on the three offline servers (8430, 8432, 8434) in one change, e.g. with the shared multi-button server pair already tracked as Story 6 follow-up 4. |
| 2 | Nit | Duplication | `playwright.config.ts:31-113` | Six `webServer` entries repeat the same command, host, site directory, `reuseExistingServer` and timeout envelope; 8433/8434 differ from 8431/8432 only in port and layout constant. The task prescribed literal entries and the shared multi-button pair is already a recorded Story 6 follow-up, so this is not a compliance issue. | Fold into the shared multi-button pair follow-up (Story 6 follow-up 4) rather than a separate change. |

### Risks
- An exported `STARCONTROL_DEMO=1` changes the offline servers' semantics (Finding 1). Likelihood low (only shells that export it, as the README's manual example invites); impact limited to local functional runs; reduced by pinning the empty value.

### Recommended actions
- Priority 1 (follow-up, not blocking): pin `STARCONTROL_DEMO: ''` on 8430, 8432 and 8434, and record it in `.agent/MEMORY.md` under the Story 6 follow-ups.
- Nothing else: the change is complete, matches the design and the task instructions, and all gates are green.

### Open questions
- None.

