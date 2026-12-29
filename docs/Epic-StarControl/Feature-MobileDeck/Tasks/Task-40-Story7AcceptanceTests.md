# Task 40 — Story 7 acceptance tests

## Dependencies

Task 37, Task 38, Task 39

## Size

M

## Progress

- [ ] Not started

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
