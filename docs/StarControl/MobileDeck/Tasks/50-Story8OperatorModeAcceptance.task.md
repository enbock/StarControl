# Task 50 — Story 8 operator mode acceptance tests and the Story 3-7 un-skips

## Dependencies

Task 43, Task 48, Task 49

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Pin the operator mode acceptance criteria at both viewports (harness and the real shared page 8435/8436) in the AC-named Story 8 acceptance spec, and replace the five `test.skip` entries of Stories 3-7 with real tests.

## Files to create / change

- `test/functional/story-8-acceptance.spec.ts` (new; operator mode part)
- `test/functional/story-3-acceptance.spec.ts` (AC 4 skip -> real test)
- `test/functional/story-4-acceptance.spec.ts` (edit-mode skip -> real test)
- `test/functional/story-5-acceptance.spec.ts`, `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts` (the "Given the button is assigned" skip -> real test each)

## Implementation instructions

### `story-8-acceptance.spec.ts` — operator mode part

Own `test = base.extend<{ pageErrors: string[] }>` with the auto fixture (not the `support/deckPage.ts` `test`: the shared page has many focusable buttons), `test.use({ launchOptions: { args: BROWSER_ARGS } })`, a `for (const viewport of VIEWPORTS)` loop with `test.use({ viewport: viewport.size })`, imports from the support modules (`deckPage`, `deckViewPage`, `deckServers`, `contrast`) and no spec-local copies of shared helpers.

1. **AC 1 harness**: snapshot with slots 0..8 = the nine operator types (from `OPERATOR_MODE_BUTTON_TYPES` / `SHARED_LAYOUT`), `operatorMode: null` -> each slot has one native `button` root with `data-button-type` = its type, caption = the catalog caption, `getComputedStyle(glyph).maskImage` pathname ending `/icons/<catalog icon>`, `aria-label` `<CAPTION> INACTIVE`; the nine captions and the nine mask paths are pairwise distinct; `servedIcons` contains the nine icon files; no tile has `aria-pressed` or an `aria-live` ancestor.
2. **AC 2 / AC 4 harness**: `operatorMode: 'flight'` -> slot 0 `data-state="active"`, accent `#00e6b0`, glyph `rgb(0, 230, 176)`, marker `visibility: visible`, `aria-label` `FLIGHT ACTIVE`; the other eight `inactive` (`#9fb0c2`, `rgb(159, 176, 194)`, marker hidden, `... INACTIVE`); `operatorMode: 'missile'` -> only slot 3 active; `operatorMode: null` -> none active, no tile `disabled`/`inert`, all still native buttons.
3. **AC 1 fit and contrast at this viewport**: for all nine tiles the caption is one line inside the face, the glyph a non-zero square inside the content box, the marker inside the slot, the content without scroll overflow; active and inactive keep the same glyph box; glyph/ring/marker colours against the tile `#1a222c` >= 3:1, caption >= 4.5:1 (ratio in the assertion message).
4. **AC 2 / APG harness**: `getByRole('button', { name: 'FLIGHT ACTIVE' })` and `'FLIGHT INACTIVE'` find the flight button in the matching state; after `Tab` the focused operator button shows the inside focus ring (`solid`, 2px, offset `-6px`, band inside the slot) and `Enter` / `Space` each send one request; the same node stays focused across active -> inactive.
5. **AC 3 / AC 4 harness**: mock `/action` accepted: click the flight tile -> one `POST` `{"command":"operator-mode-flight"}`, no warning, active unchanged until a snapshot with `operatorMode: 'combat'` (slot 0 inactive, slot 1 active, one request total); mock a refused answer: click -> warning visible (~1.5 s), gone within 1 s, state unchanged.
6. **AC 1-4 on 8435**: first snapshot slots equal `SHARED_LAYOUT`; the operator slots (indexes derived with `SHARED_LAYOUT.indexOf`) show their captions; over one observation window of about 8 s sampling every 50 ms: each of the nine modes is seen active at least once (not strictly once - the 6 s cycle repeats flight and none inside an 8 s window), `none` (zero active tiles) is seen, at most one operator tile is active in every sample, and every active tile sits in the slot of the mode it names; a real tap on an operator tile sends `POST /action` `{"command":"operator-mode-<mode>"}` (the mode currently shown as active on that tile or the tile's own mode), response 200 `{"status":"accepted"}`, no warning after the settle, and the highlight keeps following the demo cycle.
7. **AC 4 on 8436**: an operator slot shows `<CAPTION> OFFLINE` in `<deck-offline-banner>` with no button and no `deck-button` (sanity on one or two modes; the caption/word contrast is already pinned by the Story 3/6/7 specs).

### Replaced skips

- **`story-3-acceptance.spec.ts` AC 4** (inside its viewport loop): harness, offline snapshot with slot 0 = `stub-probe`; `mockLayoutEndpoint` 200; enter edit mode (Settings), click slot 0's edit button -> picker, pick `quantum-travel` (`[data-button-type="quantum-travel"]`) -> request body `{"slots":["quantum-travel",null x 14]}`, dialog closed, edit mode still on; push an offline snapshot with the new slots -> slot 0 shows `<deck-offline-banner>` caption `QDRIVE`, word `OFFLINE`; leave edit mode.
- **`story-4-acceptance.spec.ts` AC 1 / AC 5** (where the skip sits): harness, online snapshot slot 0 = `stub-probe`, mock `/action` accepted; enter edit mode; clicking the centre of the tile (the edit button) sends no `/action` request (non-retrying count after the negative settle) and shows no warning, and opens the picker (close it with Escape); leave edit mode and click the tile -> one request (positive control).
- **`story-5-acceptance.spec.ts`** ("Given the button is assigned"): harness with empty slots -> edit mode -> slot 0's edit button -> pick `quantum-travel` (mock `/layout` recorded with `{"slots":["quantum-travel",null x 14]}`) -> push a snapshot with slot 0 = `quantum-travel` and `quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }` -> slot 0 shows `QDRIVE`, `0:42`, `8.39 Gm`; leave edit mode. Keep the file-level position of the skip (default viewport, own base and `pageErrors` fixture).
- **`story-6-acceptance.spec.ts`**: same shape -> pick `gear-toggle` -> snapshot with `gear: 'deployed'` -> slot 0 shows the GEAR face with `data-state="deployed"` and the art; leave edit mode.
- **`story-7-acceptance.spec.ts`**: same shape -> pick `decouple-toggle` -> snapshot with `ifcsCoupled: true` -> slot 0 shows `COUPLED`; leave edit mode.

## Constraints

- Spec-only task: no production, config or support change (if a helper is missing, reuse the Task 47/48 exports; extend `support/deckViewPage.ts` only inside this task if strictly needed and note it).
- The 8435/8436 tests are read-only: no pick and no `/layout` request there (the exact picker list test is Task 51).
- No comments; no fixed sleeps for the demo cycle; no spec-local copies of moved helpers.

## Verification

- `npm run typecheck`, `npm run test:functional` green with ten servers; the five earlier skips are gone (the suite shows no skipped test naming Story 8 for these).
- 8435: the observation sees all nine modes and `none` within the window; the real operator tap answers 200 accepted.
- Mutation checks: removing the operator active CSS rule fails the harness state assertions; moving a mode's mask to another file fails test 1; making operator tiles `disabled` when no mode is reported fails test 2; reverting one un-skip to a skip is visible in the skip count.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `17f3aca` (Task 49), not committed. Spec-only: no production, config or support change; no new dependency; no comment.

### Files

- `test/functional/story-8-acceptance.spec.ts` (new, operator mode part): own `test = base.extend<{ pageErrors: string[] }>` auto fixture, file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, one `for (const viewport of VIEWPORTS)` loop with `test.use({ viewport: viewport.size })`; imports from `support/deckPage.ts`, `support/deckViewPage.ts`, `support/deckServers.ts`, `support/contrast.ts`, `support/stateSnapshots.ts`, `support/pageErrors.ts` and the catalog; 8 tests per viewport (16 tests):
  1. AC 1 harness: slots 0..8 from `OPERATOR_MODE_BUTTON_TYPES`, `operatorMode: null`; per tile one native `button` root (`type="button"`), `data-button-type`, catalog caption, `aria-label` `<CAPTION> INACTIVE`, glyph `maskImage` pathname `/icons/<catalog icon>`, no `aria-pressed`, no `aria-live` on the tile or its ancestors; captions and mask paths pairwise distinct; `servedIcons` polled to the nine catalog icon files (fresh harness starts `[]`).
  2. AC 2 / AC 4 harness: a shared `expectOperatorHighlight(page, activeMode, label)` asserts for all nine tiles `data-state`, `aria-label`, `--button-accent` (`#00e6b0` / `#9fb0c2`), glyph and marker colours (`rgb(0, 230, 176)` / `rgb(159, 176, 194)`), marker `visibility` (`visible` / `hidden`) and not `disabled` / not `inert`: `flight` -> slot 0 active and eight inactive, `missile` -> the missile tile (catalog index) active and the rest inactive, `null` -> none active and all still native buttons.
  3. AC 1 fit and contrast: all nine tiles caption one line inside the face, glyph a non-zero square inside the content box, marker inside the slot and clear of the glyph, content without scroll overflow; glyph, marker and ring (`rgbStringOf(accent)` token) >= 3:1 and caption >= 4.5:1 on the tile via `contrastOnTile` with the ratio in every message; a second snapshot with `operatorMode: null` keeps each tile's glyph box (`sameFrame` within 0.5 px).
  4. AC 2 / APG: `getByRole('button', { name: 'FLIGHT ACTIVE' })` and `'FLIGHT INACTIVE'` find the flight tile in the matching state; `Tab` focuses the flight tile first; outline `solid`, 2px, offset `-6px` and the band inset 4 px inside the slot; `Enter` and `Space` each send one `POST /action` `{"command":"operator-mode-flight"}`; the same element handle stays focused and connected across active -> inactive -> active.
  5. AC 3 accepted tap: flight in slot 0 and combat in slot 1; click the flight tile -> one `POST /action` `{"command":"operator-mode-flight"}`, no warning, flight stays active until the snapshot with `operatorMode: 'combat'` (slot 0 inactive, slot 1 active, one request total).
  6. AC 4 refused tap: warning `role=status` visible after the settle, tile report unchanged, still visible after 1300 ms, gone within 1000 ms, report unchanged.
  7. AC 1-4 on 8435: first snapshot slots equal `SHARED_LAYOUT`; operator slot indexes via `layoutSlotIndex` (`SHARED_LAYOUT.indexOf`), each slot state `button`, `data-button-type` and caption; one 8000 ms observation sampled every 50 ms in the page (`collectOperatorSamples`): at most one active operator tile in every sample, every active tile names a catalog type and sits in that type's own slot, all nine modes seen active at least once, a zero-active sample seen; a real click on the operator tile currently shown as active -> `POST /action` `{"command":"<tile type>"}`, 200 `{"status":"accepted"}`, exactly one `POST /action`, no warning after the settle; poll until another mode is active (8 s, 50 ms). Read-only: no pick and no `/layout` request.
  8. AC 4 on 8436: first snapshot offline, slots equal `SHARED_LAYOUT`; the flight and salvage slots show `<deck-offline-banner>` caption + `OFFLINE`, no `deck-button`, no `button`.
- `test/functional/story-3-acceptance.spec.ts`: the AC 4 skip inside the viewport loop became the harness offline edit-mode assignment test (offline snapshot slot 0 `stub-probe`; mocked `PUT /layout` recording `{"slots":["quantum-travel",null x 14]}`; enter edit mode, pick `button[data-button-type="quantum-travel"]`; dialog hidden, edit mode still `on`; new offline snapshot shows the banner caption `QDRIVE` and word `OFFLINE`; leave edit mode).
- `test/functional/story-4-acceptance.spec.ts`: the file-level AC 1 / AC 5 skip became the edit-mode no-action test (online snapshot slot 0 `stub-probe`, mocked `/action` accepted; enter edit mode; click the slot centre (the edit button) -> `Assign slot 1` dialog opens, non-retrying `endpoint.count()` 0 after the 200 ms negative settle, no warning; Escape closes the dialog; leave edit mode; click the slot centre -> one `POST /action` `{"command":"gear-toggle"}`, no warning).
- `test/functional/story-5-acceptance.spec.ts`: the file-level "Given the button is assigned" skip became a real test (default viewport): harness empty slots -> edit mode -> slot 0 edit button -> pick `quantum-travel` (mocked PUT body `{"slots":["quantum-travel",null x 14]}`) -> snapshot with slot 0 `quantum-travel` and `quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }` -> `<button-face>` `data-state="traveling"`, caption `QDRIVE`, values `0:42` and `8.39 Gm`; leave edit mode.
- `test/functional/story-6-acceptance.spec.ts`: same shape: pick `gear-toggle` (PUT body `{"slots":["gear-toggle",null x 14]}`) -> snapshot with `gear: 'deployed'` -> root `data-state="deployed"`, caption `GEAR`, `<gear-art>` and `<gear-art-glyph>` present; leave edit mode.
- `test/functional/story-7-acceptance.spec.ts`: same shape: pick `decouple-toggle` (PUT body `{"slots":["decouple-toggle",null x 14]}`) -> snapshot with `ifcsCoupled: true` -> root `data-state="coupled"`, caption `DECOUPLE`, value `COUPLED`; leave edit mode. Folded Task 49 review Minor 1: `SHARED_TAB_CAPTIONS` and `expectedTabStops()` now derive the interactive types and captions from `createDeckButtonRegistry().plugins()` filtered on `command !== null` (`INTERACTIVE_PLUGINS`, `INTERACTIVE_CAPTION_BY_TYPE`); `captionOfSharedButton()` and the `OPERATOR_MODE_ENTRIES` import were removed, so a display-only type added to `SHARED_LAYOUT` in Story 9 is skipped by the Tab walk instead of throwing, and a dropped interactive type fails the pinned caption sequence.
- New imports in the four edited story specs (all existing exports): `story-3` `BUTTON_TYPE_ATTRIBUTE`, `DECK_PAGE_TAG`, `DECK_PICKER_TAG`, `EDIT_MODE_ATTRIBUTE`, `EDIT_MODE_ON_VALUE`, `PICKER_OPTIONS_TAG`, `QDRIVE_CAPTION`, `QUANTUM_TRAVEL_TYPE`, `enterEditMode`, `leaveEditMode`, `mockLayoutEndpoint`, `openPickerForSlot`; `story-4` `boxOf` (deckPage), `enterEditMode`, `leaveEditMode`; `story-5`/`story-6`/`story-7` the same ten `deckViewPage` exports plus `emptySlots` (stateSnapshots).

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 418/418.
- `npm run build` + `npm run build:harness` -> exit 0 (`dist/site/deck.js` 28423 B, `deck.css` 12980 B, `build/harness/deck-view-harness.js` 30819 B, byte-identical to Task 49 - no production change).
- `npm run test:functional` -> exit 0; 265 tests, 265 passed / 0 skipped (1.2 min, ten servers 8429-8438). Before: 249 tests, 243 passed / 6 skipped. `story-8-acceptance.spec.ts` 16/16; the five replaced skips pass (story-3 AC 4 at both viewports, story-4, story-5, story-6, story-7 file-level); no `test.skip`/`test.fixme` left in `test/functional`; no `starcontrol-layout.json` in the repository root and no `build/playwright-layouts/` after the run.
- Targeted runs: `npx playwright test story-8-acceptance` -> 16 passed (16.6 s); `--repeat-each=2` -> 32 passed (25.7 s); `npx playwright test story-3-acceptance story-4-acceptance story-5-acceptance story-6-acceptance story-7-acceptance` -> 123 passed (38.6 s).
- Mutation checks (all reverted):
  1. removing `deck-button > button[data-state="active"]` from `deck.css` (site rebuilt) -> story-8 test 2 fails at both viewports (`flight reported: flight`: Expected `#00e6b0`, Received `#4db8ff`).
  2. flight catalog icon changed to `icon_common_mode_scm_gun.svg` (harness rebuilt) -> story-8 test 1 fails at both viewports (`flight: the glyph mask uses the catalog icon`: Expected `/icons/icon_common_mode_scm_gun.svg`, Received `/icons/icon_common_mode_scm_fly.svg`).
  3. `OperatorModePlugin` setting `disabled` when `operatorMode == null` (harness rebuilt) -> story-8 test 2 fails at both viewports (`no operator mode: missile: not disabled`: Expected false, Received true).
  4. `test.skip` put on the story-4 file-level un-skip -> `npx playwright test story-4-acceptance` shows `1 skipped` (25 passed).
  5. after the story-7 registry derivation: `SHARED_LAYOUT` losing the last operator type -> story-7 keyboard-order test fails at both viewports (expected caption sequence misses `SALVAGE`).

### Deviations and implementation notes

- The two real-page tests (8435/8436) sit inside the `VIEWPORTS` loop like the Story 6/7 real-page tests, so the 8 s observation runs once per viewport (about +17 s suite time; suite 1.2 min).
- Test 6 waits (poll, 8 s budget) for an operator tile currently shown as active and clicks it; the expected body is `{"command":"<that tile's data-button-type>"}` (the tile's own mode, which is the mode it names). A demo step may advance between the read and the click; the click still sends the tile's command, so the body is pinned to the tile type rather than to a mode observed earlier.
- `expectOperatorHighlight` also pins the marker colour (`rgb(0, 230, 176)` / `rgb(159, 176, 194)`) and the fit test also asserts the marker clear of the glyph (as in `operator-mode-harness.spec.ts`), beyond the literals of items 2 and 3.
- 8436 checks two operator slots (flight and salvage, `OFFLINE_OPERATOR_ENTRIES`); contrast of the offline banner stays pinned by the Story 3/6/7 specs.
- `story-8-acceptance.spec.ts` keeps its operator-tile reading helpers (`readOperatorTile`, `maskImagePath`, `readOutline`, `sameFrame`, `isFocusedAndConnected`, `collectOperatorSamples`, `readActiveOperatorTiles`, `waitForActiveOperatorTile`, `expectOperatorHighlight`, `layoutSlotIndex`) local, the same pattern as `operator-mode-harness.spec.ts`; `support/deckViewPage.ts` and the other support modules are unchanged. The Task 43 review Minor (moving the duplicate operator helpers into support) stays open for a hygiene task.
- Task 49 review Minor 1 is folded into `story-7-acceptance.spec.ts` (see Files); the Task 49 Nit `PLAYWRIGHT_LAYOUT_DIRECTORY` was not touched (Task 50 has no residue assertion that needs it).
- Manual checks stay manual and pending: live `ListTriggerableActions` for the nine operator mode commands (`v_enter_remote_turret_1`, `v_set_missile_mode` most likely to change) and for the Story 6/7 commands, real-game taps, physical-phone checks (operator captions incl. `QUANTUM NAVIGATION`, edit-mode look, picker grid).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `17f3aca` (Task 49) - new `test/functional/story-8-acceptance.spec.ts` (893 lines, 8 tests x 2 viewports), edited `story-3/4/5/6/7-acceptance.spec.ts`, `MobileDeck.feature.md` Task Breakdown line only, `Task-50` notes, `.agent/MEMORY.md`. No production, config or support file in the change set.
- Verification: `npm run typecheck` exit 0; `npm test` exit 0 (418/418); `npm run build` exit 0 (`dist/site/deck.js` 28423 B, `deck.css` 12980 B, byte-identical to Task 49); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 30819 B, byte-identical); `npm run test:functional` exit 0 (265 passed, 0 skipped, 0 failed, 1.2 min, ten servers); `npx playwright test story-8-acceptance --repeat-each=2` 32 passed (25.6 s); `--list` shows the 16 Story 8 tests (8 x 2 viewports) and the 5 replaced entries (story-3 AC 4 at both viewports, story-4, story-5, story-6, story-7); grep for `test.skip`/`test.fixme`/`test.only` in `test/functional` -> no matches; after the runs no `starcontrol-layout.json` in the repository root and no `build/playwright-layouts/`. Mutation checks are the Developer's evidence (production code is not modified in review); the assertions were read for non-vacuity: exact command bodies, computed accent/glyph/marker colours, mask pathnames, `servedIcons` poll, `getByRole` accessible names, computed outline values, slot geometry, `SHARED_LAYOUT` equality and the demo-cycle sampling.

### Architecture
- Compliant. Test-only change: no production, config or support change; build artifacts byte-identical to Task 49. Spec lives in `test/functional/` with the project naming convention, imports the shared support modules (`deckPage`, `deckViewPage`, `deckServers`, `contrast`, `stateSnapshots`, `pageErrors`) and the pure catalog; its own `pageErrors` auto fixture and `BROWSER_ARGS` file-level `test.use` follow the Task instruction and the Story 6/7 specs. The operator-tile reading helpers stay local, the same pattern as `operator-mode-harness.spec.ts` (Task 43 review follow-up still open, see finding 2). The `story-7-acceptance.spec.ts` keyboard-order test now derives `SHARED_TAB_CAPTIONS`/`expectedTabStops()` from `createDeckButtonRegistry().plugins()` filtered on `command !== null` (Task 49 review Minor 1): the display-only `quantum-travel` tile is skipped, and the registry captions/order remain pinned by `createDeckButtonRegistry.test.ts` (12 plugins, per-plugin caption and command), so the DOM walk is still checked against an independently pinned expectation. No comments added in any touched file; the 5 replaced skips are real tests with concrete expectations (mocked `PUT /layout` body equality, dialog close, edit-mode attribute still `on`, tile content from the following snapshot, positive-control POST after leaving edit mode).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / documentation consistency | `test/functional/story-8-acceptance.spec.ts:285-301` (test `AC 2 / AC 4`), `test/functional/operator-mode-harness.spec.ts:183-244`, `MobileDeck.feature.md:959` | AC 4 "the buttons stay tappable" with `operatorMode: null` is only checked structurally (`disabled`/`inert` absent, native button root); no tap is exercised while no mode is reported, although the Feature doc AC row 4 says "harness: `operatorMode: null` -> ... tap sends the command". | After the `null` snapshot in the story-8 test 2 (or in the operator-mode harness test) tap one tile against a mocked accepted `/action` and expect one `POST /action` with that tile's type; or align the Feature doc row 4 wording. |
| 2 | Minor | Tests (duplication) | `test/functional/story-8-acceptance.spec.ts:712-893` | Adds another copy of the operator/focus reading helpers: `readOperatorTile`, `maskImagePath` (now 3 specs), `readOutline` (3), `sameFrame` (3), `isFocusedAndConnected` (5), `layoutSlotIndex` (2). Within the task constraints (these helpers were never moved into `support/`) and already tracked as the open Task 43 review Minor. | Fold the helper move into `support/deckViewPage.ts` in a hygiene task before Task 51 adds the edit-mode/assignment spec, so the copies do not grow further. |
| 3 | Nit | Clean code (DRY) | `test/functional/story-8-acceptance.spec.ts:145,151` | `ARIA_LABEL_ATTRIBUTE` and `ACCESSIBLE_NAME_ATTRIBUTE` both hold `'aria-label'`. | Keep one constant and use it for both reads and assertions. |
| 4 | Nit | Clean code (KISS) | `test/functional/story-8-acceptance.spec.ts:870-877` | `readActiveOperatorTiles` calls `collectOperatorSamples(..., 0, ...)`, which starts a 50 ms `setInterval` and clears it synchronously to read one sample. | Extract a single-sample `readActiveTiles` evaluate and call it directly (and from `collectOperatorSamples`). |

### Risks
- The 8435 test adds two 8 s in-page observation windows (about +17 s suite time, documented as a deviation). Margin is sound (12 x 500 ms = 6 s demo cycle vs 8 s window, ~10 samples per step); under a heavily loaded machine late `setInterval` callbacks could thin the samples. Likelihood low, impact a flaky Story 8 test. Reduce by keeping `workers: 4` and, if it ever flakes on a slower machine, sampling at one viewport only (the highlight is viewport-independent) or widening the window to 9 s.
- The mutation checks (CSS rule removal, mask swap, disabled injection, re-skipping, layout shrink) were not re-run in review because they require editing production code; their outcomes are the Developer's reported evidence. The assertions read as specific enough to fail on those mutations (exact `#00e6b0`/`#9fb0c2` and `rgb(...)` values, `/icons/<catalog icon>` pathnames, `not disabled`/`not inert`, the pinned caption sequence).
- Manual checks (live `ListTriggerableActions` for the nine operator mode commands, real-game taps, physical-phone captions/edit-mode/picker look) remain open as documented; they do not affect this spec-only task.

### Recommended actions
- None blocking for commit. Optional follow-ups: (1) tap in the `operatorMode: null` state or align the Feature doc row 4; (2) move the duplicated operator/focus helpers into `support/deckViewPage.ts` with the next hygiene task; (3-4) the two Nits.

### Open questions
- None.
