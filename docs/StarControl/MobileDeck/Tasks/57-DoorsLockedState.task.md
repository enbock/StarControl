# Task 57 - doorsLocked vehicle state field

Contract version: v1

## Dependencies

None. Task 56 is complete and the unit suite is green; this task touches no other task's files.

## Size

M — one new vehicle state field through Core, the state codec, the telemetry mapper, the demo script and the functional snapshot builder, with every `VehicleGameState` literal and the strict-codec/mapper tests updated in the same change; no view, proto, dependency or configuration change.

## Progress

- [ ] Not started

## Goal

Carry the vehicle doors lock state through the whole state chain as `VehicleGameState.doorsLocked: boolean | null` (`true` = locked, `false` = unlocked, `null` = not reported), so that Task 58's unlock-all-ports tile can read `state.game.vehicle?.doorsLocked ?? null` and Task 59 can drive it with mocked `onlineStateSnapshot({ doorsLocked })` snapshots.

The contract is the story architecture document's section "Core and telemetry contract" (`VehicleGameState`, mapper, demo script), contract version v1. Out of scope: any view, plugin, CSS, command, registry or picker change (Tasks 58/59), the functional specs, layouts and servers (Tasks 59), and any proto edit.

## Files to create / change

- `src/Core/Deck/VehicleGameState.ts`
- `src/Core/Deck/GameState.ts`
- `src/Core/Deck/DeckStateStore.ts`
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts`
- `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts`
- `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts`
- `test/functional/support/stateSnapshots.ts`
- `src/Core/Deck/GameState.test.ts`
- `src/Core/Deck/DeckState.test.ts`
- `src/Core/Deck/DeckStateStore.test.ts`
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts`
- `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.test.ts`
- `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.test.ts`
- `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.ts`
- `src/Application/Deck/Collector/TelemetryCollector.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts`

## Implementation instructions

### Architecture placement

- Core owns the state type and its semantics: `VehicleGameState.doorsLocked` in `src/Core/Deck/VehicleGameState.ts`, the equality rule in `GameState.ts`, the frozen copy in `DeckStateStore.ts`. Core imports nothing from Application or Infrastructure and this task adds no Core import.
- Application serialises the state: `StateMessageCodec` encodes the field to JSON and parses it strictly; it imports only Core types.
- Infrastructure produces the field: `TelemetryFrameMapper` maps `vehicle.state.doors.lock_state` from the raw telemetry frame; `DemoTelemetryClient` scripts demo values. Both import only Core types.
- The functional snapshot builder (`test/functional/support/stateSnapshots.ts`) is a test-support producer of the same wire shape; it imports Core types only (`GameState`, `VehicleGameState`) and is compiled by `tsconfig.functional.json`.
- Import boundaries stay as they are: no new import, no new dependency, no new export from any of these files.

### Core state (`src/Core/Deck/VehicleGameState.ts`, `GameState.ts`, `DeckStateStore.ts`)

- `VehicleGameState.ts`: append `readonly doorsLocked: boolean | null;` as the **last** property of the `VehicleGameState` interface, after `quantumTravel: QuantumTravelState | null;`. The file has no comments today; keep it comment-free. No other property, type or export changes.
- Semantics: `true` = the telemetry reports the doors lock state as locked; `false` = reported unlocked; `null` = not reported (no vehicle, `state.doors` absent, `lock_state` absent, `DOOR_LOCK_STATE_UNSPECIFIED`, unknown name, non-string value). `null` is never equivalent to `false`.
- `GameState.ts`: in `sameVehicleGameState` add `a.doorsLocked === b.doorsLocked &&` to the existing conjunction (before the `sameQuantumTravelState(a.quantumTravel, b.quantumTravel)` call). Without it `DeckStateStore.changeGame` returns early on a lock change: no revision bump, no notification, no streamed snapshot.
- `DeckStateStore.ts`: in `freezeVehicleGameState` add `doorsLocked: vehicle.doorsLocked,` as the **last** property of the frozen literal, after `quantumTravel: freezeQuantumTravelState(vehicle.quantumTravel),`. The helper lists every field, so a missing copy drops the value from the stored frozen state. `assertValidGameState`/`assertOwnNullableObject` stay unchanged (the vehicle is validated as null-or-object only; the type carries the field).

### State codec (`src/Application/Deck/StateMessageCodec/StateMessageCodec.ts`)

- `encodeVehicleGameState`: add `doorsLocked: vehicle.doorsLocked,` as the **last** key of the object literal, after `quantumTravel: encodeQuantumTravelState(vehicle.quantumTravel),`. It is written always, `null` included (the JSON key order is part of the contract: the field is appended last).
- `parseVehicleGameState`: add `doorsLocked: parseDoorsLocked(value.doorsLocked),` as the **last** property of the returned literal.
- New parser, placed directly after `parseIfcsCoupled` (the sibling null-or-boolean parser) and written the same way:

```ts
function parseDoorsLocked(value: unknown): boolean | null {
  if (value === null || typeof value === 'boolean') {
    return value;
  }
  throw new Error('State message field "game.vehicle.doorsLocked" must be null or a boolean.');
}
```

- The decoder stays strict: a vehicle record without the `doorsLocked` key (`undefined`), and a non-boolean value (`0`, `1`, `'true'`, `[]`, `{}`), throw that exact message (quotes and trailing period included). Do not default a missing key, do not accept numbers or strings.
- Nothing else in the codec changes: `parseGameState`, `parseOnlineGameState`, the offline branch and the slot/revision parsing stay as built.

### Telemetry mapper (`src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts`)

- Add the name map beside the other name maps (after `gearDeployments`):

```ts
const doorLockStates = new Map<string, boolean>([
  ['DOOR_LOCK_STATE_UNLOCKED', false],
  ['DOOR_LOCK_STATE_LOCKED', true],
]);
```

- Widen the generic of `mapEnumName` from `<T extends string>` to `<T>` so it can return a boolean; its signature becomes `mapEnumName<T>(value: unknown, names: ReadonlyMap<string, T>): T | null`. The body is unchanged: `typeof value !== 'string'` returns `null` before the lookup, then `names.get(value) ?? null`. Existing call sites infer `T` from their map (`GearDeployment`, `QuantumTravelPhase`, `OperatorMode`) and need no edit.
- `mapVehicle(vehicle)`: append `doorsLocked: mapDoorsLocked(state),` as the **last** property of the returned vehicle literal (after `quantumTravel: mapQuantumTravel(readRecordField(state, 'quantum_travel')),`), where `state` is the existing `readRecordField(vehicle, 'state')` value.
- New mapper, placed after `mapQuantumTravel` (following the call order in `mapVehicle`):

```ts
function mapDoorsLocked(state: Record<string, unknown> | null): boolean | null {
  const doors = readRecordField(state, 'doors');
  return doors === null ? null : mapEnumName(doors.lock_state, doorLockStates);
}
```

- Behaviour that the tests must pin:
  - `DOOR_LOCK_STATE_LOCKED` -> `true`, `DOOR_LOCK_STATE_UNLOCKED` -> `false`.
  - `DOOR_LOCK_STATE_UNSPECIFIED`, any unknown name (`DOOR_LOCK_STATE_OPEN`, `LOCKED`, `locked`), every non-string value (numeric enum values `0`/`1`/`2`, `null`, `true`, objects, arrays) -> `null`.
  - `doors` present as a record without `lock_state`, or with only `open_state`, -> `null`.
  - `doors` absent, not a record (`null`, string, array, number), or `state` absent -> `null`. Never `false`: an absent field is "not reported", not "unlocked".
  - `state.doors` present without `state.flight` still maps `doorsLocked` (like `quantum_travel`), with `gear`, `ifcsCoupled`, `hydrogenFuel`, `quantumFuel` all `null`.
  - `doors.open_state` is not read (YAGNI). Proto files under `proto/` are read-only and are not edited: `VehicleDoorState { DoorOpenState open_state = 1; DoorLockState lock_state = 2; }` with `DOOR_LOCK_STATE_UNSPECIFIED` 0 / `_UNLOCKED` 1 / `_LOCKED` 2, and `optional VehicleDoorState doors = 6` on `VehicleState` (vendored `sc-5.0.5`).

### Demo script (`src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.ts`)

- Every vehicle literal in `DEMO_STEPS` gains `doorsLocked: null` as the **last** property. There are **12 steps and 10 vehicle literals** (steps 1-9 and step 11, at the vehicle objects on lines 23-29, 33-39, 43-49, 53-59, 63-69, 73-79, 83-89, 93-99, 103-109 and 114-120); step 10 (`onlineGameState({ operatorMode: null }, null)`) and step 12 (`onlineGameState(null, null)`) pass `null` as the vehicle and stay untouched.
- Nothing else changes: step values, order, the `travel` helper, the 500 ms default interval, the cycle wrap and `triggerAction` stay byte-identical apart from the ten added properties. Do not script a locked or unlocked step (the demo reports no door data, like the live 5.0 telemetry).

### Functional snapshot builder (`test/functional/support/stateSnapshots.ts`)

- `OnlineStateSnapshotOptions` gains `readonly doorsLocked?: boolean | null;` (the interface is ordered alphabetically; place it before `gear`).
- Add `const DEFAULT_DOORS_LOCKED: boolean | null = null;` beside the other `DEFAULT_*` constants.
- The vehicle literal in `onlineStateSnapshot` gains `doorsLocked: options.doorsLocked === undefined ? DEFAULT_DOORS_LOCKED : options.doorsLocked,` as the **last** property (after `quantumTravel: options.quantumTravel ?? null,`). The `=== undefined` check keeps an explicit `null` and both booleans, the same shape as `ifcsCoupled`.
- Why this is the only functional file: every Playwright snapshot goes through `onlineStateSnapshot` (also through its wrappers such as `variantsSnapshot`, `lookSnapshot`, `fuelSnapshot`, `stateSnapshot`), and the browser `DeckStateMirror` decodes the snapshot with the strict `StateMessageCodec`, so a snapshot built without the key would be rejected and the deck would not update. Swept: `test/functional/**` contains no hand-built vehicle JSON (`vehicle: {`, `onlineGameState`, raw state-message strings — no matches); `support/deckPage.ts` `expectSnapshotShape` only asserts that the `actor`/`vehicle` keys exist or are absent; `ServerMain.test.ts` and `NodeWebServer.tls.test.ts` carry no vehicle literal. No spec file needs an edit.

### Unit-test fixtures and new tests

Every `VehicleGameState` literal in the list below gains `doorsLocked` as the **last** property and every existing title stays unless it names the field list. `npm run typecheck` reports any literal that was missed.

#### `src/Core/Deck/GameState.test.ts`

- `populatedVehicle()` (lines 16-24): append `doorsLocked: null,`. `vehicleWith` needs no change (it spreads `populatedVehicle()` and applies overrides), so `vehicleWith({ doorsLocked: true })` and `vehicleWith({ doorsLocked: false })` work.
- `sameGameState detects a difference in every vehicle field` (lines 71-80): add `doorsLocked` pairs, three comparisons that must all be `false`: `base` (`null`) against `vehicleWith({ doorsLocked: true })`, `base` against `vehicleWith({ doorsLocked: false })`, and `vehicleWith({ doorsLocked: true })` against `vehicleWith({ doorsLocked: false })`.
- New test `sameGameState treats matching doorsLocked values as equal`: `true`/`true`, `false`/`false` and `null`/`null` -> `true`.

#### `src/Core/Deck/DeckState.test.ts`

- The vehicle literal at line 15 gains `doorsLocked: null` as the last property. No assertion change.

#### `src/Core/Deck/DeckStateStore.test.ts`

- `onlineGame` (lines 27-38): give the helper a second parameter so a lock change can be built without duplicating the literal: `function onlineGame(quantumTravel: QuantumTravelState | null = travellingQuantumTravel(), doorsLocked: boolean | null = null): OnlineGameState`, and use `doorsLocked` in the vehicle literal. Existing callers keep compiling unchanged.
- The `onlineGame()` vehicle literal and the manual vehicle literal in `changeGame freezes copies of the game and keeps the caller objects independent` (lines 311-317) gain `doorsLocked: null` / `doorsLocked: null as boolean | null,` as the last property (that test's `assert.deepEqual(storedGame, onlineGame())` then also fails if the freeze helper drops the field).
- New test `changeGame counts a doorsLocked difference as a change and stores the frozen value`: `store.changeGame(onlineGame())`, subscribe, then `store.changeGame(onlineGame(travellingQuantumTravel(), true))`; assert revision 2, exactly one notification that is the new state, `readOnlineGame(store).vehicle?.doorsLocked === true`, and `Object.isFrozen(readOnlineGame(store).vehicle)`.

#### `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts`

- `onlineGameRecord()` (lines 35-47) and `populatedOnlineGame()` (lines 49-60): the vehicle record/literal gains `doorsLocked` as the last property, both with the same value. Give `populatedOnlineGame` a defaulted parameter `function populatedOnlineGame(doorsLocked: boolean | null = true): OnlineGameState` and use that value in the literal, so the existing callers keep their expectation and the new round-trip test can pass each value; `onlineGameRecord()` carries `doorsLocked: true` so the two stay equal (the "fully populated" round trip and the "ignores unknown extra fields" test compare them).
- The null-fields literal in `encode and decode round trip an online deck state with null fields` (lines 147-156) gains `doorsLocked: null,` as the last property.
- New test `encode and decode round trip every doorsLocked value`: for each of `true`, `false`, `null`, encode `{ revision: 1, slots: emptySlots(), game: populatedOnlineGame(doorsLocked) }` and assert `decoded.state.game` deep-equals the game.
- New test `encode writes doorsLocked as the last vehicle field`: encode a state with `populatedOnlineGame()`, parse the text and assert the vehicle's own keys equal `['gear', 'ifcsCoupled', 'hydrogenFuel', 'quantumFuel', 'quantumTravel', 'doorsLocked']` (the appended-last contract in the encoded JSON; a small local record type or cast keeps the parsed JSON typed under `strict`).
- New test `decode rejects a missing or non-boolean doorsLocked value with the exact message`: for each of `undefined`, `0`, `1`, `'true'`, `'false'`, `[]`, `{}` decode a state whose game is `onlineGameWithVehicleField('doorsLocked', value)` and assert the error message is exactly `State message field "game.vehicle.doorsLocked" must be null or a boolean.` (`assert.throws(fn, { message: '...' })` or an `Error` predicate; one helper for the message keeps it readable). The `undefined` case is the missing key: `JSON.stringify` drops it, so the wire text has no `doorsLocked` key, the same idiom as the existing `gear`/`ifcsCoupled`/`operatorMode` `undefined` cases.

#### `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.test.ts`

- `vehicleWith` (lines 35-44): append `doorsLocked: null,` to the default literal, so every existing `vehicleWith(...)` expectation also pins `doorsLocked: null` where no doors are mapped.
- `maps a complete frame with actor and vehicle` (lines 67-93): add `doors: { open_state: 'DOOR_OPEN_STATE_CLOSED', lock_state: 'DOOR_LOCK_STATE_LOCKED' }` to the frame's `vehicle.state` (beside `flight` and `quantum_travel`) and `doorsLocked: true,` as the last property of the expected vehicle literal.
- New tests (add a local helper `function mapDoors(doors: unknown): OnlineGameState { return mapVehicle({ state: { doors } }); }` if it keeps the table rows short):
  - `maps a locked and an unlocked doors lock state`: `DOOR_LOCK_STATE_LOCKED` -> `vehicleWith({ doorsLocked: true })`, `DOOR_LOCK_STATE_UNLOCKED` -> `vehicleWith({ doorsLocked: false })`, given as `{ state: { doors: { lock_state: name } } }`.
  - `maps unspecified, unknown and non-string doors lock states to null`: `'DOOR_LOCK_STATE_UNSPECIFIED'`, `'DOOR_LOCK_STATE_OPEN'`, `'LOCKED'`, `'locked'`, `0`, `1`, `2`, `null`, `true`, `{}` -> `vehicleWith({})`.
  - `maps a present doors message without lock_state to null`: `doors: {}` and `doors: { open_state: 'DOOR_OPEN_STATE_CLOSED' }` -> `vehicleWith({})` (`open_state` is not read).
  - `maps an absent or non-record doors message to null`: `mapVehicle({})`, `mapVehicle({ state: {} })`, `mapVehicle({ state: 'state' })`, `mapVehicle({ state: { doors: null } })`, `mapVehicle({ state: { doors: 'doors' } })`, `mapVehicle({ state: { doors: [] } })`, `mapVehicle({ state: { doors: 7 } })` -> `vehicleWith({})`.
  - `maps the doors lock state from a state without flight`: `mapVehicle({ state: { doors: { lock_state: 'DOOR_LOCK_STATE_LOCKED' } } })` -> `vehicleWith({ doorsLocked: true })` (all flight-derived fields stay `null`), and the same with `DOOR_LOCK_STATE_UNLOCKED` -> `vehicleWith({ doorsLocked: false })`.

#### `src/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.test.ts`

- `EXPECTED_SCRIPT` (lines 55-158): append `doorsLocked: null,` to each of its 10 vehicle literals (steps 1-9 and step 11); steps 10 and 12 pass `null` as the vehicle and stay untouched.
- `the script covers every operator mode, gear state, coupling value, fuel warning and quantum phase` (lines 223-259): add the doors lock assertion to the field coverage, `assert.deepEqual(new Set(vehicles.map((vehicle) => vehicle.doorsLocked)), new Set([null]));` (the demo reports no door data in every vehicle step). Keep the title: the test asserts a single `null` value, not a set of door states.

#### `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.ts`

- The expected `onlineGameState(...)` vehicle at lines 278-288 gains `doorsLocked: null,` as the last property (the fake server's frame carries no `doors`, so the mapped field is `null`). The `FakeTelemetryFrame` type and the frame literals stay unchanged; no new frame is added in this task.

#### `src/Application/Deck/Collector/TelemetryCollector.test.ts`

- `ONLINE_STATE` (lines 90-99): append `doorsLocked: null,` as the last property of the vehicle literal.

#### `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts`

- The inline vehicle literal at line 277 gains `doorsLocked: null` as the last property: `{ gear: 'deployed', ifcsCoupled: true, hydrogenFuel: 0.5, quantumFuel: null, quantumTravel: null, doorsLocked: null }`.

## Constraints

- Only the files listed under "Files to create / change" may be touched. No view, plugin, registry, command, CSS, layout, server, router, config, README, `package.json`/lockfile or tsconfig change; Tasks 58 and 59 own the buttons, commands, registry, CSS, picker pins, servers and functional specs.
- `proto/` is read-only: no proto file, no loader option, no re-vendoring.
- No comment in any source or test file (no `//`, no `/* */`); no new dependency; no new export or import.
- The decoder stays strict: a state message without the `doorsLocked` key is rejected. Do not default it to `null` or `false`.
- `null` means "not reported" and is never mapped to `false`; `false` means reported unlocked. The mapper must not read `doors.open_state`, and no `doors` object is added to `VehicleGameState`.
- Exact order: the field is appended last in the `VehicleGameState` interface, in every vehicle literal, in the frozen copy and in the encoded JSON; existing fields and values are otherwise untouched.
- The demo script's data and cycle behaviour are unchanged; only the ten `doorsLocked: null` properties are added.
- No `test.skip`, `describe.skip`, `.only` or weakened assertion; existing test titles stay unless they name the field list (none of the edited titles does).
- No functional spec file is edited; `test/functional/support/stateSnapshots.ts` is the only functional file.

## Verification

- `npm run typecheck` -> exit 0. It runs the Core import gate, `tsc -p tsconfig.json --noEmit` (the sweep that reports any `VehicleGameState` literal still missing `doorsLocked`), `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.view-tests.json --noEmit` and `tsconfig.functional.json` (this compiles `playwright.config.ts` and `test/functional/**/*.ts`, so it is the check that every functional snapshot call still compiles with the new options field and the new vehicle key).
- `npm test` -> exit 0, 0 failed, 0 skipped. Record the measured before total (run `npm test` on the clean tree first; do not hard-code the old 438 figure) and the measured after total (the added tests raise it; the exact count depends on the final test split).
- Targeted run on the built test files after `npm test` (it compiles `build/`):
  `node --test build/Core/Deck/GameState.test.js build/Core/Deck/DeckState.test.js build/Core/Deck/DeckStateStore.test.js build/Application/Deck/StateMessageCodec/StateMessageCodec.test.js build/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.test.js build/Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.test.js build/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.js build/Application/Deck/Collector/TelemetryCollector.test.js build/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.js`
  -> all pass, 0 skipped.
- `npm run build` -> exit 0. `dist/site/deck.css` must still be 14828 B (no CSS change). The JS bundles that carry `StateMessageCodec` grow slightly (tens of bytes) because the field and its parser reach them: `dist/site/deck.js` (entry `src/CompositionRoot/BrowserMain.ts`; Task 54/56 record 30453 B) and, after `npm run build:harness`, `build/harness/deck-view-harness.js` (recorded 32849 B) and `build/harness/live-state-harness.js` (no recorded baseline; record its size), because both fixture entries import `StateMessageCodec`. Record the measured sizes and confirm the growth is small; a large jump, a CSS delta or any `unlock-all-ports` / `landing-request` / `docking-request` / `requestAndPort` string in the artifacts means a file outside this task was changed.
- Recommended smoke check (not part of the task scope, ~10 s): `npx playwright test deck-view-harness.spec.ts` -> pass, 0 skipped (the harness page decodes the new snapshot field through the strict browser codec, so a builder regression surfaces here).
- Mutation checks, each applied alone, the targeted `node --test` run repeated, then reverted:
  1. Drop `a.doorsLocked === b.doorsLocked` from `sameVehicleGameState` -> the new `DeckStateStore` lock-change test fails (revision stays 1, no notification).
  2. Drop `doorsLocked: vehicle.doorsLocked` from `freezeVehicleGameState` -> the new `DeckStateStore` test fails (`vehicle?.doorsLocked` is `undefined`, not `true`) and the existing freeze test's `deepEqual(storedGame, onlineGame())` fails on the missing key.
  3. Swap the two booleans in `doorLockStates` (`UNLOCKED` -> `true`, `LOCKED` -> `false`) -> the mapper's locked/unlocked test and the complete-frame test fail.
  4. Return `false` instead of `null` when `doors` is absent or not a record -> the mapper's absent/non-record test and the existing `vehicleWith(...)` expectations fail.
  5. Omit `doorsLocked` from `encodeVehicleGameState` -> the codec round-trip tests fail (decode of the produced text throws the strict parse error).
  6. Accept `undefined` in `parseDoorsLocked` -> the codec rejection test fails (the missing-key case no longer throws).
  7. Remove one `doorsLocked` property from a `DEMO_STEPS` vehicle literal -> `npm run typecheck` fails on the `DEMO_STEPS: readonly OnlineGameState[]` element type.
  8. Remove the key from the `onlineStateSnapshot` vehicle literal -> `npm run typecheck` fails in `tsconfig.functional.json` on the missing `VehicleGameState` property.
- Style checks on the diff: no comment token added in any changed file (`rg -n "//|/\*" <changed files>` shows only existing hits, none added); `rg -n "test\.skip|describe\.skip|\.only|fixme" src` unchanged; `rg -n "doorsLocked" src test/functional/support/stateSnapshots.ts` lists every producer (state type, equality, freeze copy, encoder, parser, mapper, ten demo literals, snapshot builder) and every test fixture.
