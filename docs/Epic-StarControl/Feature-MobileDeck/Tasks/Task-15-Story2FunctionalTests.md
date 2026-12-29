# Task 15 — Story 2 functional tests and fixture rework

## Dependencies

Task 12, Task 13, Task 14

## Size

M

## Progress

- [ ] Not started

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
