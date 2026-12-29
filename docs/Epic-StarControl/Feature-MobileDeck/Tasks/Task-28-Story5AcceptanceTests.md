# Task 28 — Story 5 acceptance tests

## Dependencies

Task 26, Task 27

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Pin Story 5's five acceptance criteria at both viewports in an AC-named acceptance spec (deck-view harness with the real plugin), prove the real QDRIVE button on the production page on 8431 (online, demo) and 8432 (offline) - closing the Story 2 real-button and Story 3 real-button offline follow-ups - name the Story 8 edit-mode assignment as `test.skip`, and fold the Task 23 review cleanup into the shared harness support module.

## Files to create / change

- `test/functional/story-5-acceptance.spec.ts` (new)
- `test/functional/support/deckViewPage.ts` (shared harness constants and helpers, QDRIVE selectors)
- `test/functional/deck-action-harness.spec.ts`, `story-3-acceptance.spec.ts`, `story-4-acceptance.spec.ts` (import the shared helpers; drop the `sentMessages` assertion)

## Implementation instructions

### Shared harness support (Task 23 review Minor 2 and Minor 1)

Move into `support/deckViewPage.ts` the constants and helpers currently copied verbatim across `deck-action-harness.spec.ts`, `story-3-acceptance.spec.ts` and `story-4-acceptance.spec.ts`: `BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets']`, `FIRST_SLOT_INDEX = 0`, `SECOND_SLOT_INDEX = 1`, `DATA_STATE_ATTRIBUTE = 'data-state'`, `BUTTON_SLOT_STATE = 'button'`, `OFFLINE_SLOT_STATE = 'offline'`, `QUANTUM_TRAVEL_TYPE = 'quantum-travel'`, `ACTION_WARNING_TAG = 'deck-action-warning'`, `ACTION_WARNING_TEXT = 'Action refused'`, `NEGATIVE_SETTLE_MS = 200`, plus `slotAt(page, slotIndex)`, `slotsWith(slotIndex, assignment)`, `onlineSnapshotFor(slotIndex, type)`, `anyActiveElementInSlot(page)` / `activeElementInSlot(page, slotIndex)` where the three specs define identical bodies. Keep spec-specific constants where they are (`STUB_PROBE_COMMAND`, `EXPECTED_REQUEST`, captions, timings other than `NEGATIVE_SETTLE_MS`). Import in all three specs - no spec-local copy left - and keep the test count and every assertion unchanged.

In `story-4-acceptance.spec.ts` drop `snapshotsBefore` and both `harness.sentMessages` length assertions (the page-to-socket message list is always empty and is not a snapshot count); AC 4 stays anchored by the assertions already in that test - after the accepted answer the displayed value, the `updates` counter and the absence of a warning are unchanged, and the next snapshot updates the value and `updates` to 2. Keep those assertions untouched. Do not rewrite `Task-23-Story4AcceptanceTests.md`; record the correction in this task's Implementation Notes.

Add the QDRIVE selectors next to the existing support exports: `BUTTON_FACE_TAG = 'button-face'`, `BUTTON_FACE_CAPTION_TAG = 'button-face-caption'`, `BUTTON_FACE_VALUE_TAG = 'button-face-value'`, `OFFLINE_BANNER_TAG = 'deck-offline-banner'`, `QDRIVE_CAPTION = 'QDRIVE'`.

### `story-5-acceptance.spec.ts`

Own file-level `pageErrors` auto fixture (`recordPageErrors` from `support/pageErrors.js`; `expect(pageErrors).toEqual([])`), `test.use({ launchOptions: { args: BROWSER_ARGS } })`, and a `for (const viewport of VIEWPORTS)` loop like `story-4-acceptance.spec.ts` (`test.use({ viewport: viewport.size })`). Slot 0 is assigned `quantum-travel`, slots 1..14 stay empty.

Harness tests (deck-view harness, deterministic snapshots):

1. **AC 1**: snapshot with `quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }` -> slot 0 `data-state="button"`; no `button` element inside the slot; `button-face` root with `data-state="traveling"`; `<button-face-caption>` text `QDRIVE`; two `<button-face-value>` elements with `0:42` and `8.39 Gm` (the game-unit casing: the test title names the game units, not the story's `GM`). A second snapshot with `etaSeconds: 3725`, `remainingDistanceM: 23_500_000` -> `1:02:05` and `23.50 Mm`.
2. **AC 2**: one snapshot per phase `off`, `idle`, `aligning`, `cooldown` -> the single value text is `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN` and the face root `data-state` equals the phase key.
3. **AC 3**: `quantumTravel: null`; `withVehicle: false`; `{ phase: null, etaSeconds: null, remainingDistanceM: null }` -> one value line `—` (em dash), face `data-state="unavailable"`, no other value text; traveling with `etaSeconds: null` -> also `—`.
4. **AC 4**: with `mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }))` tap (`locator.tap()`) and click the `button-face` -> zero `/action` requests after the negative settle, no `deck-action-warning`, no active element inside the slot; the slot has no `button` element. Press Tab from the focused Settings button 15 times: focus never lands inside slot 0 (the tile is not focusable).
5. **AC 5**: the caption `QDRIVE` is present in the traveling, state-word and unavailable snapshots, and in the offline snapshot (`QDRIVE OFFLINE`).
6. **Readable text and no live region**: face `textContent` is `QDRIVE 0:42 8.39 Gm` / `QDRIVE OFF` / `QDRIVE —` (white-space separators present); neither the slot, the face root nor an ancestor carries `aria-live`.
7. **Contrast and fit at both viewports** (same compositing helpers as `story-3-acceptance.spec.ts`: `parseRgbColor`, `withOpacity`, `compositeOver`, `contrastRatio` over the tile and page colours):
   - traveling value text and state words >= 4.5:1 against the tile; caption >= 4.5:1; `unavailable` value and caption of the `unavailable` state >= 3:1 (muted variant) - pin the measured ratios in the assertion messages;
   - for `ALIGNING`, `COOLDOWN`, traveling `1:02:05` / `23.50 Mm` and `8.39 Gm`, and `unavailable`: every `<button-face-value>` and the caption stay inside the face box (same tolerance as `BOX_TOLERANCE_PX`), `scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`, each value renders on one line (a `Range` over the value text has one client rect), and the face box lies inside the slot box.

Real-page tests on 8431 (`LAYOUT_DECK_URL`, demo + layout, no harness, no mocked socket):

8. **Story 2 AC 2 follow-up (real button, 1 s)**: watch the first `/state` snapshot on the socket and, from that moment, poll slot 0 for a `button-face` with caption `QDRIVE` and one of the cycle's value texts (`OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`, `—`, or the `0:42` / `23.50 Mm` pair) - present within 1000 ms; slot 0 `data-state="button"`; slots 1..14 stay empty placeholders.
9. **AC 1-3 on the real page**: poll slot 0 in cycle order and wait until each shape shows up at least once within one demo cycle (the 6 s cycle: steps 3/4/6 traveling `0:42`/`23.50 Mm`, `0:38`/`21.00 Mm`, `0:27`/`15.10 Mm`; steps 0/8 `OFF`, 1/7 `IDLE`, 2 `ALIGNING`, 5/10 `COOLDOWN`, 9/11 `—`). The 12-step cycle at 500 ms is longer than Playwright's 5 s default expect timeout, so every cycle wait passes an explicit timeout (`expect.poll(finder, { timeout: 8000 })` or `page.waitForFunction(..., { timeout: 8000 })`); never rely on the default. The page may open mid-cycle, so the walk starts at whichever shape is showing and only requires each shape to appear within one full cycle after the first snapshot (the order stays the cycle order, wrapping around); poll at 50 ms and do not use fixed sleeps for the cycle.
10. **AC 4 on the real page**: tap the QDRIVE tile on 8431 - no `POST /action` request is observed (listen with `page.on('request')`), no `deck-action-warning`, no `button` inside the slot; Tab order still reaches only the Settings button.
11. **Story 3 follow-up (real button offline) on 8432 (`OFFLINE_LAYOUT_DECK_URL`)**: slot 0 `data-state="offline"`, `<deck-offline-banner>` with `<button-face-caption>` `QDRIVE` and `<button-face-value>` `OFFLINE`, no `deck-button`, no value text, slot opacity `0.55`; slots 1..14 placeholders; `OFFLINE` word >= 3:1 and caption >= 4.5:1 composited contrast at both viewports; tap the tile -> no `/action` request, no active element in the slot.
12. **Story 8 skip**: `test.skip` entry titled for the AC precondition "Given the button is assigned" through edit mode (assignment UI, persistence and the server-side saved layout are Story 8), with a comment-free title naming Story 8 (the spec's naming convention) and the same `test.skip` reason string the other Story 8 entries use.

## Constraints

- Only the constants `LAYOUT_DECK_URL`, `OFFLINE_LAYOUT_DECK_URL` and the shared support module are new test infrastructure; 8429/8430 and every existing spec's env expectations stay.
- No production code change in this task. If a contrast, fit or timing assertion fails, fix the value in `deck.css` (Task 24) or the plugin (Task 26) and report the defect - do not loosen the assertion below the WCAG threshold or widen the 1000 ms budget.
- No comments in the spec; helper names carry intent. Node-typed helpers only in `support/`; no Playwright import in `stateSnapshots.ts`.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, `npm run test:functional` green with four servers (8429-8432); the new spec runs at both viewports and the three refactored specs keep their test counts.
- 8431: the QDRIVE tile walks through `OFF` -> `IDLE` -> `ALIGNING` -> `0:42`/`23.50 Mm` -> `0:38`/`21.00 Mm` -> `COOLDOWN` -> `0:27`/`15.10 Mm` -> `—` within a cycle; first DOM value within 1 s of the first snapshot.
- 8432: `QDRIVE` caption above `OFFLINE`, no button, tap sends nothing.
- Mutation checks: `interactive: true` for the QDRIVE face fails AC 4 (Tab order, no-button assertions); removing `STARCONTROL_LAYOUT` from the 8431 server env fails the real-page tests (slot 0 stays a placeholder); dropping the caption from the offline banner fails the 8432 test; removing the `white-space` text node fails test 6.

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed). No production code changed.

### Files

- `test/functional/story-5-acceptance.spec.ts` (new, 23 tests: 22 passed + 1 skipped; 11 tests x 2 viewports + the Story 8 skip). Own file-level `pageErrors` auto fixture (`expect(pageErrors).toEqual([])`), file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, `for (const viewport of VIEWPORTS)` with `test.use({ viewport: viewport.size })`; slot 0 is `quantum-travel`, slots 1..14 stay empty. Test titles start with `AC n:` (helpers: `Readable text: ...`, `Story 2 AC 2: ...`, `Story 3 AC 1: ...`).
  1. `AC 1: traveling shows the ETA as minutes:seconds and the remaining distance in the game units Gm and Mm` - harness: `42` / `8_390_000_000` -> slot `data-state="button"`, no `button` in the slot, `button-face` root `data-state="traveling"`, caption `QDRIVE`, two value lines `0:42` / `8.39 Gm`; second snapshot `3725` / `23_500_000` -> `1:02:05` / `23.50 Mm`.
  2. `AC 2: ...` - phases `off`/`idle`/`aligning`/`cooldown`: one value line with `OFF`/`IDLE`/`ALIGNING`/`COOLDOWN`, face `data-state` equals the phase key.
  3. `AC 3: ...` - `quantumTravel: null`; `withVehicle: false`; `{ phase: null, etaSeconds: null, remainingDistanceM: null }`; traveling with `etaSeconds: null` -> each preceded by an `off` snapshot (fresh transition), one value line `—`, face `data-state="unavailable"`.
  4. `AC 4: ...` - mocked accepted `/action` endpoint; `tap()` + `click()` on the `button-face` -> 0 requests after the negative settle, no `deck-action-warning`, no active element in the slot, no `button` in the slot; Tab 15 times from the focused Settings button never lands focus in slot 0.
  5. `AC 5: ...` - caption `QDRIVE` in the traveling, `aligning`, unavailable snapshots, and the offline banner reads `QDRIVE OFFLINE` with `<button-face-caption>` `QDRIVE` and `<button-face-value>` `OFFLINE`.
  6. `Readable text: ...` - face `textContent` is `QDRIVE 0:42 8.39 Gm`, `QDRIVE OFF`, `QDRIVE —`; walking from the face root to `<html>` finds no element with `aria-live`.
  7. `AC 1-3: the QDRIVE face meets the contrast thresholds and fits inside the tile` - checkpoints traveling `0:42`/`8.39 Gm`, traveling `1:02:05`/`23.50 Mm`, the four state words and unavailable; contrast (composited text over tile over page via `parseRgbColor`/`withOpacity`/`compositeOver`/`contrastRatio`, measured ratio in each assertion message; measured: value 13.73:1, caption 7.23:1, `unavailable` value 4.60:1, `unavailable` caption 7.23:1; thresholds 4.5 (text/caption) and 3 (`unavailable` value and caption)); fit with `BOX_TOLERANCE_PX`: caption and every value inside the face box (element box and text range rects), `scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`, one line per value (one `Range` client rect), face box inside slot box.
  8. `Story 2 AC 2: the real QDRIVE tile shows its first value within 1 s of the first snapshot` (8431) - `watchStateSocket` + `openDeckAt(LAYOUT_DECK_URL)`; from the first snapshot, `expect.poll` (timeout `1000` ms, 50 ms interval) until the slot shows one of the eight cycle shapes (face `data-state`, caption `QDRIVE` and its value lines); slot `data-state="button"`, caption `QDRIVE`, snapshot shape and `slots[0] === 'quantum-travel'`, slots 1..14 empty placeholders.
  9. `AC 1-3: the real QDRIVE tile walks through every shape of the demo cycle` (8431) - starts at whichever cycle shape is showing and polls (timeout `8000` ms on every wait, 50 ms interval) through the remaining shapes in cycle order wrapping around: `off QDRIVE OFF`, `idle QDRIVE IDLE`, `aligning QDRIVE ALIGNING`, `traveling QDRIVE 0:42 23.50 Mm`, `traveling QDRIVE 0:38 21.00 Mm`, `cooldown QDRIVE COOLDOWN`, `traveling QDRIVE 0:27 15.10 Mm`, `unavailable QDRIVE —`; no fixed sleep.
  10. `AC 4: tapping the real QDRIVE tile sends no action and leaves the focus order on the Settings button` (8431) - `page.on('request')` records `/action`; tap + click the face -> 0 `/action` requests, no warning, no active element in any slot; Tab 15 times from the focused Settings button never lands in a slot; no `button` in slot 0.
  11. `Story 3 AC 1: the real QDRIVE tile shows QDRIVE OFFLINE offline, readable at contrast and inert on a tap` (8432) - snapshot offline with `slots[0] = quantum-travel`; slot `data-state="offline"`, banner `QDRIVE OFFLINE` (caption `QDRIVE`, value `OFFLINE`), no `deck-button`, no `button-face`, slot text is exactly `QDRIVE OFFLINE`, slot opacity 0.55, composited contrast: `OFFLINE` word 5.06:1 (>= 3) and caption 5.06:1 (>= 4.5) with the ratio in the message; slots 1..14 placeholders; tap the tile -> no `/action` request, no warning, no active element in the slot.
  12. `test.skip('Given the button is assigned: edit mode assignment, persistence and the saved server layout (Story 8)', async () => {})` after the viewport loop (one skipped entry, same `(Story 8)` suffix as the other Story 8 entries).
- `test/functional/support/deckViewPage.ts` (shared harness constants and helpers): adds `BROWSER_ARGS`, `FIRST_SLOT_INDEX`, `SECOND_SLOT_INDEX`, `DATA_STATE_ATTRIBUTE`, `BUTTON_SLOT_STATE`, `OFFLINE_SLOT_STATE`, `QUANTUM_TRAVEL_TYPE`, `ACTION_WARNING_TAG`, `ACTION_WARNING_TEXT`, `NEGATIVE_SETTLE_MS`, the QDRIVE selectors `BUTTON_FACE_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_VALUE_TAG`, `OFFLINE_BANNER_TAG`, `QDRIVE_CAPTION`, and `slotAt(page, slotIndex)`, `slotsWith(slotIndex, assignment)`, `onlineSnapshotFor(slotIndex, assignment, hydrogenFuel?)`, `activeElementInSlot(page, slotIndex)`, `anyActiveElementInSlot(page)`. The module still has no default export (existing support-module convention).
- `test/functional/deck-action-harness.spec.ts`, `test/functional/story-3-acceptance.spec.ts`, `test/functional/story-4-acceptance.spec.ts`: import the moved constants/helpers (no spec-local copy left); spec-specific constants stay (`STUB_*`, `STUB_PROBE_COMMAND`, `EXPECTED_REQUEST`, captions, `RESPONSE_SETTLE_MS`, `WARNING_*`, fuels, `STUB_VALUE_SELECTOR`, etc.). Test counts and assertions unchanged; `EMPTY_SLOT_STATE`, `THIRD_SLOT_INDEX`, `UNREGISTERED_TYPE`, `OFFLINE_BANNER_WORD/TEXT`, the `pageErrors` fixture and `expectNoWarning`/`tapAndAwaitResponse` stay spec-local. `story-3-acceptance.spec.ts` now uses `BUTTON_FACE_CAPTION_TAG`/`BUTTON_FACE_VALUE_TAG` in `expectOfflineBanner` (browser-side selector literals inside `readBannerReport` unchanged).
- `story-4-acceptance.spec.ts` AC 4: `snapshotsBefore` and its one `harness.sentMessages` length assertion dropped (page-to-socket message list is always empty); the value, `creates`/`updates`/`destroys`/`clicks`, no-warning and next-snapshot assertions are untouched. The second `sentMessages` length assertion, in `story-3-acceptance.spec.ts`, was removed in Task 33.
- **Correction to Task 23 notes**: `Task-23-Story4AcceptanceTests.md` describes the AC 4 `harness.sentMessages` assertion as a "snapshot count" and lists it as an AC 4 anchor. It was not a snapshot count: `sentMessages` records page-to-`/state` messages, which the deck never sends, so the length comparison was 0 vs 0 and proved nothing. AC 4 remained anchored by the displayed value, the `updates` counter and the absence of a warning after the accepted answer, and the next snapshot updating value and `updates` to 2. The Task 23 document is left unchanged; this note is the correction.
- `playwright.config.ts`: 8429 and 8430 pin `STARCONTROL_LAYOUT: ''` (blank = unset in `ServerConfig`), so an exported `STARCONTROL_LAYOUT` in the developer shell can no longer leak into the empty-deck servers; verified with `STARCONTROL_LAYOUT=quantum-travel` set: `deck-stream.spec.ts` + `deck-offline.spec.ts` 12 passed. `README.md` `## Test`: "starts its four test servers on ports 8429 to 8432 by itself".

### Folded review follow-ups

- Task 23 Minor 1 (drop the `sentMessages` assertion in `story-4-acceptance.spec.ts`, fix the notes wording): done as above; the `sentMessages` length assertion in `story-3-acceptance.spec.ts` was removed in Task 33.
- Task 23 Minor 2 (shared harness constants/helpers): moved to `support/deckViewPage.ts` and imported by the three specs.
- Task 26 Minor 1 (fixed 200 ms settle in `quantum-travel-harness.spec.ts`): the DOM-skip zero-record check now uses a deterministic barrier instead of the settle - a `MutationObserver` on slot 0 (`attributes`, `attributeFilter: ['data-state']`) is polled until the unchanged snapshot was processed (`DeckSlotView.showState` sets `data-state` on every online snapshot), then the content observer must have 0 records; the inert-tap check now installs a `click` listener on slot 0 and asserts 2 clicks reached the page before the negative settle and the `endpoint.count() === 0` check.
- Task 26 Minor 2 (fifth copy of harness constants/helpers): `quantum-travel-harness.spec.ts` now imports `BROWSER_ARGS`, the slot indices/state constants, the face/banner/QDRIVE selectors, `QUANTUM_TRAVEL_TYPE`, `ACTION_WARNING_TAG`, `NEGATIVE_SETTLE_MS`, `slotAt`, `slotsWith`, `activeElementInSlot`, `mockActionEndpoint`, `openDeckViewHarness` from the support module; its local `activeElementInSlot`/`slotAt`/`quantumTravelSlots` and moved constants are gone. The `pageErrors` fixture wrapper stays spec-local in all four specs (it is not in this task's moved-helper list; `deck-action-harness.spec.ts` extends it with `expectedPageErrors`).
- Task 27 Minor (pin `STARCONTROL_LAYOUT: ''` on 8429/8430) and README `## Test` sentence: done as above.
- Left untouched (out of the task's file list and follow-ups): `deck-view-harness.spec.ts`, `live-state-harness.spec.ts` and `deck-action-demo.spec.ts` keep their own `BROWSER_ARGS`/helper copies.

### Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs; `story-5-acceptance.spec.ts` and the edited support/specs are covered by `tsconfig.functional.json`).
- `npm test` -> exit 0; 324 tests, 324 pass, 0 fail (no production or Node test change).
- `npm run build` -> exit 0 (site built; no production source changed); `npm run build:harness` -> exit 0.
- `npm run test:functional` -> exit 0; 141 passed / 4 skipped (33.3 s; 119 passed / 3 skipped before + 22 new passing story-5 tests + 1 Story 8 skip). Per-file counts (`playwright test --list`): `deck-action-harness` 15, `story-3-acceptance` 18 (2 skipped), `story-4-acceptance` 26 (1 skipped), `quantum-travel-harness` 6, `story-5-acceptance` 23 (1 skipped) - the three refactored specs keep their counts.
- Real-page evidence inside the passing suite: 8431 first QDRIVE value within 1000 ms of the first snapshot at both viewports; the cycle walk passed at both viewports (5.6 s / 5.3 s) covering `OFF -> IDLE -> ALIGNING -> 0:42/23.50 Mm -> 0:38/21.00 Mm -> COOLDOWN -> 0:27/15.10 Mm -> —` (starting at the shape showing); 8432 `QDRIVE OFFLINE`, no button, tap sends nothing.
- Ambient env probe: `STARCONTROL_LAYOUT=quantum-travel` exported + `npx playwright test deck-stream.spec.ts deck-offline.spec.ts` -> 12 passed (was 3 failed / 9 passed before the pin).
- Mutation checks (applied one at a time, rebuilt, targeted spec run, restored; tree verified clean against HEAD for `src/` with `git diff --stat`):
  1. `QuantumTravelPlugin` face created with `interactive: true` + `npm run build:harness` -> `npx playwright test story-5-acceptance.spec.ts -g "AC 4: tapping the QDRIVE tile"` -> 2 failed (both viewports; no `button-face` inside the slot).
  2. `ButtonFace` root appended without the white-space separator + `build:harness` -> `-g "Readable text"` -> 2 failed (`QDRIVE0:42 8.39 Gm` vs `QDRIVE 0:42 8.39 Gm`).
  3. `DeckSlotView.showOfflineBanner` appends only the word (caption dropped) + `npm run build` -> `-g "Story 3 AC 1"` -> 2 failed (`OFFLINE` vs `QDRIVE OFFLINE` on 8432).
  4. `STARCONTROL_LAYOUT` removed from the 8431 server env -> `-g "Story 2 AC 2|real QDRIVE tile"` -> 6 failed (the three 8431 real-page tests at both viewports; the two 8432 tests still passed because its seed stayed).
- Restored tree re-ran green: `npm run typecheck` exit 0, `npm test` 324/324, `npm run build` + `build:harness` green, `npm run test:functional` 141 passed / 4 skipped.
- No comments in new/changed files; no `test.only`/`fixme`; no new dependency; no `git add`/commit performed.

### Manual checks still open (no real game and no phone here)

- Physical phone in landscape: QDRIVE tile fit, contrast and dimming at the real screen size.
- Real game: QDRIVE live values (`eta_seconds` / `remaining_distance_m` against the HUD), travelling and the four state words.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted change set against `23be72e` — untracked `test/functional/story-5-acceptance.spec.ts`; modified `test/functional/support/deckViewPage.ts`, `test/functional/deck-action-harness.spec.ts`, `test/functional/story-3-acceptance.spec.ts`, `test/functional/story-4-acceptance.spec.ts`, `test/functional/quantum-travel-harness.spec.ts`, `playwright.config.ts`, `README.md`, `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 28 checkbox only), `docs/.../Tasks/Task-28-Story5AcceptanceTests.md`, `.agent/MEMORY.md`. No `src/` file changed (`git status`).
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0; 324 tests, 324 pass, 0 fail.
  - `npm run build` -> exit 0 (`dist/site/deck.js` 16.9 KiB, `deck.css` 4.34 KiB); `npm run build:harness` -> exit 0 (`deck-view-harness.js` 19.2 KiB).
  - `npx playwright test` -> exit 0; 141 passed / 4 skipped (34.2 s); includes all 22 passing story-5 tests + the Story 8 skip.
  - `npx playwright test story-5-acceptance.spec.ts --repeat-each=3` -> exit 0; 66 passed / 3 skipped (22.7 s) — no flake across three repeats, cycle walks 5.5-5.6 s per viewport.
  - `npx playwright test --list` per-file counts: `deck-action-harness` 15, `story-3-acceptance` 18 (2 skipped), `story-4-acceptance` 26 (1 skipped), `quantum-travel-harness` 6, `story-5-acceptance` 23 (1 skipped) — the three refactored specs keep their counts.
  - `STARCONTROL_LAYOUT=quantum-travel` exported + `npx playwright test deck-stream.spec.ts deck-offline.spec.ts` -> 12 passed (the `STARCONTROL_LAYOUT: ''` pin on 8429/8430 holds).
  - Not independently re-run: the mutation checks (they require editing production code or config, which is outside the review remit). Non-vacuity was judged from the assertions, the real-page cycle durations and the 3-repeat run.

### Architecture
- Compliant. Test-only change: no `Core/`, `Application/` or `Infrastructure/` file changed, so the dependency rule and layer boundaries are untouched. The acceptance spec and the shared support module sit in `test/functional` (`support/`), the Node-only shared helpers live in `test/functional/support/deckViewPage.ts`, `stateSnapshots.ts` is untouched and still carries no Playwright import. No comments, no `test.only`/`fixme`, no new dependency; the Story 8 skip is a single entry outside the viewport loop; all tests run on the project config at both `VIEWPORTS`. No architecture or clean-code rule is broken.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `test/functional/story-3-acceptance.spec.ts:187,201` | The same vacuous `harness.sentMessages` assertion that Task 23 Minor 1 removed from `story-4` in this change set is still present here: `sentMessages` records page-to-`/state` messages (`support/deckViewPage.ts:54,90-104`), which the deck never sends, so the length comparison is 0 vs 0 and proves nothing. The task instructions named only `story-4`, so this is a follow-up, not a deviation. | Drop it (or replace it with a snapshot-count probe) in a small follow-up and record it in the Feature/MEMORY follow-up list so it is not lost again. |
| 2 | Minor | Documentation | `Task-28-Story5AcceptanceTests.md:93` (and `Feature-MobileDeck.md:680` "the two") | The Implementation Notes say "both `harness.sentMessages` length assertions dropped", but `story-4-acceptance.spec.ts` had exactly one length assertion at HEAD (line 168) plus the `snapshotsBefore` declaration (line 155), and both were removed; the second assertion lives in `story-3` and remains (finding 1). The note repeats the Task instruction wording ("both", line 31) instead of describing the diff. | Correct the wording in the Implementation Notes (and the Feature line) when finding 1 is handled, so the notes match the diff. |
| 3 | Nit | Clean code / DRY | `test/functional/story-3-acceptance.spec.ts:31`, `story-5-acceptance.spec.ts:87` (also `deck-view-harness.spec.ts:18`, `deck-offline.spec.ts:16`) | `EMPTY_SLOT_STATE = 'empty'` is still copied per spec although it is the same class of slot-state constant as `BUTTON_SLOT_STATE`/`OFFLINE_SLOT_STATE` now in `support/deckViewPage.ts:41-42`. It was not in the task's moved-constant list, so keeping it is per instructions. | Move it next to the other slot-state constants in `support/deckViewPage.ts` when the support module is next touched. |
| 4 | Nit | Clean code | `test/functional/story-3-acceptance.spec.ts:352,370,405-406`; `test/functional/story-5-acceptance.spec.ts:542,548-551`; `test/functional/quantum-travel-harness.spec.ts:242,272` | Browser-side callbacks still use selector literals (`'data-state'`, `'deck-offline-banner'`, `'button-face-caption'`, `'button-face-value'`, `'deck-slot'`) and a hard-coded slot index `[0]`/`querySelector('deck-slot')`, although the matching constants exist in the support module and the spec otherwise uses `slotAt(page, FIRST_SLOT_INDEX)`. `readFaceLayout` already shows the pattern of passing the constant into `evaluate`. | Pass the imported constants and `FIRST_SLOT_INDEX` into the callbacks (like `BOX_TOLERANCE_PX`) on the next touch. |
| 5 | Nit | Clean code / DRY | `test/functional/story-5-acceptance.spec.ts:265-270,447-452` and `421-426,458-462` | The Tab-walk block and the `/action` request recorder are duplicated verbatim in two tests each. | Extract two small local helpers (e.g. `expectTabNeverFocusesSlots`, `recordActionRequests`) in the spec. |

### Risks
- The `quantum-travel-harness` DOM-skip barrier rests on `DeckSlotView.showState` writing `data-state` on the slot on every online snapshot (`src/Application/Deck/View/DeckSlotView.ts:69`). Verified true today and correct per the DOM spec (same-value `setAttribute` still queues a record), but if that write is ever made conditional the test would stall on the poll with a misleading timeout rather than fail clearly. Likelihood low, impact low-medium; a harness probe counter would decouple it, or leave a note next to the barrier.
- Real-page timing: the 1 s first-value budget and the 8 s per-shape polls run against the 6 s demo cycle. Three repeats passed cleanly (66/66), but a heavily loaded CI machine could flake (likelihood low, impact a suite retry).
- The mutation checks in the Implementation Notes were not re-run by the reviewer (would require production/config edits). The assertions themselves are non-vacuous: AC 1/2/3/5 exact texts and counts, AC 4 non-retrying `count()` after the settle plus 15 Tab presses from Settings, test 6 exact `textContent`, test 7 measured contrast/fit with the ratio in the message, and the real-page cycle walk observed all eight shapes in 5.5-5.6 s per viewport in every run.

### Recommended actions
- None required for commit; release for commit.
- Follow-ups (Minor): drop the remaining vacuous `sentMessages` assertion in `story-3-acceptance.spec.ts` and correct the "both"/"the two" wording in the Task 28 Implementation Notes and the Feature's Gemini bullet.
- Optional (Nit): move `EMPTY_SLOT_STATE` into `support/deckViewPage.ts`; pass the selector constants and `FIRST_SLOT_INDEX` into the browser callbacks; extract the duplicated Tab-walk and request-recorder helpers in `story-5-acceptance.spec.ts`.

### Open questions
- None that block the verdict. The manual phone and real-game checks listed above stay open as recorded.
