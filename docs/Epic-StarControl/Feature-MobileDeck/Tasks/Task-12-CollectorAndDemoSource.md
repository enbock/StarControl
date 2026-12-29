# Task 12 — Reconnect timing, demo telemetry source and collector

## Dependencies

Task 9, Task 10, Task 11

## Size

M

## Progress

- [ ] Not started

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
