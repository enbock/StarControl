# Task 28 — Story 5 acceptance tests

## Dependencies

Task 26, Task 27

## Size

M

## Progress

- [ ] Not started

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
