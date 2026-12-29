# Task 10 — Game connection config, telemetry port and frame mapper

## Dependencies

Task 9

## Size

M

## Progress

- [ ] Not started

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
