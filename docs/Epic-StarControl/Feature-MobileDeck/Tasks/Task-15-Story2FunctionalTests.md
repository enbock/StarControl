# Task 15 — Story 2 functional tests and fixture rework

## Dependencies

Task 12, Task 13, Task 14

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Rework the Playwright fixtures for the new state shape and demo telemetry, add a second offline server, and cover the live stream, the reconnect and the binary-frame guard in the real deck page.

## Files to create / change

- `playwright.config.ts` (`webServer` becomes an array of two servers)
- `test/functional/support/deckPage.ts` (fixture rework and helpers)
- `test/functional/deck-stream.spec.ts` (rework)
- `test/functional/deck-reconnect.spec.ts` (new)
- `test/functional/deck-offline.spec.ts` (new)
- Story 1 specs (`deck-layout.spec.ts`, `deck-placeholder.spec.ts`, `story-1-acceptance.spec.ts`): adapt where the reworked fixture or the new state shape requires it

## Implementation instructions

### playwright.config.ts

Two `webServer` entries:

- 8429: `{ STARCONTROL_HOST: '127.0.0.1', STARCONTROL_PORT: '8429', STARCONTROL_SITE_DIR: 'dist/site', STARCONTROL_DEMO: '1' }` (demo telemetry, the `baseURL` server);
- 8430: `{ STARCONTROL_HOST: '127.0.0.1', STARCONTROL_PORT: '8430', STARCONTROL_SITE_DIR: 'dist/site', STARCONTROL_GAME_PASSPHRASE: 'test-passphrase', STARCONTROL_GAME_PORT: '1' }` (no demo, game unreachable -> offline state).

### support/deckPage.ts

- The auto `deckStream` fixture only records: `stateSockets`, `receivedFrames`, `sentFrames`. Drop the teardown assertions about "exactly one socket" and the revision-0 first frame; specs assert what they need. Keep `pageErrors` and `accessibilitySmoke` as they are.
- Export `OFFLINE_DECK_URL = 'http://127.0.0.1:8430/'`, a helper `openDeckAt(page, url)` (absolute navigation, waits for the 15 slots), `parseStateSnapshot(text)` (returns a typed snapshot object), and `expectSnapshotShape(snapshot)` asserting `type: 'state'`, a non-negative integer `revision`, 15 `slots` and a `game` whose `connection` is `'online'` or `'offline'` (`online` carries `actor` and `vehicle`, `offline` carries neither).
- Existing helpers stay; `openDeck` still navigates the 8429 server.

### deck-stream.spec.ts (both viewports)

- The page opens a `/state` socket on its own host (`ws://127.0.0.1:8429/state`) and the first snapshot passes `expectSnapshotShape` with `game.connection === 'online'` and all 15 slots `null`.
- Live state: after a received snapshot, a later snapshot with a different `game` (or a higher `revision`) reaches the page within 1000 ms (set a `framereceived` waiter or poll the recorded frames with a 1000 ms timeout).
- The socket stays open after the snapshot.
- Binary frame guard: `page.routeWebSocket('**/state', (ws) => { ws.send(Buffer.from('not json')); ws.send(validSnapshots are not needed here); })` on a fresh page: a binary frame with invalid JSON must be ignored - assert no page error and that the mocked socket stays open for the duration of the check. (Without the text-only guard `JSON.parse` throws in the page and the `pageErrors` fixture fails the test.) The socket is mocked, so use `deckStream`-independent assertions.

### deck-reconnect.spec.ts (one viewport is enough; 2700 x 1224)

- `page.routeWebSocket('**/state', (ws) => { connections += 1; if (connections === 1) { ws.close(); return; } const upstream = ws.connectToServer(); upstream.onMessage((message) => { forwarded.push(String(message)); ws.send(message); }); })` - the first page-side connection is dropped as soon as it opens, every later one goes to the real server and the test forwards the frames itself.
- Open the page, set a no-reload marker (`page.evaluate(() => { (window as any).__deckMarker = 'alive'; })`), then wait (poll, generous timeout ~5 s) until `connections >= 2` and `forwarded` holds a snapshot that passes `expectSnapshotShape` with `game.connection === 'online'`.
- Assert the marker is still `'alive'` (no reload) and that there were no page errors (fixture).
- If the first handler call closed its socket without an upstream connection, nothing leaks; when a test closes a client-facing route socket that has an upstream, close `upstream` too.

### deck-offline.spec.ts

- `openDeckAt(page, OFFLINE_DECK_URL)`; wait for the page's first `/state` snapshot on that origin (`page.waitForEvent('websocket')` + `framereceived`, waiter chained before navigation as the MEMORY note describes) and assert it passes `expectSnapshotShape` with `game` exactly `{ connection: 'offline' }`, 15 `null` slots, and that the 15 slots are rendered as empty placeholders (`data-state="empty"`).

### Story 1 specs

- Adapt the ones that relied on the removed fixture assertions or the old first-frame equality. Do not weaken their own checks (layout, placeholders, accessibility, acceptance criteria): the demo telemetry does not assign slots, so all their slot assertions stay valid.

## Constraints

- Keep `npm run typecheck` covering the new specs (`tsconfig.functional.json` includes `test/functional/**/*.ts`).
- No fixed sleeps where a Playwright waiter or `expect.poll` works; the only timing assertion is the 1000 ms budget.

## Verification

- `npm run typecheck` green; `npm run test:functional` green with all Story 1 and Story 2 specs.
- Mutation check: make `StateStreamLink` stop reconnecting -> `deck-reconnect.spec.ts` fails; remove the text-only guard in `BrowserStateConnection` -> the binary-frame test fails.

## Implementation Notes

Implemented as specified on the task's paths; no production source changed.

- `playwright.config.ts`: `webServer` is an array of two entries running the same `SERVER_COMMAND` — 8429 (`STARCONTROL_DEMO: '1'`, the `baseURL` server) and 8430 (`STARCONTROL_GAME_PASSPHRASE: 'test-passphrase'`, `STARCONTROL_GAME_PORT: '1'`, no demo). Ports, command and the 30 s server timeout are named constants. `workers: 4` kept (Task 13 follow-up revisited): `fullyParallel` runs one test per worker and every test opens one page with one `/state` socket, so a server sees at most 4 concurrent sockets against its cap of 8 (each server has its own cap; the reconnect spec closes the first page socket without an upstream connection, so it adds no server socket).
- `test/functional/support/deckPage.ts`: the auto `deckStream` fixture now only records `stateSockets`/`receivedFrames`/`sentFrames` (the one-socket, revision-0 and offline-first-frame teardown assertions are gone); `pageErrors` and `accessibilitySmoke` unchanged. Added `OFFLINE_DECK_URL`, the `StateSnapshot`/`SnapshotState`/`SnapshotGame`/`OfflineSnapshotGame`/`OnlineSnapshotGame` types, `openDeckAt(page, url)` (absolute navigation, 200, `deck-page` visible, 15 slots; `openDeck` now delegates with `'/'`), `parseStateSnapshot(text)` and `expectSnapshotShape(snapshot)` (type `state`, non-negative safe-integer revision, 15 slots, game connection `online`/`offline`; `online` has own `actor` and `vehicle` keys, `offline` has neither). Added one helper beyond the list: `watchStateSocket(page)` chains the `framereceived` waiter onto the `websocket` promise before navigation and returns `{ socket, firstSnapshot }`; `deck-stream.spec.ts` and `deck-offline.spec.ts` share it instead of duplicating the pattern. The old `firstFrameText` helper is gone with the fixture assertions.
- `test/functional/deck-stream.spec.ts` (both viewports, 5 tests per viewport): socket URL on the page host (`ws://127.0.0.1:8429/state`); first snapshot passes `expectSnapshotShape` with `game.connection === 'online'` and 15 `null` slots; a later snapshot with a higher `revision` or a different `game` arrives within the 1000 ms budget (`expect.poll` over the `deckStream` recorded frames — the only timing budget); the socket stays open after the snapshot (waits for the next `framereceived`, then `isClosed()` false); binary-frame guard on a fresh page with a mocked socket sending `Buffer.from('not json')`, asserting no page error and the route socket still open.
- Binary-frame guard detail (probed on Playwright 1.66.1): `page.on('websocket')` / `framereceived` are not emitted for a `routeWebSocket`-mocked socket, so the mocked socket's liveness is observed through the route's `ws.onClose` callback; the test awaits a route-side `Promise.withResolvers<void>()` resolved after `ws.send`, yields one zero-delay task in the page (lets a queued message event run) and asserts `pageErrors` empty (the auto fixture re-checks at teardown) plus the route socket not closed. `ws.send(Buffer)` arrives in the page as a `Blob`, so without the text-only guard `JSON.parse` throws `State message is not valid JSON.`
- `test/functional/deck-reconnect.spec.ts` (2700 x 1224, 1 test): `routeWebSocket('**/state')` counts connections, closes the first page-side socket (`ws.close()`) without an upstream, and thereafter `ws.connectToServer()` with `upstream.onMessage` recording into `forwarded` and forwarding `ws.send(message)`; `ws.onClose(() => upstream.close())` releases the server-side socket when the page closes it. Opens the deck, sets `window.__deckMarker = 'alive'`, polls (5 s) for `connections >= 2` and for a forwarded snapshot that passes `expectSnapshotShape` with `game.connection === 'online'`, then asserts the marker is still `'alive'` (no reload); no page errors via the fixture.
- `test/functional/deck-offline.spec.ts` (default viewport, 1 test): `openDeckAt(page, OFFLINE_DECK_URL)`, first `/state` snapshot watched before navigation; asserts the page origin and socket URL on 8430, `expectSnapshotShape`, `game` exactly `{ connection: 'offline' }`, 15 `null` slots and 15 slots with `data-state="empty"`.
- Story 1 specs (`deck-layout.spec.ts`, `deck-placeholder.spec.ts`, `story-1-acceptance.spec.ts`): no change needed. None read the removed fixture assertions or the old first-frame literal; AC 5 only reads `deckStream.sentFrames`, which the fixture still records, and every slot assertion stays valid because the demo telemetry never assigns slots.
- Follow-ups folded in (see `.agent/MEMORY.md`): Task 8 Minor 1 (`deckStream` teardown first-frame assertion) resolved by removing the fixture assertions and awaiting the first snapshot in the specs with `watchStateSocket`; Task 7 Minor 1 resolved for the text-only guard (binary-frame guard in `deck-stream.spec.ts`; `deck-reconnect.spec.ts` covers the page socket drop/reopen), while the quiet `BrowserStateConnection.close()` path stays uncovered because the production page never calls `StateStreamLink.stop()` — left to the Task 16 harness; Task 13 Minor (`workers: 4` vs cap 8) revisited and kept with the headroom check above.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):

- `npm run typecheck` -> exit 0 (Core import gate + five configs; `tsconfig.functional.json` covers the reworked fixture and both new specs).
- `npm test` -> exit 0; 213 tests, 213 pass, 0 fail.
- `npm run build` -> exit 0 (`deck.js` 9.53 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
- `npm run test:functional` -> exit 0; 42 passed (~7.4 s): 36 Story 1 tests + 4 new `deck-stream` tests (both viewports) + `deck-reconnect.spec.ts` + `deck-offline.spec.ts`; run three consecutive times (42/42 each; also `npx playwright test` twice after the first run).
- Mutation check (reconnect): removed `this.scheduleRetry()` from `StateStreamLink.handleClose` -> `npx playwright test test/functional/deck-reconnect.spec.ts` 1 failed (poll for `connections >= 2` timed out); restored, file back to HEAD.
- Mutation check (text-only guard): removed the `typeof event.data !== 'string'` guard and cast in `BrowserStateConnection.deliverTextMessage` -> the binary-frame test failed in both viewports with `page error: State message is not valid JSON.` (mid-test assertion and `pageErrors` teardown); restored, file back to HEAD.
- No fixed sleeps: the only timing budget is `SNAPSHOT_BUDGET_MS = 1000` in the changed-snapshot poll; the open-socket test waits for the next frame; reconnect polls with a 5 s timeout; the binary guard yields one zero-delay task.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `HEAD` (`8fb0d2b`, Task 14): `playwright.config.ts`, `test/functional/support/deckPage.ts`, `test/functional/deck-stream.spec.ts`, new `test/functional/deck-offline.spec.ts`, new `test/functional/deck-reconnect.spec.ts`, `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 15 checkbox only), `.agent/MEMORY.md`, this Task document. No file under `src/` changed.
- Verification (2026-12-29, Node v24.15.0, Playwright 1.66.1):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; `tsconfig.functional.json` covers the reworked fixture and both new specs).
  - `npm test` -> exit 0; 213 tests, 213 pass.
  - `npm run build` -> exit 0 (`deck.js` 9.53 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
  - `npm run test:functional` -> exit 0; 42 passed in 7.5 s with 4 workers (30 Story 1 specs, 10 `deck-stream` specs, `deck-reconnect`, `deck-offline`).
  - `npx playwright test --repeat-each=2` -> exit 0; 84 passed in 12.3 s (no flake observed in the new specs).
  - Independent mutation checks against the ignored build artifact `dist/site/deck.js` (no source, test or config edited; bundle rebuilt from source afterwards, `git status` unchanged):
    - removed the `typeof event.data !== 'string'` guard in the bundled `deliverTextMessage` -> both binary-frame tests failed on `page error: State message is not valid JSON.` (the failure surfaced at the `pageErrors` fixture teardown, `deckPage.ts` L96).
    - removed `scheduleRetry()` from the bundled `StateStreamLink.handleClose` -> `deck-reconnect.spec.ts` failed (poll for `connections >= 2` timed out at L37).
- Gemini consultation: none. No architecture question and no unclear severity arose; no design change is proposed, so the stored session was not used.

### Architecture
Compliant. The change is confined to the test layer (`playwright.config.ts`, `test/functional/**`); production layers, dependency direction and composition roots are untouched. Test support stays in the shared `test/functional/support/deckPage.ts` helper, specs sit next to their Story 1 siblings, no production seam or hook was added for the tests (per the Story 2 design), and the two-server setup matches the Story 2 design's Playwright decision (8429 demo as `baseURL`, 8430 offline with passphrase and game port 1). No comments in the changed code; timing constants are named; the only fixed timing is the specified 1000 ms snapshot budget. The Task Breakdown checkbox, Task `Progress` and MEMORY entries match the delivered files.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation / follow-up tracking | `.agent/MEMORY.md` L17 and L100, this Task's Implementation Notes (follow-ups paragraph) | The remaining part of Task 7 Minor 1 (`BrowserStateConnection.close()` quiet path) is recorded as "left to the Task 16 harness", but `Task-16-LiveStateHarness.md` (L29-47) contains no `stop()`/`close()` probe and its two tests never call `StateStreamLink.stop()`, so the coverage gap currently has no owner in the task breakdown. | Technical architect adds a `stop()`/`close()` probe to Task 16's instructions (harness calls `link.stop()` and asserts the socket closes without a reported link event), or MEMORY keeps the gap as an open follow-up with an explicit owner instead of handing it to Task 16. |
| 2 | Nit | Best practices | `test/functional/deck-reconnect.spec.ts` L21, L29 | `WebSocketRoute.close()` returns `Promise<void>` (playwright-core `types.d.ts` L18921); `ws.close()` and `upstream.close()` are called inside a synchronous route handler without awaiting, so the returned promises float (unhandled rejection would be swallowed, and the drop is not awaited before the handler returns). Works in practice (4 green runs plus the mutation run). | Make the route handler `async` and `await ws.close()`; return or handle the `upstream.close()` promise. |
| 3 | Nit | Test robustness | `test/functional/deck-stream.spec.ts` L85-88 | The binary-frame test synchronises with a zero-delay `setTimeout` in the page and re-asserts `pageErrors`. In the mutation run the failure surfaced at the `pageErrors` fixture teardown (`deckPage.ts` L96), not at the mid-test assertion, so the zero-delay yield is only a best-effort ordering hint and the mid-test assertion duplicates the teardown. The test is non-vacuous either way. | Keep the fixture teardown as the authoritative check; either drop the duplicate mid-test assertion or keep it as a fast-fail and accept that the teardown is what proves the guard. |
| 4 | Nit | DRY / magic string | `test/functional/deck-offline.spec.ts` L18, `test/functional/deck-stream.spec.ts` L28 | The expected socket URLs hardcode `127.0.0.1:8430` / `127.0.0.1:8429` next to `OFFLINE_DECK_URL` and the config constants; a port change needs edits in several places. | Derive the expected socket URL from `OFFLINE_DECK_URL` and `new URL(page.url())`. |
| 5 | Nit | Documentation consistency | This Task document, verification evidence (last bullet block) | "36 Story 1 tests + 4 new deck-stream tests (both viewports) + `deck-reconnect` + `deck-offline`" adds up to 42 only if "36 Story 1 tests" includes the 6 replaced stream tests; the suite now holds 30 Story 1 specs, 10 `deck-stream` specs (5 per viewport) and 2 new specs. | Rephrase the evidence line to the actual per-file counts (30 Story 1 + 10 `deck-stream` + reconnect + offline = 42). |
| 6 | Nit | Code style | `test/functional/deck-reconnect.spec.ts` L42-47 | The online snapshot is searched a second time after the poll and the unreachable `undefined` branch throws, duplicating the poll predicate. | Capture the found snapshot once (helper returning it) instead of scanning twice. |

### Risks
- The binary-frame guard test does not prove positively that the mocked binary frame reached the page (no positive control is observable on the mocked route); it relies on the mutation check and the `pageErrors` teardown. Likelihood of the guard silently regressing is low as long as the mutation check is repeated on Playwright upgrades, because the route semantics it depends on (`ws.send(Buffer)` arriving as a `Blob`, no `page.on('websocket')` events for mocked sockets) are version-specific (recorded in MEMORY, Playwright 1.66.1). Reduce by re-running the mutation check when Playwright is bumped and by the Task 16 harness, which exercises the real message path with valid frames.
- The changed-snapshot test budgets 1000 ms for the next demo frame (500 ms interval); under heavy parallel load on a slow machine the poll could come close to the budget. Observed green in 4 runs including `--repeat-each=2` at 4 workers; keeping `workers: 4` (socket headroom under the cap of 8, no 503s observed) is the right setting.
- The binary-frame test's correctness depends on the frame being dispatched before teardown; in the mutation run the page error was present before teardown on both viewports, so the detection window holds today.

### Recommended actions
1. Hand Finding 1 to the technical architect: add the `close()`/`stop()` probe to `Task-16-LiveStateHarness.md` or keep the follow-up open with an owner (tracked follow-up, not blocking commit).
2. Optional, at the developer's discretion: Findings 2-6 (await the route `close()` promises, trim the redundant mid-test assertion, derive the expected socket URLs, correct the evidence wording, search the forwarded snapshots once).
3. Commit the task; no code change is required before commit.

### Open questions
- None that block the verdict. The only open point is the ownership of the `BrowserStateConnection.close()` coverage (Finding 1), which is a documentation decision for the technical architect and does not affect the release of this task.
