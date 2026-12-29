# Task 11 — gRPC telemetry client and vendored protos

## Dependencies

Task 10

## Size

L

## Progress

- [ ] Not started

## Goal

Vendor the telemetry proto files and implement `GrpcTelemetryClient`: the Core `TelemetryClient` port over `@grpc/grpc-js` for the game's `GameTelemetryService.TelemetryStream`.

## Files to create / change

- `proto/sc/game/telemetry/v1/api.proto`, `proto/sc/game/telemetry/v1/types.proto` (verbatim copies), `proto/README.md`
- `package.json`: dependencies `@grpc/grpc-js` (`^1.14.7`), `@grpc/proto-loader` (`^0.8.1`)
- `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` (new)
- `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.ts` (new, Node integration against an in-process fake gRPC server)

## Implementation instructions

### Vendored protos

Download the two files unchanged from the SDK release tag `sc-5.0.5` and keep the directory layout (the import inside `api.proto` is `sc/game/telemetry/v1/types.proto`):

- `https://raw.githubusercontent.com/cig-oss/starcitizen-sdk/sc-5.0.5/crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/api.proto`
- `https://raw.githubusercontent.com/cig-oss/starcitizen-sdk/sc-5.0.5/crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/types.proto`

`proto/README.md` records: source repository `cig-oss/starcitizen-sdk`, tag `sc-5.0.5`, game version Star Citizen Alpha 5.0.0, schema `sc.game.telemetry.v1`, that the files are unmodified copies of the game source shipped in the SDK, that they are used under the Star Citizen developer terms for a non-commercial player tool, and how to update: take the new SDK tag, diff the two files, and adjust `TelemetryFrameMapper` if fields changed.

### GrpcTelemetryClient

- Implements `TelemetryClient`. Options: `{ host: string; port: number; passphrase: string; protoDirectory: string }`.
- Loading: `loadSync(path.join(protoDirectory, 'sc/game/telemetry/v1/api.proto'), { keepCase: true, enums: 'String', longs: 'Number', defaults: false, oneofs: false })` and `loadPackageDefinition(...)`; read `GameTelemetryService` (a client constructor with `.service`). A missing or broken proto file, or a missing service, throws at construction with a message naming the proto directory (fail fast).
- `connect(listener)`:
  - creates the gRPC client for target `${host}:${port}` with `credentials.createInsecure()`;
  - metadata: `authorization` = `` `Bearer ${passphrase}` `` (the `Bearer ` prefix is case-sensitive);
  - starts `telemetryStream({}, metadata)`; on `data` calls `listener.onGameState(mapTelemetryFrame(frame))`;
  - terminal status, reported once: `status.UNAUTHENTICATED` -> `'unauthorized'`, `status.UNAVAILABLE` -> `'unavailable'`, `status.RESOURCE_EXHAUSTED` -> `'rate-limited'`, a normal stream end (`end` event) -> `'ended'`, any other error -> `'error'`;
  - `onClosed` is called at most once; after the session was closed no listener is called;
  - the returned session's `close()` marks itself closed, cancels the call and closes the gRPC client.
- The passphrase is placed only in the metadata; never in a message, log or error text.
- The client never retries by itself (the collector owns that loop).

### Tests (`GrpcTelemetryClient.test.ts`)

Build a fake `GameTelemetryService` with a real in-process `@grpc/grpc-js` `Server`: load the same proto package definition to get the service definition, `server.addService(serviceDefinition, { telemetryStream(call) { ... } })`, bind `127.0.0.1:0` with `ServerCredentials.createInsecure()` and read the bound port; shut down in a `finally`/`after` hook with `server.forceShutdown()`. The fake writes plain frame objects (the same loader options on the fake side, enum values as strings).

Tests:

1. A frame is mapped and delivered: the handler asserts `call.metadata.get('authorization')` equals `['Bearer <passphrase>']`, writes a frame with `vehicle.state.flight.instruments.hydrogen_fuel`, gear `VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED`, `ifcs_coupled: { enabled: true, active: true }`, `quantum_travel: { state: 'QUANTUM_TRAVEL_STATE_TRAVELING', eta_seconds: 30, remaining_distance_m: 1000 }` and `actor.state.operator_mode: 'ACTOR_OPERATOR_MODE_FLIGHT'`; the listener receives exactly one online `GameState` with the expected values.
2. Wrong passphrase: the handler errors the call with `{ code: status.UNAUTHENTICATED }`; the listener receives `onClosed('unauthorized')` once and no `onGameState`.
3. Unreachable game: shut the fake server down (or use a port nobody listens on); the listener receives `onClosed('unavailable')` (allow a generous test timeout, the gRPC channel retries the initial connect briefly).
4. Stream end: the handler calls `call.end()`; `onClosed('ended')` once.
5. Other status (e.g. `status.INTERNAL`): `onClosed('error')`.
6. `close()`: after the first frame the test calls `session.close()`; the fake writes another frame and ends the stream; the listener receives nothing further.
7. No callback argument ever contains the passphrase string.

## Constraints

- Infrastructure only; the consumer (`TelemetryCollector`) comes in Task 12. Import `WebSocket`-free: do not use the `ws` package.
- Tests are F.I.R.S.T.: each test starts and stops its own fake server; no fixed ports.

## Verification

- `npm run typecheck` green (proto files are data, not compiled).
- `npm test` green with the seven client tests; the suite does not hang (fake servers shut down, clients closed).
