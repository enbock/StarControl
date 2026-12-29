# Task 21 — Action endpoint and command dispatch

## Dependencies

Task 19, Task 20

## Size

M

## Progress

- [ ] Not started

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
