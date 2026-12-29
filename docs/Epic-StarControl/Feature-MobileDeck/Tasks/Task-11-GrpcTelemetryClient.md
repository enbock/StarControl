# Task 11 — gRPC telemetry client and vendored protos

## Dependencies

Task 10

## Size

L

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented as specified, with two small deviations below. No design changes.

- `proto/sc/game/telemetry/v1/api.proto` and `types.proto`: verbatim downloads from `cig-oss/starcitizen-sdk` tag `sc-5.0.5` (`crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/`), layout kept so the `sc/game/telemetry/v1/types.proto` import resolves. SHA-256: `api.proto` `85C348CC15324809D43E403554FAF7EF18E73F792A7D3105B565582A6A8B1544`, `types.proto` `52D0AA4ED484207633DCA653A7A72A3FBC09CEAC88E0CEC52B2A4676F3C22ECA`. `proto/README.md` records repository, tag, game version Star Citizen Alpha 5.0.0, schema `sc.game.telemetry.v1`, unmodified copy, the developer-terms note for a non-commercial player tool and the update procedure (new tag, diff both files, adjust `TelemetryFrameMapper`, run tests).
- `package.json` + `package-lock.json`: runtime dependencies `@grpc/grpc-js@^1.14.7`, `@grpc/proto-loader@^0.8.1` (resolved 1.14.7 / 0.8.1, transitive `protobufjs@7.6.6`); `npm audit` 0 vulnerabilities; npm printed an allow-scripts notice for `protobufjs`'s postinstall (a version-scheme warning script only, proto loading works without it).
- `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` (new): default export `GrpcTelemetryClient implements TelemetryClient`, options `GrpcTelemetryClientOptions { host, port, passphrase, protoDirectory }`. `connect(listener)` creates the gRPC client for `${host}:${port}` with `credentials.createInsecure()`, sends `telemetryStream({}, metadata)` with metadata `authorization: Bearer ${passphrase}`, maps every `data` frame through `mapTelemetryFrame` to `listener.onGameState`, and reports the terminal status once: UNAUTHENTICATED -> `unauthorized`, UNAVAILABLE -> `unavailable`, RESOURCE_EXHAUSTED -> `rate-limited`, `end` -> `ended`, any other error -> `error`. The module-private `GrpcTelemetrySession` guards both callbacks with `closed`/`closedReported`; `close()` marks closed, cancels the call and closes the client; the client never retries. The passphrase is only placed in the metadata; the client logs nothing and puts no passphrase in any error text.
  - Loading and fail-fast: `loadSync(path.join(protoRoot, 'sc/game/telemetry/v1/api.proto'), { keepCase: true, enums: String, longs: Number, defaults: false, oneofs: false, includeDirs: [protoRoot] })` then `loadPackageDefinition` and a guarded walk `sc -> game -> telemetry -> v1 -> GameTelemetryService`; the service must be a client constructor with a `.service` object. A load error or a missing service throws at construction with a message naming the proto directory (the load error is attached as `cause`).
  - Typing without casts: the stream call is typed through the module-private `TelemetryStreamClient extends Client` (`telemetryStream(request, metadata): ClientReadableStream<RawTelemetryFrame>`) reached by the type predicate `isTelemetryStreamClient`; the status code of an error is read through `'code' in error` + `typeof`. Because `RawTelemetryFrame` now carries only `actor?: unknown` / `vehicle?: unknown` (Task 10 review Minor 1), frames flow from the stream into the mapper without an `as` cast.
  - Deviation 1 (loader options): `includeDirs: [protoRoot]` added and the entry file resolved with `path.resolve`. Without an include root, protobufjs resolves the `sc/game/telemetry/v1/types.proto` import relative to `api.proto`'s own directory (`.../v1/sc/game/telemetry/v1/types.proto`) and `loadSync` fails with ENOENT (probed on Node 24.15.0); the absolute entry path also avoids protobufjs's "not found in any of the include paths" warning. The options are passed as constructors (`enums: String`, `longs: Number`) per the `@grpc/proto-loader` `Options` type (`toObject` compares against `String`/`Number`); the task text's quoted `'String'`/`'Number'` is the README shorthand.
  - Deviation 2 (tests): an 8th test covers the construction fail-fast (a missing proto directory, and a proto directory whose `api.proto` defines no `GameTelemetryService`), both asserting that the error message names the directory; the 7 specified tests are unchanged in scope.
- `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.ts` (new, 8 tests): each test starts its own in-process `@grpc/grpc-js` `Server` from the same vendored proto (service definition via `loadPackageDefinition(...).service`), registers `{ telemetryStream }`, binds `127.0.0.1:0` with `ServerCredentials.createInsecure()` (no `server.start()` needed on 1.14.7), reads the bound port and calls `server.forceShutdown()` in `t.after`; every session is closed in `t.after`, registered before the server stop hook because `node:test` runs `after` hooks FIFO (so the client session closes first and only then the fake server shuts down).
  1. Frame mapped and delivered: asserts `call.metadata.get('authorization')` equals `['Bearer <passphrase>']` and the single online state has gear `deployed`, `ifcsCoupled: true`, `hydrogenFuel: 0.5`, `quantumFuel: null`, `quantumTravel: { phase: 'traveling', etaSeconds: 30, remainingDistanceM: 1000 }`, operator mode `flight`. Enum pin: the fake writes the enum names as strings (`VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED`, `QUANTUM_TRAVEL_STATE_TRAVELING`, `ACTOR_OPERATOR_MODE_FLIGHT`), which are serialized and re-decoded through the same loader options on the wire, so the mapped values prove `enums: String` yields the bare names the mapper expects.
  2. Wrong passphrase (handler emits `{ code: status.UNAUTHENTICATED }`): `onClosed('unauthorized')` once, no `onGameState`.
  3. Unreachable game (fake server stopped before connect): `onClosed('unavailable')` once (gRPC channel fail-fast, under 100 ms locally; test timeout 15 s).
  4. Stream end (`call.end()`): `onClosed('ended')` once.
  5. Other status (`status.INTERNAL`): `onClosed('error')` once.
  6. `close()` after the first frame: the fake writes a second frame and ends the stream; no further `onGameState`, no `onClosed`.
  7. Passphrase never reaches a callback argument (state or close reason) — checked over both callbacks with a distinctive passphrase.
  8. Construction fail-fast messages name the proto directory (missing directory; proto without the service).
  - Mutation check: removing the `closedReported` guard from the built session made 3 of the 8 tests fail (the status-error tests also receive the trailing `end`), confirming the "reported once" rule is covered.
  - Stability observation: with the fake server shut down before the client session closed (`forceShutdown` racing a live HTTP/2 connection), the Node v24.15.0 process occasionally died with native exit code `0xC0000409` (the known Node/nghttp2 stream-teardown race, nodejs/node#38964 class) under heavy parallel load. Closing the session before `forceShutdown` (the `t.after` order above) removed it in 25 consecutive `npm test` runs (200 server/client lifecycles); an 8-process stress loop of the client test file still produced one native exit in about 600 runs under artificial CPU saturation. Client logic is unaffected; noted as an environment risk for review.
- Task 10 review follow-ups resolved here in `TelemetryFrameMapper.ts` / `.test.ts`: nested `Raw*` interfaces removed and `RawTelemetryFrame` fields typed `unknown`, test helper no longer casts (Minor 1); `mapTelemetryFrame` guards the root record (non-object root -> `onlineGameState(null, null)`) with a new mapper test; the one-line `readRecord` alias replaced by `readRecordField(record, field)`. Nit 3 (merge duplicate `import type` lines) cannot be done for default + named imports: TypeScript rejects `import type X, { Y }` with TS1363 under `verbatimModuleSyntax`, so the separate lines stay.
- README not changed (Task 11 lists no README edit).

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, `@grpc/grpc-js` 1.14.7, `@grpc/proto-loader` 0.8.1):

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 166 tests, 166 pass, 0 fail, ~1.0 s (157 baseline + 8 `GrpcTelemetryClient` tests + 1 new root-guard mapper test); 25 consecutive runs green.
- `node --test build/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.js` -> 8/8 pass, repeated 3 times, ~0.8 s, no hanging handles.
- `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B; the gRPC packages are not in the browser bundle).
- `npm run test:functional` -> 36 passed (5.8 s).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted Task 11 change set against `main` (`e3a9436`): new `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.ts` and `GrpcTelemetryClient.test.ts`, new `proto/sc/game/telemetry/v1/api.proto`, `types.proto` and `proto/README.md`, `package.json` / `package-lock.json` (`@grpc/grpc-js@^1.14.7`, `@grpc/proto-loader@^0.8.1`), the Task 10 follow-up edits in `src/Infrastructure/Telemetry/TelemetryFrameMapper/TelemetryFrameMapper.ts` and `.test.ts`, the Task doc's Progress/Implementation Notes, the Feature doc Task 11 checkbox, and `.agent/MEMORY.md`.
- Verification (2026-12-29, Node v24.15.0, TypeScript 7.1.2, `@grpc/grpc-js` 1.14.7, `@grpc/proto-loader` 0.8.1, `protobufjs` 7.6.6):
  - Proto provenance: downloaded both files from `raw.githubusercontent.com/cig-oss/starcitizen-sdk/sc-5.0.5/crates/sc-telemetry-proto/proto/sc/game/telemetry/v1/` and compared bytes with the local copies: identical (3664 / 26760 bytes); SHA-256 `api.proto` `85C348CC…A6A8B1544`, `types.proto` `52D0AA4E…2A4676F3C22ECA`, matching the notes.
  - `npm run typecheck` -> exit 0 (Core import gate + five configs).
  - `npm test` -> exit 0; 166 tests, 166 pass, 0 fail (~1.0 s). 157 baseline + 8 client tests + 1 root-guard mapper test.
  - `node --test build/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.js` -> 8/8 pass (~0.9 s); repeated 10× sequential and 40 concurrent-process runs -> 0 failures, 0 native exits (no `0xC0000409` reproduced).
  - `npm run build` -> exit 0; `dist/site` deck.js 7187 B, `grpc`/`proto-loader` absent from the browser bundle.
  - `npm run test:functional` -> exit 0; 36 passed (5.9 s).
  - `npm audit` and `npm audit --omit=dev` -> 0 vulnerabilities; `npm ls` resolves 1.14.7 / 0.8.1 / 7.6.6.
  - `@grpc/proto-loader` 0.8.1 `Options` (`Protobuf.IConversionOptions`) types `enums`/`longs` as constructors, so the documented constructor deviation is real and required.

### Architecture
- Compliant. `GrpcTelemetryClient` lives in `Infrastructure/Telemetry/GrpcTelemetryClient/`, implements the `Core/Telemetry/TelemetryClient.ts` port and imports only the Core port, the Core deck state types and the sibling Infrastructure `TelemetryFrameMapper`; no Application or Infrastructure import leaks into Core (gate passes), no Core dependency points outwards, no Task-classes, no UseCase contract involved. Composition-root wiring is correctly deferred to Task 12. The module-private `GrpcTelemetrySession` is an implementation detail inside the same file; default export is present in every new source file; no comments in new code; status codes come from the `status` constants (no magic numbers); options are explicit constructor arguments; the proto files stay data outside `src/` and out of the browser bundle. The 8 client tests are colocated, start/stop their own fake server on `127.0.0.1:0`, and pass on repeated and concurrent runs (F.I.R.S.T.). No architecture finding.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `src/Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.test.ts` (after the `INTERNAL` test) | The `RESOURCE_EXHAUSTED` -> `'rate-limited'` mapping is the only one of the four status mappings without a test (`UNAUTHENTICATED`, `UNAVAILABLE`, `end` and `INTERNAL` are covered). It is a `Map` lookup, so the risk is small, but the task's status list names it explicitly and `api.proto` documents that wrong-passphrase bursts trigger it. | Add one test where the handler emits `{ code: status.RESOURCE_EXHAUSTED }` and assert `onClosed('rate-limited')` once and no `onGameState`. |
| 2 | Minor | Documentation | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (line 308) and this Task doc's implementation instructions (line 40) | Both still quote loader options `enums: 'String', longs: 'Number'`. The `@grpc/proto-loader` 0.8.1 `Options` type (`Protobuf.IConversionOptions`) requires the `String`/`Number` constructors; the literal quoted in the docs does not type-check. The implementation uses the constructors and documents why, and the Design table (line 302) places `TelemetryFrameMapper` under `GrpcTelemetryClient/` while it lives in `Infrastructure/Telemetry/TelemetryFrameMapper/`. | Technical architect: change the design wording to `enums: String, longs: Number` and fix the mapper path in the component table at the next Feature doc touch. Not blocking, the implementation is right. |
| 3 | Nit | Code quality | `GrpcTelemetryClient.ts:62-67` | If `client.telemetryStream({}, metadata)` throws synchronously, the gRPC client created on line 62 is not closed; the neighbouring `isTelemetryStreamClient` failure path does call `client.close()`. No throw path was observed with the current metadata value. | Wrap the call creation (or the whole `connect` body) so the client is closed on a synchronous throw, mirroring lines 63-66. |
| 4 | Nit | Tests | `GrpcTelemetryClient.test.ts:254-258` | The unreachable-game test reuses the ephemeral port of a fake server it just shut down; a concurrent process could in theory bind that port in between. 40 parallel process runs showed no failure. | Acceptable as is; if it ever flakes, take a port from a short-lived bound-then-closed `net.Server` helper or document the pattern. |
| 5 | Nit | Documentation | Task 11 Implementation Notes (Deviation 1) and `.agent/MEMORY.md` (Task 11 entry) | The notes say the entry file is "resolved with `path.resolve`"; actually `path.resolve` is applied to the proto root and the entry is `path.join(protoRoot, …)`. MEMORY.md says the mapper tests pass frames "without any `as` cast"; the new root-guard test deliberately casts `frame as RawTelemetryFrame` to feed non-object inputs (the Task doc's own wording "test helper no longer casts" is accurate). | Tighten the two sentences when the notes are next edited; no code change. |
| 6 | Nit | Tests | `GrpcTelemetryClient.ts:63-66` | The `isTelemetryStreamClient` guard in `connect()` (and its `client.close()`) has no test; the fail-fast test only covers a missing service. | Optional: cover a proto whose `GameTelemetryService` has no `TelemetryStream` rpc, or drop the guard if it is not needed. |

### Risks
- Environment-only teardown risk (recorded in the notes): `forceShutdown()` of the fake gRPC server under a live HTTP/2 connection can trigger Node's nghttp2 teardown race. The current `t.after` ordering (session closed before `server.stop()`) mitigated it in 51 client-test runs here (10 sequential + 40 concurrent processes + 1 suite run). Low likelihood in normal `npm test`; impact would be a rare native exit of the test process. Reduce further only if it reappears.
- The real game client was not exercised (expected, per the Feature feasibility caveat): the client is verified against an in-process fake built from the vendored protos. Unverified until the manual real-game check: real passphrase, real 20 Hz frame rate, game-side `UNAUTHENTICATED` on passphrase change.

### Recommended actions
1. Commit the task; the two Minor and four Nit findings are follow-ups.
2. Add the `RESOURCE_EXHAUSTED` -> `'rate-limited'` test (Finding 1) in the next telemetry touch (naturally Task 12's collector tests also exercise this reason).
3. Let the technical architect correct the `enums: 'String'`/`longs: 'Number'` shorthand and the mapper path in the Feature design (Finding 2).
4. Optional cleanups in Finding 3 and 5 when the file is next edited.
5. No Gemini consultation was needed: no architecture ambiguity and no unclear severity arose in this review.

### Open questions
- None blocking the verdict.
