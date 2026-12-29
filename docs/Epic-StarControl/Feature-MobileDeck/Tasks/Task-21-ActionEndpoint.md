# Task 21 — Action endpoint and command dispatch

## Dependencies

Task 19, Task 20

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Expose `POST /action` on the server: parse the command word, map it to the game action name, refuse offline and unknown commands without touching the game, trigger the action once and answer the outcome as JSON.

## Files to create / change

- `src/Core/Actions/ActionClient.ts`, `src/Core/Actions/ActionTransport.ts` (new; Core ports)
- `src/Application/Deck/ActionMessageCodec/ActionMessageCodec.ts` and `.test.ts` (new)
- `src/Application/Deck/CommandDispatcher/CommandDispatcher.ts` and `.test.ts` (new)
- `src/Application/Deck/Controller/ActionEndpoint.ts` and `.test.ts` (new)
- `src/Application/Deck/Controller/DeckRequestRouter.ts` and `DeckRequestRouter.test.ts` (change)
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts` (new; HTTP integration test)
- `src/CompositionRoot/ServerMain.ts` (wiring)

## Implementation instructions

### Core ports

- `ActionClient.ts`: `export default interface ActionClient { sendAction(command: CommandWord): Promise<ActionOutcome> }` (the browser sender, Task 22).
- `ActionTransport.ts`: `export interface ActionTransportResponse { readonly ok: boolean; readonly text: string }` and `export default interface ActionTransport { post(requestText: string): Promise<ActionTransportResponse> }` (the Infrastructure fetch adapter, Task 22). Pure types.

### `ActionMessageCodec` (`Application/Deck/ActionMessageCodec/`)

- `encodeRequest(command: CommandWord): string` -> `{"command":"<command>"}`.
- `parseRequest(text: string): CommandWord` -> throws an `Error` unless the text is a JSON object whose `command` is a non-empty string (a surrounding object with extra keys is tolerated; `null`, arrays, numbers, empty strings throw).
- `encodeOutcome(outcome: ActionOutcome): string` -> `{"status":"accepted"}` or `{"status":"refused","reason":"<reason>"}`.
- `parseOutcome(text: string): ActionOutcome` -> throws unless `status` is `accepted` or `refused` with a `reason` from the full `ActionRefusal` set.
- Tests: round trips for both variants, every refusal reason accepted, rejections for malformed JSON, missing/empty `command`, non-object bodies, unknown `status`, unknown/missing `reason`, `refused` with a non-string reason.

### `CommandDispatcher` (`Application/Deck/CommandDispatcher/`)

Constructor `(catalog: CommandCatalog, store: DeckStateStore, telemetryClient: TelemetryClient)`. `dispatch(command: CommandWord): Promise<ActionOutcome>`:

1. `const actionName = this.catalog.actionNameFor(command)`; `undefined` -> `{ status: 'refused', reason: 'unknown-command' }` (checked **before** the connection state, so an unknown word is refused as unknown in every state);
2. `this.store.readState().game.connection === 'offline'` -> `{ status: 'refused', reason: 'offline' }` with zero calls to the telemetry client;
3. otherwise `await this.telemetryClient.triggerAction(actionName)`; an unexpected throw or rejection around the call becomes `{ status: 'refused', reason: 'failed' }` (never escapes, never accepts).

Tests (fake telemetry client recording calls and returning scripted outcomes, real `DeckStateStore`): mapped command calls `triggerAction` once with the action name and returns its outcome unchanged (accepted and several refusals); unknown command -> `unknown-command`, zero calls, also while offline; online state is established with `store.changeGame(onlineGameState(null, null))`; offline store -> `offline`, zero calls; a throwing/rejecting `triggerAction` -> `failed`.

### `ActionEndpoint` (`Application/Deck/Controller/ActionEndpoint.ts`)

Implements `HttpRequestHandler` for `/action`:

- method other than `POST` -> `405`, `Allow: POST`, `text/plain; charset=utf-8` body `Method not allowed`;
- `Content-Type` header: take the media type before the first `;`, trim, lower-case; must equal `application/json` -> otherwise `415`, `text/plain; charset=utf-8` body `Unsupported Media Type`;
- `parseRequest(request.body)` throws -> `400`, `text/plain; charset=utf-8` body `Bad request`;
- `const outcome = await this.dispatcher.dispatch(command)` -> `200`, headers `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`, body `encodeOutcome(outcome)`.

Tests (fake dispatcher): 415 for missing content type, `text/plain`, `application/x-www-form-urlencoded`; 200 for `application/json` and `application/json; charset=utf-8`; 400 for malformed JSON and `{"command":""}`; 200 JSON accepted and refused bodies pass through; non-POST -> 405 `Allow: POST`; dispatcher called once with the parsed command.

### `DeckRequestRouter`

Constructor `(assets: WebAssets, actionEndpoint: HttpRequestHandler)`. `handle`:

- `request.path === '/action'`: `POST` -> `this.actionEndpoint.handle(request)`; every other method, including `GET` and `OPTIONS` -> `405` with `Allow: POST` (no CORS headers ever);
- every other path: unchanged (`GET` assets, other methods `405` with `Allow: GET`).

Tests: update existing cases for the new constructor; add `POST /action` delegates, `GET /action` and `OPTIONS /action` -> 405 `Allow: POST`, `POST /` still 405 `Allow: GET`.

### `ServerMain`

Create the telemetry client **before** the router: `catalog = new CommandCatalog(DECK_COMMANDS)`, `commandDispatcher = new CommandDispatcher(catalog, store, telemetryClient)`, `actionEndpoint = new ActionEndpoint(commandDispatcher)`, `requestHandler = new DeckRequestRouter(new FileWebAssets(config.siteDirectory), actionEndpoint)`.

### HTTP integration test (`NodeWebServer.action.test.ts`)

Real `NodeWebServer` on `127.0.0.1` port `0` with the real `DeckRequestRouter` + `ActionEndpoint` + `CommandDispatcher` + `CommandCatalog(DECK_COMMANDS)` + a real `GrpcTelemetryClient` pointing at an in-process fake `GameTelemetryService` (same proto loading approach as `GrpcTelemetryClient.test.ts`, proto directory resolved from the test file; no-op `StateSocketListener`; a `DeckStateStore` put online with `store.changeGame(onlineGameState(null, null))`). The fake `triggerGameAction` records requests and answers a configurable status.

1. `POST /action` `{"command":"gear-toggle"}` with `Content-Type: application/json` -> 200 `{"status":"accepted"}`; the fake saw exactly one `TriggerGameAction` with `action_name: 'v_toggle_landing_system'`, `authorization: Bearer <passphrase>` and no `hold_ms`;
2. `{"command":"decouple-toggle"}` -> `action_name: 'v_ifcs_vector_decoupling_toggle'`, second call in total;
3. `{"command":"no-such-command"}` -> 200 `{"status":"refused","reason":"unknown-command"}`, call count unchanged;
4. after `store.changeGame(offlineGameState())`: `gear-toggle` -> 200 refused `offline`, call count unchanged;
5. back online, then several `store.changeGame(...)` changes and a `changeSlots(...)` -> call count unchanged (no frame or state change triggers an action);
6. two parallel `gear-toggle` POSTs -> two calls (one per tap);
7. the fake answers `TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED` -> 200 refused `rate-limited`.

## Constraints

- Application code depends on Core ports only; the router still owns the `405`/`404` text answers; the endpoint owns 415/400/200.
- No view or browser change in this task.

## Verification

- `npm run typecheck` green; `npm test` green including the integration test.
- `STARCONTROL_DEMO=1 npm start`: `curl -X POST -H "Content-Type: application/json" -d '{"command":"gear-toggle"}' http://127.0.0.1:8420/action` answers `{"status":"accepted"}`; an unknown command answers refused/unknown-command.
- Mutation checks: swap the dispatcher order (offline before catalog lookup) -> the unknown-command-while-offline test fails; drop the 415 check -> the content-type tests fail.

## Implementation Notes

Implemented 2026-12-29 as specified; the extra files, deviations and the two folded review follow-ups are listed below.

- `src/Core/Actions/ActionClient.ts`, `src/Core/Actions/ActionTransport.ts` (new): pure Core ports with default export (`ActionClient { sendAction(command: CommandWord): Promise<ActionOutcome> }`; `ActionTransport { post(requestText: string): Promise<ActionTransportResponse> }` with `ActionTransportResponse { ok, text }`), sibling imports only, no DOM/Node types.
- `src/Application/Deck/ActionMessageCodec/ActionMessageCodec.ts` (new): `encodeRequest` -> `{"command":"..."}`; `parseRequest` requires a JSON object (array/null/number/string rejected) with a non-empty string `command`, extra keys tolerated; `encodeOutcome` -> `{"status":"accepted"}` or `{"status":"refused","reason":"..."}`; `parseOutcome` accepts only `accepted` or `refused` with a `reason` from the full `ActionRefusal` set (the seven values live in the codec module). JSON parse failures keep the original error as `cause`.
- `src/Application/Deck/CommandDispatcher/CommandDispatcher.ts` (new): `dispatch` order is catalog lookup -> `unknown-command` (also while offline) -> `store.readState().game.connection === 'offline'` -> `offline` with zero telemetry calls -> `await this.telemetryClient.triggerAction(actionName)` inside `try`/`catch`, so a rejection and a **synchronous** throw (Task 19 review risk: `GrpcTelemetryClient.triggerAction` throws synchronously on a missing proto method) both resolve `{ status: 'refused', reason: 'failed' }`.
- Design detail: `CommandDispatcher.ts` also exports the interface `CommandDispatch { dispatch(command: CommandWord): Promise<ActionOutcome> }`, implemented by `CommandDispatcher`; `ActionEndpoint` takes `CommandDispatch` so its colocated test can pass a plain recording fake dispatcher (`CommandDispatcher` has private fields and is not structurally fakeable). No extra file.
- `src/Application/Deck/Controller/ActionEndpoint.ts` (new): method != `POST` -> 405 `Allow: POST` `Method not allowed`; `Content-Type` media type before the first `;`, trimmed and lower-cased, must be `application/json` (`request.headers['content-type']`, the `HttpRequest` contract of lower-case names) -> 415 `Unsupported Media Type`; `parseRequest` throw -> 400 `Bad request`; otherwise 200 with `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store` and `encodeOutcome(outcome)`. All error answers are `text/plain; charset=utf-8`.
- `src/Application/Deck/Controller/DeckRequestRouter.ts` (changed): constructor `(assets, actionEndpoint)`; `request.path === '/action'` -> `POST` delegates to the endpoint, every other method (GET, OPTIONS, ...) -> 405 `Allow: POST` `Method not allowed`, no CORS headers; all other paths unchanged (`GET` assets/404, other methods 405 `Allow: GET`).
- `src/CompositionRoot/ServerMain.ts` (changed): the scheduler and telemetry client are created before the router; `catalog = new CommandCatalog(DECK_COMMANDS)`, `commandDispatcher = new CommandDispatcher(catalog, store, telemetryClient)`, `actionEndpoint = new ActionEndpoint(commandDispatcher)`, `requestHandler = new DeckRequestRouter(new FileWebAssets(config.siteDirectory), actionEndpoint)`.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts` (new, 7 tests): real `NodeWebServer` on `127.0.0.1` port `0` with the real router, endpoint, dispatcher, `CommandCatalog(DECK_COMMANDS)` and `GrpcTelemetryClient` against an in-process fake `GameTelemetryService` (same proto-loader options and service lookup as `GrpcTelemetryClient.test.ts`; proto directory resolved from the test file via `path.resolve(import.meta.dirname, '..', '..', '..', '..', 'proto')`); no-op `StateSocketListener`; a `WebAssets` stub; the store is put online with `store.changeGame(onlineGameState(null, null))`. The fake records `{ action_name, hold_ms, authorization }` and answers a configurable status. Tests: (1) `gear-toggle` -> 200 `{"status":"accepted"}`, one call `v_toggle_landing_system` with `Bearer <passphrase>` and no `hold_ms`; (2) `gear-toggle` then `decouple-toggle` -> second call `v_ifcs_vector_decoupling_toggle`; (3) `no-such-command` -> 200 refused `unknown-command`, zero calls; (4) offline store -> `gear-toggle` refused `offline`, zero calls; (5) offline/online game changes with actor/vehicle values plus `changeSlots` -> zero calls after a 50 ms wait; (6) two parallel `gear-toggle` POSTs -> two calls; (7) fake answers `TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED` -> 200 refused `rate-limited`, one call.
- Deviation (test file outside the task's list, forced by the `DeckRequestRouter` constructor change): `NodeWebServer.stream.test.ts` now passes the stub `UNUSED_ACTION_ENDPOINT` as the second router argument; no stream behaviour or assertion changed.
- Task 20 review Minor folded in as instructed: `WebRequestAdmission.ts` now requires the Origin scheme to equal the Host authority scheme (`http:`): `ACCEPTED_ORIGIN_PROTOCOLS` and `HTTPS_DEFAULT_PORT` are gone, the Host authority parse (`HOST_AUTHORITY_PREFIX = 'http://'`) requires `url.protocol === HTTP_PROTOCOL`, `isAcceptedOrigin` compares `url.protocol !== hostUrl.protocol`, and `effectivePort` treats a missing port as 80. `WebRequestAdmission.test.ts` gained `rejects an https Origin with the same host and port` (`https://127.0.0.1:8420`, `https://localhost:8420`, `https://127.0.0.1` against host `127.0.0.1`); 11 -> 12 tests. Follow-up marked resolved in `.agent/MEMORY.md`.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + five tsconfigs; the new Application files also compile under the DOM/browser config).
- `npm test` -> exit 0; 287 tests, 287 pass, 0 fail (254 before + 33 new: `ActionMessageCodec` 9, `CommandDispatcher` 7, `ActionEndpoint` 7, `DeckRequestRouter` 4 -> 6, `NodeWebServer.action` 7, `WebRequestAdmission` 11 -> 12).
- Targeted run of the five Task 21 test files -> 36 tests, 36 pass in 0.5 s.
- `npm run build` -> exit 0 (server + site, `deck.js` 11.6 KiB unchanged).
- `npm run test:functional` -> exit 0; 70 passed, 4 skipped (baseline unchanged).
- Mutation checks (each restored afterwards, tree re-verified): (1) offline check moved before the catalog lookup -> `CommandDispatcher.test.js` 6 pass / 1 fail (`an unknown command is refused as unknown-command while offline`: expected `unknown-command`, got `offline`); (2) 415 content-type check removed -> `ActionEndpoint.test.js` 6 pass / 1 fail (`answers 415 for a missing, plain-text or form content type`).
- Manual demo check (`STARCONTROL_DEMO=1 node build/CompositionRoot/ServerMain.js`, `curl.exe`): `POST /action` `{"command":"gear-toggle"}` with `Content-Type: application/json` -> `200`, `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, `{"status":"accepted"}`; `{"command":"no-such-command"}` -> `200` `{"status":"refused","reason":"unknown-command"}`; `GET /action` -> `405`, `Allow: POST`, `Method not allowed`; `Content-Type: text/plain` -> `415` `Unsupported Media Type`; server log `StarControl telemetry: online`.
- No comments in the new/changed files; default export on every new production file; no `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `HEAD` `38266c6` — new `src/Core/Actions/ActionClient.ts`, `src/Core/Actions/ActionTransport.ts`, `src/Application/Deck/ActionMessageCodec/ActionMessageCodec.ts` + `.test.ts`, `src/Application/Deck/CommandDispatcher/CommandDispatcher.ts` + `.test.ts`, `src/Application/Deck/Controller/ActionEndpoint.ts` + `.test.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts`; changed `src/Application/Deck/Controller/DeckRequestRouter.ts` + `.test.ts`, `src/CompositionRoot/ServerMain.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts`, `WebRequestAdmission.ts` + `.test.ts` (Task 20 Minor fold-in), `Feature-MobileDeck.md` (Task 21 checkbox), `.agent/MEMORY.md`, `Task-21-ActionEndpoint.md` (Progress, Implementation Notes).
- Verification (2026-12-29, Node v24.15.0):
  - `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + five tsconfigs; the new Core ports and Application files compile in the server, core, browser, view-test and functional configs).
  - `npm test` -> exit 0; 287 tests, 287 pass, 0 fail (~1.3 s). Per-file test counts confirmed by reading the sources: `ActionMessageCodec` 9, `CommandDispatcher` 7, `ActionEndpoint` 7, `DeckRequestRouter` 6, `NodeWebServer.action` 7, `WebRequestAdmission` 12 — matches the Implementation Notes (254 + 33 = 287).
  - `npm run build` -> exit 0 (`build:server` + `build:site`, `deck.js` 11.6 KiB, site unchanged).
  - `npm run test:functional` -> exit 0; 70 passed, 4 skipped (~11.0 s), baseline unchanged.
  - Demo smoke run (`STARCONTROL_DEMO=1 STARCONTROL_PORT=8457 node build/CompositionRoot/ServerMain.js`, `Invoke-WebRequest`): `POST /action` `{"command":"gear-toggle"}` -> 200 `application/json; charset=utf-8`, `Cache-Control: no-store`, `{"status":"accepted"}`; `no-such-command` -> 200 `{"status":"refused","reason":"unknown-command"}`; `GET /action` -> 405 `Allow: POST`, no `Access-Control-Allow-Origin`, `Method not allowed`; `OPTIONS /action` -> 405 `Allow: POST`; `Content-Type: text/plain` -> 415 `Unsupported Media Type`; body `{bad` -> 400 `Bad request`; `Origin: https://127.0.0.1:8457` -> 403 `Forbidden`; `Origin: http://127.0.0.1:8457` -> 200 `{"status":"accepted"}`.
  - Mutation checks: not executed (production code must not be edited during review); verified by reading the tests — moving the offline check before the catalog lookup fails `an unknown command is refused as unknown-command while offline` (expects `unknown-command`, would get `offline`); removing the 415 branch fails `answers 415 for a missing, plain-text or form content type`. The integration test's positive cases assert the recorded `TriggerGameAction` call list (exact `action_name`, `authorization`, `hold_ms: undefined`), so they fail on any missing or duplicated game call.
  - Node probe: `new URL('http://' + value).protocol` is always `http:` when it parses (values that could change the scheme throw or stay under the literal prefix), so the scheme re-check in `admittedHostUrl` cannot fail.

### Architecture
- Compliant. `ActionClient`/`ActionTransport` are pure Core ports (sibling imports only, no DOM/Node types); `ActionMessageCodec`, `CommandDispatcher` and `ActionEndpoint` import Core types only, and no Application file imports `Infrastructure/` (grepped). Concrete wiring happens only in `src/CompositionRoot/ServerMain.ts`, which builds the telemetry client before the router as the design requires. DDD placement and file names match the Story 4 design table (`Application/Deck/ActionMessageCodec/`, `Application/Deck/CommandDispatcher/`, `Application/Deck/Controller/ActionEndpoint.ts`, `Core/Actions/*`). No Task-class is shared across owners; dispatcher order is catalog -> offline -> trigger; one `triggerAction` call per tap; unknown command is refused as `unknown-command` in every state; offline is refused with zero telemetry calls; synchronous throw and rejection both resolve `failed`. Response headers (405 `Allow: POST`, 415, 400, 200 JSON + `Cache-Control: no-store`) match the task and design; no CORS header is set anywhere.
- `CommandDispatch` is declared in `Application/Deck/CommandDispatcher/CommandDispatcher.ts` next to its implementation, not in `Core/`. This is an intra-layer seam for the endpoint's unit test, not an inverted Infrastructure dependency, and the codebase already has Application interfaces (`StateMessage`, `ButtonPluginInstance`); accepted, noted for consistency only.
- The single new file outside the task's file list (`NodeWebServer.stream.test.ts` receiving the `UNUSED_ACTION_ENDPOINT` stub) is forced by the router constructor change and is documented in the Implementation Notes; no behaviour or assertion changed.
- Clean code: no comments in `src/` (grepped), every new production file has a default export, names are intent-revealing, functions are small, constants replace literals, exceptions are thrown/`cause`-chained, tests are colocated and F.I.R.S.T. (own server/store per test, port 0, loopback). TDD order (red before green) cannot be verified from the change set.
- No Gemini consultation was needed: no finding has an unclear severity, and the one architecture question (`CommandDispatch` placement) is settled by repository precedent.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation consistency | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` L560 (Story 4 design, Write-path security) | The design still says `Origin`, when present, may be `http:`/`https:`, while the folded Task 20 fix makes `WebRequestAdmission` require the Origin scheme to equal the Host authority scheme (`http:` only). The change is recorded in the Task 21 notes and `.agent/MEMORY.md` but not in the design text the implementation is measured against. | Have the technical-architect (owner of the Feature document) update the Story 4 Write-path security sentence to "scheme equal to the Host scheme (`http:`)" and drop the `https:` acceptance. No code change. |
| 2 | Minor | Extensibility / DRY | `src/Application/Deck/ActionMessageCodec/ActionMessageCodec.ts` L5-13 | The runtime `ActionRefusal` list lives in the Application codec while the `ActionRefusal` union is owned by `src/Core/Actions/ActionOutcome.ts`. The array is `readonly ActionRefusal[]`, which is not exhaustive-checked, so a refusal reason added to the Core union in a later story compiles without error but is rejected at runtime by `parseOutcome` until the Application list is edited by hand. | Keep the runtime list (or an exhaustive `Record<ActionRefusal, true>` map) beside the type in `Core/Actions/ActionOutcome.ts` and derive the codec's check from it; keep the test's own copy as the independent drift check. Suitable for Task 22, which imports `ActionMessageCodec`. |
| 3 | Nit | Dead code | `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts` L35 | `url.protocol !== HTTP_PROTOCOL` in `admittedHostUrl` cannot be true: the URL is parsed from the literal `http://` prefix, so the scheme is `http:` whenever parsing succeeds. Harmless defensive code left by the fold. | Drop the clause or have `parseUrl` receive the prefix so the check is reachable; no functional impact. |
| 4 | Nit | Consistency / DRY | `src/Application/Deck/Controller/ActionEndpoint.ts` L13, L19, L55-57 vs `DeckRequestRouter.ts` L13, L49-51 | `textResponse` and `TEXT_CONTENT_TYPE` are duplicated verbatim in the two Controller files in the same folder, and `ActionEndpoint` constructs its own `ActionMessageCodec` field while `StateStreamHandler` receives its codec through the constructor. | When Task 22 next touches the Controller folder, share the plain-text answer helper and decide one codec-wiring style. |
| 5 | Nit | Tests | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts` L258-278 | The "store and telemetry changes never trigger a game action" test asserts an empty call list after a fixed 50 ms wait; on a heavily loaded machine a wrongly triggered in-flight call could land after the assertion (false pass). The task prescribed the 50 ms wait and the store changes are synchronous in-process, so the risk is low. | Keep the wait but re-check after the HTTP server has been observed idle, or lengthen the settle window slightly. |

### Risks
- Unauthenticated LAN write path: any device that reaches port 8420 can `POST /action` and trigger game actions (no auth, no TLS, no server-side rate limit or serialisation). Accepted in the Story 4 design as LAN trust and documented in the README; likelihood low on a home LAN, impact limited to in-game actions. Reduce by not exposing the port beyond the LAN.
- Refusal-vocabulary drift (Finding 2): a future refusal reason added to Core is silently refused at parse time until the Application list is updated. Likelihood medium over Stories 5-8; impact is a wrong outcome on the browser side (mapped to `failed`). Reduce by acting on Finding 2 in Task 22.
- Codec/endpoint/HTTP split tests: the 403/admission, 413 and the endpoint 405/415/400 are covered per layer (Task 20 tests, endpoint unit tests) rather than end-to-end through `NodeWebServer`; the integration test covers the 200 JSON path end-to-end. Verified manually by the reviewer against the built server; residual risk low.
- Manual phone/LAN check of the production page remains a Story 4/Story 8 follow-up (Task 22+), unchanged by this task.

### Recommended actions
1. Merge the task (verdict released).
2. Technical-architect: sync the Story 4 design line (`Feature-MobileDeck.md` L560) with the `http:`-only Origin rule (Minor 1).
3. Developer, in Task 22 (which imports `ActionMessageCodec`): move the refusal list to Core beside `ActionRefusal` (Minor 2); optionally fold Nits 3-4 while touching those files.
4. Optional telemetry: consider whether Test 5's settle window should be hardened (Nit 5).

### Open questions
- None blocking. TDD ordering cannot be verified from the working tree and is recorded as unverifiable rather than questioned.
