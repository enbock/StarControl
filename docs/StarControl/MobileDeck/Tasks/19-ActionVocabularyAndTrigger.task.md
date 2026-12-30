# Task 19 — Action vocabulary, command catalog and telemetry action trigger

## Dependencies

Task 18

## Size

L

## Progress

- [x] Done (2026-12-29)

## Goal

Define the command-word vocabulary, the command-to-game-action catalog and the outcome types in Core, and add `triggerAction` to the telemetry client port with a gRPC implementation and the demo behaviour.

## Files to create / change

- `src/Core/Actions/CommandWord.ts`, `src/Core/Actions/GameActionName.ts`, `src/Core/Actions/ActionOutcome.ts` (new)
- `src/Core/Actions/CommandCatalog.ts` and `CommandCatalog.test.ts` (new)
- `src/Core/Actions/DeckCommands.ts` and `DeckCommands.test.ts` (new)
- `src/Core/Telemetry/TelemetryClient.ts` (add `triggerAction`)
- `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` and `GrpcTelemetryClient.test.ts` (extend)
- `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts` and `DemoTelemetryClient.test.ts` (extend)

## Implementation instructions

### Core vocabulary

- `CommandWord.ts`: `type CommandWord = string` (default export via `export type { CommandWord as default }`); the project's own kebab-case words, like `gear-toggle`.
- `GameActionName.ts`: `type GameActionName = string`; the game's engine action id, like `v_toggle_landing_system`.
- `ActionOutcome.ts`:
  - `type GameActionRefusal = 'unknown-action' | 'not-available' | 'blocked' | 'rate-limited' | 'failed'`
  - `type ActionRefusal = GameActionRefusal | 'unknown-command' | 'offline'`
  - `type GameActionOutcome = { readonly status: 'accepted' } | { readonly status: 'refused'; readonly reason: GameActionRefusal }`
  - `type ActionOutcome = { readonly status: 'accepted' } | { readonly status: 'refused'; readonly reason: ActionRefusal }`
- `CommandCatalog.ts`: `export interface CommandEntry { readonly command: CommandWord; readonly actionName: GameActionName }`; default class `CommandCatalog` with `constructor(entries: readonly CommandEntry[])` (throws on a duplicate, empty or blank command word, or an empty or blank action name) and `actionNameFor(command: CommandWord): GameActionName | undefined`.
- `DeckCommands.ts`: default export `DECK_COMMANDS: readonly CommandEntry[]` with the two entries of Story 4: `{ command: 'gear-toggle', actionName: 'v_toggle_landing_system' }` and `{ command: 'decouple-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' }`. Stories 6-8 append their entries (operator modes in Story 8 after verification).

Tests: catalog lookup, unknown command returns `undefined`, duplicate/empty entries throw; `DeckCommands` has unique non-empty commands/action names and builds a catalog that resolves both entries.

### Telemetry client port

`Core/Telemetry/TelemetryClient.ts`: add to `TelemetryClient`:

```typescript
triggerAction(actionName: GameActionName): Promise<GameActionOutcome>;
```

Contract: one call triggers exactly one game action for that action name; it resolves an outcome and does not reject for a game, connection or transport failure (those become `refused`); the consumer checks the deck's connection state itself before calling.

### GrpcTelemetryClient

- Extend the client interface/guard so the loaded service object must expose both `telemetryStream` and `triggerGameAction` (rename the guard accordingly; fail fast in `connect` / `triggerAction` when a method is missing, message naming the missing method).
- `triggerAction(actionName)`:
  - create one short-lived gRPC client for this call (`new this.telemetryService(this.target, credentials.createInsecure())`); the proto/service constructor is loaded once in the class constructor and must never be loaded inside `triggerAction`;
  - call `triggerGameAction({ action_name: actionName }, metadata, { deadline: Date.now() + 2000 }, callback)` with the `authorization: Bearer <passphrase>` metadata; the request carries `action_name` (exact snake_case under `keepCase: true`) and **no** `hold_ms`;
  - `client.close()` is called in the callback on every path (success, status refusal, gRPC error, deadline) and in a catch when the call cannot be started; resolve exactly once;
  - outcome from the response status string: `TRIGGER_GAME_ACTION_STATUS_OK` -> `accepted`; `_UNKNOWN_ACTION` -> `refused`/`unknown-action`; `_MAP_INACTIVE` -> `refused`/`not-available`; `_RATE_LIMITED` -> `refused`/`rate-limited`; `_FILTERED` -> `refused`/`blocked`; `_FAILED`, `_HOLD_NOT_ALLOWED`, `_UNSPECIFIED`, absent, empty or any other value -> `refused`/`failed` (never `accepted`);
  - a gRPC error: status `RESOURCE_EXHAUSTED` -> `refused`/`rate-limited`; every other code (`UNAUTHENTICATED`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`, ...) -> `refused`/`failed`; the passphrase never appears in an outcome or a message; no automatic retry.

Tests (extend the existing fake `GameTelemetryService` in `GrpcTelemetryClient.test.ts` with a `triggerGameAction` handler that records `{ action_name, hold_ms, authorization }` and answers a configurable status or a gRPC error):

1. one `triggerAction('v_toggle_landing_system')` resolves `accepted`; the fake saw exactly one call with `action_name: 'v_toggle_landing_system'`, `authorization` `Bearer <passphrase>` and no `hold_ms`;
2. every status name maps as listed above, with the enum written as a string on the fake server (pins the `enums: String` name format end to end);
3. gRPC error `RESOURCE_EXHAUSTED` -> `rate-limited`; `UNAUTHENTICATED` -> `failed`; an unreachable port -> `failed` (no deadline wait);
4. two sequential `triggerAction` calls both settle and the fake saw two calls (one short-lived client each);
5. the promise never rejects for these failures and no outcome string contains the passphrase.

### DemoTelemetryClient

`triggerAction(actionName)` resolves `{ status: 'accepted' }` for every action name (like CIG's mock game); it does not change the scripted demo steps and does not touch the scheduler. Test: resolves accepted for any name, the demo frames keep following the script unchanged.

## Constraints

- `src/Core/Actions/*` is pure TypeScript (no DOM, no Node, no imports outside `src/Core`); `scripts/CheckCoreImports.mjs` stays green.
- No HTTP, router or view change in this task.

## Verification

- `npm run typecheck` green (Core import gate + the five configs); `npm test` green with the new catalog and gRPC trigger tests.
- Mutation check: accept an absent/unknown status in `triggerAction` -> test 2 fails; drop `client.close()` from the error path -> no leak is directly observable, but keep the callback-path close (reviewed by reading the single `finish` helper).

## Implementation Notes

Implemented 2026-12-29 as specified; details and the one file outside the task's list below.

- `src/Core/Actions/`: new `CommandWord.ts` and `GameActionName.ts` (`type X = string`, `export type { X as default }`), `ActionOutcome.ts` (`GameActionRefusal`, `ActionRefusal` and `GameActionOutcome` named exports, `ActionOutcome` as default), `CommandCatalog.ts` (`CommandEntry`; constructor rejects a duplicate command word naming the word and any blank command word or action name with the messages `Command word ...` / `Action name ...`), `DeckCommands.ts` (default `DECK_COMMANDS` with the two Story 4 entries). Pure TypeScript, sibling imports only, no comments.
- `Core/Telemetry/TelemetryClient.ts`: `triggerAction(actionName: GameActionName): Promise<GameActionOutcome>` added to the port.
- `GrpcTelemetryClient.ts`: the client interface is now `TelemetryServiceClient` with both methods; a shared `openServiceClient()` creates the per-call client, closes it and throws `Telemetry service GameTelemetryService has no <method> method.` when a method is missing (used by `connect` and `triggerAction`, so `triggerAction` throws synchronously on a missing method instead of rejecting). `triggerAction` delegates to the single `requestGameAction` helper: one short-lived client per call, `triggerAction({ action_name }, authorizationMetadata(passphrase), { deadline: Date.now() + 2000 }, callback)`, and one `finish` helper that closes the client and resolves exactly once, called from the callback and from the catch around the call. Status table `TRIGGER_GAME_ACTION_STATUS_OK` / `_UNKNOWN_ACTION` / `_MAP_INACTIVE` / `_RATE_LIMITED` / `_FILTERED` map to `accepted` / `unknown-action` / `not-available` / `rate-limited` / `blocked`; a non-string, absent, empty or unknown status maps to `refused`/`failed` (so `_FAILED`, `_HOLD_NOT_ALLOWED`, `_UNSPECIFIED` hit the same default). gRPC error `RESOURCE_EXHAUSTED` -> `rate-limited`, every other code -> `failed`. The service constructor is still loaded only once in the class constructor.
- `DemoTelemetryClient.ts`: `triggerAction()` resolves `{ status: 'accepted' }`; it touches neither the script nor the scheduler.
- Tests: `CommandCatalog.test.ts` (6), `DeckCommands.test.ts` (3), `DemoTelemetryClient.test.ts` (+1, called through the `TelemetryClient` port type; asserts the script steps and scheduler stay unchanged), `GrpcTelemetryClient.test.ts` (+6). The fake `GameTelemetryService` now implements `triggerGameAction`, records `{ action_name, hold_ms, authorization }` and answers a `{ status }` or a `{ grpcErrorCode }` reply. Probed on the vendored proto: an unknown enum name or `''` serializes to an empty body (client sees an absent status), while an unknown numeric enum value (`42`) arrives as the number `42`; the status test pins `{}`, `{ status: '' }`, `{ status: 'TRIGGER_GAME_ACTION_STATUS_FROM_THE_FUTURE' }` and `{ status: 42 }` -> `failed`. A further test (two temp protos, one with only `TelemetryStream`, one with only `TriggerGameAction`) pins the named fail-fast error of `connect` and `triggerAction` for a missing method (the Task 11 review had recorded the old guard as untested). The unreachable-port case asserts the outcome arrives within 1500 ms, before the 2000 ms deadline.
- Deviation (file outside the task's list, needed to compile): `src/Application/Deck/Collector/TelemetryCollector.test.ts` - `FakeTelemetryClient implements TelemetryClient` gained `triggerAction()` resolving `accepted`; no collector behaviour or test changed.
- No HTTP, router, view, config or composition-root file touched; no `git add`/commit.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; the full run reported 253 tests, 253 pass, 0 fail (the last re-run 254/254; Task 20's in-flight tests share the tree and keep that total moving). Targeted run of the four Task 19 files: 31 tests, 31 pass (CommandCatalog 6, DeckCommands 3, DemoTelemetryClient 9, GrpcTelemetryClient 13).
- Mutation check: `outcomeForTriggerStatus` returning `accepted` for a non-string status and for an unknown status -> `maps every TriggerGameActionStatus name and refuses an absent, empty or unknown status` fails (`actual { status: 'accepted' }`, `expected { status: 'refused', reason: 'failed' }`); file restored byte-identical afterwards.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: Task 19 files against `db073df` + working tree: `src/Core/Actions/` (`CommandWord.ts`, `GameActionName.ts`, `ActionOutcome.ts`, `CommandCatalog.ts`, `CommandCatalog.test.ts`, `DeckCommands.ts`, `DeckCommands.test.ts`), `src/Core/Telemetry/TelemetryClient.ts`, `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` + `.test.ts`, `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts` + `.test.ts`, the documented deviation `src/Application/Deck/Collector/TelemetryCollector.test.ts`, and the shared docs' Task 19 parts (`MobileDeck.feature.md` Task Breakdown checkbox, `Task-19` Progress/Implementation Notes). Task 20 files (`WebRequestAdmission*`, `HttpRequest`, `NodeWebServer*`, `DeckRequestRouter.test.ts`, `README.md` admission note) excluded.
- Verification (run 2026-12-29, Node v24.15.0, clean tree for the final run of each gate):
  - `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + five tsconfigs).
  - `npm test` -> exit 0; 254 tests, 254 pass, 0 fail. Targeted per-file counts: `CommandCatalog` 6/6, `DeckCommands` 3/3, `DemoTelemetryClient` 8/8, `GrpcTelemetryClient` 14/14 (HEAD had 7 and 8; the +1 / +6 claims hold).
  - `npm run build` -> exit 0 (`dist/site/deck.js` 11.6 KiB, webpack compiled).
  - `npm run test:functional` -> first attempts failed (18 tests) because the concurrent Task 20 review was running the same Playwright suite on ports 8429/8430 (`http://127.0.0.1:8429/ is already used`); after the ports cleared, a clean full run gave 70 passed, 4 skipped, 0 failed.
  - `npm audit` -> 0 vulnerabilities.
  - No comments in the new code or the changed hunks (grep for `//`, `/*`, `*` prefix lines); default export present on all six production files.
- Gemini: not consulted (no architecture question and no unclear severity; all findings are Minor/Nit).

### Architecture
- Compliance: clean.
- Core is pure TypeScript: `Core/Actions/*` imports only siblings (`CommandWord`, `GameActionName`, `CommandCatalog`), no DOM/Node/npm import; `scripts/CheckCoreImports.mjs` passes. `Core/Telemetry/TelemetryClient.ts` depends only on `../Actions/*` and `../Deck/GameState.js`.
- Dependency direction: the `triggerAction(actionName: GameActionName): Promise<GameActionOutcome>` port is defined in Core and implemented in Infrastructure (`GrpcTelemetryClient`, `DemoTelemetryClient`); neither implementation is imported by Core or Application. The only Application touch is the test double in `TelemetryCollector.test.ts` (`FakeTelemetryClient implements TelemetryClient`), which is the documented, necessary compile fix and changes no collector behaviour.
- Composition root and all other layers untouched by Task 19 (no `ServerMain`/`BrowserMain`, router, view, config, or HTTP change); no Task classes introduced, so the single-owner Task rule is not engaged.
- DDD naming and placement match the task's prescribed paths and the existing `Core/Deck` flat grouping; the Core port carries the UseCase-style contract (typed request value, typed outcome union, no thrown failures for game/connection/transport errors).
- Fail-fast guard is inside Infrastructure as instructed: `openServiceClient()` creates the per-call client, checks for both `telemetryStream` and `triggerGameAction`, closes the client and throws a message naming the missing method; the proto service constructor is still loaded once in the class constructor (line 94), never inside `triggerAction`.
- Clean code: meaningful names, small single-purpose helpers (`outcomeForTriggerStatus`, `outcomeForActionError`, `requestGameAction`, `finish`), named constants `TRIGGER_ACTION_DEADLINE_MS = 2000`, `AUTHORIZATION_METADATA_KEY`, `BEARER_PREFIX`, exception-based fail-fast validation in `CommandCatalog`, no magic numbers, no dead code, no comments; tests colocated and F.I.R.S.T.-shaped (ephemeral ports, per-test fake server, `t.after` cleanup, one concept per test, 1500 ms budget against the 2000 ms deadline).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation consistency | Task-19 doc, Verification evidence bullet 2 | The per-file split says "DemoTelemetryClient 9, GrpcTelemetryClient 13"; the actual files contain 8 and 14 tests (targeted runs and source count). The total (31) and the "+1" / "+6" delta claims are correct. | Correct the two numbers in the Implementation Notes so the evidence matches the tree. |
| 2 | Minor | Code structure | `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` (291 lines) | The file now carries three concerns — proto loading/service lookup, streaming session, and unary trigger request/outcome mapping — and its module-level helper set grew from 5 to 9 functions. Every function is small and the task prescribed extending this file, so nothing is wrong today. | Optional deferred follow-up: when Task 21/22 next touches this directory, extract the trigger request/outcome mapping (`requestGameAction`, `outcomeForTriggerStatus`, `outcomeForActionError`, `FAILED_ACTION_OUTCOME`, `ACTION_OUTCOMES_BY_TRIGGER_STATUS`) into a sibling pure module, leaving the class with the port wiring. |
| 3 | Nit | Naming | `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts:141` | `triggerAction()` omits the parameter, so the "accepts any action name" intent is only visible in the test. | Optionally name the unused parameter (`actionName: GameActionName`) or keep as is; behaviour is correct and the port type is satisfied. |
| 4 | Nit | Tests | `src/Core/Actions/DeckCommands.test.ts:6-11` | `deepEqual` pins the exact two-entry array and its order, so Stories 6-8 must edit this test on every append. | Keep if the exact vocabulary is meant to be pinned (it currently documents Story 4 correctly); otherwise relax to a containment assertion once entries grow. |

### Risks
- `triggerAction` throws synchronously (not a rejected promise) when the proto service lacks a method — this matches the task's fail-fast instruction and is documented in the Implementation Notes. Task 21's `CommandDispatcher` must catch synchronous throws around `telemetryClient.triggerAction(...)` as well as rejections (the Story 4 design already says "unexpected throw/rejection -> refused/failed"); make sure the Task 21/22 tests include a synchronously throwing double.
- The five mapped enum names (`OK`, `UNKNOWN_ACTION`, `MAP_INACTIVE`, `RATE_LIMITED`, `FILTERED`) are verified only against the vendored `sc-5.0.5` proto; a future game enum value maps to `failed` (safe default, never `accepted`). Low likelihood, low impact.
- Shared working tree: the concurrent Task 20 review runs the same Playwright suite on 8429/8430 and rebuilds `build/`/`dist/`, which makes `test:functional` collide (observed once). Re-run the functional suite on the combined tree when no other review is running before committing.
- No security finding: the passphrase is used only in the `authorization` metadata, never in outcomes, error messages or logs; the outcome mapping discards gRPC error details (only a refusal reason leaves the method); no new dependency, `npm audit` 0.

### Recommended actions
1. Fix the two test counts in the Task 19 Implementation Notes (Finding 1).
2. No code change required for acceptance. Optional follow-ups: extract the action mapping helpers when the gRPC directory is next touched (Finding 2); optionally name the unused parameter (Finding 3).
3. Before commit, run `npm run test:functional` once with no competing review run; it passed 70 / 4 skipped on a clean tree.

### Open questions
- None.
