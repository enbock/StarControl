# Live state on the deck — Architecture

### Scope and foundation

Story 2 connects the Node server to the game's gRPC Telemetry service, folds each received frame into the mirrored `DeckState`, streams the complete state to every connected deck page on change, and makes the browser re-establish the `/state` stream on its own after a drop. It adds no button type, renders no value in the deck (no button plugin exists yet) and does not draw the offline state (Story 3). Delivered:

- the telemetry pipeline: game gRPC stream -> `TelemetryClient` (Core port) -> `TelemetryCollector` (Application) -> `DeckStateStore.changeGame` -> `StateStreamHandler` -> `/state` -> `BrowserStateConnection` -> `StateStreamLink` -> `DeckStateMirror`;
- the game section of the mirrored state, including the connection flag Story 3 will render;
- server-side game connection configuration (ENV only) and a demo telemetry source;
- hardening of the `/state` endpoint, because the stream now carries telemetry values;
- browser reconnect with backoff and a single-use connection lifecycle;
- a hardened Core purity gate and the corrected Toolchain wording of the Story 1 design.

The view stays untouched in Story 2: nothing subscribes to the mirror yet, because no button type exists. Story 3 wires `mirror.subscribe` to `DeckPageView.showState` and renders the offline presentation (with an empty registry); the first concrete button arrives in Story 5.

### Mirrored state: `game` in `DeckState`

```typescript
type GameState = OfflineGameState | OnlineGameState;
interface OfflineGameState { readonly connection: 'offline'; }
interface OnlineGameState {
  readonly connection: 'online';
  readonly actor: ActorGameState | null;
  readonly vehicle: VehicleGameState | null;
}
interface ActorGameState { readonly operatorMode: OperatorMode | null; }
type OperatorMode =
  | 'flight' | 'combat' | 'turret' | 'missile' | 'scanning' | 'mining'
  | 'quantum-navigation' | 'refuel' | 'salvage';
interface VehicleGameState {
  readonly gear: GearDeployment | null;            // 'retracted' | 'deploying' | 'deployed' | 'retracting'
  readonly ifcsCoupled: boolean | null;
  readonly hydrogenFuel: number | null;            // 0..1
  readonly quantumFuel: number | null;             // 0..1, null when the vehicle has none
  readonly quantumTravel: QuantumTravelState | null;
  readonly doorsLocked: boolean | null;          // true = doors lock state locked, false = unlocked, null = not reported (Story 10)
}
interface QuantumTravelState {
  readonly phase: QuantumTravelPhase | null;       // 'off' | 'idle' | 'aligning' | 'traveling' | 'cooldown'
  readonly etaSeconds: number | null;
  readonly remainingDistanceM: number | null;
}
```

- `DeckState` becomes `{ revision, slots, game }`; `createEmptyDeckState()` carries `offlineGameState()` (frozen singleton, revision 0). Wire shape: `{ "type": "state", "state": { "revision", "slots", "game" } }`.
- `offline` is a branch without data, so an offline state can never carry stale values; the codec rejects an offline payload that still has `actor` or `vehicle` keys (`Object.hasOwn`). When the game connection closes, the collector sets `offlineGameState()` (no STALE value survives a disconnect).
- `online` with `{ actor: null, vehicle: null }` is a live game session without actor or vehicle frames (for example main menu) and stays distinct from `offline`.
- The six telemetry reads of Stories 5-9 are all mapped now, so those stories only add view plugins: `vehicle.state.flight.state.gear`, `vehicle.state.flight.settings.ifcs_coupled.active`, `vehicle.state.flight.instruments.hydrogen_fuel`, `vehicle.state.flight.instruments.quantum_fuel`, `vehicle.state.quantum_travel.*`, `actor.state.operator_mode`. Change request 2026-12-30 (RequestAndPortButtons, Story 10): a seventh read, `vehicle.state.doors.lock_state`, is mapped to `VehicleGameState.doorsLocked: boolean | null` (`true` locked, `false` unlocked, `null` when the vehicle, `doors` or `lock_state` is absent, `DOOR_LOCK_STATE_UNSPECIFIED`, unknown or non-string); it is compared in `sameVehicleGameState`, copied by `freezeVehicleGameState` and encoded/strictly parsed by `StateMessageCodec` like the other fields - see [RequestAndPortButtons.architecture.md](../RequestAndPortButtons/RequestAndPortButtons.architecture.md).
- `DeckStateStore.changeGame(game)`: validates the branch shape, freezes a copy of `game` and its nested objects, and - when `sameGameState(current, game)` - does nothing (no revision bump, no notification); otherwise stores `revision + 1` and notifies. `changeSlots` is unchanged. Every changed frame is streamed; no throttling (a travel frame is a few hundred bytes; revisit only if measured).
- `StateMessageCodec` encodes and strictly validates `game`: union values, finite numbers or `null`, booleans or `null`, and no data keys on `offline`.

### Server: telemetry pipeline

| Component | Layer | Responsibility |
| --- | --- | --- |
| `Core/Deck/GameState.ts` | Core | `GameState` union, `OfflineGameState`, `OnlineGameState`, `offlineGameState()`, `onlineGameState(actor, vehicle)`, `sameGameState(a, b)` (exhaustive, `===` on numbers). |
| `Core/Deck/ActorGameState.ts`, `Core/Deck/VehicleGameState.ts` | Core | `OperatorMode`, `GearDeployment`, `QuantumTravelPhase`, `QuantumTravelState`, `ActorGameState`, `VehicleGameState`. |
| `Core/Telemetry/TelemetryClient.ts` | Core | Port: `TelemetryClient { connect(listener): TelemetrySession }`, `TelemetryListener { onGameState(state: OnlineGameState): void; onClosed(reason: TelemetryCloseReason): void }`, `TelemetrySession { close(): void }`, `TelemetryCloseReason = 'unauthorized' | 'unavailable' | 'rate-limited' | 'ended' | 'error'`. `onGameState` fires once per received frame with the online branch; `onClosed` fires once per session; after `session.close()` the listener is never called again. Session ownership: the consumer closes every session it drops - after a terminal `onClosed` as well as for a superseded or stopped attempt; `session.close()` is what releases the underlying gRPC client and channel, and a failing `close()` is ignored. |
| `Core/Time/Scheduler.ts`, `Core/Time/ReconnectBackoff.ts` | Core | Port `Scheduler { schedule(delayMs, run): CancelScheduled }`; pure `ReconnectBackoff(initialDelayMs, maximumDelayMs)` with `delayFor(attempt)` = `min(maximum, initial * 2 ** attempt)`. |
| `Application/Deck/Collector/TelemetryCollector.ts` | Application | Connect/backoff loop (see below). |
| `Infrastructure/Telemetry/GrpcTelemetryClient/` | Infrastructure | `GrpcTelemetryClient` over `@grpc/grpc-js` and `@grpc/proto-loader`; vendored proto files. |
| `Infrastructure/Telemetry/TelemetryFrameMapper/` | Infrastructure | Pure `mapTelemetryFrame(frame): OnlineGameState`; the sibling directory next to `GrpcTelemetryClient/`. |
| `Infrastructure/Telemetry/DemoTelemetryClient/` | Infrastructure | The dummy `TelemetryClient`: deterministic scripted `OnlineGameState` steps (`STARCONTROL_DEMO=1`). |
| `Infrastructure/Time/SystemScheduler/` | Infrastructure | `Scheduler` over the global `setTimeout`/`clearTimeout`; works in Node and in the browser bundle. |
| `proto/sc/game/telemetry/v1/{api,types}.proto` | vendored | Telemetry schema from `cig-oss/starcitizen-sdk`, tag `sc-5.0.5` (game Alpha 5.0.0, schema `sc.game.telemetry.v1`); `proto/README.md` records repo, tag and license note. |
| `Infrastructure/Config/ServerConfig.ts` | Infrastructure | Extended with the telemetry configuration (see Configuration). |

**`GrpcTelemetryClient`.** Loads `sc/game/telemetry/v1/api.proto` from `STARCONTROL_TELEMETRY_PROTO_DIR` with `@grpc/proto-loader` options `{ keepCase: true, enums: String, longs: Number, defaults: false, oneofs: false, includeDirs: [protoDirectory] }` (the enum and long options are the constructors `String` and `Number`, not the string shorthand the loader docs abbreviate, and `includeDirs` lets protobufjs resolve the `types.proto` import from the absolute `api.proto` path); opens the game channel with `credentials.createInsecure()` to `host:port` (default `127.0.0.1:2942`); sends streaming `TelemetryStream` with metadata `authorization: Bearer <passphrase>`; maps every `data` frame through `TelemetryFrameMapper` to an `OnlineGameState`; maps the terminal status once to `onClosed`: gRPC 16 UNAUTHENTICATED -> `unauthorized`, 14 UNAVAILABLE -> `unavailable`, 8 RESOURCE_EXHAUSTED -> `rate-limited`, a normal stream end -> `ended`, anything else -> `error`. `session.close()` cancels the call, closes the gRPC client and silences the listener. The passphrase appears only in the metadata and in no log line or error text.

**`TelemetryFrameMapper` (pure, Infrastructure).** Maps a decoded frame to the deck `OnlineGameState` using proto3 presence semantics per field:

| Field | Proto definition | When absent / unknown | Mapped |
| --- | --- | --- | --- |
| `vehicle`, `actor` frames; `vehicle.state.flight`; `vehicle.state.quantum_travel`; `actor.state` | optional messages | absent | `null` |
| `vehicle.state.flight.state.gear` | `optional` enum `VehicleComponentDeploymentState` | absent, `..._UNSPECIFIED` or unknown value | `gear: null`; otherwise `retracted` / `deploying` / `deployed` / `retracting` |
| `vehicle.state.flight.settings.ifcs_coupled` | `Availability` message | message absent | `ifcsCoupled: null`; when present `active` absent = proto3 default `false` |
| `vehicle.state.flight.instruments.hydrogen_fuel` | non-optional float | instruments present, field absent on the wire = value `0` | `number` (0 is a valid level, not "no data") |
| `vehicle.state.flight.instruments.quantum_fuel` | `optional` float | absent | `quantumFuel: null` (vehicle without quantum fuel capacity) |
| `vehicle.state.quantum_travel.state` | non-optional enum `QuantumTravelState` | absent = `UNSPECIFIED`; `UNSPECIFIED` or unknown | `phase: null`; otherwise `off` / `idle` / `aligning` / `traveling` / `cooldown` |
| `vehicle.state.quantum_travel.eta_seconds`, `remaining_distance_m` | `optional` float / double | absent | `null`; non-finite number -> `null` |
| `actor.state.operator_mode` | `optional` enum `ActorOperatorMode` | absent, `INACTIVE`, `UNSPECIFIED` or unknown | `operatorMode: null`; the nine modes map to the kebab-case union values |
| `vehicle.state.doors.lock_state` | `optional` message `VehicleDoorState` (`DOOR_LOCK_STATE_UNSPECIFIED` 0 / `_UNLOCKED` 1 / `_LOCKED` 2; Story 10) | `doors` or `lock_state` absent, `UNSPECIFIED`, unknown or non-string | `doorsLocked: null`; otherwise `false` / `true` |

Non-string enum values (an unknown numeric enum the loader did not resolve) map to `null`; if `vehicle` is present without `flight`, the gear, coupled and fuel fields are `null`. Since Story 10 (`doors_locked`) `doorsLocked` is also mapped; if `state.doors` is present without `flight`, `doorsLocked` still maps while the flight fields stay `null`.

**`DemoTelemetryClient`.** Dummy implementation for development and page tests: a fixed script of 12 `OnlineGameState` steps (table in Task 12), emitted every 500 ms and repeating modulo 12 - a cycle of 6 s, so a page attached at any time sees a value change within 1 s; step 0 is emitted synchronously inside `connect()` (a deliberate test of the collector's re-entrancy guard). The script covers every operator mode, all gear states, coupled/decoupled, low and critical fuel levels and the quantum drive phases `off` -> `idle` -> `aligning` -> `traveling` (eta and remaining distance counting down) -> `cooldown`, plus one step on foot (no vehicle) and one step without actor and vehicle. The session cancels its timer on `close()` and never calls `onClosed` itself. Since Story 10 every vehicle step also carries `doorsLocked: null` (the demo reports no door data, like the real telemetry where `doors` was never observed populated); the scripted data is otherwise unchanged.

**`TelemetryCollector`** (wired in `ServerMain`, started after the web server listens):

- `start()`: marks running and begins the first attempt; `stop()`: stops the loop, cancels a pending retry, closes the current session.
- Each attempt gets a generation id created **before** `client.connect(...)` is called, so a frame emitted synchronously inside `connect()` is handled and late callbacks of a superseded session are ignored; when `connect()` returns for an attempt that was already superseded or stopped, the returned session is closed at once.
- `onGameState(state)`: resets the backoff attempt counter (proof of health), calls `store.changeGame(state)` and reports the transition `online` once.
- `onClosed(reason)`: calls `store.changeGame(offlineGameState())`, reports the transition `offline` + reason once (a reason that repeats on later retries is not reported again), closes the ended session through the same `session.close()` path as superseded and stopped attempts (one place owns every session the collector drops, and a failing `close()` is ignored; `GrpcTelemetrySession.close()` is what releases the gRPC client and channel before the next attempt dials - Task 12 review fix), then schedules the next attempt with `scheduler.schedule(backoff.delayFor(attempt++), connect)`.
- Status transitions go to an `onStatusChange` callback supplied by `ServerMain`, which prints `StarControl telemetry: online` or `StarControl telemetry: offline (<reason>)` - transition-only logging, so a sleeping game or a wrong passphrase does not flood stdout.
- Backoff: telemetry `ReconnectBackoff(500, 5000)`; browser `ReconnectBackoff(250, 2000)`.

**Configuration (ENV only, README table extended).**

| Variable | Default | Meaning |
| --- | --- | --- |
| `STARCONTROL_DEMO` | unset | `1` selects the demo telemetry source; unset/empty selects the game connection; any other value fails fast. |
| `STARCONTROL_GAME_HOST` | `127.0.0.1` | Game telemetry host. |
| `STARCONTROL_GAME_PORT` | `2942` | Game telemetry port (1..65535, same validation as `STARCONTROL_PORT`). |
| `STARCONTROL_GAME_PASSPHRASE` | - | Telemetry passphrase from the game; required unless `STARCONTROL_DEMO=1`; never echoed in errors or logs. |
| `STARCONTROL_TELEMETRY_PROTO_DIR` | `proto` | Directory with the vendored telemetry proto files, resolved against the working directory. |

`ServerConfig.telemetry` is a union: `{ source: 'demo' }` or `{ source: 'game'; host; port; passphrase; protoDirectory }`.

**Graceful shutdown.** `SIGINT`/`SIGTERM`: stop the collector first (no new frames, timer cancelled, gRPC call closed), then `server.stop()`, which terminates WebSocket clients (already in `NodeWebServer.stop`) and closes the HTTP server.

### Browser: reconnect lifecycle

- `StateStreamConnection` (`Core/Web/StateStreamConnection.ts`) becomes a **single-use** connection: `onOpen(listener)`, `onMessage(listener: (text: string) => void)`, `onClose(listener)`, `connect()` (once; a second call throws), `close()`. `onClose` fires at most once, also when the connection attempt fails; after `close()` no listener is called again.
- `BrowserStateConnection` implements it over exactly one native `WebSocket` per instance; only string payloads reach the message listeners (binary frames are ignored, no error); `close()` marks itself quiet before closing, so the socket's own close event is not reported.
- `StateStreamLink` (`Application/Deck/Adapter/StateStreamLink.ts`): `{ createConnection: () => StateStreamConnection; backoff: ReconnectBackoff; scheduler: Scheduler }`, API `start()`, `stop()`, `onMessage(listener)`. Every attempt creates a fresh connection; `onOpen` resets the attempt counter; `onClose` on the current connection schedules the next attempt with `backoff.delayFor(attempt++)`; events of a superseded connection and all events after `stop()` are ignored. `stop()` cancels the pending retry and closes the current connection. A message listener that throws (a decode error) is not caught: the server is the only sender, so it is a bug and surfaces as a page error; the connection stays open.
- `DeckStateMirror` no longer owns a connection: constructor `(codec)`, `receive(text)`, `readState()`, `subscribe(listener)`. `receive` decodes, stores the new state and notifies subscribers with failure isolation (every listener runs; failures are rethrown together as one `AggregateError`, like `DeckStateStore`). A failing decode throws before the stored state or any subscriber is touched.
- `BrowserMain`: creates `StateMessageCodec`, `DeckStateMirror`, `StateStreamLink` (`createConnection: () => new BrowserStateConnection(stateStreamUrl(location))`, `ReconnectBackoff(250, 2000)`, `SystemScheduler`), wires `link.onMessage((text) => mirror.receive(text))` and calls `link.start()`. `tsconfig.browser.json` includes `src/Infrastructure/Time/**`. The mirror keeps its last snapshot across a drop; the server sends the current snapshot on open after the reconnect and the mirror replaces the state.
- Reconnect is not visible in the DOM; Story 2 shows no connection state of the browser link. The offline presentation (game connection) is Story 3.

### `/state` hardening (the stream carries telemetry now)

- `WebSocketServer({ noServer: true, maxPayload: 1024 })`: browsers send nothing on this socket; an oversized or malformed inbound frame makes `ws` close that connection and `NodeStateSocket` keeps its error listener. `NodeStateSocket.send` on a non-OPEN socket stays a no-op and gets its missing test.
- Client cap: `NodeWebServerOptions.maxStateClients` (default 8). An upgrade beyond the cap is answered with a raw `HTTP/1.1 503 Service Unavailable`, `Connection: close`, `Content-Length: 0` status line (`socket.end(...)`) and the socket is closed.
- Origin guard (cross-site WebSocket hijacking): when the `Origin` header is present it must be a single string that parses as an `http:` URL whose `url.origin` equals the header value exactly (no credentials, path, query or hash; `new URL` lower-cases scheme and host) and whose `host` equals the request `Host` header lower-cased (since Story 4 the origin must be `http:` - the server's plain HTTP scheme - so `https:` is rejected; see the Story 4 design; change request 2026-12-30 #4: the guard is scheme-aware since the optional HTTPS mode - the HTTPS server requires the matching `https:` origin and the page connects with `wss:`, see [HttpsServing](../../../PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md)); otherwise the upgrade is answered with a raw `HTTP/1.1 403 Forbidden`, `Connection: close`, `Content-Length: 0` status line and the socket closed. A missing `Origin` is accepted (non-browser clients: the Node integration tests and the `ws` test client). An array-valued or unparseable header is rejected.
- `StateStreamHandler.broadcast`: iterates a copy of the socket set; a `send` that throws removes that socket, closes it (Core `StateSocket` gains `close(): void`) and continues with the rest, so a half-dead socket neither blocks the broadcast nor keeps a cap slot.
- Plain `ws://` on the LAN stays in Story 2 (no TLS, no authentication on the deck in Story 2; change request 2026-12-30 #4: the optional HTTPS mode serves `wss://` on the same port when a certificate and key are configured, authentication stays absent, see [HttpsServing](../../../PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md)). Telemetry stays on the player's own devices and is never persisted; the README states it. Known limit of Origin=Host at the time: DNS rebinding to `127.0.0.1` was not caught; accepted for a read-only LAN stream and revisited with the Action endpoint - closed in Story 4 by the local-host admission rule (`Host` must be `localhost` or an IP literal; see the Story 4 design).

### Decisions and rejected alternatives

- **Game section in the mirrored `DeckState` with a connection flag now; offline presentation in Story 3.** Rejected: a second message kind for game state (two streams with an ordering problem), and an offline flag outside the snapshot (the page would need a second source of truth).
- **Discriminated union `GameState`** (Gemini): offline cannot carry data, `onGameState` hands the online branch over, `sameGameState` is exhaustive. Rejected: one interface with a connection string and nullable data plus a runtime rule.
- **All six telemetry reads mapped in Story 2.** Rejected: extending the protobuf mapping story by story (the expensive gRPC work would be reopened five times).
- **`changeGame` drops equal states in the store; no throttling.** Rejected: publishing identical frames (revision churn, needless broadcasts) and time-based coalescing (delays a change for no reason; 20 Hz of a few hundred bytes is nothing on a LAN).
- **Port yields mapped deck state; proto -> `GameState` mapping lives in Infrastructure** (`TelemetryFrameMapper`, pure, unit tested) with explicit proto3 presence rules. Rejected: a neutral telemetry frame type in Core (a second type system without gain) and mapping in Core (would drag gRPC/protobuf types into Core).
- **`TelemetryClient` is one session; `TelemetryCollector` owns the loop** (connect, offline on close, backoff, generation guard, transition-only status). Rejected: reconnect inside the gRPC client (policy mixed with I/O, not unit-testable without gRPC).
- **Browser reconnect in `StateStreamLink` over a single-use connection; mirror without connection.** Rejected: a reusable connection object (Story 1 Task 7 review found `connect()` overwriting the socket), reconnect inside `BrowserStateConnection` (transport doing policy) or inside `DeckStateMirror` (state holder doing lifecycle).
- **`Scheduler` port + `ReconnectBackoff` shared by server and browser**, tests inject a manual scheduler. Rejected: `node:test` timer mocking (browser code could not use it), hidden `setTimeout` globals in Application.
- **ENV-only configuration in Story 2**, passphrase required unless demo. Rejected: a config file now (second source of truth to merge), an optional passphrase (silent permanent offline).
- **`@grpc/grpc-js` + `@grpc/proto-loader` with vendored proto files** pinned to SDK tag `sc-5.0.5`. Rejected: a generated static TypeScript client (another codegen step), loading protos from the network at runtime.
- **Demo telemetry as the dummy `TelemetryClient`** (`STARCONTROL_DEMO=1`, 12 steps x 500 ms, first step synchronously in `connect()`). Rejected: a fake gRPC server for demo mode.
- **Hardening scope** (Origin=Host when present, `maxPayload` 1024, client cap 8, per-socket broadcast isolation) without TLS. Rejected: TLS with self-signed certificates (phone trust flow) and an auth token in the page (decided with Story 4).
- **Core purity gate hardened by a script** (`scripts/CheckCoreImports.mjs` in `npm run typecheck`): it rejects any non-relative module specifier (`import`, `import type`, `export ... from`, dynamic `import(...)`) and any relative import that resolves outside `src/Core`. TypeScript 7.1.2 removed `baseUrl` and a `paths` mapping does not block bare specifiers (probed). Rejected: relying on review only.
- **Test strategy for AC2**: Node integration (fake gRPC server -> collector -> store -> WebSocket client, under 1 s) + Playwright on the real page and demo source (snapshots with changed `game` values under 1 s; reconnect) + a test-only harness page (the production browser classes in a real browser: a DOM value shows and changes under 1 s, survives a forced drop, and a `BrowserStateConnection.close()` probe proves the quiet close path the production page never reaches). The real-button DOM check lands in Story 5. The harness lives in `test/functional/fixtures/`, is bundled by the named webpack config `harness` into `build/harness/` (never `dist/site/`), is type-checked by `tsconfig.browser.json` (added to its `include`) and is served on the 8429 origin with `page.route`, so `/state` stays same-origin; being a test-only page it may expose a test-only `window.liveStateHarness` hook for the quiet-close probe. Chromium 161's Local Network Access check treats a `route.fulfill` document as public address space and blocks its loopback WebSocket (`net::ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`; the server's Origin guard is never reached), so the harness spec launches its browser with `--disable-features=LocalNetworkAccessChecksWebSockets` through a file-level `test.use({ launchOptions })`; `playwright.config.ts` and every other spec keep the default browser and the real `/state` handshake still passes the Origin guard. Rejected: a test hook or debug element in the production bundle; asserting WebSocket frames only (that would leave mirror decoding and the DOM update unverified); the flag in `playwright.config.ts` (relaxes the check for all tests); `routeWebSocket` `connectToServer` for the harness page (still blocked and bypasses the Origin guard); `page.goto` on the real deck page plus `setContent` (the real `deck.js` opens a competing `/state` socket; kept as the fallback should Chromium rename the flag, with `**/deck.js` stubbed to an empty 200).
- **Task 16 amendment (2026-12-29, Gemini release).** Two points settled after the Task 15 review: (1) the harness spec carries the narrow Chromium launch flag for the reason above (Gemini recommended the narrower `LocalNetworkAccessChecksWebSockets` over the broader `LocalNetworkAccessChecks` that was probed first; taken in; Gemini's flag-free `goto('/')` + stubbed `deck.js` + `setContent` route is kept only as the documented fallback because it was not probed); (2) the `BrowserStateConnection.close()` coverage is a direct probe of the class in the harness rather than a link-level `StateStreamLink.stop()` test - `stop()` is already unit tested and a link-level test would stay green without the `quiet` flag, because the link's `running` and connection-identity guards swallow a reported close (Gemini confirmed; taken in).
- **Playwright**: the global `deckStream` fixture only records sockets and frames; count and first-frame assertions move into the specs. Two `webServer` entries: 8429 with `STARCONTROL_DEMO=1`, 8430 without demo (passphrase set, game port 1) so the offline state is testable from Story 2 on.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) and released ("Yes - build it this way", no Blocker/Major). Taken in: discriminated-union `GameState`; generation guard so a frame emitted synchronously in `connect()` is handled; backoff attempt reset on proof of health; transition-only logging; proto3 presence rules (present parent -> defaults, absent parent -> `null`) with side-by-side mapper tests; `Object.hasOwn` for the offline check; Origin header parsing details and raw 403/503 status lines; socket cleanup on a throwing send and client-cap counting; upstream socket cleanup in the router-based reconnect test; graceful shutdown; `CheckCoreImports` covering every specifier form; harness typed by `tsconfig.browser.json`; mirror `receive` throwing without touching state or subscribers. Open (Nit): the DNS-rebinding limit of Origin=Host; the real-button DOM check of AC2 in Story 5.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker. `@grpc/grpc-js` (1.14.x), `@grpc/proto-loader` (0.8.x) and the SDK proto files (`cig-oss/starcitizen-sdk`, tag `sc-5.0.5`) are available; the fields and enums used here were read from that tag (`VehicleComponentDeploymentState`, `Availability ifcs_coupled`, `VehicleFlightInstruments`, `VehicleQuantumTravel`, `QuantumTravelState`, `ActorOperatorMode`).
- Caveat: no real game is available to the tests. The gRPC path is verified against an in-process fake `GameTelemetryService` built from the vendored proto, and Playwright runs against the demo source; the real-game check (Game Telemetry enabled in the game's Comms options, passphrase entered, state visible in the browser) stays a manual step recorded in the task notes.
- Caveat: AC2 ("a button shows the new value within 1 second") cannot be closed in full in Story 2 - no button type exists. The pipeline is proven up to a DOM value in the test-only harness; Story 5 must add the real-button acceptance check.
- Caveat: AC4 (offline state shown on the deck) is Story 3; Story 2 puts `connection: 'offline'` into the mirrored state and proves the server reports it while the game connection is down.
- Risk: the game closes the stream with `UNAUTHENTICATED` when the player changes the passphrase. The collector treats it as any other close (offline, retry with the configured passphrase); the player restarts the server with the new passphrase. Documented in the README.
- Risk: a wrong passphrase retries every 5 s at the backoff cap; the README explains the logged reason `offline (unauthorized)`.
