# Task 34 — Story 6 acceptance tests

## Dependencies

Task 31, Task 32, Task 33, Task 35

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Pin Story 6's four acceptance criteria at both viewports in an AC-named acceptance spec (deck-view harness with the real plugin), prove the real GEAR button on the production page on 8433 (demo + gear layout) and 8434 (offline + gear layout), and name the Story 8 edit-mode assignment as `test.skip`.

## Files to create / change

- `test/functional/story-6-acceptance.spec.ts` (new)
- `test/functional/support/deckViewPage.ts` (export `DECK_BUTTON_TAG`, `BUTTON_FACE_CONTENT_TAG`)
- `test/functional/deck-offline.spec.ts`, `test/functional/gear-toggle-harness.spec.ts`, `test/functional/quantum-travel-harness.spec.ts`, `test/functional/story-5-acceptance.spec.ts` (use the shared constants; exact root-write count)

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

### Folded Task 31 review follow-ups (Natural home: this task)

- Finding 1 (Nit): export `DECK_BUTTON_TAG` and `BUTTON_FACE_CONTENT_TAG` from `support/deckViewPage.ts` and reuse them in the new spec and the four existing local copies (`deck-offline.spec.ts`, `gear-toggle-harness.spec.ts`, `quantum-travel-harness.spec.ts`, `story-5-acceptance.spec.ts`).
- Finding 2 (Nit): in `gear-toggle-harness.spec.ts` assert `rootWriteCount` is exactly `2` after `retracting` (the `data-state` and `aria-label` writes) instead of `> 0`, so a plugin that rewrites a root attribute twice in one update is caught.

## Constraints

- No production code change in this task. A failing fit, contrast or focus assertion is a defect in Task 31's CSS/plugin and is reported, not loosened.
- The first run of this spec reported two Task 31 defects (a cold-start `gear: null` snapshot left the face content empty; `gear-art` collapsed to 0 height so the state art was invisible). They are fixed in Task 35 (`Tasks/Task-35-GearToggleDefectFix.md`) with harness regression tests; the assertions of this spec stay as written and it is not loosened.
- Do not change `playwright.config.ts`, `support/` or any earlier spec.
- No comments; names carry intent; no fixed sleeps for the demo cycle.

## Verification

- `npm run typecheck`, `npm run test:functional` green with six servers; the new spec runs at both viewports and the earlier suites keep their results.
- 8433: the tile shows `retracted`, `deploying`, `deployed`, `retracting` and the `—` placeholder within one cycle per viewport; the first art appears within 1 s of the first snapshot; the tap sends the real `POST /action` and no warning appears.
- 8434: `GEAR OFFLINE` with the caption, no button, inert tap, contrast at both viewports.
- Mutation checks: `interactive: false` in `GearTogglePlugin` fails tests 3, 4 and 11; skipping the `unavailable` content swap fails test 4; reverting `outline-offset: -6px` fails test 6; removing `GEAR_LAYOUT_SERVER_ENV` from 8433 leaves slot 0 a placeholder and fails tests 7 and 8; removing the harness icon route fails the mask assertions (and logs the Local Network Access error).

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment; no production code, `playwright.config.ts` or `support/stateSnapshots.ts` change.

### Files

- `test/functional/story-6-acceptance.spec.ts` (new, 29 tests: 14 tests x 2 viewports + 1 Story 8 skip):
  - setup: own `pageErrors` auto fixture, file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, `for (const viewport of VIEWPORTS)` with `test.use({ viewport: viewport.size })`; shared constants/helpers imported from `support/deckPage.js`, `support/deckViewPage.js`, `support/contrast.js`, `support/stateSnapshots.js` (no spec-local copies).
  - harness tests (`gear-toggle` in slot 0): AC 1 four states with the five observables (state, glyph mask pathname, glyph colour, marker display + parsed polygon points, accessible name) asserted pairwise distinct; AC 1 fit and contrast for the four states and `unavailable` (face/glyph/marker inside the slot, `gear-art` inside the content box, content scroll metrics, marker outside the glyph and entirely below the face midpoint, glyph and ring >= 3:1, caption >= 4.5:1, `—` >= 4.5:1, measured ratio in every message); AC 2 accepted tap (one `POST` `application/json` `{"command":"gear-toggle"}`, no warning, glyph/marker/accent/accessible name unchanged, `retracting` snapshot moves the art and the marker); AC 2 refused tap (warning visible after the response settle and 1.3 s later, gone within 1 s, art unchanged); AC 3 placeholder for `{ gear: null }` and `{ withVehicle: false }` (native `button[type="button"]`, `unavailable`, `GEAR NO DATA`, one `<button-face-value>` `—`, no `<gear-art>`, accent = slot edge, value colour = muted, `Tab` focuses it); AC 3 placeholder tap (accepted -> one request; refused -> warning appears and clears); AC 4 caption `GEAR` in the four states, `unavailable` and the offline banner (`GEAR OFFLINE`, no `deck-button`, no `button`, old root disconnected, reconnect renders a fresh `deployed` button); accessibility (`getByRole('button', { name: 'GEAR <WORD>' / 'GEAR NO DATA' })` finds the focused button, `outlineStyle` `solid`, `outlineWidth` `2px`, `outlineOffset` `-6px`, the button box inset by 4 px inside the slot, no `aria-pressed`, no `aria-live` on the button or any ancestor).
  - 8433 (`GEAR_DECK_URL`): slot 0 `gear-toggle`, 14 null slots, `button` + demo cycle shape + caption `GEAR` within 1000 ms of the first snapshot, slots 1..14 empty; cycle walk `retracted`, `deploying`, `deployed`, `retracting`, `unavailable` with 8 s polls / 50 ms intervals; both icons 200 `image/svg+xml`; real tap `POST` `application/json` `{"command":"gear-toggle"}` -> 200 `{"status":"accepted"}`, one recorded `POST /action`, no warning, a further cycle shape within 8 s; keyboard order gear button then Settings.
  - 8434 (`OFFLINE_GEAR_DECK_URL`): offline first snapshot, `offline` slot, banner caption `GEAR` / word `OFFLINE`, slot text `GEAR OFFLINE`, no `deck-button` / `button`, opacity 0.55, word 3:1 and caption 4.5:1, inert tap (no `/action`, no warning, no active element in a slot, Tab never lands in a slot), slots 1..14 empty.
  - file-level `test.skip` for the Story 8 edit-mode assignment.
- `test/functional/support/deckViewPage.ts`: exports `DECK_BUTTON_TAG = 'deck-button'` and `BUTTON_FACE_CONTENT_TAG = 'button-face-content'` (the name follows the sibling `BUTTON_FACE_*` tag constants).
- `test/functional/gear-toggle-harness.spec.ts`: local `DECK_BUTTON_TAG` / `FACE_CONTENT_TAG` removed (imports the shared constants); the DOM-skip test pins `rootWriteCount` at `2` (`data-state` + `aria-label`) after `retracting`; plus the two Task 35 regression tests (9 tests now).
- `test/functional/quantum-travel-harness.spec.ts`, `test/functional/deck-offline.spec.ts`, `test/functional/story-5-acceptance.spec.ts`: local constant copies removed, shared exports imported (no assertion or behaviour change).

### Folded Task 31 review follow-ups

- Finding 1 (Nit): `DECK_BUTTON_TAG` and `BUTTON_FACE_CONTENT_TAG` exported from `support/deckViewPage.ts` and reused in the new spec and in all four earlier copies (`gear-toggle-harness.spec.ts`, `quantum-travel-harness.spec.ts`, `deck-offline.spec.ts`, `story-5-acceptance.spec.ts`).
- Finding 2 (Nit): `gear-toggle-harness.spec.ts` asserts `rootWriteCount` is exactly `2` after `retracting`.

### First run: two Task 31 defects (fixed in Task 35, assertions not loosened)

The first run of the spec (before Task 35) had 22 passed / 6 failed: `gear-art` was 0 px high (glyph 0 x 0) at both viewports, so the AC 1 fit test failed on the marker midpoint and the glyph box, and a cold-start `gear: null` snapshot left the face content empty, so both AC 3 tests failed. Reported to the technical architect, who created Task 35 (`Tasks/Task-35-GearToggleDefectFix.md`, released by Gemini) and made Task 34 depend on it. Task 35 fixed `GearTogglePlugin.update` (DOM child comparison) and `deck.css` (`button-face-content { position: relative }`, `gear-art` absolute `inset: 0`) and added two harness regression tests; this spec's assertions stayed as written.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0.
- `npm test` -> exit 0; 332/332.
- `npm run test:functional` -> exit 0; 178 passed / 5 skipped (50.2 s) with six servers: 148 previous + 28 `story-6-acceptance.spec.ts` (14 tests x 2 viewports + 1 skip) + 2 new `gear-toggle-harness` tests; earlier suites keep their results.
- Mutation checks (one at a time, rebuilt, restored, rebuilt):
  - `interactive: false` in `GearTogglePlugin` -> 24 failed / 4 passed / 1 skipped of `story-6-acceptance.spec.ts` (harness root selector `deck-button > button` and the real-page button expectations fail; the accepted-tap, refused-tap and keyboard-order tests among them).
  - skipping the `unavailable` content swap (only ever swap to the art) -> 6 failed: the AC 1 fit test's `—` step, AC 3 placeholder and AC 3 tap at both viewports.
  - reverting `outline-offset: -6px` to `2px` -> the accessibility test fails at both viewports (`Expected: "-6px", Received: "2px"`).
  - removing the gear layout from the 8433 server (`STARCONTROL_LAYOUT: ''`) -> 8 failed: Assignment, cycle walk, AC 2 real page and keyboard order, both viewports.
  - removing the harness `/icons/*.svg` route -> not observable in this environment: the mask fetch falls through same-origin to the real 8429 demo server (`200 image/svg+xml`), no console error, the mask assertions and the `pageErrors` fixture pass (probed). The route stays as Task 31 specified (pins `dist/site/icons/`, fails loudly on a missing icon).

### Deviations and open points

- The task's test 3 (AC 2) and test 4 (AC 3) are split into two tests each (accepted / refused; placeholder and focus / placeholder taps); each viewport runs 14 tests.
- `CYCLE_SHAPES` is typed `readonly string[]` and narrowed by an `isCycleShape` type guard so the same list can be passed into `page.evaluate` for the 1 s budget poll.
- Removing the harness icon route (a Verification mutation of this task) did not fail any test (see above): deviation from the expected mutation result, recorded for the reviewer.
- Manual checks stay manual (`.agent/MEMORY.md` `## Follow-ups`): real-game gear tap and live `ListTriggerableActions` check for `v_toggle_landing_system`, physical-phone appearance of the gear art, chevron and inside focus ring (fit and contrast are pinned at 1080 x 490 in this spec), OS forced-colors mode, QDRIVE values.
- No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `test/functional/story-6-acceptance.spec.ts` (new, 14 tests x 2 viewports + 1 file-level Story 8 `test.skip`), `test/functional/support/deckViewPage.ts` (+2 exports `DECK_BUTTON_TAG`, `BUTTON_FACE_CONTENT_TAG`), `test/functional/deck-offline.spec.ts`, `test/functional/gear-toggle-harness.spec.ts`, `test/functional/quantum-travel-harness.spec.ts`, `test/functional/story-5-acceptance.spec.ts`, doc updates in `Task-34-Story6AcceptanceTests.md`, `Feature-MobileDeck.md`, `Task-31-GearTogglePlugin.md`, `.agent/MEMORY.md`. Working tree on top of `e426065` (Task 31); the same tree carries Task 35 (`GearTogglePlugin.ts`, `deck.css`, two regression tests in `gear-toggle-harness.spec.ts`), whose production change I only checked for non-weakening, not re-reviewed.
- Verification (2026-12-30, run by the reviewer):
  - `npm run typecheck` -> exit 0 (Core import gate + 5 tsconfigs).
  - `npm test` -> 332/332 pass.
  - `npm run build` -> green (`dist/site/deck.js` 18412 B, `deck.css` 6478 B, `icons/` 772 / 722 B + `LICENSE.md` 3050 B).
  - `npm run build:harness` -> green (`build/harness/deck-view-harness.js` 20771 B).
  - `npm run test:functional` -> 178 passed / 5 skipped (44.1 s, six servers); `story-6-acceptance.spec.ts`: 28 passed / 1 skipped; `gear-toggle-harness.spec.ts` 9 tests pass; story-3/4/5 and the harness suites keep their results.
  - `npm audit` -> 0 vulnerabilities.
  - `git diff` of `src/`, `package.json`, `playwright.config.ts`: only Task 35's `GearTogglePlugin.ts` and `deck.css`; no production code change from Task 34 and nothing of Task 34 weakens production behaviour.

### Architecture
- Compliant. The task is test-only: no production file touched, no new dependency, no layering or dependency-direction change. The spec imports only Core types (`GearDeployment` from `src/Core/Deck/VehicleGameState.js`) and test support helpers; nothing from `Application/` or `Infrastructure/`. Shared constants and helpers live in `test/functional/support/` (the two new exports in `deckViewPage.ts` are additive and reused by the four earlier local copies), the spec owns its `pageErrors` auto fixture instead of reusing `support/deckPage.ts`'s single-control `accessibilitySmoke` fixture, and the browser code under test (`GearTogglePlugin`, `deck.css`) keeps its View placement. No Task-class ownership or UseCase contract is involved.
- Clean code: no comments, intent-carrying names (`GEAR_STATES`, `FIT_CHECKPOINTS`, `NAMED_STATES`, `maskImagePath`, `polygonPoints`, `isGearTileShowingArt`), small helpers with a single responsibility, shared constants instead of literals, assertions that throw with context on unexpected DOM (`maskImagePath`, `polygonPoints`, `readGearFace`). Tests are F.I.R.S.T.: each test opens its own harness page or real page, the demo-cycle walk assumes no start step and uses `expect.poll` with explicit timeout/interval, no fixed sleep drives the cycle.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / verification | `test/functional/support/deckViewPage.ts` harness `/icons/*.svg` route; `story-6-acceptance.spec.ts` (no assertion on the route) | The harness icon route is not pinned by any test in this environment: the developer's mutation (removing the route) failed nothing, because the computed `mask-image` URL `/icons/<file>.svg` falls through same-origin to the real 8429 demo server, which serves `dist/site/icons/` (build runs before `test:functional`). `maskImage` is asserted as a computed value only, so a missing icon in `dist/site/icons/` would leave the glyph blank without failing the harness specs; the design's claim "the route fails loudly when an icon is missing" (Feature `Registration, fixtures and real-page servers`) is therefore untested. Asset availability itself is covered by the 8433 `Icons` test (200 `image/svg+xml`). | Either pin the route (e.g. count harness route hits or assert the `/icons/*.svg` response came from the harness route, so a missing icon fails) or reword the design line to say the route exists to keep the harness page independent of LNA and the real server and is not itself pinned. Track as a follow-up. |
| 2 | Minor | Tests (helper robustness) | `story-6-acceptance.spec.ts` `readGearFace` line 1047 (`surface.tileBackground: getComputedStyle(root).backgroundColor`) | `tileBackground` is read from the button root, while `tileOpacity` is read from the slot; `story-5` and `story-3` read the slot background for the same surface. Today the values coincide (`deck-button > button { background: var(--slot-bg) }`, button slots have no opacity), so the measured ratios are right, but the field name points at the wrong element: if the button background ever became transparent, `parseRgbColor("rgba(0, 0, 0, 0)")` would silently composite against the page background and measure the wrong surface. | Read the slot background (`getComputedStyle(slotElement).backgroundColor`) as `readOfflineBanner` already does, or rename the field to reflect the button root. |
| 3 | Nit | DRY | `story-6-acceptance.spec.ts` line 903 `isInside`; `gear-toggle-harness.spec.ts` `isInside`/`sameSize`; `contrastOnTile` line 921 vs `story-5-acceptance.spec.ts` lines 647-653 / 693-699 and `story-3-acceptance.spec.ts` lines 419-425 | `isInside` is now duplicated in two specs right beside the shared `boxOf`/`intersects` in `support/deckPage.ts`, and `contrastOnTile` repeats the compositing recipe of story-5/story-3 with a different report shape. | Fold `isInside` (and `sameSize`) into `support/deckPage.ts` and move a single `contrastOnTile(color, { tileBackground, tileOpacity, pageBackground })` into `support/contrast.ts` in the next hygiene pass. |
| 4 | Nit | Tests (dead data) | `story-6-acceptance.spec.ts` `ArtPartReport.ariaHidden` line 75 / `FaceSelectors.ariaHiddenAttribute` line 266 | `aria-hidden` is read in `readGearFace` but never asserted in this spec. Not a coverage gap (`gear-toggle-harness.spec.ts` pins `aria-hidden="true"` on glyph and motion at lines 245-246), but the field is dead in this file. | Assert `glyph.ariaHidden`/`motion.ariaHidden` are `'true'` in the AC 1 test or drop the field. |
| 5 | Nit | Tests (fail-fast) | `story-6-acceptance.spec.ts` lines 639-642 (`previousRoot === null ? true : await previousRoot.evaluate(...)`) | The check passes vacuously if `elementHandle()` returns null, hiding a setup error instead of failing on it. | Assert `previousRoot` is not null before evaluating `!node.isConnected`. |

### Risks
- Demo-cycle real-page tests (`Assignment`, cycle walk, `AC 2` real page) depend on the 8433 demo script timing (6 s cycle, 8 s poll per shape). Likelihood low (start step not assumed, worst case 40 s for the walk), impact low; the 5 s per-shape margin was green in my run (7.5 s / 4.8 s). Reducing would mean a longer per-shape budget only if the demo script becomes slower.
- Finding 1: the harness icon route's benefit is unproven in this environment; likelihood of a missing icon shipping is covered by the 8433 icon test and the webpack copy, so impact is low.
- Task 35's production fix is in the same working tree; my review confirms Task 34 adds no production change and no weakened assertion, but the combined commit carries both tasks (Task 35 already approved separately).

### Recommended actions
- None blocking. Release for commit.
- Follow-ups (optional, record in `.agent/MEMORY.md` `## Follow-ups`): pin or re-document the harness icon route (finding 1); read the slot background in `readGearFace` (finding 2); share `isInside`/`sameSize`/`contrastOnTile` in support (finding 3); assert or drop `ariaHidden` (finding 4); fail fast on `previousRoot === null` (finding 5).

### Open questions
- None that block a verdict. The harness route's LNA premise (mask fetch blocked on a route-fulfilled page without the narrow flag) could not be reproduced in this environment, consistent with the developer's documented deviation; the mutation expectation in `## Verification` ("removing the harness icon route fails the mask assertions") is therefore not met and is addressed by finding 1.
- Gemini consultation: not needed for this review (test-only task, no architecture question; all findings `Minor`/`Nit` with an unambiguous severity).

Summary: Story 6's four acceptance criteria are pinned as named tests at both viewports: AC 1 (four states with distinct glyph/colour/marker/label, art/marker fit inside the tile, contrast with the measured ratio in each message; real 8433 cycle walk and first art within 1 s), AC 2 (one `POST /action` `{"command":"gear-toggle"}` on accepted and refused taps, no warning on accepted, warning on refused, art unchanged until the next snapshot; real 8433 tap 200 accepted and cycle continuing), AC 3 (`{ gear: null }` and `withVehicle: false` render the native `button[type="button"]`, `GEAR NO DATA`, one muted `—`, no art, slot-edge ring, focusable, tappable with accepted/refused handling), AC 4 (`GEAR` in all states, placeholder, offline banner `GEAR OFFLINE` with no button and reconnect to a fresh button; 8434 real page with opacity 0.55, word 3:1, caption 4.5:1, inert tap, Tab never in a slot); accessibility pins role/name, focus, the inside `-6px` 2 px outline band, no `aria-pressed`, no `aria-live` on button or ancestors; the Story 8 edit-mode assignment is a file-level `test.skip` naming Story 8. Folded Task 31 Nits are closed (`DECK_BUTTON_TAG`/`BUTTON_FACE_CONTENT_TAG` shared, `rootWriteCount` pinned at 2).
