# Task 12 — Reconnect timing, demo telemetry source and collector

## Dependencies

Task 9, Task 10, Task 11

## Size

M

## Progress

- [x] Done (2026-12-29)
- [x] Review fixes applied (2026-12-29): session release after a natural close, missing tests, Nits 3 and 6 (see Implementation Notes)

## Goal

Bring the telemetry pipeline alive in the server: shared timer and backoff types, the demo telemetry source, the collector that turns frames into mirrored game state with a reconnect loop, and the `ServerMain` wiring with transition-only logging and graceful shutdown.

## Files to create / change

- `src/Core/Time/Scheduler.ts` (new)
- `src/Core/Time/ReconnectBackoff.ts` and `ReconnectBackoff.test.ts` (new)
- `src/Infrastructure/Time/SystemScheduler/SystemScheduler.ts` and `SystemScheduler.test.ts` (new)
- `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts` and `DemoTelemetryClient.test.ts` (new)
- `src/Application/Deck/Collector/TelemetryCollector.ts` and `TelemetryCollector.test.ts` (new)
- `src/CompositionRoot/ServerMain.ts` (change)

## Implementation instructions

### Core/Time

- `Scheduler.ts`: `export type CancelScheduled = () => void; export default interface Scheduler { schedule(delayMs: number, run: () => void): CancelScheduled }`.
- `ReconnectBackoff.ts`: class `ReconnectBackoff(initialDelayMs: number, maximumDelayMs: number)`; constructor throws unless both are integers `>= 1` and `initialDelayMs <= maximumDelayMs`; `delayFor(attempt: number): number` throws for non-integer or negative `attempt`; returns `Math.min(maximumDelayMs, initialDelayMs * 2 ** attempt)`.

### SystemScheduler

Implements `Scheduler` with the global `setTimeout`/`clearTimeout` (`ReturnType<typeof setTimeout>` so it compiles in the Node and in the DOM lib without `node:` imports). Throws on a non-finite or negative delay. Cancel function clears the timeout; cancelling twice is harmless. Tests use short real delays (a few milliseconds).

### DemoTelemetryClient

Implements `TelemetryClient`. Constructor `(scheduler: Scheduler, stepIntervalMs = 500)`; interval must be a positive integer.

- A fixed script of 12 `OnlineGameState` steps (every mode, all gear states, both coupled values, low/critical fuel, all quantum drive phases, one step without data):

| step | actor.operatorMode | vehicle.gear | ifcsCoupled | hydrogenFuel | quantumFuel | quantumTravel (phase, etaSeconds, remainingDistanceM) |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | flight | retracted | true | 0.98 | 0.90 | off, null, null |
| 1 | combat | deploying | false | 0.95 | 0.86 | idle, null, null |
| 2 | scanning | deployed | true | 0.92 | 0.82 | aligning, null, null |
| 3 | quantum-navigation | deployed | true | 0.89 | 0.78 | traveling, 42, 23500000 |
| 4 | mining | retracting | false | 0.86 | 0.74 | traveling, 38, 21000000 |
| 5 | turret | retracted | true | 0.83 | 0.70 | cooldown, null, null |
| 6 | missile | deployed | true | 0.80 | 0.66 | traveling, 27, 15100000 |
| 7 | refuel | deployed | false | 0.77 | 0.62 | idle, null, null |
| 8 | salvage | deploying | true | 0.74 | 0.58 | off, null, null |
| 9 | null | vehicle `null` | - | - | - | - |
| 10 | flight | deployed | false | 0.22 | 0.08 | cooldown, null, null |
| 11 | actor `null` | vehicle `null` | - | - | - | - |

- `connect(listener)`: emits step 0 **synchronously** (a deliberate re-entrancy test for the collector), then schedules each following step through `scheduler.schedule(stepIntervalMs, ...)`; step index wraps modulo 12, so a page attached at any time sees a change within 1 s. Never calls `onClosed`. The session's `close()` cancels the pending schedule and stops all emissions.

### TelemetryCollector (Application)

Constructor `(client: TelemetryClient, store: DeckStateStore, backoff: ReconnectBackoff, scheduler: Scheduler, onStatusChange?: (status: TelemetryStatus) => void)` with named export type `` TelemetryStatus = { readonly online: true } | { readonly online: false; readonly reason: TelemetryCloseReason } ``. `start(): void` (second call while running does nothing) and `stop(): void`.

- Each attempt: `const attemptId = ++this.generation;` is created **before** `client.connect(listener)`; every listener callback returns early when `!running` or `attemptId !== this.generation`. After `connect` returns, a session of a superseded or stopped attempt is closed immediately; otherwise it is remembered as the active session.
- `onGameState(state)`: reset the backoff attempt counter to 0, `store.changeGame(state)`, report `{ online: true }` only when the last reported status differs.
- `onClosed(reason)`: `store.changeGame(offlineGameState())`, report `{ online: false, reason }` only when the last reported status differs (a repeated reason is not reported again), then `scheduler.schedule(backoff.delayFor(attempt++), retry)`.
- `stop()`: `running = false`, cancel a pending retry, close the active session; later callbacks and schedules do nothing.

### ServerMain

- Create `SystemScheduler`, the telemetry client from `config.telemetry` (`DemoTelemetryClient(scheduler)` for demo; `GrpcTelemetryClient({ host, port, passphrase, protoDirectory })` for game), `ReconnectBackoff(500, 5000)` and the `TelemetryCollector`; start the collector after `server.start()`.
- Log lines (stdout, no passphrase ever): at startup `StarControl telemetry: connecting to <host>:<port>` (game) or `StarControl telemetry: demo source` (demo); from the status callback `StarControl telemetry: online` and `StarControl telemetry: offline (<reason>)`.
- Shutdown on `SIGINT`/`SIGTERM`: `collector.stop()` first, then `server.stop()`.

### TelemetryCollector tests (fake client and sessions, manual scheduler, real `DeckStateStore` with `ReconnectBackoff(100, 400)`)

1. `start` connects once; no status before the first outcome.
2. First frame: store holds the online game (revision 1), status `online` once.
3. Identical frame: no new revision, no second status.
4. `onClosed('unavailable')`: store game offline (revision + 1, actor and vehicle gone), status `offline/unavailable` once, retry scheduled with delay 100.
5. Running the retry opens a second session; closing before any frame -> delay 200, then 400, then 400 (cap).
6. A frame resets the attempt counter: after online, a close schedules delay 100 again.
7. Same reason twice -> one status report; a different reason -> a new report.
8. Late callbacks from a superseded session (old listener called after a new session started) are ignored.
9. `stop()`: cancels the pending retry, closes the active session, later callbacks and timer runs do nothing.
10. A synchronous `onGameState` inside `connect()` is applied.
11. A session returned for an attempt that was stopped or superseded during `connect()` is closed immediately.

## Constraints

- `Core/Time` files pass `tsconfig.core.json` and the import gate; `TelemetryCollector` uses only the `Scheduler` port (no `setTimeout`).
- No button or view change in this task.

## Verification

- `npm run typecheck` and `npm test` green.
- Manual: `STARCONTROL_DEMO=1 npm start`, then in any browser console `new WebSocket('ws://127.0.0.1:8420/state')` prints a new snapshot every ~500 ms with changing `game` values and rising `revision`, the log shows `StarControl telemetry: demo source` then `online` once. Without demo and without a running game: the log shows `offline (unavailable)` once and no repeating lines.

## Implementation Notes

Implemented as specified on the task's paths; no dependency added.

- `src/Core/Time/Scheduler.ts`: `CancelScheduled` and the default interface `Scheduler` exactly as given.
- `src/Core/Time/ReconnectBackoff.ts`: constructor rejects a non-integer or `< 1` delay (`initialDelayMs must be an integer of at least 1, got ...`) and `initialDelayMs > maximumDelayMs`; `delayFor` rejects negative or non-integer attempts and returns `Math.min(maximumDelayMs, initialDelayMs * 2 ** attempt)`. 7 tests (validation table, equal initial and maximum, the 100/400 and 500/5000 sequences, attempt validation).
- `src/Infrastructure/Time/SystemScheduler/SystemScheduler.ts`: global `setTimeout`/`clearTimeout` with `ReturnType<typeof setTimeout>` (no `node:` import); throws on a non-finite or negative delay; the returned cancel calls `clearTimeout` and is harmless when repeated or after the run. 5 tests with real short delays (5 ms delay, 20 ms wait after a cancel). Not yet in `tsconfig.browser.json` (`include` of `Infrastructure/Time` is Task 14's change).
- `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts`: the 12 scripted `OnlineGameState` steps exactly as the table (step 9 is on foot: `actor: { operatorMode: null }`, `vehicle: null`; step 11 is `actor: null`, `vehicle: null`; step 10 carries the low hydrogen level 0.22 and the critical quantum level 0.08). `connect` returns a session whose constructor emits step 0 synchronously and schedules the next step with `scheduler.schedule(stepIntervalMs, ...)`, advancing modulo 12; `close()` cancels the pending timer, a stale run after close does nothing, the session never calls `onClosed` (guarded so a listener that closes during an emission schedules nothing). Default interval 500 ms; the constructor throws for a non-positive or non-integer interval. 7 tests (constructor validation, default 500 ms, custom interval, exact 12-step script with wrap-around, coverage summary of modes/gears/coupling/fuel warnings/phases, close, listener closing during an emission).
- `src/Application/Deck/Collector/TelemetryCollector.ts`: `TelemetryStatus` named export and default class as specified; imports only Core ports (`TelemetryClient`, `DeckStateStore`, `ReconnectBackoff`, `Scheduler`, `offlineGameState`). Each attempt takes `attemptId = ++generation`, sets it as `activeAttemptId` before `client.connect(listener)`, and listener callbacks return early unless `activeAttemptId === attemptId`. After `connect` returns, a session whose attempt was stopped or superseded during `connect` (`activeAttemptId` changed) is closed immediately. `onGameState` resets `attempt = 0`, calls `store.changeGame(state)`, reports `{ online: true }` only on a changed status. `onClosed` clears the active attempt and session, closes the dropped session, stores `offlineGameState()`, reports `{ online: false, reason }` only on a changed status (same online/offline and same reason is not reported again), then schedules the retry with `backoff.delayFor(attempt++)`; the retry callback is ignored when not running or when the generation moved on. `start()` starts a fresh run (`attempt = 0`, `lastStatus = undefined`); `stop()` clears running and the active attempt, cancels the pending retry and closes the active session. Every session the collector drops is closed through one helper that swallows a `close()` failure, so a throwing close cannot break the loop or the shutdown. 17 tests (task items 1-11; item 9 split into "stop closes the active session" and "stop cancels a pending retry", item 11 split into "stopped during connect" and "superseded during connect" with a scheduler that runs the retry immediately; plus the release after a natural close, a throwing close, the default status callback and a restart). The tests use a fake client/session, a manual scheduler (tasks record delay, cancellation and can be run even after cancel) and a real `DeckStateStore` with `ReconnectBackoff(100, 400)`.
- `src/CompositionRoot/ServerMain.ts`: creates `SystemScheduler`, the telemetry client from `config.telemetry` (`DemoTelemetryClient(scheduler)` or `GrpcTelemetryClient({ host, port, passphrase, protoDirectory })`), `ReconnectBackoff(500, 5000)` and the `TelemetryCollector` with `logTelemetryStatus`. `createTelemetryClient` only constructs; `telemetryStartupLine` returns the startup line (`StarControl telemetry: demo source` or `StarControl telemetry: connecting to <host>:<port>`), which `main` logs right after the client was created and before `server.start()`, so a failing proto load exits before a port is bound; the collector starts after the deck URLs are logged, so the first telemetry log line follows the deck lines. Status callback logs `StarControl telemetry: online` or `StarControl telemetry: offline (<reason>)` (transition-only, from the collector). `SIGINT`/`SIGTERM` call `collector.stop()` first, then `server.stop()`. Only host and port are logged; the passphrase never reaches stdout or stderr.
- Deviation / transition state (not a design change): `npm run test:functional` is 0/36 after this task. The auto `deckStream` fixture in `test/functional/support/deckPage.ts` still asserts that the first `/state` frame is `revision: 0` with `game: { connection: 'offline' }`, while the demo source now makes the first snapshot a live online state (observed `revision: 2`). Task 15 owns that fixture rework (its instructions drop exactly these teardown assertions) and the second offline server. Server behaviour is verified by the unit/integration suites and the manual runs below.

Verification evidence — initial delivery (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate + five configs).
- `npm test` -> exit 0; 197 tests, 197 pass, 0 fail (~1.1 s); 166 baseline + 31 new (7 `ReconnectBackoff`, 5 `SystemScheduler`, 6 `DemoTelemetryClient`, 13 `TelemetryCollector`).
- `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B; the demo client, the collector and the scheduler are not in the browser bundle).
- Mutation check: removing the `activeAttemptId` guard from `handleGameState` made the collector suite fail 1 test (`late callbacks from a superseded session are ignored`, 12 pass / 1 fail); restored -> green.
- Manual demo run (`STARCONTROL_DEMO=1 STARCONTROL_HOST=127.0.0.1 STARCONTROL_PORT=8431 node build/CompositionRoot/ServerMain.js`, Node `WebSocket` client on `ws://127.0.0.1:8431/state` for 2.5 s): 6 snapshots at ~500 ms intervals, revisions 2 to 7, `game` moving through the scripted modes/gears/fuel levels/quantum phases (`combat/deploying/0.95/0.86/idle` -> ... -> `missile/deployed/0.8/0.66/traveling`); server stdout: `StarControl telemetry: demo source`, the two deck URL lines, then `StarControl telemetry: online` once; stderr empty.
- Manual offline run (`STARCONTROL_GAME_PORT=1 STARCONTROL_GAME_PASSPHRASE=test-passphrase STARCONTROL_HOST=127.0.0.1 STARCONTROL_PORT=8432`, client for 3.2 s): one snapshot only (`revision=0`, `connection=offline`); server stdout: `StarControl telemetry: connecting to 127.0.0.1:1`, the deck URL lines, then `StarControl telemetry: offline (unavailable)` once with no repeated line over ~3.8 s (retries ran at the 500/1000/2000 ms backoff); the passphrase appears in no line.
- `npm run test:functional` -> exit 1, 36 failed (all Story 1 specs); the inspected failure (`deck-stream.spec.ts` "connects to the state stream of the page host") fails in the auto `deckStream` fixture at `test/functional/support/deckPage.ts:86` (expected `revision: 0`, `game: { connection: 'offline' }`; received `revision: 2` with an online demo state) - the expected Task 15 fixture rework.

### Review fixes (2026-12-29)

Finding 1 (Major) — release rule: **the collector owns every session it creates and closes every session it drops.** `handleClosed` now captures the active session, clears `activeAttemptId` and `this.session` first, and then calls the dropped session's `close()` before storing offline, reporting the status and scheduling the retry. Because the attempt is no longer current before the close, a close-triggered listener callback is ignored by the `activeAttemptId` guard and can neither loop nor report a second status. A synchronous `onClosed` inside `connect()` is still safe: `this.session` is not assigned yet there, so nothing is closed twice, and the post-connect `activeAttemptId` check closes the returned session once. `stop()` closes the active session through the same helper. Both places use `closeSessionQuietly`, which swallows a throwing `close()`, so a session that fails to release cannot break the collector loop or the `SIGINT`/`SIGTERM` shutdown. `GrpcTelemetrySession` is unchanged: its `close()` is what releases the gRPC client/channel (`reportClosed` only sets its once-guard), so closing from the collector releases it on every terminal close.

Design wording note for the Project Owner / technical architect (not edited here): the Story 2 design in `Feature-MobileDeck.md` does not state who releases a session after a terminal `onClosed` — the `TelemetryClient` component row (TelemetrySession contract, ~L299) and the `TelemetryCollector` bullets (~L327-334) only say what the collector stores and reports. The implementation puts the release on the collector side. Suggested wording to add to the design (and, if wanted, to the Task 11/12 `onClosed` wording): "`TelemetrySession.close()` is idempotent and releases every resource of the session (gRPC client/channel, timers) even after `onClosed`; the side that owns a session closes it when it drops it — the collector closes the session it drops in `onClosed`, a superseded or stopped attempt, and `stop()`. A failing `close()` is ignored by the collector." `GrpcTelemetrySession` already tolerates a repeated `close()` and silences the listener after it.

Finding 2 (Minor) — added tests: collector `a naturally closed session is closed once and its late callbacks schedule no further attempt` (asserts `closeCount === 1` after `emitClosed`, then retry, then late `emitGameState`/`emitClosed` leave the session count at 2 and the task count unchanged) and `a throwing session close neither breaks the close handling nor stop` (a fake session whose `close()` throws: the close is still counted once, the offline status and the 100 ms retry are produced, and `stop()` of a second throwing session does not throw); collector `the collector works without a status callback` and `a restarted collector reports its first status again and restarts the backoff`; demo client `a listener that closes the session during an emission schedules no further step` (a `stateHook` on the recording listener calls `session.close()` inside `onGameState` of a scheduled step; asserts the pending task is cancelled, 2 states were emitted and no second task was scheduled — this exercises the `if (this.closed)` guard in `scheduleNextStep`).

Nits: Nit 3 taken — `start()` resets `attempt = 0` and `lastStatus = undefined`, so a restart begins from the first backoff delay and reports its first status again (covered by the restart test). Nit 6 taken — `createTelemetryClient` only constructs; `telemetryStartupLine` returns the line and `main` logs it. Nit 4 not taken: the two manual-scheduler test fakes live in different compile scopes (`Application/Deck/Collector` vs `Infrastructure/Telemetry/DemoTelemetryClient`) and there is no shared test-support location in `src`; duplicating the small fake stays local. Nit 5 not taken: the five-parameter constructor is the task-prescribed signature.

Verification evidence — review fixes (2026-12-29, Node v24.15.0, TypeScript 7.1.2, `@grpc/grpc-js` 1.14.7):

- `npm run typecheck` -> exit 0 (Core import gate + five configs).
- `npm test` -> exit 0; 202 tests, 202 pass, 0 fail (~1.1 s): 197 + 4 `TelemetryCollector` tests + 1 `DemoTelemetryClient` test (collector suite now 17, demo suite 7).
- `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
- Mutation checks on the new tests: removing `closeSessionQuietly(session)` from `handleClosed` -> collector suite 14 pass / 3 fail (`a naturally closed session is closed once ...`, `a throwing session close ...`, `the collector works without a status callback`); removing the `try/catch` from `closeSessionQuietly` -> 16 pass / 1 fail (`a throwing session close neither breaks the close handling nor stop`); removing the `if (this.closed)` guard from `DemoTelemetrySession.scheduleNextStep` -> demo suite 6 pass / 1 fail (`a listener that closes the session during an emission schedules no further step`); removing the `attempt`/`lastStatus` reset from `start()` -> collector suite 16 pass / 1 fail (`a restarted collector reports its first status again and restarts the backoff`). All restored -> green.
- Leak probe before the fix (built `GrpcTelemetryClient` against a TCP server that accepts and destroys; collector with the real `ReconnectBackoff(500, 5000)` and `SystemScheduler`; session forgotten after `onClosed`): the freed channel's pooled subchannel kept dialling on its own ladder at 0.19, 1.20, 2.80, 5.47, 9.97 s (~×1.6 gaps) in 12 s with no `close` logged. After the fix (same probe): `onClosed` and `session.close` pair on every attempt (0.03/0.05, 0.56/0.56, 1.57/1.57, 3.58/3.58, 7.58/7.58 s) and the TCP connections follow the collector's attempt times (0.19, 0.71, 1.71, 3.72, 7.73 s), each attempt with at most one deferred grpc-internal redial ~0.5-1 s later and no ladder between attempts.
- Stop probe after the fix (collector running 2 s against the same destroying server, then `collector.stop()`, 9 s observation): 5 connections while running (0.05, 0.57, 1.06, 1.58, 1.58 s), one deferred redial 0.55 s after stop (2.59 s), then no connection for the remaining 8.45 s.
- Full-server probe after the fix (`ServerMain` with game source against the destroying server, 12 s): connections at 0.23, 0.74, 1.23, 1.75, 1.76, 2.77, 3.77, 4.78, 7.78, 8.79 s (collector attempts at 0.2, 0.7, 1.7, 3.7, 7.7 s plus one deferred redial per attempt, nothing beyond 1 s after the last attempt); stdout `connecting to 127.0.0.1:<port>`, deck URLs, `offline (unavailable)` once.
- Manual demo run re-checked on the rebuilt tree (port 8431, 1.6 s): 4 snapshots ~500 ms apart (revisions 2 to 5) with changing `game`; stdout `StarControl telemetry: demo source`, deck URLs, `online` once; stderr empty.
- `npm run test:functional` not re-run as a gate: the 0/36 state is the documented Task 15 fixture rework (unchanged; no test or fixture file was touched by the review fixes).

## Review

- Verdict: changes required
- Commit: blocked
- Scope reviewed: working tree against `8c6c245` (Task 11): new `src/Core/Time/Scheduler.ts`, `src/Core/Time/ReconnectBackoff.ts`, `ReconnectBackoff.test.ts`, `src/Infrastructure/Time/SystemScheduler/SystemScheduler.ts`, `SystemScheduler.test.ts`, `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts`, `DemoTelemetryClient.test.ts`, `src/Application/Deck/Collector/TelemetryCollector.ts`, `TelemetryCollector.test.ts`; modified `src/CompositionRoot/ServerMain.ts`; docs `.agent/MEMORY.md`, `Feature-MobileDeck.md` (Task 12 checkbox), this Task document (`Progress`, `Implementation Notes`). Read but not changed: `test/functional/support/deckPage.ts`, `test/functional/deck-stream.spec.ts`, `Task-15-Story2FunctionalTests.md`, `Task-14-BrowserReconnect.md`, `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts`, `src/Core/Deck/GameState.ts`, `src/Core/Deck/DeckStateStore.ts`.
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 197 tests / 197 pass / 0 fail (~1.07 s); the 31 new tests are the 7 + 5 + 6 + 13 the notes name.
  - `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B; no collector/scheduler/demo code in the browser bundle).
  - `npm audit` -> 0 vulnerabilities.
  - `npm run test:functional` -> exit 1, 36 failed / 0 passed. Every one of the 36 failures is the Task 15-owned pinned Story 1 expectation: 36 stacks at `test/functional/support/deckPage.ts:86` (auto `deckStream` fixture expects `revision: 0` with `game: { connection: 'offline' }`, receives a live online snapshot, e.g. `revision: 23`), plus the spec's own empty-snapshot assertion at `test/functional/deck-stream.spec.ts:38` ("receives the empty deck snapshot as the first frame", both viewports). No other failure cause. This is the documented, expected transition state: Task 15 reworks the fixture (its instructions drop those teardown assertions) and `deck-stream.spec.ts`, and Task 12's own verification list asks only for `typecheck` + `npm test` + the manual runs. Not a Task 12 defect.
  - Manual demo run of the built server (`STARCONTROL_DEMO=1`, port 8433, Node `WebSocket` on `/state`, 2.6 s): stdout `StarControl telemetry: demo source`, the two deck URLs, `StarControl telemetry: online` once; 5 snapshots (revisions 1..5) at ~500 ms stepping through the scripted modes/gears/fuel/quantum phases; stderr empty.
  - Manual offline run (`STARCONTROL_GAME_PORT=1`, `STARCONTROL_GAME_PASSPHRASE=secret-review-passphrase`, port 8434, 3.6 s): stdout `StarControl telemetry: connecting to 127.0.0.1:1`, deck URLs, `StarControl telemetry: offline (unavailable)` once with no repeat over the backoff retries; one snapshot `revision 0`, `{ connection: 'offline' }`; the passphrase appears in no line.
  - Leak probe of the built `GrpcTelemetryClient` against a TCP port that accepts and destroys (collector-style: session forgotten after `onClosed`, no `close()`): the channel keeps reconnecting at 1.0, 2.6, 5.4, 9.8 and 18.1 s after the close (exponential backoff) for the rest of the process lifetime; `session.close()` stops it. See Finding 1.
  - Graceful shutdown checked by reading `ServerMain.ts` (`collector.stop()` before `server.stop()`); the signal path itself is not executable on Windows (`child.kill('SIGINT')` terminates unconditionally on win32), so a Ctrl+C check on a console is the remaining manual step.

### Architecture
- Compliant; no architecture violation found.
- Dependency direction: `Core/Time/Scheduler.ts` and `ReconnectBackoff.ts` import nothing and contain pure policy; `SystemScheduler` and `DemoTelemetryClient` implement the Core ports `Scheduler` and `TelemetryClient` in `Infrastructure`; `TelemetryCollector` (Application) imports only Core (`DeckStateStore`, `TelemetryClient`, `offlineGameState`, `ReconnectBackoff`, `Scheduler`) and uses only the `Scheduler` port (no `setTimeout`), so it compiles under the DOM/`types: []` browser config; concrete classes are instantiated only in `ServerMain`. Core import gate and `tsconfig.core.json` pass.
- DDD placement, naming and file placement match the Story 2 design table (`Core/Time/`, `Infrastructure/Time/SystemScheduler/`, `Infrastructure/Telemetry/DemoTelemetryClient/`, `Application/Deck/Collector/`); every new file has a default export, carries no comments, and each test is colocated with its subject.
- No UseCase or Task class is introduced by this task; the collector's `start()`/`stop()` commands and the `TelemetryStatus` callback follow the Story 2 design. `ReconnectBackoff` is a concrete pure class in Core, as the design places it (no I/O, no interface needed).
- One documented, justified deviation from the Task's literal order: the telemetry client is created (and its startup line logged) before `server.start()`, so a proto load failure exits before a port is bound; `collector.start()` still runs after `server.start()` and the deck URL logs.
- Finding 1 is a lifecycle/resource defect at the Application–Infrastructure session boundary, not a layering violation.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Major | Resource lifecycle / performance | `src/Application/Deck/Collector/TelemetryCollector.ts` `handleClosed` (L88-97) and `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` `reportClosed` (L104-110) | A naturally closed session is forgotten without `close()`. `handleClosed` sets `this.session = undefined` but never closes the session; `GrpcTelemetrySession` releases its gRPC client/channel only in `close()` (`reportClosed` sets only `closedReported`). Measured with the built client: after `onClosed`, the forgotten channel keeps reconnecting to the game port with exponential backoff (attempts at 1.0, 2.6, 5.4, 9.8, 18.1 s, continuing for the process lifetime); `session.close()` stops it. With the 500-5000 ms collector retry, every failed attempt while the game is off or the passphrase is wrong (the exact scenario the collector exists for) adds one more leaking client/channel and more connection attempts against the game's telemetry port, unbounded over uptime. No test asserts the session is released after a natural close (the fake session's `closeCount` is asserted only on `stop()`). Origin: the Story 2 design (`TelemetrySession` contract, collector `onClosed` bullet) and the Task 12 `onClosed` instruction do not say who releases the session after a terminal close; the collector is its owner, so the fix belongs there (or in `GrpcTelemetrySession`, then design wording). | Close the session the collector drops: in `handleClosed`, capture `const session = this.session; this.session = undefined; session?.close();` before scheduling the retry (safe for a synchronous `onClosed` inside `connect()`: `this.session` is not yet assigned there and the post-connect superseded check still closes that returned session), or close the client in `GrpcTelemetrySession.reportClosed`. Pin it with a collector test asserting `closeCount === 1` after `emitClosed(reason)`. Have the technical architect state the release rule in the Story 2 design (`TelemetrySession` contract / collector `onClosed` bullet) and in the Task 11/12 wording. |
| 2 | Minor | Tests | `src/Application/Deck/Collector/TelemetryCollector.test.ts`, `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.test.ts`, `TelemetryCollector.ts:37`, `DemoTelemetryClient.ts:168` | Coverage gaps: (a) no test for the release after a natural close (Finding 1); (b) the `if (this.closed) return` guard in `DemoTelemetrySession.scheduleNextStep` is never exercised - the notes present it as guarding "a listener that closes during an emission", but no test has a listener call `close()` inside `onGameState`; (c) the collector's default `onStatusChange = () => undefined` is never constructed in any test. | Add the close-on-natural-close test with Finding 1; add a demo test with a listener that closes the session inside the synchronous step-0 emission (or drop the unreachable guard); add one collector test that constructs the collector without the callback. |
| 3 | Nit | Correctness (unused path) | `src/Application/Deck/Collector/TelemetryCollector.ts` L27, L30, L46-52 | `start()` after `stop()` keeps the old `attempt` backoff counter and `lastStatus`, so a restart continues the previous backoff curve and would not report the first status transition again. No caller restarts the collector (ServerMain stops on shutdown). | Reset `attempt = 0` and `lastStatus = undefined` in `start()` when beginning a fresh run, or document the collector as single-run. |
| 4 | Nit | DRY (tests) | `DemoTelemetryClient.test.ts` L13-29, L44-50 and `TelemetryCollector.test.ts` L18-38 | `ManualScheduler`/`ScheduledTask` and the `travel()` helper are duplicated across the two test files (same as earlier review Nits on duplicated test helpers). | Share one manual-scheduler test helper once a second consumer needs it in the same config scope. |
| 5 | Nit | Clean code | `src/Application/Deck/Collector/TelemetryCollector.ts` L32-44 | Five positional constructor parameters (clean-code guidance: three at most). Prescribed by the task, so not a defect now. | If the constructor changes again, fold the collaborators into an options object. |
| 6 | Nit | Clean code | `src/CompositionRoot/ServerMain.ts` `createTelemetryClient` (L55-69) | The factory both constructs the client and logs the startup line (query and command in one function). | Return the client and let `main` log, or have the factory return the startup line. |

### Risks
- Red functional suite on `main` until Task 15: `npm run test:functional` is 0/36 for the documented fixture/spec pin, so this gap is present the moment Task 12 is committed and until Task 15 lands (after Task 14). Likelihood: certain; impact: a red suite hides new functional regressions and blocks a clean verification of Task 14. Reduction: keep the planned order (Task 14 then Task 15) and do not run another functional change in between; record in the commit message that the red suite is the Task 15 hand-over.
- Finding 1, if not fixed before commit: unbounded gRPC client/channel accumulation and a growing reconnect storm against the game telemetry port while the game is off. Likelihood: certain once the game source runs offline (reproduced); impact: memory growth and connection churn over hours of uptime. Reduced to zero by the Finding 1 fix.
- `SystemScheduler` (`ReturnType<typeof setTimeout>`) is not yet compiled by `tsconfig.browser.json`; Task 14 adds `src/Infrastructure/Time/**` to its `include`. Likelihood/impact: low; if Task 14 were dropped the browser compile gate would not cover it. Reduction: Task 14's include change as planned (already in its file list).
- Graceful-shutdown signal handling cannot be exercised programmatically on Windows; verified by wiring only. Residual risk: low; a manual Ctrl+C check covers it.

### Recommended actions
1. Fix Finding 1 (collector closes the session it drops, or the gRPC session releases its client on terminal status) and add the collector test asserting `closeCount === 1` after `emitClosed`; update the Story 2 design / Task 11-12 wording for who releases a session after `onClosed`.
2. Add the Missing tests of Finding 2 (demo close-in-emission path, collector default callback).
3. Optionally address Nits 3-6 with the same change set or as tracked follow-ups.
4. Re-verify after the fix: `npm run typecheck`, `npm test`, `npm run build`; re-run the offline probe (no reconnect attempts after `onClosed`). `npm run test:functional` stays 0/36 until Task 15 and is not a Task 12 gate.

### Open questions
- None blocking the verdict. Decision for the Project Owner/technical architect: the release of the session after a terminal close can live in `TelemetryCollector.handleClosed` (owner closes, preferred) or in `GrpcTelemetrySession.reportClosed` (session self-releases); the verdict does not depend on which side, only that one of them does it and the design says so.
- Second opinion: no Gemini consultation was taken for this review; the in-app browser tools (`tools.browser.*`) are not available in this review session. The Major severity of Finding 1 is judged from the reproduced measurements above.

### Re-review — review fixes applied (2026-12-29)

- Verdict: approved with recommendations
- Commit: released
- Scope re-checked: working tree against `8c6c245`. Changed since the first review: `src/Application/Deck/Collector/TelemetryCollector.ts` (`start()` resets `attempt`/`lastStatus`; `closeSessionQuietly` used in `handleClosed` and `stop`), `src/Application/Deck/Collector/TelemetryCollector.test.ts` (+4 tests), `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.test.ts` (+1 test, `stateHook` on the recording listener), `src/CompositionRoot/ServerMain.ts` (`createTelemetryClient` only constructs, `telemetryStartupLine` returns the line, `main` logs it). Unchanged: `src/Core/Time/*`, `SystemScheduler`, `DemoTelemetryClient.ts`, `GrpcTelemetryClient.ts`, all functional fixtures/specs. Read-only re-checked: this Task document (`Progress`, `Implementation Notes` `Review fixes` block); `Feature-MobileDeck.md` still only carries the Task 12 tick.
- Verification re-run:
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 202 tests / 202 pass / 0 fail (~1.27 s): 197 + 4 collector (suite now 17) + 1 demo (suite now 7).
  - `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
  - `npm audit` -> 0 vulnerabilities.
  - Leak re-measure on the rebuilt tree (real `TelemetryCollector` + `GrpcTelemetryClient` + `SystemScheduler` + `ReconnectBackoff(500, 5000)`, session wrapper logging `onClosed`/`close`, against a TCP port that accepts and destroys): every attempt pairs `onClosed #n` with `session.close #n (call 1)` at 0.06, 0.58, 1.59, 3.60, 7.62 s; each closed session produces at most one deferred grpc-internal redial ~1 s after its close (1.06, 2.59, 4.61, 8.62 s) and no reconnect ladder between attempts; after `collector.stop()` at 9.05 s no further TCP connection until the probe ended at 16.05 s (5 sessions, 5 closes, 1 status report). Before the fix one closed session redialled at 1.0, 2.6, 5.4, 9.8, 18.1 s for the rest of the process lifetime. Finding 1 is fixed.
  - Manual demo run of the rebuilt server (port 8433, 2.6 s): `StarControl telemetry: demo source`, two deck URLs, `online` once; 5 snapshots rev 1..5 with changing state; stderr empty.
  - Manual offline run (`STARCONTROL_GAME_PORT=1`, passphrase `secret-review-passphrase`, port 8434, 3.6 s): `StarControl telemetry: connecting to 127.0.0.1:1`, deck URLs, `offline (unavailable)` once; one offline snapshot; passphrase in no line; stderr empty.
  - `npm run test:functional` not re-run: no functional test or fixture file was touched by the fixes (`git status` confirms), so the 0/36 Task 15 pinned-fixture state is unchanged and is not a regression.

#### Findings (re-review)

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Error handling / notes accuracy | `src/Application/Deck/Collector/TelemetryCollector.ts` `connect()` L74-76; `Implementation Notes` (`Review fixes` paragraph) | The superseded/stopped-during-connect session is still dropped with a bare `session.close()`, not `closeSessionQuietly`. A throwing `close()` there escapes `connect()`: from `retry()` it runs inside a scheduler timer callback (uncaught exception, process crash) and from `start()` it reaches `main().catch`, which sets `exitCode` while the HTTP server keeps listening. The notes also say "Every session the collector drops is closed through one helper that swallows a `close()` failure", which is not true for this path. Low probability (`GrpcTelemetrySession.close()` does `call.cancel()` + `client.close()`, which did not throw in my probes), so Minor. | Use `closeSessionQuietly(session)` at L75 as well, and assert in the existing "stopped during connect"/"superseded during connect" tests that `failOnClose = true` still yields `closeCount === 1` and no throw; correct the notes sentence. |
| 2 | Nit | Declined Nits | `Implementation Notes` (`Nits` paragraph) | Nits 4 and 5 were declined with reasons (manual-scheduler fakes live in different compile scopes; the 5-parameter constructor is task-prescribed). Accepted; recorded so they do not disappear. | None in this task; keep as known refinements if the collector constructor or the test fakes are touched again. |

Resolved in re-review: Finding 1 (Major, session release after a natural close) — fixed and re-measured; Finding 2 (Minor, missing tests) — all three gaps closed (release on natural close, throwing close, default callback, plus the demo closed-in-emission guard and the restart reset); Nit 3 (`start()` reset) — fixed and tested; Nit 6 (`createTelemetryClient` logging) — fixed (`telemetryStartupLine`).

#### Architecture (re-review)
Still compliant; no new layer, import or Task-ownership change: the collector closes the sessions it drops through `closeSessionQuietly` and imports nothing new; `ServerMain` remains the only file that constructs concrete classes; `DemoTelemetrySession`'s `closed` guard is now exercised by a test.

#### Risks (re-review)
- Red functional suite on `main` until Task 15 (0/36 pinned Story 1 fixture/spec expectations) — unchanged from the first review; the hand-over note applies.
- Release-rule wording still missing in `Feature-MobileDeck.md` (Story 2 `TelemetrySession` contract / collector bullets): the implementation puts the release on the collector; suggested wording is in the Implementation Notes (`Review fixes`) for the technical architect. Docs-only debt; behaviour is correct.
- `SystemScheduler` is still not compiled by `tsconfig.browser.json` until Task 14 adds `src/Infrastructure/Time/**` — unchanged.
- A closed gRPC channel still redials once ~1 s after `session.close()` (grpc-js cancels a queued backoff asynchronously); measured as bounded to one dial per attempt and silent after `stop()` — no action needed.
- Graceful-shutdown signal handling is still verified by wiring only (not deliverable programmatically on Windows); a manual Ctrl+C check remains.

#### Open questions (re-review)
- None blocking the verdict. The only open item is the Minor above (quiet close on the superseded/stopped-during-connect path) plus the docs-only release-rule wording in the Feature doc.
- Second opinion: no Gemini consultation (the in-app browser tools `tools.browser.*` are not available in this session); the Minor severity is judged from the code and the test suite.
