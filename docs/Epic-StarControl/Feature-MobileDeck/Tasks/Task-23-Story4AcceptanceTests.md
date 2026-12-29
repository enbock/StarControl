# Task 23 — Story 4 acceptance tests, Story 3 un-skip and end-to-end check

## Dependencies

Task 21, Task 22

## Size

M

## Progress

- [ ] Not started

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
