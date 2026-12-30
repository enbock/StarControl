# Task 49 — Shared layout with operator modes and the editable server pair

## Dependencies

Task 43, Task 45

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `43a74cc` (not committed). No production code change, no new dependency, no new spec file, no comment.

### Files

- `test/functional/support/deckServers.ts`: `DeckServer` gains `layout: readonly (string | null)[] | null` and `layoutFile: string`; exported `PLAYWRIGHT_LAYOUT_DIRECTORY = 'build/playwright-layouts'` and private `playwrightLayoutFile(port)` -> `build/playwright-layouts/<port>.json`; `SHARED_LAYOUT` = `layoutStartingWith('quantum-travel', 'gear-toggle', 'decouple-toggle', ...OPERATOR_MODE_BUTTON_TYPES)` (12 assigned, 3 `null`, imported from `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts`); the eight existing entries keep ports, modes and layouts plus their `layoutFile`; added `edit demo` (8437, online, `layout: null`) and `edit offline` (8438, online false, `layout: null`) with their `layoutFile`.
- `playwright.config.ts`: `webServerEntry` passes `STARCONTROL_LAYOUT: layout === null ? '' : layoutEntries(layout)` and `STARCONTROL_LAYOUT_FILE: layoutFile`; offline entries unchanged (`STARCONTROL_DEMO: ''`, passphrase, game port 1), online ones `STARCONTROL_DEMO: '1'`; ten servers, `workers: 4`.
- `test/functional/support/deckPage.ts`: `EDIT_DECK_URL = 'http://127.0.0.1:8437/'` and `OFFLINE_EDIT_DECK_URL = 'http://127.0.0.1:8438/'`.
- `README.md` (`## Test`): "its ten test servers on ports 8429 to 8438".
- `test/functional/story-7-acceptance.spec.ts`: keyboard-order test on 8435 renamed `Keyboard order: Tab walks the assigned slots in layout order and then the Settings button`; `expectedTabStops()` / `captionOfSharedButton()` (private helpers) derive the slot index and caption of every assigned, interactive slot from `SHARED_LAYOUT` (skipping `null` and the display-only `quantum-travel`; GEAR/DECOUPLE captions from the shared constants, the nine operator captions from `OPERATOR_MODE_ENTRIES`); the loop presses `Tab` per stop, asserts the slot's native root is visible and focused and its `<button-face-caption>` equals the slot caption, then one more `Tab` lands on `Settings`; `SHARED_TAB_CAPTIONS` pins the derived caption sequence to GEAR, DECOUPLE and the nine operator tile captions; `contrastOfHexToken` replaced by `contrastOnTile(rgbStringOf(fit.accent), fit.surface)` (helper and four raw contrast imports dropped); one `ACCEPTED_OUTCOME_BODY` constant replaces `ACCEPTED_BODY` + alias.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npx playwright test --list` -> exit 0 (config loads through `deckServers.js` -> catalog; 249 tests in 21 files, unchanged counts).
- `npm test` -> exit 0; 418/418.
- `npm run build` + `npm run build:harness` -> exit 0 (`site`/`harness` compiled).
- `npm run test:functional` -> exit 0; 249 tests, 243 passed / 6 skipped (1.1 min) with ten servers; no `starcontrol-layout.json` in the repository root and no `build/playwright-layouts/` directory after the run (8429-8436 never write a layout file).
- Targeted keyboard-order test: 2 passed. Mutation check: `...OPERATOR_MODE_BUTTON_TYPES.slice(0, -1)` in `SHARED_LAYOUT` -> keyboard-order test fails at both viewports (`toEqual(SHARED_TAB_CAPTIONS)` received 10 captions, `SALVAGE` missing); reverted. (The Story 8 8435 tests do not exist yet - Task 50; the pinned `SHARED_TAB_CAPTIONS` sequence is the same guard Task 50 will rely on.)
- Direct server probes (temp script, `node build/CompositionRoot/ServerMain.js`, real config env; temp script outside the repository, decoy root `starcontrol-layout.json` written and removed by the script):
  - 8435 (`STARCONTROL_LAYOUT` = 12 entries, `STARCONTROL_LAYOUT_FILE=build/playwright-layouts/8435.json`): first `/state` snapshot online, revision 2, 15 slots = `quantum-travel`, `gear-toggle`, `decouple-toggle`, the nine `operator-mode-*` ids in catalog order, 3 `null`; log `StarControl layout: initial layout from STARCONTROL_LAYOUT`; no file in `build/playwright-layouts/`.
  - 8437 with no seed and no file: first snapshot online, revision 1, 15 `null` slots; log `StarControl layout: empty`; no file created at startup even with a valid root `starcontrol-layout.json` present (its own `layoutFile` is read instead).
  - `PUT /layout` on 8437 -> 200 echo; only `build/playwright-layouts/8437.json` created (no root file, no other layout file); restart of 8437 with the same env -> log `StarControl layout: saved layout from C:\Users\endre\Projects\StarControl\build\playwright-layouts\8437.json`, first snapshot carries the saved slots (revision 2).
  - 8438 with no seed and no file (offline env): first snapshot `connection: offline`, revision 0, 15 `null` slots; no file created.
  - Re-run without rebuilding with a pre-existing `build/playwright-layouts/8437.json`: `story-7-acceptance.spec.ts -g "Assignment: the shared deck"` passes (8435 still serves `SHARED_LAYOUT` from its seed while 8437 reads its own saved file; the 8437 file stays untouched). The `beforeEach` reset named in the Verification belongs to the serial assignment spec (Task 51), which does not exist yet; until then a saved `build/playwright-layouts/8437.json` survives a run without `npm run build` (which wipes `build/`).

### Deviations and implementation notes

- Deriving the keyboard-order walk purely from `SHARED_LAYOUT` would stay green when an operator type is removed from `SHARED_LAYOUT`, because the 8435 seed (`STARCONTROL_LAYOUT`) comes from the same constant; the test therefore additionally pins the derived caption sequence (`SHARED_TAB_CAPTIONS`) to GEAR, DECOUPLE and the nine operator tile captions, which makes the requested mutation check fail as observed.
- Forward note for Story 9 / Task 50: when Story 9 adds the display-only H2 Fuel and QT Fuel types to `SHARED_LAYOUT`, `expectedTabStops()`/`captionOfSharedButton()` in `story-7-acceptance.spec.ts` must skip them like `quantum-travel` (they are not in the interactive caption map and would throw), and `SHARED_TAB_CAPTIONS` stays the interactive sequence. Task 50's 8435 tests derive their own expectations from `SHARED_LAYOUT`.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree on top of `43a74cc` (Task 48) — `test/functional/support/deckServers.ts`, `playwright.config.ts`, `test/functional/support/deckPage.ts`, `README.md`, `test/functional/story-7-acceptance.spec.ts`, plus the developer's `## Progress`/`## Implementation Notes` in this document, the Feature Task Breakdown tick and `.agent/MEMORY.md`. Nothing under `src/` and no `package.json`/lockfile change.
- Verification: `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs). `npx playwright test --list` -> exit 0, 249 tests in 21 files. `npm test` -> exit 0, 418/418. `npm run test:functional` (runs `npm run build` + `npm run build:harness` + Playwright) -> exit 0, 249 tests, 243 passed / 6 skipped (1.1 min) with the ten servers 8429-8438; both keyboard-order tests (2700 x 1224 and 1080 x 490) pass. Residue after the run: no `starcontrol-layout.json` in the repository root, no `build/playwright-layouts/` directory; `dist/site/deck.js` 28423 B, `deck.css` 12980 B, `build/harness/deck-view-harness.js` 30819 B (identical to Task 48, i.e. no production byte changed). Independent server probes (temporary script outside the repository, `node build/CompositionRoot/ServerMain.js`, removed afterwards): 8435 with the 12-entry seed -> first snapshot online, revision 2, `quantum-travel`, `gear-toggle`, `decouple-toggle`, the nine `operator-mode-*` in catalog order, 3 `null`, log `StarControl layout: initial layout from STARCONTROL_LAYOUT`, no layout file; 8437 with `STARCONTROL_LAYOUT=''`, `STARCONTROL_LAYOUT_FILE=build/playwright-layouts/8437.json` and a decoy root `starcontrol-layout.json` present -> online, revision 1, 15 `null`, log `StarControl layout: empty`, decoy ignored, no file at startup; `PUT /layout` on 8437 -> 200 echo, only `build/playwright-layouts/8437.json` created (body `{"slots":["decouple-toggle",null,"quantum-travel",null ...]}`, LF-terminated), restart -> log `StarControl layout: saved layout from C:\Users\endre\Projects\StarControl\build\playwright-layouts\8437.json`, first snapshot revision 2 with the saved slots; 8438 offline env -> `connection: offline`, revision 0, 15 `null`, log `empty`, no file. Mutation check (`SHARED_LAYOUT` losing one operator type) was not re-run by me because the review constraint forbids editing tests; I verified the guard by reading: `SHARED_TAB_CAPTIONS` is built from `OPERATOR_MODE_ENTRIES` + GEAR/DECOUPLE independently of `SHARED_LAYOUT`, so a dropped operator type yields 10 stops against 11 pinned captions and `toEqual` fails before the browser walk. Gemini consultation: not needed (no architecture question, no unclear severity; test-support change only).

### Architecture
Compliant. No production code, test framework or dependency change; `src/` diff is empty and the built artefacts are byte-identical in size to Task 48, so the dependency rule, Core interfaces, the `Application/ Core/ Infrastructure/` placement, UseCase `Request`/`Response` contracts and Task-class ownership are untouched. The new test-support import `test/functional/support/deckServers.ts` -> `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` points inward (test -> Application), the catalog is a pure module (type-only Core imports, no DOM at module load), and `deckServers.ts` still carries no Playwright import; `playwright.config.ts` stays the composition point for the test servers. No comments, no dead helpers (`contrastOfHexToken` and the four raw contrast imports removed, one `ACCEPTED_OUTCOME_BODY`), small single-purpose helpers (`playwrightLayoutFile`, `expectedTabStops`, `captionOfSharedButton`).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / extensibility | `test/functional/story-7-acceptance.spec.ts` `expectedTabStops`/`captionOfSharedButton` (963-983) and `SHARED_TAB_CAPTIONS` (201-205) | The keyboard-order test keeps a second, hand-maintained list of interactive tile types: a GEAR/DECOUPLE if-chain plus a catalog lookup, and the pinned caption list repeats the interactive types; as the developer's forward note says, it throws as soon as Story 9 adds display-only types to `SHARED_LAYOUT` | When Task 50 or Story 9 next touches this test, derive the stops and captions from `createDeckButtonRegistry().plugins()` (interactive = `command !== null`) instead of the if-chain, so new types cannot break or silently drop out of the walk |
| 2 | Minor | Documentation consistency | `Task-49-SharedLayoutAndEditableServers.md` Verification (line 58) | The verification asks for "a re-run of the suite without rebuilding finds 8437 reset by the assignment spec's `beforeEach`"; that assignment spec is Task 51 and does not exist, so the bullet cannot be satisfied in Task 49. The behaviour is safe (`npm run build` wipes `build/`, and Task 51's doc already schedules `PUT /layout` resets in `beforeEach`) and the developer documented the substitute check | No code change; keep the reset in Task 51 (`story-8-assignment.spec.ts` `beforeEach`) as that task's document already states |
| 3 | Nit | Test support | `test/functional/support/deckServers.ts` line 12 | `PLAYWRIGHT_LAYOUT_DIRECTORY` is exported but no module outside `deckServers.ts` imports it yet (only `playwrightLayoutFile` uses it) | Use it in the Task 50/51 residue assertions, or drop the export there |
| 4 | Nit | Tests | `test/functional/story-7-acceptance.spec.ts` keyboard test (870-876) | The design wording "each focused element lies inside that slot" is implemented more strictly as "the slot's `deck-button > button` root is focused"; a future plugin whose focus target is an inner element would fail although it satisfies the wording | None today (all three interactive plugin classes focus their root); keep in mind for new plugin types |

### Risks
- Task 51 mutates `build/playwright-layouts/8437.json` and `8438.json` through the real `PUT /layout`; until its `beforeEach` reset exists, a direct `npx playwright test` without `npm run build` reuses a stale saved layout for those two servers (documented; no effect on 8429-8436 because each server now owns its file, and `npm run test:functional` wipes `build/`). Likelihood low, impact medium on `story-8-assignment.spec.ts` only — mitigated by Task 51's scheduled reset.
- Story 9 adding H2 Fuel / QT Fuel to `SHARED_LAYOUT` will make `captionOfSharedButton` throw (Finding 1) — likelihood certain when Story 9 lands, impact a red story-7 spec; reduce by folding Finding 1 into Task 50/Story 9.
- Ten web servers start per suite run; suite time grew from 1.0 to 1.1 min, no timeout pressure observed (already recorded in the design).

### Recommended actions
- No change required before commit; release for commit.
- Follow-up (Task 50 / Story 9): replace the if-chain caption mapping in `story-7-acceptance.spec.ts` with registry-derived stops (Finding 1).
- Follow-up (Task 51): keep the `beforeEach` `PUT /layout` reset for 8437/8438 (Finding 2).
- Optional Nit cleanup: `PLAYWRIGHT_LAYOUT_DIRECTORY` export (Finding 3).

### Open questions
- None.
