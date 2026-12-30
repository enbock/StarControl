# Task 40 — Story 7 acceptance tests

## Dependencies

Task 37, Task 38, Task 39

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Pin Story 7's four acceptance criteria at both viewports in an AC-named acceptance spec (deck-view harness with the real plugin), prove the real DECOUPLE button on the production page on the shared pair 8435 (demo) and 8436 (offline), and name the Story 8 edit-mode assignment as `test.skip`.

## Files to create

- `test/functional/story-7-acceptance.spec.ts` (new)

## Implementation instructions

### Spec setup

- Own `test = base.extend<{ pageErrors: string[] }>` with the `pageErrors` auto fixture (`recordPageErrors` from `support/pageErrors.js`; `expect(pageErrors).toEqual([])`), like `story-6-acceptance.spec.ts`. Do **not** use the `test` of `support/deckPage.ts`: its `accessibilitySmoke` auto fixture pins exactly one focusable control, and the shared real page has three focusable controls (GEAR, DECOUPLE, Settings).
- `test.use({ launchOptions: { args: BROWSER_ARGS } })` at file level; a `for (const viewport of VIEWPORTS)` loop with `test.use({ viewport: viewport.size })`.
- Imports: from `support/deckPage.js` `SHARED_DECK_URL`, `OFFLINE_SHARED_DECK_URL`, `SLOT_COUNT`, `VIEWPORTS`, `BOX_TOLERANCE_PX`, `openDeckAt`, `watchStateSocket`, `expectSnapshotShape`, `boxOf`, `isInside`, `insetBox`; from `support/deckServers.js` `SHARED_LAYOUT`; from `support/contrast.js` `parseRgbColor`, `withOpacity`, `compositeOver`, `contrastRatio`, `type Surface`, `contrastOnTile`, `rgbStringOf`; from `support/deckViewPage.js` `DECOUPLE_TOGGLE_TYPE`, `DECOUPLE_CAPTION`, `QUANTUM_TRAVEL_TYPE`, `GEAR_TOGGLE_TYPE`, `GEAR_CAPTION`, `BUTTON_FACE_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_VALUE_TAG`, `DATA_STATE_ATTRIBUTE`, `BUTTON_SLOT_STATE`, `OFFLINE_SLOT_STATE`, `EMPTY_SLOT_STATE`, `OFFLINE_BANNER_TAG`, `ACTION_WARNING_TAG`, `DECK_SLOT_TAG`, `DECK_BUTTON_TAG`, `FIRST_SLOT_INDEX`, `BROWSER_ARGS`, `NEGATIVE_SETTLE_MS`, `openDeckViewHarness`, `mockActionEndpoint`, `slotAt`, `slotsWith`, `recordActionRequests`, `activeElementInSlot`, `anyActiveElementInSlot`; from `support/stateSnapshots.js` `offlineStateSnapshot`, `onlineStateSnapshot`, `type OnlineStateSnapshot`, `type OnlineStateSnapshotOptions`. No spec-local copies of shared helpers or constants.
- Layout-derived values: `const DECOUPLE_SLOT_INDEX = SHARED_LAYOUT.indexOf(DECOUPLE_TOGGLE_TYPE);` (2 today), `const QDRIVE_SLOT_INDEX = SHARED_LAYOUT.indexOf(QUANTUM_TRAVEL_TYPE);` (0), `const GEAR_SLOT_INDEX = SHARED_LAYOUT.indexOf(GEAR_TOGGLE_TYPE);` (1), and the placeholder indexes `SHARED_LAYOUT.map((entry, index) => (entry === null ? index : -1)).filter((index) => index >= 0)`. Throwing if an index is negative keeps the spec honest when the layout grows.
- Constants: words `COUPLED` / `DECOUPLED`, state keys `coupled` / `decoupled` / `unavailable`, colours `#00e6b0` (accent token, trimmed) / `rgb(0, 230, 176)` and `#fac848` / `rgb(250, 200, 72)`, unavailable accent `#2c3947` and muted value `rgb(125, 139, 153)`, `DECOUPLE_COMMAND_BODY = '{"command":"decouple-toggle"}'`, `ACCEPTED_OUTCOME_BODY`, `REFUSED_OUTCOME_BODY`, thresholds `MIN_TEXT_CONTRAST = 4.5`, `MIN_RING_CONTRAST = 3`, `OFFLINE_WORD_MIN_CONTRAST = 3`, `OFFLINE_CAPTION_MIN_CONTRAST = 4.5`, `SLOT_OFFLINE_OPACITY = 0.55`, `CYCLE_SHAPES = ['coupled', 'decoupled', 'unavailable']`, `CYCLE_TIMEOUT_MS = 8000`, `VALUE_BUDGET_MS = 1000`, `POLL_INTERVAL_MS = 50`, outline `solid` / `2px` / `-6px`, `OUTLINE_BAND_INSET_PX = 4`, `SETTINGS_BUTTON_NAME = 'Settings'`, `OK_STATUS = 200`, `ACCEPTED_BODY = '{"status":"accepted"}'`.

### Harness tests (deck-view harness, slot 0 = `decouple-toggle`, deterministic snapshots)

1. **AC 1 - the two states show their word, ring colour and accessible name**: `ifcsCoupled: true` -> slot `data-state="button"`; face root `button[type="button"]` with `data-state="coupled"`; caption `DECOUPLE`; one `<button-face-value>` `COUPLED`; `aria-label` `DECOUPLE COUPLED`; computed `--button-accent` `#00e6b0` (trimmed); computed value colour `rgb(0, 230, 176)`. `ifcsCoupled: false` -> `data-state="decoupled"`, value `DECOUPLED`, `aria-label` `DECOUPLE DECOUPLED`, accent `#fac848`, colour `rgb(250, 200, 72)`. Assert the two states differ on state key, word, accent, value colour and name.
2. **AC 1 - fit and contrast at this viewport**: for both states and the unavailable state: the word line (a `Range` over the value text has one client rect), the `<button-face-value>` box and the face box lie inside the slot (tolerance `BOX_TOLERANCE_PX`); the content has no scroll overflow (`scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`); the caption lies inside the face. Contrast on the tile `#1a222c` (`contrastOnTile` with a `Surface` from the slot): state word >= 4.5:1, ring (`--button-accent` parsed from its hex token) >= 3:1, caption >= 4.5:1; unavailable `—` >= 4.5:1. Put the measured ratio in the assertion message. The `DECOUPLED` checkpoint at 1080 x 490 is the width risk.
3. **AC 2 - an accepted tap sends one decouple-toggle and leaves the word alone until telemetry moves it**: mock `/action` with `200` `{"status":"accepted"}`; snapshot `coupled`; click the native button -> exactly one request, method `POST`, content type `application/json`, body `{"command":"decouple-toggle"}`; after the negative settle no `deck-action-warning`; the face is still `coupled`, `COUPLED`, `DECOUPLE COUPLED`; send a `decoupled` snapshot -> `data-state="decoupled"`, `DECOUPLED`, `DECOUPLE DECOUPLED`, `rgb(250, 200, 72)`.
4. **AC 2 - a refused tap shows the warning briefly and leaves the state unchanged**: mock `200` `{"status":"refused","reason":"not-available"}`; click -> `<deck-action-warning>` appears (visible ~1.5 s after the response), is gone within 1 s after, the face is unchanged, and the warning sits in the slot outside the button with `role="status"`.
5. **AC 3 - a missing coupled setting shows the dimmed placeholder and stays a focusable native button**: `{ ifcsCoupled: null }` and `{ withVehicle: false }` -> face root `button[type="button"]` with `data-state="unavailable"` and `aria-label="DECOUPLE NO DATA"`; content holds exactly one `<button-face-value>` `—`; computed `--button-accent` `#2c3947` and value colour `rgb(125, 139, 153)` (contrast >= 4.5:1); `Tab` from the loaded harness page focuses the button. Cold start: a fresh harness whose first snapshot is `{ ifcsCoupled: null }` renders `—` immediately.
6. **AC 3 - the placeholder button sends decouple-toggle and shows a refused answer as a warning**: with `{ ifcsCoupled: null }`, mock accepted -> tap sends one `POST` body `{"command":"decouple-toggle"}`; mock refused -> tap shows the warning (~1.5 s) and clears it within 1 s; the face stays `unavailable`.
7. **AC 4 - the caption DECOUPLE is present in every state and on the offline banner**: caption `DECOUPLE` in `coupled`, `decoupled`, `unavailable`; an offline snapshot with slot 0 assigned -> slot `data-state="offline"`, banner caption `DECOUPLE`, word `OFFLINE`, slot text `DECOUPLE OFFLINE`, no `deck-button` and no `button`; a later online snapshot `decoupled` -> a fresh native button with `DECOUPLED`.
8. **Accessibility and readable text**: `getByRole('button', { name: 'DECOUPLE COUPLED' })`, `'DECOUPLE DECOUPLED'` and `'DECOUPLE NO DATA'` each find the button in that state; after `Tab` the button is focused and its outline is `solid` 2 px at offset `-6px`, with the outline band (button box inset by 4 px) inside the slot; no `aria-pressed`; no `aria-live` on the button or an ancestor; the face `textContent` reads `DECOUPLE COUPLED` / `DECOUPLE DECOUPLED` / `DECOUPLE —` (white-space separators present).

### Real-page tests on 8435 (`SHARED_DECK_URL`, demo + shared layout)

9. **Assignment and first state within 1 s**: `watchStateSocket`, `openDeckAt(page, SHARED_DECK_URL)`, await the first snapshot; `expectSnapshotShape`; `snapshot.state.slots` equals `SHARED_LAYOUT` (three ids, then `null`s); within `VALUE_BUDGET_MS` the decouple slot (`DECOUPLE_SLOT_INDEX`) is `data-state="button"` with caption `DECOUPLE` and a face root `data-state` in `CYCLE_SHAPES`; the QDRIVE slot shows the display-only face (no `button` in the slot, caption `QDRIVE`) and the GEAR slot a native `button` with caption `GEAR`; every placeholder index of `SHARED_LAYOUT` is an empty placeholder.
10. **AC 1-3 - the real tile walks through every shape of the demo cycle**: for each shape of `CYCLE_SHAPES` (`coupled`, `decoupled`, `unavailable`) `expect.poll(() => readDecoupleState(page), { timeout: CYCLE_TIMEOUT_MS, intervals: [POLL_INTERVAL_MS], message })` equals the shape (`readDecoupleState` returns the decouple slot's face root `data-state`, or `missing`, gated on the caption `DECOUPLE`). Each shape appears at least once per 6 s cycle; no start-step assumption.
11. **AC 2 on the real page**: `recordActionRequests(page)`; tap the decouple button and await the `/action` response: `POST`, content type `application/json`, body `{"command":"decouple-toggle"}`, status 200, body `{"status":"accepted"}`; after the negative settle no `deck-action-warning`; a further cycle shape is observed within `CYCLE_TIMEOUT_MS` (the word keeps following the demo cycle; "an accepted tap does not change the word" stays the harness test 3).
12. **Keyboard order**: `Tab` from the loaded page focuses the GEAR button (slot 1; the display-only QDRIVE tile in slot 0 is skipped), the next `Tab` the DECOUPLE button (slot 2), the next the Settings button.

### Real-page tests on 8436 (`OFFLINE_SHARED_DECK_URL`, offline + shared layout)

13. **Offline with the real buttons**: first snapshot offline with the `SHARED_LAYOUT` slots; the decouple slot `data-state="offline"`, `<deck-offline-banner>` with caption `DECOUPLE` and word `OFFLINE`, text `DECOUPLE OFFLINE`, no `deck-button`, no `button`, slot opacity `0.55`; word contrast >= 3:1 (large bold) and caption >= 4.5:1 (`contrastOnTile`); tapping the slot sends no `/action` request and leaves no active element in a slot; the placeholder indexes are empty placeholders; sanity: the QDRIVE slot reads `QDRIVE OFFLINE` and the GEAR slot `GEAR OFFLINE` (the shared layout's three buttons offline).

### Story 8 skip

14. `test.skip('Given the button is assigned: edit mode assignment, persistence and the saved server layout (Story 8)', async () => {});` at file level, like `story-5-acceptance.spec.ts` and `story-6-acceptance.spec.ts`.

## Constraints

- No production, config or support change in this task. A failing fit, contrast or focus assertion is a defect in Task 39's CSS/plugin and is reported, not loosened.
- Do not change `playwright.config.ts`, `support/` or any earlier spec.
- No comments; names carry intent; no fixed sleeps for the demo cycle; placeholder indexes and slot indexes come from `SHARED_LAYOUT`.

## Verification

- `npm run typecheck`, `npm run test:functional` green with eight servers; the new spec runs at both viewports and the earlier suites keep their results.
- 8435: the DECOUPLE tile shows `coupled`, `decoupled` and the `—` placeholder within one cycle per viewport; the first state appears within 1 s of the first snapshot; the tap sends the real `POST /action` and no warning appears; the Tab order is GEAR, DECOUPLE, Settings.
- 8436: `DECOUPLE OFFLINE` with the caption, no button, inert tap, contrast at both viewports.
- Mutation checks: `interactive: false` in `DecoupleTogglePlugin` fails tests 3, 5, 6 and 12; removing the `decoupled` colour rule fails test 1 and the fit/contrast checkpoint of test 2; removing `decouple-toggle` from `createDeckButtonRegistry()` leaves the slot a placeholder on 8435 and fails tests 9-11; the `DECOUPLED` word wrapping fails the fit assertion of test 2 at 1080 x 490.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no production, `playwright.config.ts`, `support/` or earlier-spec change (`git status` shows only the new spec besides docs). No Gemini consultation needed (the task follows the released Story 7 design without an open question).

### Files

- `test/functional/story-7-acceptance.spec.ts` (new, 1170 lines, 27 tests: 13 tests × 2 viewports + 1 file-level Story 8 skip, like `story-6-acceptance.spec.ts`):
  - setup: own `pageErrors` auto fixture (`recordPageErrors`, `expect(pageErrors).toEqual([])`), file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, `for (const viewport of VIEWPORTS)` with `test.use({ viewport: viewport.size })`. Layout-derived values: `DECOUPLE_SLOT_INDEX` (2), `QDRIVE_SLOT_INDEX` (0), `GEAR_SLOT_INDEX` (1) via `layoutSlotIndex(buttonType)` which throws when the layout has no such slot, and `PLACEHOLDER_SLOT_INDEXES` from `SHARED_LAYOUT` entries `=== null`.
  - harness tests (slot 0 = `decouple-toggle`): (1) AC 1 coupled/decoupled word, `button[type=button]` root state, caption `DECOUPLE`, one value, `aria-label`, trimmed `--button-accent` `#00e6b0` / `#fac848`, value colour `rgb(0, 230, 176)` / `rgb(250, 200, 72)`, plus the two states pairwise distinct on state key, word, accent, value colour and name; (2) AC 1 fit/contrast for coupled, decoupled and unavailable (`{ ifcsCoupled: null }`): one `Range` rect over the word, `button-face-value` box, face box inside the slot, caption inside the face, content scroll metrics, ring/word-use-the-state-colour pin, word and caption >= 4.5:1, ring (hex token parsed via `rgbStringOf`/`parseRgbColor`) >= 3:1, measured ratio in every message; (3) AC 2 accepted tap (one `POST` `application/json` `{"command":"decouple-toggle"}`, no warning after `NEGATIVE_SETTLE_MS`, face stays coupled/`COUPLED`/`DECOUPLE COUPLED` with the coupled colours, then a `decoupled` snapshot moves state, word, label, accent and value colour); (4) AC 2 refused tap (warning visible, `role="status"`, direct child of the slot outside the button, still visible after the wait, cleared via `expect.poll` within 1 s, face unchanged); (5) AC 3 placeholder for `{ ifcsCoupled: null }` and `{ withVehicle: false }` (native `button[type=button]`, `unavailable`, `DECOUPLE NO DATA`, one `<button-face-value>` inside `<button-face-content>` `—`, accent `#2c3947`, value colour `rgb(125, 139, 153)` and its contrast >= 4.5:1, `Tab` focuses it), plus the cold start: a fresh page in the same context (`page.context().newPage()`, closed in `finally`) opens the harness whose first snapshot is `{ ifcsCoupled: null }` and renders `—`; (6) AC 3 placeholder taps (accepted -> one `POST`; refused -> warning visible then cleared; face stays `unavailable`); (7) AC 4 caption `DECOUPLE` in coupled, decoupled, unavailable, offline banner `DECOUPLE OFFLINE` (no `deck-button`, no `button`, previous root disconnected) and reconnect to a fresh decoupled button; (8) accessibility (`getByRole('button', { name: 'DECOUPLE COUPLED' | 'DECOUPLE DECOUPLED' | 'DECOUPLE NO DATA' })` finds the focused button, outline `solid` `2px` `-6px`, button box inset by 4 px inside the slot, no `aria-pressed`, no `aria-live` on button or ancestors, `textContent` `DECOUPLE COUPLED` / `DECOUPLE DECOUPLED` / `DECOUPLE —`).
  - 8435 (`SHARED_DECK_URL`): (9) Assignment: `watchStateSocket` + `openDeckAt`, snapshot shape, `slots` equals `SHARED_LAYOUT`, within `VALUE_BUDGET_MS` the decouple slot is `button` with caption `DECOUPLE` and a face root state in `CYCLE_SHAPES`, the QDRIVE slot has the display-only `button-face` (no `button`) with caption `QDRIVE`, the GEAR slot a native `button` with caption `GEAR`, every placeholder index empty; (10) AC 1-3 cycle walk `coupled`, `decoupled`, `unavailable` via `expect.poll(() => readDecoupleState(page), { timeout: 8000, intervals: [50] })`, `readDecoupleState` returns the decouple face root `data-state` or `missing`, gated on the caption `DECOUPLE`; (11) AC 2 real tap via `recordActionRequests`, `POST`, `application/json`, `{"command":"decouple-toggle"}`, 200 `{"status":"accepted"}`, one recorded `POST /action`, no warning after the negative settle, a further cycle shape within 8 s; (12) Keyboard order: `Tab` -> GEAR, `Tab` -> DECOUPLE, `Tab` -> Settings (the display-only QDRIVE tile skipped).
  - 8436 (`OFFLINE_SHARED_DECK_URL`): (13) offline first snapshot with `SHARED_LAYOUT`, decouple slot `offline`, banner caption `DECOUPLE` / word `OFFLINE`, slot text `DECOUPLE OFFLINE`, no `deck-button`, no `button`, slot opacity 0.55, word >= 3:1 and caption >= 4.5:1 (`contrastOnTile`), inert tap (no `/action` request, no warning, no active element in the slot or any slot), the QDRIVE slot reads `QDRIVE OFFLINE` and the GEAR slot `GEAR OFFLINE`, placeholder indexes empty.
  - file-level `test.skip('Given the button is assigned: edit mode assignment, persistence and the saved server layout (Story 8)', async () => {});`.

### Folded follow-ups

- Task 39 review Nit 1 (byte count): `39-DecoupleTogglePlugin.task.md` Implementation Notes corrected to `dist/site/deck.js` 19195 B (re-measured in this task: 19195 B; `deck.css` 6970 B, `deck-view-harness.js` 21554 B, unchanged by Task 40).
- Task 39 review Nit 2 (warning timing slack): the new spec uses `RESPONSE_SETTLE_MS = 150`, `WARNING_STILL_VISIBLE_MS = 1200` (visible checkpoint at ~1.4 s after the response) and clears the warning through `expect.poll(() => warning.count(), { timeout: 1000, intervals: [50] })` instead of a 1000 ms retry interval, giving ~0.6 s slack before the 2 s timer and ~0.4 s after it. `decouple-toggle-harness.spec.ts` and `gear-toggle-harness.spec.ts` stay untouched (Task 40 constraint: no earlier spec change).

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 340/340 pass.
- `npm run build` -> exit 0 (`dist/site/deck.js` 19195 B, `dist/site/deck.css` 6970 B, unchanged); `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 21554 B).
- `npx playwright test test/functional/story-7-acceptance.spec.ts` -> 26 passed / 1 skipped (14.2 s).
- `npm run test:functional` -> exit 0; 212 passed / 6 skipped (51.6 s): 186 passed / 5 skipped before + 26 passed / 1 skipped new; eight servers started; earlier suites keep their results.
- `npx playwright test test/functional/story-7-acceptance.spec.ts --repeat-each=2` -> 52 passed / 2 skipped (20.1 s).
- Mutation checks (one at a time, site + harness rebuilt, restored, rebuilt; `git status` clean afterwards):
  1. `interactive: false` in `DecoupleTogglePlugin` -> 24 failed / 2 passed / 1 skipped: every test fails except the two Story 3 AC 1 offline tests; tests 3, 5, 6 and 12 are among them.
  2. the two `decoupled` rules removed from `deck.css` (accent and value colour) -> 6 failed: AC 1 states, AC 1 fit/contrast and AC 2 accepted tap at both viewports (`Expected: "#fac848", Received: "#4db8ff"`); the contrast thresholds alone still pass on the fallback cyan, which is why the fit checkpoints pin the state colours (see deviations).
  3. `registry.register(new DecoupleTogglePlugin())` removed from `createDeckButtonRegistry()` -> 26 failed (all 26 executed tests): the decouple slots on the harness and on 8435/8436 become empty placeholders (tests 9-11 among them, also 12 and 13).
  4. temporary `button-face-value` rule `font-size: clamp(1.1rem, 8vmin, 3rem); white-space: normal; overflow-wrap: anywhere;` -> the fit/contrast test fails at 1080 x 490 only: `decoupled: the word renders on one line` `Expected: 1, Received: 2`; 2700 x 1224 passes.

### Deviations and implementation notes

- Four support imports beyond the task's import list to avoid spec-local copies: `ACTION_ROUTE`, `QDRIVE_CAPTION`, `BUTTON_FACE_CONTENT_TAG` from `support/deckViewPage.js` (needed for the response wait, the QDRIVE caption sanity checks and the "content holds exactly one `<button-face-value>`" selector) and `type Box` from `support/deckPage.js` (the fit report's box fields).
- The AC 1 fit/contrast checkpoints also pin the state colours they measure (`--button-accent` token and value colour per checkpoint: `#00e6b0` / `rgb(0, 230, 176)`, `#fac848` / `rgb(250, 200, 72)`, `#2c3947` / `rgb(125, 139, 153)`). Without this, removing the `decoupled` colour rules would fail only test 1 (the fallback cyan ring and default value colour are readable), whereas the task's Verification expects the fit/contrast checkpoint of test 2 to fail as well; measured contrast is still taken from the rendered colours.
- The accepted answer body is one constant (`ACCEPTED_BODY`) reused as `ACCEPTED_OUTCOME_BODY` for the mocked `/action` answer, so both names the task lists exist without duplicating the literal.
- The cold start runs on a second page of the same browser context (`page.context().newPage()`, closed in `finally`) instead of reopening the harness on the same page, so the fresh harness receives exactly one snapshot; no `pageErrors` tracking on that short-lived page.
- `DECOUPLED` at 1080 x 490 measured well inside the tile (the fit assertion passes at both viewports); the phone check of glass legibility stays manual.
- Manual checks stay manual (`.agent/MEMORY.md` `## Follow-ups`): real-game tap on the DECOUPLE button and the live `ListTriggerableActions` check for `v_ifcs_vector_decoupling_toggle`, physical-phone check of the DECOUPLE tile (fit of `DECOUPLED` is pinned at 1080 x 490 here; green/amber legibility), OS forced-colors limitation of the gear art, QDRIVE `GM` choice, Story 8 seed reconciliation. Story 8/9: this spec derives the slot indexes and placeholder slots from `SHARED_LAYOUT` and throws when a button type disappears; when another interactive button joins the shared layout, `SHARED_LAYOUT` in `deckServers.ts` and this spec's 8435 keyboard-order expectation (GEAR, DECOUPLE, Settings) must be updated together.
- No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `test/functional/story-7-acceptance.spec.ts` (new, 1170 lines, untracked) and the doc diffs against `1c40e13`: `40-Story7AcceptanceTests.task.md` (Progress, Implementation Notes), `39-DecoupleTogglePlugin.task.md` (byte count 19189 -> 19195 B), `MobileDeck.feature.md` (Task 40 checkbox), `.agent/MEMORY.md` (current state, Task 40 entry, Task 40 facts, follow-ups). Unchanged and confirmed by `git status`: `src/`, `playwright.config.ts`, `test/functional/support/`, `webpack.config.js`, `package.json`, every earlier spec.
- Verification (2026-12-30, this review):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 340/340 pass.
  - `npm run build` -> exit 0; `dist/site/deck.js` 19195 B, `dist/site/deck.css` 6970 B (matches the corrected Task 39 notes); `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 21554 B.
  - `npm run test:functional` -> exit 0; 212 passed / 6 skipped (51.6 s), eight servers; `story-7-acceptance.spec.ts` 26 passed / 1 skipped.
  - `npx playwright test test/functional/story-7-acceptance.spec.ts --repeat-each=2` -> 52 passed / 2 skipped (20.2 s), no flake observed.
  - Independent mutation checks in a temporary copy of the repo (working tree untouched; copy deleted afterwards): (1) removing the two `decoupled` rules (accent + value colour) from `deck.css` -> the four AC 1 tests fail at both viewports (`decoupled: the ring uses the state colour` `Expected: "#fac848", Received: "#4db8ff"`), so the state-colour pin is non-vacuous; (2) `interactive: false` in `DecoupleTogglePlugin` -> 24 failed / 2 passed / 1 skipped (only the two offline tests pass), matching the developer's report.
  - Static: no `//` or `/*` comment, no `test.only`/`describe.only`, no `fit`/`fdescribe` in the new spec.
  - Story 7 AC mapping: AC 1 -> tests 1, 2 (harness) + 9, 10 (8435); AC 2 -> tests 3, 4, 6 (harness) + 11 (8435); AC 3 -> tests 5, 6 (harness, incl. cold start and `Tab` focus) + 10 (8435 placeholder step); AC 4 -> tests 7 (harness) + 9 (8435 caption) + 13 (8436 banner caption); "button is assigned" edit mode -> file-level `test.skip` naming Story 8, verbatim as instructed. Every AC has a named test at both 2700 x 1224 and 1080 x 490.

### Architecture

- Compliant. The task adds a test-only spec under `test/functional/`; no `src/` file, no config, no support module and no earlier spec changed (`git status`). No layer, dependency-direction, Core interface, UseCase/Response or Task-class question is touched. The spec imports only Playwright and `support/` modules (no production module), so the acceptance spec stays black-box; slot indexes (`layoutSlotIndex`), the placeholder set and the expected slots derive from `SHARED_LAYOUT`, and a missing layout entry throws loudly. File placement and naming follow the existing `story-N-acceptance.spec.ts` convention.
- No architecture violation found.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Clean code / DRY | `test/functional/story-7-acceptance.spec.ts:953` (`contrastOfHexToken`) | Reimplements the tile composite that `contrastOnTile(rgbStringOf(token), surface)` already provides (which `story-6-acceptance.spec.ts:415` uses as a one-liner), pulls four raw contrast helpers into the spec for it, and omits the foreground tile-opacity step `contrastOnTile` applies (equal today, online tile opacity is 1; would diverge on a dimmed tile). | Replace with `contrastOnTile(rgbStringOf(fit.accent), fit.surface)` and drop `compositeOver`, `withOpacity`, `parseRgbColor`, `contrastRatio` and `type Surface`-only helper. |
| 2 | Nit | Clean code / DRY | `test/functional/story-7-acceptance.spec.ts:1152` (`sitsInSlotOutsideButton`) | Third variant of the "refusal warning sits outside the button" check (`decouple-toggle-harness.spec.ts:501`, `gear-toggle-harness.spec.ts:723`); a local helper is justified because Task 40 forbids touching `support/` and earlier specs. | Fold one shared `warning sits in slot outside button` helper into `support/deckViewPage.ts` and use it in all three specs in a later hygiene task. |
| 3 | Nit | Documentation accuracy | `40-Story7AcceptanceTests.task.md` (Implementation Notes, test 2 summary) | The notes list "ring ... >= 3:1" for the fit/contrast test without noting that the `unavailable` checkpoint skips the ring check (`ringMinContrast: null`) and pins the slate edge token `#2c3947` instead; the Feature design defines the unavailable ring as `--slot-edge`, which cannot meet 3:1. | Add the unavailable-ring exception to the notes wording (or the follow-ups). |
| 4 | Nit | Naming | `test/functional/story-7-acceptance.spec.ts:168-169` | `ACCEPTED_OUTCOME_BODY = ACCEPTED_BODY`: two names for one literal, kept to mirror the task's constant list; without a comment (intentionally absent) the alias reads as accidental. | Keep one constant and use it in both places, or drop the alias when the task list is no longer the reference. |
| 5 | Nit | Documentation hygiene | `MobileDeck.feature.md:998` | Task 40 is ticked `[x]` in the Task Breakdown before review/commit (same pattern previously noted for Tasks 36-38; earlier tasks flipped it at commit). | Flip the checkbox at commit time, or accept the pattern as the developer's "status synchronized" convention. |
| 6 | Nit | Tests | `test/functional/story-7-acceptance.spec.ts:563` | The cold-start harness runs on a fresh `page.context().newPage()` that is not attached to the spec's `pageErrors` auto fixture, so a page error on that short-lived page would not fail the test (documented as a deviation). | Track `recordPageErrors(freshPage)` and assert it empty before closing the page. |

### Risks

- Demo-cycle and budget timing on the real page: test 9 polls 1000 ms from the first snapshot and tests 10/11 poll up to 8 s per shape against the 6 s demo cycle. Passed in the full suite and in `--repeat-each=2` (52/52 executed), but a heavily loaded CI machine could stretch the 1 s budget. Likelihood low; reduce by keeping the per-shape 8 s poll and never tightening `VALUE_BUDGET_MS`.
- Refused-tap timing: the visible checkpoint sits ~1.35 s after the response and the gone poll starts right after, leaving ~0.6 s before the 2 s warning timer and ~0.4 s after; better than the untouched Task 39 harness spec but still a timing window under parallel load (the suite runs `workers: 4`). Likelihood low, impact a flaky failure.
- Coupling to `SHARED_LAYOUT`: when Story 8/9 adds another interactive button to the shared layout, the 8435 keyboard-order test (`GEAR -> DECOUPLE -> Settings`) and the placeholder loop must be updated together with `SHARED_LAYOUT` in `deckServers.ts` (already recorded in `MEMORY.md` follow-ups); the slot indexes and the placeholder slots already derive from the layout and fail loudly if a type disappears.
- Manual checks stay unverified by automation: real-game tap and the live `ListTriggerableActions` check for `v_ifcs_vector_decoupling_toggle`, physical-phone check of the DECOUPLE tile (fit of `DECOUPLED` at 1080 x 490 is pinned here; green/amber legibility at the glass), Story 8 edit-mode assignment (only a `test.skip` by design).

### Recommended actions

- Release for commit as is; no code change required.
- Record findings 1-6 in `.agent/MEMORY.md` `## Follow-ups` (findings 3 and 5 can be fixed in the Task 40 notes / at commit time).
- After the commit Story 7 is complete; keep the shared-layout Tab-order rule and the manual Decouple checks in the follow-up list for Story 8.

### Open questions

- None blocking. (Not verified here: the developer's claimed targeted run time and the registry-removal mutation were not re-run; the registry removal is covered indirectly by re-running the full suite and by the two mutations re-verified above.)
- No Gemini consultation: test-only task with no architecture question and no unclear severity (all findings Nit).
