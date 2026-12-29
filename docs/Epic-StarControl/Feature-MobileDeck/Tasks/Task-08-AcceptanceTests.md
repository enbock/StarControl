# Task 8 — Story 1 acceptance tests

## Dependencies

Task 6, Task 7

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Map every acceptance criterion of User Story 1 to a named Playwright test at both landscape viewports, so the Review agent can verify the story against the document instead of reading code.

## Files to create / change

- `test/functional/story-1-acceptance.spec.ts`
- `test/functional/support/deckPage.ts` (shared helpers: the console-error fixture, viewport list, deck queries; the earlier specs may reuse it)
- `test/functional/deck-layout.spec.ts`, `deck-placeholder.spec.ts`, `deck-stream.spec.ts` (only re-pointed to the shared helper if extracted)

## Implementation instructions

One `test(...)` per acceptance criterion, the title quoting the criterion; each runs at viewport `2700 x 1224` and `1080 x 490` (the second approximates the Fairphone 6 browser viewport at roughly 2.5 device pixel ratio). The harness is the real `ServerMain` started by Playwright's `webServer` on port 8429 with `STARCONTROL_SITE_DIR=dist/site`; no external system is involved in Story 1.

1. **Page loads from the server address without installing an app**: `GET /` answers 200 `text/html`; `deck-page`, 15 `deck-slot` elements and the Settings button are visible; the document has no `<link rel="manifest">` and `navigator.serviceWorker.controller` is `null`.
2. **Landscape layout fills the screen without scrolling**: no horizontal or vertical scroll, `deck-page` bounding box equals the viewport, all 15 slots lie fully inside the viewport, and no element overflows the viewport (`document.documentElement.scrollWidth <= innerWidth` and `scrollHeight <= innerHeight`).
3. **One page, 5 x 3 grid of 15 equally sized slots and a settings gear bottom right**: 15 slots, 5 distinct left edges, 3 distinct top edges, equal widths and heights (0.5 px tolerance); exactly one `deck-page`, no page indicator; the Settings button is at least 44 x 44 px, sits in the bottom-right area (centre x above 75 % of the width, centre y above 85 % of the height) and does not overlap any slot.
4. **No page indicator and no lock badges**: `deck-grid` has no text, no `img`, `svg` or `[role="img"]`, and only the 15 `deck-slot` children; `deck-page` has exactly the grid and the settings button as children; no element carries a text or image outside the Settings button's SVG.
5. **Empty slot is a dimmed placeholder and tapping does nothing outside edit mode**: every slot has `data-state="empty"`, computed `opacity` below 1, no child element and no interactive role; tapping and clicking slots triggers no navigation, no request, no DOM change, no focus move, no console or page error, and no WebSocket frame sent (`framesent` count unchanged on the `/state` socket).
6. **Every slot is either an assigned button or an empty placeholder**: count of `deck-slot` is 15; each slot's `data-state` is `empty` (Story 1 has no button types) and `placeholder count + button count` equals 15.

Cross-cutting assertions in the shared fixture for every test: no console error and no page error; the WebSocket to `/state` is opened and receives a snapshot with `revision: 0` and 15 `null` slots. Accessibility smoke: `deck-page` has role `main`, `deck-grid` has role `group` with an accessible name, the only focusable control is the Settings button (Tab reaches it; no slot is reachable by Tab) and that button has the accessible name `Settings`.

## Verification

- `npm run typecheck` and `npm test` stay green.
- `npm run test:functional` green: all four specs pass.
- Manual end-to-end check recorded in the task notes (one line per criterion is enough): the built server started with `npm start` on the game PC, the logged `http://<pc-ip>:8420/` opened on a real phone in landscape on the same network — page loads, 15 dimmed slots fill the screen without scrolling, gear bottom right, tapping an empty slot does nothing.
- Every acceptance criterion of User Story 1 has a test with its number in the title.

## Implementation Notes

Implemented as specified, plus the tracked Story 1 review follow-ups assigned to this task (functional tsconfig, README test section, Settings focus-outline fix). No design changes.

- `test/functional/support/deckPage.ts` (moved from `test/functional/deckPage.ts`): exports `Viewport`, `VIEWPORTS`, `SLOT_COUNT`, `BOX_TOLERANCE_PX`, `GRID_COLUMN_COUNT`, `GRID_ROW_COUNT`, `MIN_SETTINGS_BUTTON_SIZE_PX`, `SETTINGS_MIN_CENTRE_X_RATIO`, `SETTINGS_MIN_CENTRE_Y_RATIO`, `openDeck`, `frameText` and the deck queries `boxOf`, `boxListOf`, `viewportMetricsOf`, `expectClose`, `countDistinct`, `intersects`, `slotStatesOf`, `slotMarkupOf`.
- Shared `test` fixture (three auto fixtures, so every test of all four specs runs them): `pageErrors` (no console error, no page error); `deckStream` (records the `/state` WebSocket: exactly one socket opened, the first received frame equals `{ type: 'state', state: { revision: 0, slots: 15 × null } }`, sent frames exposed for AC 5); `accessibilitySmoke` (`deck-page` role `main`; `deck-grid` role `group` with an accessible name; the only focusable control is the Settings button with accessible name `Settings`; Tab reaches it and three further Tab presses never focus inside a slot; the focused button's `:focus-visible` outline (`outline-width + outline-offset`) fits inside the viewport).
- `test/functional/deck-layout.spec.ts`, `test/functional/deck-placeholder.spec.ts`, `test/functional/deck-stream.spec.ts`: only the import path changed to `./support/deckPage.js`; their duplicated constants and helpers now come from the shared helper and the spec-local `frameText` was dropped in favour of the shared one. Test bodies unchanged.
- `test/functional/story-1-acceptance.spec.ts`: one test per User Story 1 acceptance criterion, title `AC <n>: <verbatim criterion>`, each run at `2700 x 1224` and `1080 x 490` (6 × 2 = 12 tests):
  - AC 1: `GET /` answers 200 with `text/html`; `deck-page`, 15 visible `deck-slot` and the Settings button are visible; no `<link rel="manifest">`; `navigator.serviceWorker?.controller ?? null` is `null` (optional chaining keeps the check valid on non-secure LAN origins, where `navigator.serviceWorker` is undefined).
  - AC 2: `window.scrollTo(100, 100)` leaves `scrollX`/`scrollY` at 0; `scrollWidth <= innerWidth`, `scrollHeight <= innerHeight`; `deck-page` bounding box equals the viewport (0.5 px tolerance); all 15 slots inside the viewport; no `body *` element rect reaches outside the viewport (0.5 px tolerance).
  - AC 3: one `deck-page`; 15 slots with 5 distinct left edges and 3 distinct top edges and equal widths and heights (0.5 px); `body` has only `deck-page`, `deck-page` has only `deck-grid` and `deck-settings-button` (no page indicator); Settings button ≥ 44 × 44 px with the `aria-hidden` gear SVG; centre x > 75 % of width, centre y > 85 % of height; no overlap with any slot.
  - AC 4: `deck-grid` innerText empty, children exactly 15 `deck-slot`, no `img`/`svg`/`[role="img"]`; `deck-page` children grid + settings button; text-node walk over `body` yields no non-empty text; the only imagery in `body` is the Settings button SVG.
  - AC 5: every slot `data-state="empty"`, 0 < computed opacity < 1, no child element, no `role`, no `tabindex`; `tap()` + `click()` on all 15 slots: URL unchanged, no navigation, no request, `body` innerHTML unchanged, focus unchanged, no `/state` frame sent (`framesent` count unchanged), and no console/page error through the fixture.
  - AC 6: 15 slots; every slot `data-state="empty"` (Story 1 has no button types); 0 buttons; placeholder count + button count = 15.
- Focus-outline fix (Task 5 Minor 1): `src/Application/Deck/View/deck.css` gives `deck-settings-button` `padding: 4px`, so the 44 px button and its 4 px outline reach stay inside `deck-page { overflow: hidden }`; the `accessibilitySmoke` fixture pins it.
- `tsconfig.functional.json` (Task 5 Minor 3, Task 6 Nit, Task 3 note): `noEmit`, `lib` ES2024 + DOM + DOM.Iterable, `types: ["node"]`, `include` `playwright.config.ts` + `test/functional/**/*.ts`; added as the fifth config of `npm run typecheck`.
- `README.md`: `## Test` section with `npm test`, the one-time `npx playwright install chromium`, `npm run test:functional` and `npm run typecheck`.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):

- `npm run typecheck` -> exit 0 (5 configs, `tsconfig.functional.json` included).
- `npm test` -> exit 0; 72 tests, 72 pass, 0 fail.
- `npm run test:functional` -> exit 0; 36 tests, 36 pass (12 layout + 6 placeholder + 6 stream + 12 acceptance), 5.2 s; `npm run build` inside it (webpack `deck.js` 4.12 KiB, `deck.css` 1.62 KiB).
- Mutation check of the outline pin: removing the `padding: 4px` from `deck.css`, rebuilding the site and running AC 1 at 1080 x 490 fails in the a11y fixture (`Expected: <= 1080.5, Received: 1084`); restored -> 36/36 pass.

Manual step remaining (not possible in this environment — a real phone in the LAN in landscape): on the game PC run `npm run build`, then `npm start`, allow port 8420 in the Windows firewall and open the logged `http://<pc-ip>:8420/` on the phone in landscape. Expected, one line per criterion: page loads without installing an app; 15 dimmed slots fill the screen without horizontal or vertical scrolling; gear bottom right; no page indicator and no lock badges; tapping an empty slot does nothing; every slot is an empty placeholder or an assigned button; no console errors.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working-tree change set against `2fb6aa0` — `test/functional/story-1-acceptance.spec.ts` (new), `test/functional/support/deckPage.ts` (new; moved from `test/functional/deckPage.ts`), `test/functional/deck-layout.spec.ts`, `deck-placeholder.spec.ts`, `deck-stream.spec.ts` (diffs), `tsconfig.functional.json` (new), `package.json` (`typecheck` script), `src/Application/Deck/View/deck.css` (`padding: 4px` on `deck-settings-button`), `README.md` (`## Test`), `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 8 checkbox only), `docs/.../Tasks/Task-08-AcceptanceTests.md` (Progress + Implementation Notes), `.agent/MEMORY.md`.
- Verification: `npm run typecheck` -> exit 0 (5 configs; `tsc -p tsconfig.functional.json --listFiles` lists `playwright.config.ts` and all five functional files); `npm test` -> exit 0, 72 tests, 72 pass; `npm run build` -> exit 0 (`deck.js` 4.12 KiB, `deck.css` 1.62 KiB, `index.html` 570 B; `dist/site/deck.css` carries the settings-row `padding: 4px`); `npm audit` -> 0 vulnerabilities; `npm run test:functional` -> exit 0, 36 passed (12 layout + 6 placeholder + 6 stream + 12 acceptance), 5.3 s. Read every new/changed test for vacuity: the six AC titles are verbatim copies of the Story 1 criteria (Feature lines 11-16) and each runs in both viewport describes; the assertions depend on the served page (HTTP status and content type, computed boxes and opacity, DOM structure, socket frames, focus and outline geometry). The outline pin is non-vacuous by arithmetic: `outline: 2px` + `outline-offset: 2px` gives a 4 px reach against the 4 px row padding (tolerance 0.5 px), so the right/bottom edge assertions fail without the padding.

### Architecture
Compliant. The only production change is one declaration in `Application/Deck/View/deck.css` (presentation layer); no layer boundary, dependency direction, Core interface, composition root or Task-class ownership is touched, and the `tsconfig.core.json` purity gate is unchanged and green. The new toolchain config `tsconfig.functional.json` extends `tsconfig.base.json` (`strict`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`), is `noEmit`, `types: ["node"]`, and is added as the fifth config of `typecheck` without weakening the server no-DOM gate or the DOM-free Core gate. Test placement matches the Task instruction (`test/functional/support/deckPage.ts`) and the existing functional-test convention; no `src/` file imports test code and no test imports `Infrastructure` types; no framework is introduced into the application (Playwright only in tests). No comments in any new or changed file; `function` declarations for named functions and arrows only in inline callbacks; constants name every threshold and selector; files follow the existing test convention (specs and helpers carry no default export, as all 13 colocated `*.test.ts` files and the three earlier specs do). Documentation: Feature Task Breakdown checkbox and Task Progress/Notes agree with the code and the measured results; one stale design sentence about the tsconfig count remains (finding 3, already tracked).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / determinism | `test/functional/support/deckPage.ts:71-92` | The auto `deckStream` fixture asserts `receivedFrames.length > 0`, parses the first frame and checks `stateSockets` only in teardown with non-retrying `expect`, so nothing synchronises on first-frame arrival. All 36 tests passed here and the socket opens before `load`, but a slow snapshot would fail as a confusing fixture teardown error (once per spec run, in every test). | Await the first frame with a bounded wait before asserting (`await expect.poll(() => deckStream.receivedFrames.length, { timeout: 5000 }).toBeGreaterThan(0)` or a first-frame promise with timeout). |
| 2 | Minor | Clean code (DRY) / tests | `test/functional/story-1-acceptance.spec.ts:55-188` vs `test/functional/deck-layout.spec.ts:32-143` | With AC 2/3/4 in place the layout spec's "fills the viewport…", "lays out 15 equally sized slots…", "shows the settings button…" and "shows no page indicator…" pin the same facts a second time, and the new auto `accessibilitySmoke` fixture subsumes its "focuses only the settings button and no slot" test (the fixture runs in every test of all four specs). Two authoritative copies of the layout pins will drift. | Follow-up: retire the subsumed `deck-layout.spec.ts` tests, keeping what the AC tests do not cover (the `StarControl` document title, the grid/settings-row non-overlap geometry). Deferred here because Task 8 restricted the earlier specs to import re-pointing. |
| 3 | Minor | Documentation consistency | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md:226`, `:258` | The Technical Design ("Toolchain") describes four tsconfigs and the Suggested Implementation Order still says "the tsconfig trio"; Task 8 adds `tsconfig.functional.json` as the fifth `typecheck` config. Already recorded for the technical-architect in `.agent/MEMORY.md` (Task 6 review Minor 2, extended in Task 8). | technical-architect: mention `tsconfig.functional.json` in the Toolchain row and replace "the tsconfig trio" with "the tsconfigs". |
| 4 | Nit | Tests / assertion strength | `test/functional/story-1-acceptance.spec.ts:35-38` | Neither describe asserts that the viewport override took effect (e.g. `innerWidth === viewport.size.width`). A silently ineffective `test.use` would run both describes at the Playwright default size and the 1080 x 490 criteria would pass untested. `test.use` is reliable today, so this is hardening only. | Assert `metrics.innerWidth`/`innerHeight` against `viewport.size` in AC 2 (or assert once in `openDeck` could not, as it is viewport-agnostic — keep it in AC 2). |
| 5 | Nit | Tests / assertion strength | `test/functional/story-1-acceptance.spec.ts:117-124` (same in `deck-layout.spec.ts:70-73`) | 5 distinct left edges and 3 distinct top edges over 15 slots do not prove one slot per cell; overlapping slots in the same cell would still satisfy both counts. | Also assert 15 distinct (left, top) pairs within `BOX_TOLERANCE_PX`. |
| 6 | Nit | Tests / assertion strength | `test/functional/story-1-acceptance.spec.ts:253-260` | In AC 6, `placeholderCount + buttonCount === 15` is arithmetically implied by the two preceding assertions (`data-state` all `'empty'`, `buttonCount === 0`), and `hasButton` only probes a native `<button>`; the "assigned button" branch cannot be exercised while Story 1 defines no button type. Delivered as the Task instruction literally specifies. | When the first button plugin lands, classify assigned slots by the state marker (`data-state !== 'empty'`) and fold this into the Story 8 test follow-up. |
| 7 | Nit | Tests / assertion strength | `test/functional/story-1-acceptance.spec.ts:48-52` | "loads without installing an app" is evidenced by no `<link rel="manifest">` and `navigator.serviceWorker.controller === null`; a registered-but-inactive service worker would pass. Delivered exactly as the Task instruction specifies. | Optional: also assert the registration list is empty (`(await navigator.serviceWorker?.getRegistrations()) ?? []`). |
| 8 | Nit | Documentation precision | `docs/.../Tasks/Task-08-AcceptanceTests.md` Implementation Notes (`deck-layout.spec.ts` bullet) | The note says "only the import path changed … Test bodies unchanged", but the diff also renames helper call sites in the bodies (`boundingBoxOf` -> `boxOf`, `boxesOf` -> `boxListOf`); the export list omits the exported types (`Box`, `ViewportMetrics`, `SlotState`, `DeckStream`) and `test`. Behaviour is unchanged as stated. | Reword to "bodies unchanged apart from the helper renames" and complete the export list on the next touch. |
| 9 | Nit | Open follow-up | `src/Application/Deck/View/DeckPageView.ts:8-10`, `DeckSlotView.ts:7-9` | Task 5 review Nit 4 remains open: the `DeckPageView` fail-fast throw and the `DeckSlotView` `data-state` default branch have no test (the Task 5 review suggested a small probe "for example in the Task 8 structural spec"). It was not part of Task 8's instructions. | Pick it up with the Story 2 / Story 8 test work before those branches gain callers. |

### Risks
- The auto fixtures are global to every spec in `test/functional`: `deckStream` pins exactly one `/state` socket and a `revision: 0` first snapshot, `accessibilitySmoke` pins exactly one focusable control in the whole document, and `pageErrors` fails on any console or page error. Story 2 (reconnect opens further sockets, reconnect tests may cause expected errors) and Story 8 (edit-mode controls inside slots) will legitimately trip these. Likelihood high, impact low (loud test failure, not silent); reduce by designing fixture opt-outs or scoping the assertions in the Story 2 / Story 8 test plans.
- The automated acceptance evidence emulates the phone with two desktop-Chromium viewports (DPR 1, no browser chrome, no safe-area insets); real-device behaviour (`100dvh` with dynamic chrome, touch, notch) rests on the manual phone check recorded in the notes, still pending on a real device. Likelihood medium, impact low.
- The `deckStream` teardown timing dependency (finding 1) applies to every test of all four specs; likelihood low on an idle machine, impact low (a rerun passes).
- Pre-existing churn risk in the shared helper: it now carries constants, geometry queries, DOM queries and three auto fixtures; further growth will need a split so each spec can opt into what it uses (ties to the first risk).

### Recommended actions
1. Release Task 8 for commit: all verification commands pass and the architecture is compliant; only Minor/Nit findings. Confirm the three assigned follow-ups as resolved: functional tsconfig is the fifth `typecheck` config and covers `playwright.config.ts` plus `test/functional/**`; README `## Test` matches the scripts (`npm test`, `npx playwright install chromium`, `npm run test:functional`, `npm run typecheck`); the Settings focus outline is fixed by `padding: 4px` and pinned by `accessibilitySmoke`.
2. Take findings 1 and 2 as small test-hardening follow-ups (first-frame wait in `deckStream`; retire the subsumed `deck-layout.spec.ts` tests); neither blocks.
3. technical-architect: update the Feature doc Toolchain/order wording for the fifth tsconfig (finding 3, already in `.agent/MEMORY.md`).
4. Optional polish with findings 4-7 the next time the acceptance spec is touched.
5. Manual phone check remains open per the Implementation Notes (real phone, LAN, landscape).

### Open questions
- None blocking the verdict.
- The developer's mutation check of the outline pin (removing `padding: 4px`) could not be re-run because editing production code is outside review scope; the assertion was verified by reading (4 px reach against 4 px padding, 0.5 px tolerance) and `dist/site/deck.css` was confirmed to contain the padding.
- The physical-phone check is still pending (documented in the notes); it cannot be performed in this environment and does not block the automated acceptance evidence.

Reviewer note: no Gemini consultation for this review; no architecture question or unclear severity arose (the only production change is one CSS declaration, all findings are Minor/Nit, and every point was verifiable in the repository). No code, test, configuration or other document was modified; only this `## Review` section was added.
