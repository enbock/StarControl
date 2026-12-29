# MobileDeck

## Overview
MobileDeck turns a phone in landscape orientation into a Stream Deck–style control deck for Star Citizen. The deck is a single page with 15 freely assignable button slots, shows live state from the game's Telemetry API, and sends the selected game actions back to the running game.

## User Story 1: Deck page and slot grid

As a Star Citizen pilot, I want to open the StarControl deck as a web page in the browser of my phone and see a single page with 15 button slots and a settings button, so that I can use my phone in landscape as a deck next to the game without installing an app.

#### Acceptance Criteria
- Given the StarControl server runs on the game PC, when I open the server address in the browser of my phone on the same network, then the deck page loads without installing an app.
- Given the deck page is loaded, then it is laid out for landscape orientation (Fairphone 6, 1224 × 2700 px) and the deck fills the screen without horizontal or vertical scrolling.
- Given the deck page is shown, then it contains exactly one page with a 5 × 3 grid of 15 equally sized button slots and a settings button (gear icon) at the bottom right.
- Given the grid is shown, then it shows no page indicator and no lock badges on the slots.
- Given a slot has no button assigned, then the slot appears as a dimmed empty placeholder; outside edit mode, tapping it does nothing.
- Given the deck page is shown, then every slot is either an assigned button or an empty placeholder.

## User Story 2: Live state on the deck

As a Star Citizen pilot, I want every assigned button to show the live state of the running game, so that the deck reflects my ship and character while I play.

#### Acceptance Criteria
- Given the server is connected to the game's Telemetry service, when the game reports a new frame, then the server updates its central state and streams the complete state to every connected deck page over the WebSocket.
- Given the streamed state changes a value that a button shows, when the new state arrives, then the button shows the new value within 1 second without reloading the page.
- Given the page is open and the connection to the server drops, then the page reconnects on its own and shows the current state again after reconnecting.
- Given the server has no connection to the game's Telemetry service, then the deck shows the offline state of User Story 3.
- Given a button shows a value, then the value comes only from the state the server received from the game; the button keeps no value of its own.

## User Story 3: Offline state

As a Star Citizen pilot, I want all buttons to become inactive and show an OFFLINE banner when the game is not connected, so that I do not read stale values and know why tapping does nothing.

#### Acceptance Criteria
- Given the server has no connection to the game's Telemetry service, when the state is shown on the deck, then every slot that holds a button shows the OFFLINE banner, is visibly inactive (dimmed) and shows no value.
- Given the deck is in the offline state, when I tap a button, then no action is sent to the game.
- Given a slot is an empty placeholder, then it shows no OFFLINE banner and stays a placeholder.
- Given the server is in the offline state, when I use the settings button and assign buttons, then slot assignment works as described in User Story 8.
- Given the server reconnects to the game's Telemetry service, then the OFFLINE banners clear and the buttons show live values again without reloading the page.
- Given the deck is not offline, then there is no STALE state and no death tint.

## User Story 4: Actions from a tap

As a Star Citizen pilot, I want my taps to send the matching game action directly to the game, so that I can control my ship without setting up key bindings.

#### Acceptance Criteria
- Given the deck shows live state and I tap a button that has an action, when edit mode is off, then the button sends its command word to the server's Action endpoint.
- Given the Action endpoint receives a command word, then the server maps the command word to the game action name and calls TriggerGameAction once for that tap.
- Given the game answers the action with a refusal such as unknown action, action not available in the current situation (for example on foot), action blocked by the game or rate limit, then the button shows a short warning sign.
- Given the game accepts the action, then the button does not change its own state; it shows only the state that telemetry reports afterwards.
- Given the deck is in edit mode or offline, when I tap a button, then no action is sent.
- Given I tap a button that is display only, then no action is sent.
- Given no button is tapped, then the server never triggers a game action on its own, on a timer or because of a telemetry change.

## User Story 5: Quantum Travel status

As a Star Citizen pilot, I want a Quantum Travel button that shows the ETA and the remaining distance while I am travelling, so that I can follow the jump at a glance.

#### Acceptance Criteria
- Given the button is assigned and telemetry reports `vehicle.quantum_travel.state` = TRAVELING, when `eta_seconds` and `remaining_distance_m` are set, then the button shows the ETA as minutes:seconds and the remaining distance in the game's distance units (for example `8.39 GM`).
- Given telemetry reports the quantum drive state OFF, IDLE, ALIGNING or COOLDOWN, then the button shows that state word.
- Given telemetry has no vehicle or no quantum drive, so the state is not reported, then the button shows `—`.
- Given the button is tapped, then no action is sent.
- Given the button is shown, then it carries the caption `QDRIVE`.

## User Story 6: Gear toggle

As a Star Citizen pilot, I want a Gear button that shows the landing gear state art and toggles the gear, so that I can deploy or retract my landing gear with one tap and see its state.

#### Acceptance Criteria
- Given the button is assigned and telemetry reports `vehicle.flight.state.gear`, then the button shows the state art of that gear state: retracted, deploying, deployed or retracting.
- Given the deck shows live state, when I tap the Gear button, then it sends the gear command word (User Story 4), the game deploys or retracts the gear, and the state art changes only when telemetry reports the new state.
- Given telemetry has no gear state (for example no vehicle or a vehicle without gear), then the button shows the placeholder `—` dimmed and stays tappable; a tap is sent and a refusal by the game is shown as in User Story 4.
- Given the button is shown, then it carries the caption `GEAR`.

## User Story 7: Decouple toggle

As a Star Citizen pilot, I want a Decouple button that shows whether flight is coupled or decoupled and toggles it, so that I can switch the flight mode with one tap.

#### Acceptance Criteria
- Given the button is assigned and telemetry reports `vehicle.flight.settings.ifcs_coupled`, then the button shows the coupled state when `active` is true and the decoupled state when `active` is false, and the two states are clearly distinguishable.
- Given the deck shows live state, when I tap the Decouple button, then it sends the decouple command word (User Story 4), the game toggles the mode, and the shown state changes only when telemetry reports it.
- Given telemetry has no coupled setting (for example no vehicle), then the button shows the placeholder `—` dimmed and stays tappable; a tap is sent and a refusal by the game is shown as in User Story 4.
- Given the button is shown, then it carries the caption `DECOUPLE`.

## User Story 8: Operator mode buttons

As a Star Citizen pilot, I want one button per seat operator mode with the game's icon, so that I can activate any mode with a tap and see which mode is active.

#### Acceptance Criteria
- Given the button set is shown for assignment, then it contains one button for each seat operator mode: Flight, Combat, Turret, Missile, Scanning, Mining, Quantum Navigation, Refuel and Salvage, each with the game's icon from the CIG icon assets and the mode name as caption.
- Given the deck shows live state and I am in a seat, when telemetry reports `actor.state.operator_mode`, then the button of that mode is shown as active and every other operator mode button is shown as not active.
- Given the deck shows live state, when I tap an operator mode button, then it sends the command word of that mode (User Story 4), and the active highlight changes only when telemetry reports the new mode.
- Given telemetry reports no operator mode (for example on foot or not in a seat), then no operator mode button is highlighted and the buttons stay tappable; a refusal by the game is shown as in User Story 4.

## User Story 9: H2 and QT fuel arcs

As a Star Citizen pilot, I want an H2 Fuel button and a QT Fuel button drawn as E-F arcs, so that I can see both fuel levels at a glance and notice when they run low.

#### Acceptance Criteria
- Given the H2 Fuel button is assigned and telemetry reports `vehicle.flight.instruments.hydrogen_fuel` (0.0 to 1.0), then the button shows the hydrogen fuel level as an E-F arc filled in proportion to the value and the percentage as a number.
- Given the QT Fuel button is assigned and telemetry reports `vehicle.flight.instruments.quantum_fuel`, then the button shows the quantum fuel level in the same E-F arc style and the percentage as a number.
- Given hydrogen fuel or quantum fuel is 25 % or less, then the arc uses the low colour (orange); given it is 10 % or less, then the arc uses the critical colour (red); above 25 % the arc uses the normal colour (cyan).
- Given telemetry reports no `quantum_fuel` (a vehicle without quantum fuel capacity), then the QT Fuel button shows `—`.
- Given telemetry has no vehicle data, then both fuel buttons show `—`.
- Given a fuel button is tapped, then no action is sent.
- Given the buttons are shown, then the H2 button carries the caption `H2 FUEL` and the QT button the caption `QT FUEL`.

## Out of Scope
- No physical Stream Deck devices, no Stream Deck plugin (`.sdPlugin`), no dials or touch strip, no portrait orientation.
- No second page, no page indicator, no page switching or automatic profile switching, no profiles.
- No STALE state, no death tint, no lock badges.
- No other StarDeck buttons such as shields, hull, boost, annunciators, flight instruments, master mode, navigation, missions, pilot and CrimeStat, game and frame rate, or profile navigation.
- No key styling customization (colours, fonts, background images) and no per-key settings.
- The Quantum Travel button is display only and does not engage or abort a jump.
- No configuration of the game connection (host, port, passphrase) or of a demo mode in the UI; those live in the server configuration file or environment variables.
- No localisation; the deck texts are English.

## Technical Design

### Scope and foundation

Story 1 delivers the deck page and the architecture skeleton the other eight stories build on. It shows no game values: the telemetry collector (Story 2), the online/offline state (Story 3), the Action endpoint (Story 4) and the button types (Stories 5-9) are designed with their own stories. Two foundation pieces are part of Story 1 so the later stories only add behaviour:

- the complete-state snapshot stream: `DeckStateStore` -> WebSocket `/state` -> browser mirror;
- the button plugin seam: a slot assignment resolves to an empty placeholder or a button plugin, and a plugin reads its values only from the mirrored `DeckState`.

Deliberately not in Story 1: reconnection (acceptance criterion of Story 2), any game or telemetry field, any game action, edit mode and the settings button behaviour (Story 8), and the mounting of a plugin instance into a slot (arrives with the first real plugin).

### Layers, files and responsibilities

Layers follow the project architecture instruction. `Core` is compiled without DOM and Node types (`tsconfig.core.json`), so it stays pure TypeScript. The browser views live in `Application/Deck/View` as the view sub-layer; `Infrastructure` holds the Node and browser implementations of the Core ports. The two composition roots are the only files that know concrete classes. The DOM-typed button plugin seam sits under `View/Buttons` and keeps its colocated Node tests; a fourth config, `tsconfig.view-tests.json` (DOM + Node types), compiles that directory for `npm test` while the server scope stays DOM-free (see Toolchain).

```
src/
├── Core/                          pure TypeScript, no DOM, no Node
│   ├── Deck/                      DeckLayout, ButtonTypeId, DeckState, DeckStateStore
│   └── Web/                       HttpRequest, HttpResponse, HttpRequestHandler, WebAssets,
│                                  WebServer, StateSocket, StateSocketListener, StateStreamConnection
├── Application/Deck/
│   ├── StateMessageCodec/         StateMessageCodec
│   ├── Controller/                DeckRequestRouter, StateStreamHandler
│   ├── Adapter/                   DeckStateMirror
│   └── View/                      index.html, deck.css, DeckPageView, DeckGridView, DeckSlotView,
│                                  SettingsButtonView, Buttons/ (ButtonPlugin, ButtonPluginRegistry,
│                                  SlotContent)
├── Infrastructure/
│   ├── Config/                    ServerConfig
│   ├── Network/                   LocalAddresses
│   └── Deck/                      NodeWebServer (+ NodeStateSocket), FileWebAssets, BrowserStateConnection
└── CompositionRoot/               ServerMain.ts, BrowserMain.ts
```

| Component | Layer | Responsibility |
| --- | --- | --- |
| `DeckLayout` | Core | `columns = 5`, `rows = 3`, `slotCount = 15`, `isSlotIndex(index)`. The only place the grid size is defined. |
| `ButtonTypeId` | Core | Type alias `string`; the key of a button type and of a registry entry. |
| `DeckState` | Core | Open data object `{ revision: number; slots: SlotAssignment[] }`, `SlotAssignment = ButtonTypeId \| null`, `DeckStateListener`, `createEmptyDeckState()` (15 `null`, `revision` 0). |
| `DeckStateStore` | Core | The central storage: `readState()`, `changeSlots(slots)` (validates the slot count, increments `revision`, notifies subscribers), `subscribe(listener)` returning an unsubscribe function. Pure in-memory, synchronous. |
| `Core/Web/*` | Core | Port interfaces only, no I/O and no library types: `HttpRequest`, `HttpResponse`, `HttpRequestHandler`, `WebAssets`/`WebAsset`, `WebServer`, `StateSocket`, `StateSocketListener`, `StateStreamConnection`. |
| `StateMessageCodec` | Application | Wire format `{ type: 'state', state: DeckState }`: `encode(state)`, `decode(text)` with strict validation, throws on invalid input. |
| `DeckRequestRouter` | Application | Implements `HttpRequestHandler`: `GET /` -> `index.html`, `GET /<path>` -> asset, missing -> 404, any other method -> 405 with `Allow: GET`. |
| `StateStreamHandler` | Application | Implements `StateSocketListener`: keeps the open sockets, sends the current snapshot when a socket opens, broadcasts one snapshot to every socket when the store changes. |
| `DeckStateMirror` | Application | Browser-side mirror: `start()`, `readState(): DeckState \| undefined`, `subscribe(listener)`. Stores the decoded snapshot and notifies subscribers. |
| `DeckPageView`, `DeckGridView`, `DeckSlotView`, `SettingsButtonView` | Application (View) | Custom elements `deck-page`, `deck-grid`, `deck-slot`, `deck-settings-button`. |
| `ButtonPlugin`, `ButtonPluginInstance`, `ButtonPluginRegistry`, `SlotContent.resolveSlotContent` | Application (View) | The button plugin seam (see Data flow). |
| `ServerConfig` | Infrastructure | Reads `STARCONTROL_HOST` (default `0.0.0.0`), `STARCONTROL_PORT` (default `8420`), `STARCONTROL_SITE_DIR` (default `dist/site`); throws on an invalid port. |
| `LocalAddresses` | Infrastructure | Non-internal IPv4 addresses for the startup log. |
| `NodeWebServer`, `NodeStateSocket` | Infrastructure | `node:http` server, serves `HttpRequestHandler` answers, upgrades `/state` with `ws` (`noServer`) and wraps each socket as a `StateSocket`. |
| `FileWebAssets` | Infrastructure | Reads files below the site directory, traversal guard (including percent-encoded `..`), explicit content-type map. |
| `BrowserStateConnection` | Infrastructure | `StateStreamConnection` over the browser's native `WebSocket`. |
| `ServerMain`, `BrowserMain` | CompositionRoot | Thin composition roots. |

### Data flow

Server:

1. An HTTP request reaches `NodeWebServer`; it builds `HttpRequest { method, path }` from the URL pathname and calls `DeckRequestRouter.handle(request)`, which reads through `WebAssets` and returns an `HttpResponse { status, headers, body }`.
2. `GET /` returns `index.html`, `GET /deck.js` and `GET /deck.css` return the built site files from `dist/site`.
3. A WebSocket upgrade on `/state` is accepted; any other upgrade path destroys the socket. `NodeStateSocket` is wrapped and `StateStreamHandler.opened(socket)` adds the socket to its set **first** and then sends the current snapshot.
4. `StateStreamHandler` subscribes to `DeckStateStore` once, at construction. Every `changeSlots` encodes one snapshot and sends it to every open socket. `closed(socket)` removes the socket.

Browser:

1. `index.html` loads `deck.css` and `deck.js` (the webpack bundle of `BrowserMain.ts`).
2. `BrowserMain` defines the custom elements leaf first, creates `BrowserStateConnection` with a URL built from `location.protocol` (`wss:` for https, otherwise `ws:`) and `location.host`, path `/state`, creates `StateMessageCodec` and `DeckStateMirror`, and calls `mirror.start()`.
3. Snapshot: WebSocket text frame -> `BrowserStateConnection` -> `StateMessageCodec.decode` -> `DeckStateMirror` replaces its state and notifies subscribers. Every snapshot replaces the state completely; the mirror never compares `revision` values.
4. In Story 1 the page renders 15 placeholders from `DeckLayout` independently of the state and nothing subscribes to the mirror yet, because no view shows a value and no button type exists. The first story that shows state subscribes the page to the mirror.

Button plugin seam:

```typescript
interface ButtonPlugin {
  readonly type: ButtonTypeId;
  create(host: HTMLElement): ButtonPluginInstance;   // mounts its content in host
}
interface ButtonPluginInstance {
  update(state: DeckState): void;                     // reads only from the mirror snapshot
  destroy(): void;                                    // removes content and listeners
}
type SlotContent = { kind: 'placeholder' } | { kind: 'button'; plugin: ButtonPlugin };
resolveSlotContent(assignment: SlotAssignment, registry: ButtonPluginRegistry): SlotContent
```

`resolveSlotContent` returns `placeholder` for `null` and for a type without a registered plugin, otherwise the plugin. `ButtonPluginRegistry.register` throws on a duplicate type; `find` returns the plugin or `undefined`. In Story 1 the registry is empty and `DeckSlotView` renders only the placeholder; the first plugin story connects the slot view to the registry and adds the mount/update/destroy lifecycle.

### Layout and accessibility (Story 1)

- `index.html` carries the document data only: `deck-page` (`role="main"`) with `deck-grid` (`role="group"`, `aria-label="Deck slots"`) and `deck-settings-button`. No text inside the body, no page indicator and no lock badge elements, `<link rel="icon" href="data:,">` (no favicon request failure).
- `deck.css` carries the layout: `deck-page` is a grid with rows `1fr auto`, `100dvw × 100dvh`, `box-sizing: border-box`, safe-area padding; `deck-grid` is `repeat(5, minmax(0, 1fr))` x `repeat(3, minmax(0, 1fr))` with a small `clamp()` gap; `html, body` are `overflow: hidden` with `overscroll-behavior: none`; `body` has `touch-action: manipulation`.
- `DeckGridView` creates `DeckLayout.slotCount` `deck-slot` elements in row-major order.
- The settings gear sits in the auto-height bottom row, right aligned: a native `<button type="button" aria-label="Settings">` with an inline SVG gear (`aria-hidden="true"`, `focusable="false"`), at least 44 x 44 CSS px, visible `:focus-visible` style. It never covers slot 15. It has no behaviour in Story 1 (Story 8).
- An empty slot is the styled `deck-slot` element itself: `data-state="empty"`, dimmed (`--slot-empty-opacity` below 1), no child element, no `<button>`, no `tabindex`. Only the Settings button is focusable.

### Key decisions and rejected alternatives

- **Complete snapshot on every change.** `{ type: 'state', state: { revision, slots } }`; `type` leaves room for later message kinds. Rejected: incremental patches (ordering and reconnect complexity for a state of a few bytes) and a boot id or revision-based dropping (the mirror replaces its state on every snapshot, so a server restart that resets `revision` to 0 cannot freeze a page; Story 2's reconnect treats every new socket as a new sequence).
- **Stream in Story 1, reconnect in Story 2.** The transport is part of the foundation so Story 2 only adds telemetry fields and the reconnect behaviour its acceptance criteria demand.
- **Ports stay in Core as pure interfaces.** The project instruction puts every interface in Core; Gemini suggested moving the HTTP and asset ports out of Core and this was dismissed with that instruction. The Core compile gate (`tsconfig.core.json`: `lib: ["ES2024"]`, `types: []`, `rootDir: "src/Core"`, `noEmit`) keeps them free of Node, `ws` and DOM types.
- **Views stay in `Application`.** The instruction fixes three layers with views inside Application; Gemini's proposed separate presentation ring was dismissed with that instruction. Taken from Gemini: the DOM plugin contract lives in the view layer under `Application/Deck/View/Buttons`, so Core contains no DOM type.
- **Plugin seam without an unexercised mount branch.** Contract, registry and the pure resolver are delivered and unit-tested in Story 1; `DeckSlotView` renders only the placeholder until the first real plugin, which adds mount/update/destroy and exercises it. Rejected: shipping an untested mount path; a stub-plugin Playwright fixture is recorded as a follow-up for that story.
- **Empty slots are not buttons.** Rejected: a disabled or `aria-disabled` `<button>` (focusable, announces a control that does nothing). A native `<button>` appears inside a slot only when a plugin mounts it.
- **Gear in a sized bottom row.** Rejected: overlay on slot 15's corner (accidental taps, loses corner space). Taken from Gemini: the row is sized by the button (`min-block-size: 44px`), not a `dvh` cap, so it also works at the ~1080 x 490 CSS px phone viewport.
- **Codec in Application, not Core.** The wire format is an I/O boundary concern; `decode` validates strictly and throws on invalid input.
- **No gap when a socket opens.** The stream handler subscribes to the store at construction and adds a socket to its set before sending the snapshot.
- **`node:http` + `ws`.** One dependency; `ws` runs with `noServer` so only `/state` upgrades, all other upgrade attempts destroy the socket; `NodeStateSocket` attaches an `error` listener so malformed frames cannot raise an uncaught exception. Rejected: hand-written RFC 6455 framing and Server-Sent Events (the agreed transport is a WebSocket).
- **Toolchain.** Server and Node tests: `tsc` (ESM, `NodeNext`, `.js` import suffixes) emitting to `build/`, tests run with `node --test "build/**/*.test.js"`; browser: `webpack` + `ts-loader` with `tsconfig.browser.json` (`lib` with DOM, `types: []`, `noEmit: true` for the `typecheck` script; the loader rule sets `compilerOptions: { noEmit: false }` so webpack receives the emitted output without writing into `src/`, `resolve.extensionAlias: { '.js': ['.ts', '.js'] }`) emitting `dist/site`; `tsconfig.core.json` as the purity gate. A fourth config, `tsconfig.view-tests.json` (`rootDir: "src"`, `outDir: "build"`, `lib: ["ES2024", "DOM", "DOM.Iterable"]`, `types: ["node"]`, `include: ["src/Application/Deck/View/Buttons/**/*.ts"]`), compiles the DOM-typed plugin seam and its colocated `node:test` files: `typecheck` runs it with `--noEmit`, and `npm test` runs `build:server` then `build:view` (`tsc -p tsconfig.view-tests.json`) before `node --test "build/**/*.test.js"`. It exists because the seam names `HTMLElement` (DOM lib) and its tests import `node:test`/`node:assert` (Node types), which neither the DOM-free server config nor the no-emit, `types: []` browser config can compile; the server no-DOM gate and the browser scope stay untouched, and the re-emitted `Core/Deck` files land byte-identical in `build/` (verified on 7.1.2). Rejected: running TypeScript directly on Node's type stripping (requires `.ts` import suffixes, forbids parameter properties, clashes with `allowImportingTsExtensions` under ts-loader), full project references (heavier than the single purity gate needs), adding DOM to the server tsconfig (loses the server no-DOM gate), replacing `HTMLElement` in the plugin contract with a hand-rolled structural host type (a fake abstraction every real plugin would have to widen) and moving the seam out of `View/` (still needs the DOM lib). `build/` is cleaned before `tsc` so deleted tests do not keep running.
- **LAN binding and startup log.** Default `0.0.0.0:8420` (ENV override); `ServerMain` logs `http://localhost:<port>/` and one `http://<lan-ip>:<port>/` per non-internal IPv4 interface.
- **No authentication or TLS on the LAN in Story 1.** The page is read-only. The Action endpoint of Story 4 is the first write path and needs its own decision then.
- **Gemini review.** Submitted to Gemini session https://gemini.google.com/app/e37ac042a8008ed7 and released ("Yes - you can build it this way", no Blocker/Major). Taken in: DOM-free Core and plugin contract, `destroy()` on the instance, add-before-send and subscribe-at-construction, no revision-based dropping, codec in Application, gear in a sized bottom row, separate browser tsconfig and `rootDir` in the Core tsconfig, clean `build/` before `tsc`, path-traversal and MIME details for `FileWebAssets`, `Allow: GET` on 405, temp-directory tests, LAN address log, `data:` favicon, gear SVG attributes, four inert-tap assertions, socket URL from `location`, no plugin mount branch yet. Dismissed with reason: moving the port interfaces out of Core, and a separate presentation layer. Remaining Nit: exercise the mount lifecycle with a stub plugin once the first plugin lands.
- **Gemini review, Task 6 toolchain amendment (2026-12-29).** Submitted the fourth-config option for the Node tests of the DOM-typed seam to the same session and released ("Yes — build it this way"): a fourth tsconfig is a fair price for keeping `host: HTMLElement`, the `View/Buttons` directory and the server no-DOM gate. Taken in: name the config for the view tests, keep its `include` limited to `View/Buttons/**` until Node tests spread in `View` (DOM/`@types/node` global overlap such as the `setTimeout` return type), keep `build:server` and `build:view` strictly sequential with the clean first, and give the config its own `outDir` if declarations, source maps or `--incremental` are added later. No Blocker or Major.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker. The stack (Node 24, TypeScript, Webpack, Playwright) covers every part of Story 1; no external service is involved yet.
- Caveat: a real phone and a real LAN cannot be exercised by the automated tests. Playwright verifies the layout at 2700 x 1224 CSS px and at 1080 x 490 CSS px (approximating the Fairphone 6 browser viewport at roughly 2.5 device pixel ratio); the physical phone check stays a manual step (open `http://<pc-ip>:8420/` in landscape, allow port 8420 in the Windows firewall).
- Caveat: the acceptance criterion gives the phone size in physical pixels (1224 x 2700). The page uses viewport-relative units and no fixed pixel dimensions, so it applies to the real CSS viewport as well.
- Risk: mobile browser chrome changes the dynamic viewport height; `100dvh` plus `overflow: hidden` handles it, a fixed-pixel layout would not.
- Open question (product): the design places the settings gear in a slim bottom row so it never covers slot 15. If the gear is meant to overlay the corner of slot 15, only `deck.css` changes.
- Open question (product, not blocking Story 1): whether the gear should look enabled before Story 8 gives it behaviour.

## Task Breakdown

### User Story 1 — Deck page and slot grid

- [x] [Task 1 — Project scaffold, toolchain and deck layout](./Tasks/Task-01-ProjectScaffold.md) — depends on: none — size: S
- [x] [Task 2 — Core deck state, store and state message codec](./Tasks/Task-02-DeckStateAndCodec.md) — depends on: Task 1 — size: M
- [x] [Task 3 — HTTP server and deck page serving](./Tasks/Task-03-HttpServing.md) — depends on: Task 1 — size: M
- [x] [Task 4 — WebSocket state stream on the server](./Tasks/Task-04-StateStreamServer.md) — depends on: Task 2, Task 3 — size: M
- [x] [Task 5 — Site bundle, deck page shell and landscape layout](./Tasks/Task-05-DeckPageShell.md) — depends on: Task 3 — size: L
- [x] [Task 6 — Button plugin seam and slot placeholder](./Tasks/Task-06-PluginSeamAndPlaceholder.md) — depends on: Task 5 — size: S
- [x] [Task 7 — Browser state stream client and mirror](./Tasks/Task-07-BrowserStateClient.md) — depends on: Task 4, Task 5 — size: M
- [ ] [Task 8 — Story 1 acceptance tests](./Tasks/Task-08-AcceptanceTests.md) — depends on: Task 6, Task 7 — size: M

## Suggested Implementation Order

1. Task 1 first: it fixes the tsconfig trio and the npm scripts every other task relies on.
2. Task 2 and Task 3 are independent of each other (codec/state vs. HTTP serving) and can run in either order; Task 3 gives a runnable server.
3. Task 4 (server stream) after Tasks 2 and 3; Task 5 (site bundle and layout) can start right after Task 3 and in parallel with Task 4, because it only needs the server to serve `dist/site`.
4. Task 6 (plugin seam and placeholder) after Task 5; Task 7 (browser client) after Tasks 4 and 5, so a real stream is available to verify against.
5. Task 8 last: it maps every Story 1 acceptance criterion to a named Playwright test at both landscape viewports.
