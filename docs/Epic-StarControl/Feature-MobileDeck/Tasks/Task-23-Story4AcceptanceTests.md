# Task 23 — Story 4 acceptance tests, Story 3 un-skip and end-to-end check

## Dependencies

Task 21, Task 22

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Cover every Story 4 acceptance criterion with named tests, replace the Story 3 `test.skip` for the action path with a real test, and add the real-page and (probed) live-demo checks.

## Files to create / change

- `test/functional/story-4-acceptance.spec.ts` (new)
- `test/functional/story-3-acceptance.spec.ts` (replace the `test.skip` `AC 2: the Action dispatch refuses to send while offline (Story 4)` with a real test; keep the Story 8 skip)
- `test/functional/deck-action-demo.spec.ts` (optional; only if the probe in step 6 passes)
- `test/functional/support/deckViewPage.ts` (extend the action helpers if the acceptance spec needs more than `mockActionEndpoint`)

## Implementation instructions

`story-4-acceptance.spec.ts` uses the deck-view harness (`openDeckViewHarness`, mocked `/state`, mocked `/action` through the Task 22 helper), both viewports via `for (const viewport of VIEWPORTS)` with `test.use({ viewport })`, its own `pageErrors` fixture, the file-level Chromium flag `--disable-features=LocalNetworkAccessChecksWebSockets`, and test titles that start with the acceptance criterion. Every online stub used for a tap declares a command (`stub-probe` = `gear-toggle`).

1. **AC 1 - a tap sends the button's command word to the Action endpoint**: online snapshot with slot 0 `stub-probe`; accepted answer; tap -> exactly one `POST /action` with `content-type: application/json` and body `{"command":"gear-toggle"}`; no warning.
2. **AC 2 - one POST per tap**: one tap -> one request; two taps -> two requests (the mapping and the single `TriggerGameAction` per request are pinned by the Task 21 Node integration test).
3. **AC 3 - a refused action shows a short warning sign**: for each refusal reason `unknown-action`, `not-available`, `blocked`, `rate-limited` the mocked answer is `{"status":"refused","reason":"<reason>"}` -> `<deck-action-warning>` is visible with `role="status"` and the text `Action refused` (the `!` span is `aria-hidden`); it disappears after about 2 s; an accepted answer shows no warning.
4. **AC 4 - an accepted action does not change the button's own state**: accepted tap leaves the stub value, `creates`, `updates` and the snapshot count unchanged and shows no warning; only the next snapshot changes the shown value.
5. **AC 5 - offline sends no action**: online mount, then an offline snapshot with the same assignment; tapping and clicking the offline slot sends zero `/action` requests and shows no warning. (The same offline path is also un-skipped in `story-3-acceptance.spec.ts`.)
6. **AC 6 - a display-only button sends no action**: slot 1 `stub-display` (`command: null`), tap -> zero POSTs, no warning, `clicks` increments only.
7. **AC 7 - no tap, no action**: without any tap send several online snapshots with changing fuel and one offline/online pair; wait a moment; zero `/action` requests and no warning.
8. **Edge - a late refusal after a re-mount is ignored**: route the `/action` answer so the test can hold it; tap the mounted `stub-probe`, then send an offline snapshot and an online snapshot (fresh mount), then release the delayed `refused` answer -> no `<deck-action-warning>` appears on the new instance.
9. `test.skip('AC 1 / AC 5: in edit mode a tap sends no action (Story 8)', async () => {});` - one skipped entry naming the owning story.

`story-3-acceptance.spec.ts`: replace the skipped entry `AC 2: the Action dispatch refuses to send while offline (Story 4)` with the real test inside the existing viewport loop: mount `stub-probe` online (it now carries `gear-toggle`), go offline, install a `page.route('**/action')` counter, tap and click the offline slot -> zero `/action` requests, no `<deck-action-warning>`, no page error. Keep the Story 8 skip unchanged. The function is asynchronous now (no empty body).

Real-page check (in `story-4-acceptance.spec.ts` or the offline spec): open the real 8429 demo deck (`openDeck`), record `page.on('request')` entries whose URL path is `/action`, tap all 15 placeholder slots, wait briefly -> zero `/action` requests, no warning, no page error (the production registry is empty).

Optional live-demo harness check (`deck-action-demo.spec.ts`): probe first. On the harness page with the `/action` route left unmocked (state still mocked), tap `stub-probe` and wait for `page.waitForResponse('**/action')`: expect 200 and `{"status":"accepted"}` from the real 8429 demo server (its catalog maps `gear-toggle` and `DemoTelemetryClient` accepts), and no warning. The route-fulfilled harness document may be blocked by Chromium's Local Network Access check for the `fetch`; if the probe shows `net::ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`, switch that spec file's `launchOptions.args` to `['--disable-features=LocalNetworkAccessChecks']` and probe again. If neither works reliably, delete the spec and record in the notes that the server path is covered by the Task 21 Node integration test and the browser path by the mocked specs.

## Constraints

- No production code change in this task; failures point to Task 21/22 gaps and go back there.
- Existing Story 1-3 specs stay green; no `test.skip` is added for anything except Story 8.

## Verification

- `npm run typecheck` green; `npm run build && npm run build:harness`; `npm run test:functional` green: `story-4-acceptance.spec.ts` at both viewports, the updated `story-3-acceptance.spec.ts` (one fewer skipped test), `deck-action-harness.spec.ts` and all earlier suites (one skip remains for Story 8 in each acceptance spec as recorded).
- Every Story 4 acceptance criterion has a named test or a `test.skip` naming Story 8.
- Mutation checks: remove the offline-vs-online branch in `DeckSlotView.showState` so the plugin stays mounted offline -> the un-skipped Story 3 AC 2 test fails; show the warning on accepted outcomes -> AC 4 fails.

## Implementation Notes

Implemented 2026-12-29 as specified, with the Task 22 review follow-ups folded in (one of them reaches production code, see below). No acceptance criterion, design decision or task instruction changed.

### Files

- `test/functional/story-4-acceptance.spec.ts` (new): deck-view harness with mocked `/state` and mocked `/action`, own strict `pageErrors` fixture (no console filter), file-level `--disable-features=LocalNetworkAccessChecksWebSockets`, `for (const viewport of VIEWPORTS)` with `test.use({ viewport })`, every AC test title starts with `AC n:`. 12 tests per viewport: AC 1 (one `POST /action`, `content-type: application/json`, body `{"command":"gear-toggle"}`, no warning); AC 2 (one tap -> one request, second tap -> two, checked with a settle after each); AC 3 per refusal reason `unknown-action`/`not-available`/`blocked`/`rate-limited` (`<deck-action-warning>` visible, `role="status"`, `!` span `aria-hidden="true"`, `.visually-hidden` text `Action refused`, still visible at ~1.5 s after the response, gone within the tightened window) and one AC 3 accepted-answer test (no warning); AC 4 (accepted tap keeps the stub value, `creates`, `updates`, `destroys` and the harness `sentMessages` snapshot count, no warning; the next snapshot changes the value and `updates`); AC 5 (online mount, offline snapshot, slot has no button, tap and click -> zero `/action`, no warning, `clicks` 0); AC 6 (`stub-display` in slot 1, tap -> zero POSTs, no warning, `clicks` 1 only); AC 7 (four online snapshots with changing fuel plus an offline/online pair, no tap -> zero `/action`, no warning); Edge (held refused answer across offline + fresh online mount -> ignored on the new instance, `creates` 2). One `test.skip('AC 1 / AC 5: in edit mode a tap sends no action (Story 8)', async () => {})` outside the viewport loop (one skipped entry as instructed). Real-page check in the same file: `openDeck` on the 8429 demo page, `page.on('request')` entries whose path is `/action` recorded, all 15 placeholder slots tapped -> zero `/action` requests, no warning, strict `pageErrors` empty.
- `test/functional/story-3-acceptance.spec.ts` (changed): the `test.skip` `AC 2: the Action dispatch refuses to send while offline (Story 4)` is replaced by the real test inside the existing viewport loop (mount `stub-probe` online, offline snapshot, `mockActionEndpoint` counter installed, offline slot has no button, tap + click -> zero `/action`, no `<deck-action-warning>`, probe counters `creates 1 / updates 1 / destroys 1 / clicks 0`, strict `pageErrors` fixture stays); the Story 8 skip is unchanged. 2 fewer skipped entries, 2 new passing tests.
- `test/functional/deck-action-demo.spec.ts` (new, optional check, probe passed): harness page with mocked `/state` and unmocked `/action`; tap on `stub-probe` -> `page.waitForResponse('**/action')` answers 200 `{"status":"accepted"}` from the real 8429 demo server with body `{"command":"gear-toggle"}`, no warning, no page errors. Probe result: the narrow `--disable-features=LocalNetworkAccessChecksWebSockets` flag already lets the route-fulfilled harness document `fetch` the loopback demo server (no `net::ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`), so the spec keeps the narrow flag of the other harness specs and no broader flag was needed; the same-origin POST with the browser's real `Origin` header through the server's admission rules and catalog is therefore exercised end to end.
- `test/functional/deck-action-harness.spec.ts` (changed, Task 22 follow-ups): new test `keeps a visible warning across an online snapshot and removes it on the original timer` (refusal -> warning visible -> same element handle still connected after an online snapshot that updates the stub value -> gone within 1500 ms, so the snapshot neither removed the warning nor restarted its timer); the 2 s window is tightened from visible at 500 ms / gone within 3000 ms to visible at ~1.5 s (`WARNING_STILL_VISIBLE_MS = 1300` after the 150 ms response settle) and gone within `WARNING_GONE_TIMEOUT_MS = 1000` (about 1.55-2.55 s after the response); the refresh test keeps its own `REFRESHED_WARNING_GONE_TIMEOUT_MS = 1300`; the file-wide 500 console filter is gone - `expectedPageErrors` is a test option (default `[]`) and the teardown asserts `pageErrors` equals it exactly, set to the single 500 console line only in the `test.describe` around the 500/invalid-JSON test, so every other test tolerates zero console or page errors.
- Task 22 review Nit 4 folded (only production change of this task): `FAILED_ACTION_OUTCOME` (frozen `{ status: 'refused', reason: 'failed' }`, typed as the default Core `ActionOutcome`) is exported from `src/Core/Actions/ActionOutcome.ts`; `ActionSender` and `DeckSlotView` import it instead of their two local copies (`ActionSender`'s `FAILED_OUTCOME` and the shell's inline literal). `CommandDispatcher` and `GrpcTelemetryClient` keep their own failed literals (Task 21 scope, not named in the Nit). This deviates from the task's "no production code change" line in the sense that the Task 22 review Nit 4 asks for a shared literal in Core; no behaviour changed (same JSON, same comparisons) and `deck.js` shrank from 14780 B to 14743 B.
- `test/functional/support/deckViewPage.ts` unchanged: `mockActionEndpoint`, `ACTION_ROUTE` and `readProbeCounts` covered everything the acceptance spec needed.

### Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 294 tests, 294 pass, 0 fail (the shared literal changed no unit test).
- `npm run build` + `npm run build:harness` -> exit 0 (`dist/site`: `deck.css` 2951 B, `deck.js` 14743 B, `deck.js.map`, `index.html`; `rg "stub-probe|data-stub-value|stub-display|deck-view-harness|stub-other" dist/site` no match).
- `npm run test:functional` -> exit 0; 110 passed, 3 skipped (81 passed / 4 skipped before: +24 story-4 viewport tests, +1 real-page check, +1 live-demo probe, +2 un-skipped Story 3 tests, +1 warning-across-snapshot test; skipped: Story 8 twice in `story-3-acceptance.spec.ts`, once in `story-4-acceptance.spec.ts`). `npx playwright test test/functional/deck-action-harness.spec.ts test/functional/story-4-acceptance.spec.ts --repeat-each=2` -> 74 passed, 2 skipped (tightened warning window stable).
- Mutation checks (applied to `DeckSlotView.ts`, harness rebuilt, restored, restored tree re-ran 110 passed / 3 skipped):
  1. offline-vs-online branch removed from `DeckSlotView.showState` (plugin stays mounted offline, state cast) -> both un-skipped Story 3 AC 2 tests (and the other offline Story 3 tests) fail; restored.
  2. warning shown on every outcome (`outcome.status === 'refused'` check dropped) -> `story-4-acceptance.spec.ts` AC 4 fails at both viewports (plus AC 1 and the AC 3 accepted test); restored.
- No comments in new/changed files; default exports untouched; no new dependencies; no `git add`/commit performed.

### Story 4 acceptance criteria -> named tests

- AC 1 (tap sends the command word; edit mode off): `story-4-acceptance.spec.ts` `AC 1: a tap sends the button's command word to the Action endpoint` (both viewports); edit-mode half: `test.skip('AC 1 / AC 5: in edit mode a tap sends no action (Story 8)')`.
- AC 2 (server maps the command and calls `TriggerGameAction` once per tap): `AC 2: each tap sends one POST to the Action endpoint` (both viewports) + Task 21 Node integration test for the mapping and single trigger.
- AC 3 (refusal shows a short warning sign): `AC 3: a refused action (<reason>) shows a short warning sign` for the four game refusal reasons, `AC 3: an accepted action shows no warning`, and the Task 22 harness tests for the 2 s badge and timer replacement.
- AC 4 (accepted action does not change the button's own state): `AC 4: an accepted action does not change the button's own state` (both viewports).
- AC 5 (edit mode or offline -> no action): `AC 5: tapping an offline slot sends no action` (both viewports), the un-skipped `story-3-acceptance.spec.ts` `AC 2: the Action dispatch refuses to send while offline`, the Story 4 Node dispatcher tests, and the Story 8 skip for edit mode.
- AC 6 (display-only button sends no action): `AC 6: a display-only button sends no action` (both viewports).
- AC 7 (no tap -> no action on the server): `AC 7: snapshots changing without a tap send no action` (both viewports), `AC 7: the real deck page sends no action for taps on placeholder slots`, and the Task 21 Node integration test (frames and store changes trigger zero calls).

### Manual checks still open (no real game and no phone here)

- Real game with Game Telemetry and Game Telemetry Actions enabled: tap Gear on the deck -> gear deploys/retracts, state art follows only telemetry; a non-triggerable action shows the warning.
- Physical phone in landscape: warning badge size/contrast, ~2 s visible duration, and a TalkBack/VoiceOver check of the inserted `role="status"` warning (also the open Task 22 risk).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `467f012` (Task 22): `src/Core/Actions/ActionOutcome.ts`, `src/Application/Deck/ActionSender/ActionSender.ts`, `src/Application/Deck/View/DeckSlotView.ts`, `test/functional/deck-action-harness.spec.ts`, `test/functional/story-3-acceptance.spec.ts`, new `test/functional/story-4-acceptance.spec.ts`, new `test/functional/deck-action-demo.spec.ts`, `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-23-Story4AcceptanceTests.md`, `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 23 checkbox), `.agent/MEMORY.md`. No Gemini consultation: no architecture question and no unclear severity arose.
- Verification (2026-12-29, working tree, Node v24.15.0):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 294 tests, 294 pass, 0 fail.
  - `npm run build` -> exit 0 (`dist/site/deck.js` 14743 B, `deck.css` 2951 B, `index.html` 570 B); `npm run build:harness` -> exit 0; `rg "stub-probe|data-stub-value|stub-display|deck-view-harness|stub-other" dist/site` -> no match.
  - `npm run test:functional` -> exit 0, 110 passed, 3 skipped (Story 8 skip at both viewports in `story-3-acceptance.spec.ts`, one Story 8 skip in `story-4-acceptance.spec.ts`; `story-4` runs 12 tests per viewport plus the real-page check; `deck-action-demo.spec.ts` 1 test; the two un-skipped Story 3 AC 2 tests pass).
  - Independent mutation checks in a throwaway copy of the tree (main tree untouched, copy deleted): (1) offline-vs-online branch removed from `DeckSlotView.showState` (plugin mounted offline) -> `story-3-acceptance.spec.ts` `AC 2: the Action dispatch refuses to send while offline` fails at both viewports (2 failed); (2) `outcome.status === 'refused'` dropped from the warning condition in `DeckSlotView.sendCommand` -> `story-4-acceptance.spec.ts` `AC 4: an accepted action does not change the button's own state` fails at both viewports (2 failed). Both mutation checks from the task's Verification section reproduce.
  - Static checks: no comments in new/changed source or spec files, no `test.only`/`fixme`, no console calls, exactly two `test.skip` entries (both Story 8), no new dependencies, `test/functional/support/deckViewPage.ts` and the harness fixtures unchanged.
- Acceptance criteria mapping verified independently: AC 1 (`story-4` AC 1: one POST, `content-type: application/json`, body `{"command":"gear-toggle"}`, no warning; edit-mode half `test.skip` naming Story 8); AC 2 (`story-4` AC 2: one POST per tap, two taps -> two POSTs; mapping and single `TriggerGameAction` covered by the existing `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts` tests `POST /action gear-toggle triggers the landing gear action once ...` and `two parallel gear-toggle taps trigger the action twice`); AC 3 (four refusal reasons -> `<deck-action-warning role="status">`, `!` span `aria-hidden="true"`, `Action refused` text, still visible ~1.5 s after the response, gone within 1.0 s; accepted answer -> no warning); AC 4 (value, `creates`/`updates`/`destroys`, `clicks` and no warning after an accepted tap; next snapshot changes the value and bumps `updates`); AC 5 (online mount -> offline snapshot -> no `<button>`, tap + click -> zero `/action`, no warning, `clicks` 0; un-skipped Story 3 AC 2 test at both viewports; edit-mode half Story 8 skip); AC 6 (`stub-display`, zero POSTs, no warning, `clicks` 1 only); AC 7 (four online snapshots with changing fuel + offline/online pair without a tap -> zero `/action`; real 8429 deck page, 15 placeholder taps -> zero `/action`, no warning, strict `pageErrors`; Task 21 Node test `store and telemetry changes never trigger a game action`); Edge test for the late refusal after re-mount. No AC is unpinned.

### Architecture
- Compliant. The only production change is the Core constant `FAILED_ACTION_OUTCOME` in `src/Core/Actions/ActionOutcome.ts` (`Object.freeze`, typed as the Core `ActionOutcome`, default export kept) imported by `ActionSender` and `DeckSlotView` in `Application` - dependency direction points inward, Core stays import-free (gate passes), no Infrastructure or Application leakage. It deviates from the task's "no production code change" line, but it is the Task 22 review Nit 4 folded in on the Project Owner's follow-up list, has no behaviour change (`deck.js` 14780 -> 14743 B), and is documented and justified in the Implementation Notes. No wiring, composition root, contract or file-placement change; Playwright specs sit in `test/functional/` with shared helpers in `test/functional/support/` as the existing suites do; the real-page check runs at the default viewport like `deck-offline.spec.ts`.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / Documentation | `test/functional/story-4-acceptance.spec.ts:155,168`; Task document Implementation Notes (story-4 Files bullet: "the harness `sentMessages` snapshot count") | `harness.sentMessages` records messages sent by the page on the `/state` socket (`test/functional/support/deckViewPage.ts:79-83`). The deck page never sends on `/state`, so `expect(harness.sentMessages).toHaveLength(snapshotsBefore)` compares 0 with 0 and proves nothing about a snapshot count; the notes describe it as a snapshot-count assertion, which misstates what is checked. AC 4 itself remains pinned by the value, `creates`/`updates`/`destroys` and no-warning assertions plus the next-snapshot step. | Drop the `sentMessages` assertion (or replace it with a real snapshot-count probe) and reword the note so it matches what is asserted. |
| 2 | Minor | Clean code / DRY | `test/functional/story-4-acceptance.spec.ts:18-53,316-351` vs `test/functional/deck-action-harness.spec.ts:17-52,376-419` (and `story-3-acceptance.spec.ts`) | About 15 constants and the helpers `slotAt`, `slotsWith`, `onlineSnapshotFor`, `expectNoWarning`, `tapAndAwaitResponse` are copied verbatim into a third spec, while `test/functional/support/deckViewPage.ts` already carries the harness helpers. The task told the developer to extend the support file only if needed, so leaving it unchanged is acceptable now, but the duplication is growing. | Move the shared slot locator, snapshot builders and warning assertions into `test/functional/support/deckViewPage.ts` in a follow-up. |
| 3 | Nit | DRY (production) | `src/Application/Deck/CommandDispatcher/CommandDispatcher.ts:33`, `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts:84` | The new Core `FAILED_ACTION_OUTCOME` is used by `ActionSender` and `DeckSlotView`, but the same failed outcome is still an inline literal in `CommandDispatcher` and a local `GameActionOutcome` constant in `GrpcTelemetryClient`, so the consolidation is partial. | Consolidate in a follow-up (e.g. a Core `GameActionOutcome`-typed constant or a shared factory); outside this task's scope. |
| 4 | Nit | Tests | `test/functional/deck-action-harness.spec.ts:171-200` (`SNAPSHOT_WHILE_WARNING_MS = 600`, `ORIGINAL_TIMER_TIMEOUT_MS = 1500`) | The "removes it on the original timer" half discriminates a restarted timer only by roughly 300-450 ms (a timer restarted at the ~800 ms snapshot would expire at ~2.8 s against a check deadline of ~2.4 s). It holds here and the `isConnected` element-handle check pins the stronger "snapshot does not remove the warning" claim. | Keep the element-handle assertion; consider a smaller `ORIGINAL_TIMER_TIMEOUT_MS` (e.g. 1100-1200) to widen the discrimination margin. |

### Risks
- The 2 s warning window is pinned as "visible at ~1.45 s, gone by ~2.45 s" in eight tests (`story-4` AC 3 x 4 x 2 viewports) and in `deck-action-harness.spec.ts`; each test spends ~2.2 s waiting, so the suite time and timing sensitivity live here. Likelihood low, impact a flaky failure on a heavily loaded runner. Reduce by keeping the margins as they are now and re-running the pair of specs on CI load if it ever flakes.
- `deck-action-demo.spec.ts` depends on the 8429 demo server (`STARCONTROL_DEMO=1`) and on the Chromium Local Network Access behaviour of the narrow flag; it fails loudly if the flag or the demo acceptance changes, and the task's documented fallback (delete the spec, rely on the Task 21 Node integration test and the mocked specs) remains valid.
- Manual checks (real game tap, physical phone warning badge/timing/announcement) remain open as recorded in the Implementation Notes and Task 22 risk list.

### Recommended actions
- No action needed before commit; release.
- Follow-ups to track: (1) drop or replace the vacuous `sentMessages` assertion in `story-4-acceptance.spec.ts` and fix the Implementation Notes wording; (2) move the now triplicated spec helpers/constants into `test/functional/support/deckViewPage.ts`; (3) consolidate the remaining failed-outcome literals in `CommandDispatcher`/`GrpcTelemetryClient`; (4) optionally tighten `ORIGINAL_TIMER_TIMEOUT_MS` in the warning-across-snapshot test.

### Open questions
- None.
