# Task 10 — Game connection config, telemetry port and frame mapper

## Dependencies

Task 9

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Configure the game connection via ENV, define the Core telemetry port and map a decoded telemetry frame into the deck `OnlineGameState`.

## Files to create / change

- `src/Infrastructure/Config/ServerConfig.ts` and `ServerConfig.test.ts` (change)
- `src/Core/Telemetry/TelemetryClient.ts` (new)
- `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts` and `TelemetryFrameMapper.test.ts` (new)
- `README.md` (extended)

## Implementation instructions

### ServerConfig

`ServerConfig` gains `telemetry: TelemetryConfig` (exported type):

```typescript
type TelemetryConfig =
  | { readonly source: 'demo' }
  | { readonly source: 'game'; readonly host: string; readonly port: number; readonly passphrase: string; readonly protoDirectory: string };
```

| Variable | Rule |
| --- | --- |
| `STARCONTROL_DEMO` | unset or blank -> game source; `1` -> demo; any other value throws an `Error` naming the variable (never echoing the value of another variable). |
| `STARCONTROL_GAME_HOST` | trimmed, default `127.0.0.1`. |
| `STARCONTROL_GAME_PORT` | default `2942`, integer 1..65535; reuse the port parsing of `STARCONTROL_PORT` (same message format, with the variable name). |
| `STARCONTROL_GAME_PASSPHRASE` | game source only: required, non-empty; do not trim (it is used exactly as given); errors name the variable only, never the value. Demo source ignores it. |
| `STARCONTROL_TELEMETRY_PROTO_DIR` | game source only: default `proto`, resolved against `process.cwd()` (like `siteDirectory`). |

### Core telemetry port (`Core/Telemetry/TelemetryClient.ts`)

- default export interface `TelemetryClient { connect(listener: TelemetryListener): TelemetrySession }`
- named export type `TelemetryCloseReason = 'unauthorized' | 'unavailable' | 'rate-limited' | 'ended' | 'error'`
- named export interface `TelemetryListener { onGameState(state: OnlineGameState): void; onClosed(reason: TelemetryCloseReason): void }`
- named export interface `TelemetrySession { close(): void }`
- Contract: `connect` opens one session; `onGameState` fires once per received frame with an online `GameState`; `onClosed` fires at most once per session (also when the connect attempt fails); after `session.close()` the listener is never called again.

### TelemetryFrameMapper

- Default export `function mapTelemetryFrame(frame: RawTelemetryFrame): OnlineGameState`. `RawTelemetryFrame` and its nested raw types are interfaces in the same file describing only the fields read (all optional, loosely typed: the decoded proto-loader output with `keepCase: true`, `enums: 'String'`). It accepts input from the proto shapes and returns `onlineGameState(actor, vehicle)`; it never throws on missing, unknown or wrong-typed fields - they become `null`.
- Rules:
  - `vehicle` / `actor` frames absent -> `null`; `vehicle.state.flight` absent -> `gear`, `ifcsCoupled`, `hydrogenFuel`, `quantumFuel` are `null`; `actor.state` absent -> `operatorMode: null`.
  - `gear`: `vehicle.state.flight.state.gear`; `VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED|DEPLOYING|DEPLOYED|RETRACTING` -> `retracted|deploying|deployed|retracting`; `_UNSPECIFIED`, absent, unknown or non-string -> `null`.
  - `ifcsCoupled`: `vehicle.state.flight.settings.ifcs_coupled` absent -> `null`; present -> its `active` (a non-optional bool inside a present message: absent on the wire means `false`); `enabled` is not read.
  - `hydrogenFuel`: `vehicle.state.flight.instruments` absent -> `null`; present -> `hydrogen_fuel` if it is a finite number, else `0` (proto3 default of a non-optional float; a present instruments message always reports hydrogen fuel).
  - `quantumFuel`: `quantum_fuel` absent or not a finite number -> `null`; a reported `0` stays `0`.
  - `quantumTravel`: `vehicle.state.quantum_travel` absent -> `null`; present -> `{ phase, etaSeconds, remainingDistanceM }`: `state` `QUANTUM_TRAVEL_STATE_OFF|IDLE|ALIGNING|TRAVELING|COOLDOWN` -> `off|idle|aligning|traveling|cooldown`, `_UNSPECIFIED`/absent/unknown/non-string -> `null`; `eta_seconds` and `remaining_distance_m` finite numbers, otherwise `null`.
  - `operatorMode`: `actor.state.operator_mode`: `ACTOR_OPERATOR_MODE_FLIGHT|COMBAT|TURRET|MISSILE|SCANNING|MINING|QUANTUM_NAVIGATION|REFUEL|SALVAGE` -> `flight|combat|turret|missile|scanning|mining|quantum-navigation|refuel|salvage`; `_INACTIVE`, `_UNSPECIFIED`, absent, unknown or non-string -> `null`.
  - Non-finite numbers (`NaN`, `Infinity`) never reach the state -> `null` (except the hydrogen-fuel default rule above, which yields `0` only for a missing or non-numeric value).
- Tests must cover, side by side: a present parent message with an absent scalar (instruments present, `hydrogen_fuel` absent -> `0`; `ifcs_coupled` present without `active` -> `false`; `quantum_travel` present without `state` -> `phase: null`) and an absent parent message (flight absent -> `null` fields; frame absent -> `null` section); plus every enum name, `_UNSPECIFIED`, `_INACTIVE`, unknown names, numeric enum values, `quantum_fuel` absent vs `0`, travelling with eta/distance, absent eta/distance, `NaN`/`Infinity`, actor-only frame, vehicle-only frame, empty frame (`{}` -> online with both sections `null`).

### README.md

Add the five variables to the Configuration table (including the default and the `1`-only rule of `STARCONTROL_DEMO`) and a short "Game telemetry" section: enable Game Telemetry and Game Telemetry Actions in the game (`Options > Comms, FOIP, VR & Head Tracking`), copy the passphrase shown there into `STARCONTROL_GAME_PASSPHRASE` (it is never logged), default address `127.0.0.1:2942`, changing the passphrase in the game requires a server restart, `STARCONTROL_DEMO=1` serves a scripted demo without the game, and telemetry stays on the local network and is never stored.

## Constraints

- Core file: `TelemetryClient.ts` compiles under `tsconfig.core.json` and passes `scripts/CheckCoreImports.mjs`.
- No wiring in `ServerMain` in this task (Task 12).

## Verification

- `npm run typecheck` green; `npm test` green (mapper tests and updated config tests pass).
- `ServerConfig.test.ts`: defaults with a passphrase; demo mode; invalid `STARCONTROL_DEMO` value throws; invalid game port throws; missing passphrase in game mode throws and its message contains neither the passphrase nor any value; passphrase with surrounding spaces is kept untrimmed; proto directory resolves against cwd and honours the override.

## Implementation Notes

Implemented as specified, with a one-line toolchain deviation (see below). No design changes.

- `src/Core/Telemetry/TelemetryClient.ts` (new): default-exported interface `TelemetryClient { connect(listener: TelemetryListener): TelemetrySession }`, named type `TelemetryCloseReason`, named interfaces `TelemetryListener` (`onGameState(state: OnlineGameState)`, `onClosed(reason: TelemetryCloseReason)`) and `TelemetrySession` (`close()`); its only import is `type { OnlineGameState }` from `../Deck/GameState.js`, so `tsconfig.core.json` and `scripts/CheckCoreImports.mjs` pass.
- `src/Infrastructure/Config/ServerConfig.ts`: `ServerConfig` gains `telemetry: TelemetryConfig`, where `TelemetryConfig` is the exported union of `{ source: 'demo' }` and the game branch `{ source: 'game'; host; port; passphrase; protoDirectory }`. `STARCONTROL_DEMO` is read trimmed: unset or blank -> game source, `1` -> demo (the game variables are not read at all, so an invalid game port or missing passphrase is ignored in demo mode), any other value throws `STARCONTROL_DEMO must be unset or "1".` naming only the variable. Game branch: `STARCONTROL_GAME_HOST` trimmed, default `127.0.0.1`; `STARCONTROL_GAME_PORT` default `2942` through the same port parser as `STARCONTROL_PORT` (message `<VARIABLE> must be an integer from 1 to 65535, got "<raw>"`); `STARCONTROL_GAME_PASSPHRASE` required, `undefined` or `''` throws `STARCONTROL_GAME_PASSPHRASE must be set to the game telemetry passphrase.` (variable name only, never an env value), otherwise returned exactly as given without trimming; `STARCONTROL_TELEMETRY_PROTO_DIR` default `proto`, resolved against `process.cwd()` like `siteDirectory`.
- `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts` (new): default-exported pure `mapTelemetryFrame(frame: RawTelemetryFrame): OnlineGameState` returning `onlineGameState(actor, vehicle)`; the file also exports the raw interfaces for the fields read (`RawTelemetryFrame`, `RawActorFrame`, `RawActorStateFrame`, `RawVehicleFrame`, `RawVehicleStateFrame`, `RawFlightFrame`, `RawFlightStateFrame`, `RawFlightSettingsFrame`, `RawIfcsCoupledFrame`, `RawFlightInstrumentsFrame`, `RawQuantumTravelFrame`), all properties optional with `unknown` scalars. Every level passes a record guard, so missing, unknown, wrong-typed or array values map to `null` without throwing. Enum names map through three `Map<string, union>` tables (`VEHICLE_COMPONENT_DEPLOYMENT_STATE_*`, `QUANTUM_TRAVEL_STATE_*`, `ACTOR_OPERATOR_MODE_*`; names checked against `cig-oss/starcitizen-sdk` tag `sc-5.0.5`, `crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/types.proto`). Presence rules: absent `actor`/`vehicle` frame -> `null` section; present frame without `state` -> section object with null fields; `ifcs_coupled` present without `active` -> `false`, non-boolean `active` -> `null`; `instruments` present with a missing or non-numeric `hydrogen_fuel` -> `0`, with a non-finite `hydrogen_fuel` -> `null` (rule "non-finite numbers never reach the state; `0` only for a missing or non-numeric value"); `quantum_fuel` absent, non-numeric or non-finite -> `null`, a reported `0` stays `0`; `quantum_travel` present without `state` -> `phase: null`, absent -> `null`.
- `src/Infrastructure/Config/ServerConfig.test.ts`: 13 tests (4 updated, 9 new): defaults with a passphrase; default game connection; env overrides (trimmed game host, port, proto dir); proto directory resolves against cwd and honours the override; passphrase with surrounding spaces kept untrimmed; demo mode ignores invalid game settings; unset/blank `STARCONTROL_DEMO` selects the game source; other `STARCONTROL_DEMO` values throw naming the variable without echoing the passphrase or host; missing/empty passphrase throws naming `STARCONTROL_GAME_PASSPHRASE` without echoing host or port; port boundaries for both ports; invalid ports for both ports (the game-port message keeps the `STARCONTROL_GAME_PORT` name and never contains the passphrase).
- `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.test.ts` (new, 32 tests): empty frame; non-object frames; complete frame; every operator mode, gear and quantum travel phase name; `_UNSPECIFIED`, `_INACTIVE`, unknown, numeric and non-string enum values; present parent with absent scalar vs absent parent side by side for actor state, flight, gear state, `ifcs_coupled`, `instruments`, `quantum_fuel`, `quantum_travel`, `hydrogen_fuel` (missing/non-numeric -> `0`, `NaN`/`Infinity` -> `null`); `quantum_fuel` absent vs `0`; travelling with eta/distance; absent and non-finite eta/distance; actor-only and vehicle-only frames; wrong-typed nested messages.
- `README.md`: five variables added to the Configuration table with defaults and the `1`-only rule of `STARCONTROL_DEMO`; new "Game telemetry" section: enable Game Telemetry and Game Telemetry Actions under `Options > Comms, FOIP, VR & Head Tracking`, copy the passphrase into `STARCONTROL_GAME_PASSPHRASE` (never logged), default address `127.0.0.1:2942`, a changed passphrase in the game needs a server restart, `STARCONTROL_DEMO=1` serves the scripted demo without the game, telemetry stays on the local network and is never stored.
- Deviation (one line, keeps the functional suite starting): `playwright.config.ts` `webServer.env` gained `STARCONTROL_DEMO: '1'`. Without it `ServerMain` now exits at startup (missing passphrase) and every functional spec fails; Task 15's two-server rework assigns the same value to the 8429 entry.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 157 tests, 157 pass, 0 fail in the shared working tree; Task 10 adds 41 tests (13 config, 32 mapper) to the 106-test baseline, the rest of the delta is Task 13's in-flight tests.
- `node --test build/Infrastructure/Config/ServerConfig.test.js build/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.test.js` -> 45 tests, 45 pass.
- `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
- `npm run test:functional` -> exit 1 while Task 13's `/state` hardening was in the shared working tree: 34 passed, 2 failed with `WebSocket connection to 'ws://127.0.0.1:8429/state' failed: Error during WebSocket handshake: Unexpected response code: 503`, which is Task 13's `maxStateClients` default of 8 against Playwright's 10 parallel workers. With the added `STARCONTROL_DEMO: '1'` the server starts and serves the deck; the 503 belongs to the Task 13/15 scope.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `src/Core/Telemetry/TelemetryClient.ts` (new), `src/Infrastructure/Config/ServerConfig.ts` and `ServerConfig.test.ts`, `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts` and `TelemetryFrameMapper.test.ts` (new), `README.md` Configuration table + "Game telemetry" section, the one-line `playwright.config.ts` `webServer.env` addition (`STARCONTROL_DEMO: '1'`), Task 10 document, and the Task 10 rows of `Feature-MobileDeck.md`, `.agent/MEMORY.md` and `Task-10` Implementation Notes against the working tree diff from `1362c4d`. Task 13's files (`NodeWebServer`, `NodeStateSocket`, `StateStreamHandler`, `Core/Web/StateSocket.ts`, their tests, `workers: 4`) were excluded.
- Verification (2026-12-29, Node v24.15.0): `npm run typecheck` -> exit 0 (CheckCoreImports + five tsconfigs); `npm test` -> exit 0, 157 tests, 157 pass, 0 fail (the 45 Task 10 tests: 13 `ServerConfig` + 32 `TelemetryFrameMapper`); `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B); `npm run test:functional` -> exit 0, 36 passed, 6.1 s. No comments found in the new/changed Task 10 files (pattern scan for `//`, `/*`, `*` comment openers).

### Architecture
- Compliant. `Core/Telemetry/TelemetryClient.ts` is a pure port: default-exported interface, named `TelemetryCloseReason`, `TelemetryListener`, `TelemetrySession`, its only import `import type { OnlineGameState } from '../Deck/GameState.js'` stays inside `src/Core` and passes `scripts/CheckCoreImports.mjs` and `tsconfig.core.json`. `TelemetryFrameMapper` and `ServerConfig` sit in `Infrastructure/` and import only Core types; the mapper is pure (no I/O, no library types, returns `onlineGameState(actor, vehicle)`). Each UseCase/class has its own DDD directory (`Core/Telemetry/`, `Infrastructure/Telemetry/TelemetryFrameMapper/`), files carry the required default export, and no wiring was added to `ServerMain` (constraint honoured; Task 12 owns it). Tests are colocated, F.I.R.S.T. (pure functions, no shared mutable env, explicit env per call), and assertions compare complete mapped states rather than single fields.
- Task instructions honoured field by field: `TelemetryConfig` union shape; `STARCONTROL_DEMO` unset/blank -> game, `1` -> demo, anything else throws naming only the variable; game host trimmed with default `127.0.0.1`; game port reuses `parsePort` with its own variable name (default 2942, 1..65535); passphrase required, untrimmed, never echoed; proto dir resolved against `process.cwd()` (default `proto`); demo mode never reads the game variables (an invalid port or empty passphrase is ignored). Mapper rules match the proto3 presence table in the Feature design: absent frame -> `null` section, present frame without `state` -> section with null fields, `instruments` present without/non-numeric `hydrogen_fuel` -> `0`, non-finite -> `null`, `quantum_fuel` absent/`0` -> `null`/`0`, `ifcs_coupled` present without `active` -> `false` (`enabled` ignored), enum maps cover all nine operator modes, all gear states and all five travel phases with `_UNSPECIFIED`/`_INACTIVE`/unknown/numeric values -> `null`.
- The documented `playwright.config.ts` deviation (`STARCONTROL_DEMO: '1'`) is necessary and justified: `ServerMain` fails at startup without demo or passphrase, and the functional suite confirms the server starts and serves the deck with it.
- Documentation consistent: Task 10 `## Progress` ticked, Feature Task Breakdown row ticked, Implementation Notes describe the code as it is (13 config tests = 4 updated + 9 new, 32 mapper tests), README carries the five variables with defaults and the required "Game telemetry" section content.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Clean code / typing | `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts` L7-56, L89-162; `TelemetryFrameMapper.test.ts` L11-13 | The raw nested message fields are typed nominally (`RawActorFrame`, `RawVehicleFrame` ...), yet the mapping code reads everything through `Record<string, unknown>` (`readRecord(actorFrame.state)`, `readRecord(flight?.settings)?.ifcs_coupled`, ...). The field shape is therefore stated twice (interfaces and access paths), the exported interfaces are not what the implementation consumes, and the spec's wrong-typed nested-message cases can only be expressed with `frame as RawTelemetryFrame` in the tests (line 12) and will need the same cast in the Task 11 gRPC client. | Type the nested raw fields as `unknown` (matching "all optional, loosely typed"), keep the interfaces as the documented shape of the fields read, and let the mapper and its tests pass any decoded object without a cast. |
| 2 | Nit | Robustness / notes accuracy | `TelemetryFrameMapper.ts` L85-87 | `mapTelemetryFrame` dereferences `frame.actor` / `frame.vehicle` directly; the root argument has no record guard, so `mapTelemetryFrame(null as unknown as RawTelemetryFrame)` throws. The Implementation Notes say "Every level passes a record guard". Every nested level does; the root does not. | Guard the root (`readRecord(frame)`) or narrow the note to "every nested level". |
| 3 | Nit | Style | `TelemetryFrameMapper.ts` L1-2, L3-4 | Two `import type` lines from the same module (`ActorGameState.js`, `VehicleGameState.js`), the same pattern flagged in the Task 9 review. | Merge each pair into one `import type { ... } from`. |
| 4 | Nit | Clean code | `TelemetryFrameMapper.ts` L175-181 | `readRecord` is a one-line alias of `isRecord` with no added behaviour. | Use `isRecord` directly at the call sites or fold the alias away. |

### Risks
- The enum-name maps depend on `@grpc/proto-loader` `enums: 'String'` returning the bare value name (`ACTOR_OPERATOR_MODE_FLIGHT`). If the loader's output differs, every enum maps to `null` silently (the mapper never throws by design). Likelihood low, impact high for Stories 5-9. Mitigation: Task 11's fake gRPC server test should assert at least one mapped enum value end to end; the names currently rest on the earlier `sc-5.0.5` proto probe recorded in `MEMORY.md`, not on a decoded frame (the proto files are vendored in Task 11).
- `ServerConfig` now fails at startup for any run without `STARCONTROL_DEMO=1` or a passphrase (intended by the design). Every script, shortcut or manual `npm start` path outside the test config must set one of them; only `playwright.config.ts` is updated so far. Likelihood medium, impact low (documented in README); Task 12/15 touch the same area.
- The mapper's hydrogen-fuel rule (`instruments` present and `hydrogen_fuel` absent -> `0`) renders a real 0 % H2 level whenever the loader omits a zero float (`defaults: false`). Correct per the design and the task; it means a vehicle that reports instruments always reports fuel and Story 9 cannot show `—` for a vehicle with empty hydrogen. No action needed unless the design changes.

### Recommended actions
- None required before commit. Tracked follow-ups for the Developer (they touch Task 11 anyway):
  1. Widen the nested `Raw*` fields to `unknown` and drop the `as RawTelemetryFrame` cast in the tests and later in `GrpcTelemetryClient` (Finding 1).
  2. Add the root record guard to `mapTelemetryFrame` or reword the Implementation Notes (Finding 2).
  3. Merge the duplicate `import type` lines and drop the `readRecord` alias (Findings 3, 4).
- Task 11: assert one decoded enum value end to end against the fake gRPC server, so the `enums: 'String'` assumption is pinned by a real decoded frame.

### Open questions
- None blocking. The enum names were not re-fetched from `cig-oss/starcitizen-sdk` in this review; they match the verified `sc-5.0.5` proto facts recorded in `.agent/MEMORY.md` and will be exercised against the vendored proto in Task 11.
