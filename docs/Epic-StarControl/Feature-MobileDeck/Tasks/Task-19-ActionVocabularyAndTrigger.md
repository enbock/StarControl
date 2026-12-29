# Task 19 — Action vocabulary, command catalog and telemetry action trigger

## Dependencies

Task 18

## Size

L

## Progress

- [ ] Not started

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
