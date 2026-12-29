# Task 34 — Story 6 acceptance tests

## Dependencies

Task 31, Task 32, Task 33

## Size

M

## Progress

- [ ] Not started

## Goal

Pin Story 6's four acceptance criteria at both viewports in an AC-named acceptance spec (deck-view harness with the real plugin), prove the real GEAR button on the production page on 8433 (demo + gear layout) and 8434 (offline + gear layout), and name the Story 8 edit-mode assignment as `test.skip`.

## Files to create

- `test/functional/story-6-acceptance.spec.ts` (new)

## Implementation instructions

### Spec setup

- Own `test = base.extend<{ pageErrors: string[] }>` with the `pageErrors` auto fixture (`recordPageErrors` from `support/pageErrors.js`; `expect(pageErrors).toEqual([])`), like `story-4-acceptance.spec.ts`. Do **not** use the `test` of `support/deckPage.ts`: its `accessibilitySmoke` auto fixture pins exactly one focusable control (the Settings button), and the gear page has two (the gear button and the Settings button).
- `test.use({ launchOptions: { args: BROWSER_ARGS } })` at file level (needed by the harness part; the real pages run with it too, as in `story-5-acceptance.spec.ts`).
- A `for (const viewport of VIEWPORTS)` loop with `test.use({ viewport: viewport.size })`, as in `story-5-acceptance.spec.ts`.
- Import the shared constants and helpers from `support/deckPage.js` (`GEAR_DECK_URL`, `OFFLINE_GEAR_DECK_URL`, `SLOT_COUNT`, `VIEWPORTS`, `BOX_TOLERANCE_PX`, `openDeckAt`, `watchStateSocket`, `expectSnapshotShape`, `boxOf`), from `support/deckViewPage.js` (`GEAR_TOGGLE_TYPE`, `GEAR_CAPTION`, `GEAR_ART_TAG`, `GEAR_ART_GLYPH_TAG`, `GEAR_ART_MOTION_TAG`, `BUTTON_FACE_VALUE_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_SLOT_STATE`, `OFFLINE_SLOT_STATE`, `OFFLINE_BANNER_TAG`, `EMPTY_SLOT_STATE`, `ACTION_WARNING_TAG`, `NEGATIVE_SETTLE_MS`, `FIRST_SLOT_INDEX`, `BROWSER_ARGS`, `openDeckViewHarness`, `mockActionEndpoint`, `slotAt`, `slotsWith`, `recordActionRequests`, `expectTabNeverFocusesSlots`, `activeElementInSlot`, `anyActiveElementInSlot`), from `support/contrast.js` and from `support/stateSnapshots.js`. No spec-local copies of moved constants or helpers.

### Constants

- State colour expectations (rgb strings) for `retracted` `rgb(159, 176, 194)`, `deploying` `rgb(250, 200, 72)`, `deployed` `rgb(0, 230, 176)`, `retracting` `rgb(232, 140, 40)`.
- `GEAR_STATES = ['retracted', 'deploying', 'deployed', 'retracting']` with glyph file per state (`icon_common_landing_gear.svg` for retracted/retracting, `icon_common_landing_gear_down.svg` for deploying/deployed) and word (`RETRACTED`, `DEPLOYING`, `DEPLOYED`, `RETRACTING`).
- `CYCLE_SHAPES = ['retracted', 'deploying', 'deployed', 'retracting', 'unavailable']` (cycle order of the demo script), `CYCLE_TIMEOUT_MS = 8000`, `VALUE_BUDGET_MS = 1000`, `POLL_INTERVAL_MS = 50`, thresholds `MIN_ART_CONTRAST = 3`, `MIN_TEXT_CONTRAST = 4.5`, `SLOT_OFFLINE_OPACITY = 0.55`.

### Harness tests (deck-view harness, slot 0 = `gear-toggle`, deterministic snapshots)

1. **AC 1 - the four states show their state art**: for each state send a snapshot with `gear: state`; assert the slot is `data-state="button"`; the face root is a native `button[type="button"]` with `data-state` = state; `<button-face-caption>` is `GEAR`; `<gear-art>` with `<gear-art-glyph>` and `<gear-art-motion>` exists and has no `<button-face-value>`; the glyph's computed `maskImage` pathname ends with `/icons/<glyph file of the state>`, `maskRepeat` is `no-repeat`, `maskPosition` is `50% 50%`, `maskSize` is `contain`; the glyph `backgroundColor` and the button's `--button-accent` equal the state colour; the marker is `display: none` for retracted/deployed and `display: block` for deploying/retracting with the expected `clipPath` (down triangle for deploying, up for retracting); `aria-label` is `GEAR <WORD>`. Collect the five observables (state, glyph file, colour, marker, label) for the four states and assert they are pairwise distinct.
2. **AC 1 - fit and contrast at this viewport**: for each state, plus the unavailable state (see AC 3): the glyph box, the marker (when shown) and the face box lie inside the slot (tolerance `BOX_TOLERANCE_PX`); `gear-art` lies inside the content box; the face content has no scroll overflow (`scrollWidth <= clientWidth`, `scrollHeight <= clientHeight`); the marker box does not intersect the glyph box and lies entirely below the face's vertical midpoint (clear of the top-right warning badge zone). Contrast against the tile `#1a222c` (same compositing helpers as `story-5-acceptance.spec.ts`): glyph colour >= 3:1, ring (`--button-accent`) >= 3:1 for the four states, caption >= 4.5:1; unavailable `—` value >= 4.5:1. Put the measured ratio in the assertion message.
3. **AC 2 - an accepted tap sends one gear-toggle and leaves the art alone until telemetry moves it**: mock `/action` with 200 `{"status":"accepted"}`; snapshot `deployed`; click the native button -> exactly one request, method `POST`, content type `application/json`, body `{"command":"gear-toggle"}`; after the negative settle no `deck-action-warning`, the face root is still `data-state="deployed"` and `aria-label="GEAR DEPLOYED"`; send a `retracting` snapshot -> `data-state="retracting"`, `aria-label="GEAR RETRACTING"`, glyph mask up file, marker up. Same test or a second one: mock a refused answer (`{"status":"refused","reason":"not-available"}`) -> after the click the warning appears (visible ~1.5 s after the response) and is gone within 1 s after, art unchanged.
4. **AC 3 - no gear state shows the dimmed placeholder and stays tappable**: for `{ gear: null }` and `{ withVehicle: false }` send an online snapshot -> face root is a native `button[type="button"]` with `data-state="unavailable"` and `aria-label="GEAR NO DATA"`; content holds exactly one `<button-face-value>` with text `—` and no `<gear-art>`; computed `--button-accent` equals the slot edge and the value colour equals the muted colour. With a mocked accepted endpoint: tap the button -> one `POST` with body `{"command":"gear-toggle"}`. With a mocked refused answer: tap -> the warning appears and clears. The button is focusable: `Tab` from the loaded harness page focuses it.
5. **AC 4 - the caption is GEAR everywhere**: caption `GEAR` in the four art states, in the unavailable state and in the offline banner; an offline snapshot with slot 0 assigned -> slot `data-state="offline"`, banner caption `GEAR`, word `OFFLINE`, slot text `GEAR OFFLINE`, no `deck-button` and no `button`; a later online snapshot with `gear: 'deployed'` -> a fresh native button with the deployed art.
6. **Accessibility**: `page.getByRole('button', { name: 'GEAR DEPLOYED' })` finds the button in the `deployed` state (and analogously for the other states); after `Tab` the button is focused and its outline is visible inside the tile - computed `outlineStyle` not `none`, `outlineWidth` 2 px, `outlineOffset` `-6px`, and the outline band (button box inset by 4 px) lies inside the slot box; neither the slot, the button nor an ancestor carries `aria-live`; the button has no `aria-pressed`.

### Real-page tests on 8433 (`GEAR_DECK_URL`, demo + gear layout)

7. **Assignment and first art within 1 s**: `watchStateSocket`, `openDeckAt(page, GEAR_DECK_URL)`, await the first snapshot; `expectSnapshotShape`, `slots[0]` is `gear-toggle`, `slots.slice(1)` are `null`; within `VALUE_BUDGET_MS` the slot is `data-state="button"` and the face root's `data-state` is one of `CYCLE_SHAPES` with caption `GEAR`; slots 1..14 are empty placeholders.
8. **AC 1-3 - the real tile walks through every shape of the demo cycle**: for each shape of `CYCLE_SHAPES` in that order, `expect.poll(() => readGearShape(page), { timeout: CYCLE_TIMEOUT_MS, intervals: [POLL_INTERVAL_MS], message })` equals the shape (`readGearShape` returns the face root's `data-state`, or `missing`). Each shape appears at least once in the 6 s cycle, so 8 s per poll never relies on the start step; do not assume the page opens at step 0.
9. **Icons are served**: both `/icons/icon_common_landing_gear.svg` and `/icons/icon_common_landing_gear_down.svg` answer 200 with content type `image/svg+xml` (through `page.request.get` against `GEAR_DECK_URL`).
10. **AC 2 on the real page**: record `/action` requests (`recordActionRequests`), tap the gear button and await the `/action` response: `POST`, content type `application/json`, body `{"command":"gear-toggle"}`, status 200, body `{"status":"accepted"}`; after the negative settle no `deck-action-warning`; the art continues matching the demo cycle (a further cycle shape is observed within `CYCLE_TIMEOUT_MS`). The "accepted tap does not change the art" proof stays the harness test 3, because the demo cycle keeps moving under the page.
11. **Keyboard order**: `Tab` from the loaded page focuses the gear button (first focusable control), the next `Tab` focuses the Settings button.

### Real-page tests on 8434 (`OFFLINE_GEAR_DECK_URL`, offline + gear layout)

12. **Offline with the real gear button**: first snapshot offline with `slots[0] = gear-toggle`; slot 0 `data-state="offline"`, `<deck-offline-banner>` with caption `GEAR` and word `OFFLINE`, no `deck-button`, no `button`, slot text `GEAR OFFLINE`, slot opacity `0.55`; word contrast >= 3:1 (large bold) and caption >= 4.5:1 with the compositing helper; tapping the slot sends no `/action` request and leaves no active element in a slot; slots 1..14 are placeholders.

### Story 8 skip

13. `test.skip('Given the button is assigned: edit mode assignment, persistence and the saved server layout (Story 8)', async () => {});` at file level, like `story-5-acceptance.spec.ts`.

## Constraints

- No production code change in this task. A failing fit, contrast or focus assertion is a defect in Task 31's CSS/plugin and is reported, not loosened.
- Do not change `playwright.config.ts`, `support/` or any earlier spec.
- No comments; names carry intent; no fixed sleeps for the demo cycle.

## Verification

- `npm run typecheck`, `npm run test:functional` green with six servers; the new spec runs at both viewports and the earlier suites keep their results.
- 8433: the tile shows `retracted`, `deploying`, `deployed`, `retracting` and the `—` placeholder within one cycle per viewport; the first art appears within 1 s of the first snapshot; the tap sends the real `POST /action` and no warning appears.
- 8434: `GEAR OFFLINE` with the caption, no button, inert tap, contrast at both viewports.
- Mutation checks: `interactive: false` in `GearTogglePlugin` fails tests 3, 4 and 11; skipping the `unavailable` content swap fails test 4; reverting `outline-offset: -6px` fails test 6; removing `GEAR_LAYOUT_SERVER_ENV` from 8433 leaves slot 0 a placeholder and fails tests 7 and 8; removing the harness icon route fails the mask assertions (and logs the Local Network Access error).
