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

## User Story 8: Operator mode buttons, edit mode and slot assignment

As a Star Citizen pilot, I want one button per seat operator mode with the game's icon, and I want to tap the settings button and pick a button type for any slot from a list, so that I can activate any mode with a tap, see which mode is active and arrange the deck for my needs; the assignment is kept for every device.

#### Acceptance Criteria
- Given the button set is shown for assignment, then it contains one button for each seat operator mode: Flight, Combat, Turret, Missile, Scanning, Mining, Quantum Navigation, Refuel and Salvage, each with the game's icon from the CIG icon assets and the mode name as caption.
- Given the deck shows live state and I am in a seat, when telemetry reports `actor.state.operator_mode`, then the button of that mode is shown as active and every other operator mode button is shown as not active.
- Given the deck shows live state, when I tap an operator mode button, then it sends the command word of that mode (User Story 4), and the active highlight changes only when telemetry reports the new mode.
- Given telemetry reports no operator mode (for example on foot or not in a seat), then no operator mode button is highlighted and the buttons stay tappable; a refusal by the game is shown as in User Story 4.
- Given the deck page is shown, when I tap the settings button, then the deck enters edit mode: the deck visibly indicates edit mode, tapping a button sends no action, and every slot, with a button or empty, is tappable.
- Given I am in edit mode, when I tap a slot, then a list of all assignable button types opens: Quantum Travel, Gear, Decouple, Operator Mode (one entry per seat mode, with the game's icon and the mode name), H2 Fuel, QT Fuel and Empty (clears the slot).
- Given the list is open and I pick an entry, then it is assigned to the slot immediately, the list closes, and edit mode stays until I tap the settings button again.
- Given I tap the settings button again, then edit mode ends and the buttons are active again.
- Given I assign the same button type to several slots, then each of those slots shows that button.
- Given an assignment changes, then the server saves it; it survives a page reload, a phone reconnect and a server restart, and applies to every connected device; the `STARCONTROL_LAYOUT` seed is an initial layout only and never overwrites a saved assignment.
- Given the game connection is offline, when I use the settings button in edit mode, then I can assign buttons as usual (User Story 3).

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

Layers follow the project architecture instruction. `Core` is compiled without DOM and Node types (`tsconfig.core.json`), so it stays pure TypeScript. The browser views live in `Application/Deck/View` as the view sub-layer; `Infrastructure` holds the Node and browser implementations of the Core ports. The two composition roots are the only files that know concrete classes. The DOM-typed button plugin seam sits under `View/Buttons` and keeps its colocated Node tests; its own config, `tsconfig.view-tests.json` (DOM + Node types), compiles that directory for `npm test` while the server scope stays DOM-free. Five tsconfigs exist after Story 1 (`tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.view-tests.json`, `tsconfig.functional.json`); see Toolchain.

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
| `DeckState` | Core | Open data object `{ revision: number; slots: SlotAssignment[] }` as of Story 1 (Story 2 adds `game: GameState`; see the Story 2 design), `SlotAssignment = ButtonTypeId \| null`, `DeckStateListener`, `createEmptyDeckState()` (15 `null`, `revision` 0). |
| `DeckStateStore` | Core | The central storage: `readState()`, `changeSlots(slots)` (validates the slot count, increments `revision`, notifies subscribers), `subscribe(listener)` returning an unsubscribe function; Story 2 adds `changeGame(game)` with `sameGameState` dedup. Pure in-memory, synchronous. |
| `Core/Web/*` | Core | Port interfaces only, no I/O and no library types: `HttpRequest`, `HttpResponse`, `HttpRequestHandler`, `WebAssets`/`WebAsset`, `WebServer`, `StateSocket`, `StateSocketListener`, `StateStreamConnection`. |
| `StateMessageCodec` | Application | Wire format `{ type: 'state', state: DeckState }`: `encode(state)`, `decode(text)` with strict validation, throws on invalid input. |
| `DeckRequestRouter` | Application | Implements `HttpRequestHandler`: `GET /` -> `index.html`, `GET /<path>` -> asset, missing -> 404, any other method -> 405 with `Allow: GET`. |
| `StateStreamHandler` | Application | Implements `StateSocketListener`: keeps the open sockets, sends the current snapshot when a socket opens, broadcasts one snapshot to every socket when the store changes. |
| `DeckStateMirror` | Application | Browser-side mirror (reworked in Story 2 Task 14): `constructor(codec)`, `receive(text)`, `readState(): DeckState \| undefined`, `subscribe(listener)`; decodes, stores and notifies subscribers (failure-isolated). The connection and reconnect live in `StateStreamConnection` / `StateStreamLink` (see the Story 2 design); Story 1 had `start()` on the mirror. |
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
2. `BrowserMain` defines the custom elements leaf first, creates `StateMessageCodec`, `DeckStateMirror` and a single-use `BrowserStateConnection` with a URL built from `location.protocol` (`wss:` for https, otherwise `ws:`) and `location.host`, path `/state`; it wires the connection through `StateStreamLink` (`link.onMessage` calls `mirror.receive(text)`) and calls `link.start()` (Story 2 design, Task 14; Story 1 created the connection directly and called a since-removed `mirror.start()`).
3. Snapshot: WebSocket text frame -> `BrowserStateConnection` -> `StateMessageCodec.decode` -> `DeckStateMirror` replaces its state and notifies subscribers. Every snapshot replaces the state completely; the mirror never compares `revision` values.
4. In Story 1 the page renders 15 placeholders from `DeckLayout` independently of the state and nothing subscribes to the mirror yet, because no view shows a value and no button type exists. The first story that shows state subscribes the page to the mirror (Story 3 wires `mirror.subscribe` to `DeckPageView.showState` and renders the offline presentation; the first concrete plugin arrives in Story 5).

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

`resolveSlotContent` returns `placeholder` for `null` and for a type without a registered plugin, otherwise the plugin. `ButtonPluginRegistry.register` throws on a duplicate type; `find` returns the plugin or `undefined`. In Story 1 the registry is empty and `DeckSlotView` renders only the placeholder; Story 3 connects the slot view to the registry and adds the mount/update/destroy lifecycle (the registry stays empty in production until Story 5 registers the first plugin).

### Layout and accessibility (Story 1)

- `index.html` carries the document data only: `deck-page` (`role="main"`) with `deck-grid` (`role="group"`, `aria-label="Deck slots"`) and `deck-settings-button`. No text inside the body, no page indicator and no lock badge elements, `<link rel="icon" href="data:,">` (no favicon request failure).
- `deck.css` carries the layout: `deck-page` is a grid with rows `1fr auto`, `100dvw × 100dvh`, `box-sizing: border-box`, safe-area padding; `deck-grid` is `repeat(5, minmax(0, 1fr))` x `repeat(3, minmax(0, 1fr))` with a small `clamp()` gap; `html, body` are `overflow: hidden` with `overscroll-behavior: none`; `body` has `touch-action: manipulation`.
- `DeckGridView` creates `DeckLayout.slotCount` `deck-slot` elements in row-major order.
- The settings gear sits in the auto-height bottom row, right aligned: a native `<button type="button" aria-label="Settings">` with an inline SVG gear (`aria-hidden="true"`, `focusable="false"`), at least 44 x 44 CSS px, visible `:focus-visible` style. It never covers slot 15. It has no behaviour in Story 1 (Story 8).
- An empty slot is the styled `deck-slot` element itself: `data-state="empty"`, dimmed (`--slot-empty-opacity` below 1), no child element, no `<button>`, no `tabindex`. Only the Settings button is focusable.

### Key decisions and rejected alternatives

- **Complete snapshot on every change.** `{ type: 'state', state: { revision, slots } }`; `type` leaves room for later message kinds. Rejected: incremental patches (ordering and reconnect complexity for a state of a few bytes) and a boot id or revision-based dropping (the mirror replaces its state on every snapshot, so a server restart that resets `revision` to 0 cannot freeze a page; Story 2's reconnect treats every new socket as a new sequence).
- **Stream in Story 1, reconnect in Story 2.** The transport is part of the foundation so Story 2 only adds telemetry fields and the reconnect behaviour its acceptance criteria demand.
- **Ports stay in Core as pure interfaces.** The project instruction puts every interface in Core; Gemini suggested moving the HTTP and asset ports out of Core and this was dismissed with that instruction. The Core compile gate (`tsconfig.core.json`: `lib: ["ES2024"]`, `types: []`, `rootDir: "src/Core"`, `noEmit`) rejects DOM and Node globals in Core, but not npm-package imports (TypeScript 7.1.2 removed `baseUrl`, and a `paths` mapping does not block bare specifiers - probed; Task 4 review Minor 1). Story 2 Task 9 closes that gap with `scripts/CheckCoreImports.mjs` in `npm run typecheck`, which rejects any non-relative specifier and any import leaving `src/Core`.
- **Views stay in `Application`.** The instruction fixes three layers with views inside Application; Gemini's proposed separate presentation ring was dismissed with that instruction. Taken from Gemini: the DOM plugin contract lives in the view layer under `Application/Deck/View/Buttons`, so Core contains no DOM type.
- **Plugin seam without an unexercised mount branch.** Contract, registry and the pure resolver are delivered and unit-tested in Story 1; `DeckSlotView` renders only the placeholder until the first real plugin, which adds mount/update/destroy and exercises it. Rejected: shipping an untested mount path; a stub-plugin Playwright fixture is recorded as a follow-up for that story.
- **Empty slots are not buttons.** Rejected: a disabled or `aria-disabled` `<button>` (focusable, announces a control that does nothing). A native `<button>` appears inside a slot only when a plugin mounts it.
- **Gear in a sized bottom row.** Rejected: overlay on slot 15's corner (accidental taps, loses corner space). Taken from Gemini: the row is sized by the button (`min-block-size: 44px`), not a `dvh` cap, so it also works at the ~1080 x 490 CSS px phone viewport.
- **Codec in Application, not Core.** The wire format is an I/O boundary concern; `decode` validates strictly and throws on invalid input.
- **No gap when a socket opens.** The stream handler subscribes to the store at construction and adds a socket to its set before sending the snapshot.
- **`node:http` + `ws`.** One dependency; `ws` runs with `noServer` so only `/state` upgrades, all other upgrade attempts destroy the socket; `NodeStateSocket` attaches an `error` listener so malformed frames cannot raise an uncaught exception. Rejected: hand-written RFC 6455 framing and Server-Sent Events (the agreed transport is a WebSocket).
- **Toolchain.** Server and Node tests: `tsc` (ESM, `NodeNext`, `.js` import suffixes) emitting to `build/`, tests run with `node --test "build/**/*.test.js"`; browser: `webpack` + `ts-loader` with `tsconfig.browser.json` (`lib` with DOM, `types: []`, `noEmit: true` for the `typecheck` script; the loader rule sets `compilerOptions: { noEmit: false }` so webpack receives the emitted output without writing into `src/`, `resolve.extensionAlias: { '.js': ['.ts', '.js'] }`) emitting `dist/site`; `tsconfig.core.json` as the purity gate. A fourth config, `tsconfig.view-tests.json` (`rootDir: "src"`, `outDir: "build"`, `lib: ["ES2024", "DOM", "DOM.Iterable"]`, `types: ["node"]`, `include: ["src/Application/Deck/View/Buttons/**/*.ts"]`), compiles the DOM-typed plugin seam and its colocated `node:test` files: `typecheck` runs it with `--noEmit`, and `npm test` runs `build:server` then `build:view` (`tsc -p tsconfig.view-tests.json`) before `node --test "build/**/*.test.js"`. It exists because the seam names `HTMLElement` (DOM lib) and its tests import `node:test`/`node:assert` (Node types), which neither the DOM-free server config nor the no-emit, `types: []` browser config can compile; the server no-DOM gate and the browser scope stay untouched, and the re-emitted `Core/Deck` files land byte-identical in `build/` (verified on 7.1.2). Rejected: running TypeScript directly on Node's type stripping (requires `.ts` import suffixes, forbids parameter properties, clashes with `allowImportingTsExtensions` under ts-loader), full project references (heavier than the single purity gate needs), adding DOM to the server tsconfig (loses the server no-DOM gate), replacing `HTMLElement` in the plugin contract with a hand-rolled structural host type (a fake abstraction every real plugin would have to widen) and moving the seam out of `View/` (still needs the DOM lib). A fifth config, `tsconfig.functional.json` (`lib`: ES2024 + DOM + DOM.Iterable, `types: ["node"]`, `noEmit`, `include` of `playwright.config.ts` and `test/functional/**/*.ts`), type-checks the Playwright config and functional specs as the last step of `typecheck` (Task 8). `build/` is cleaned before `tsc` so deleted tests do not keep running.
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

## Technical Design — User Story 2: Live state on the deck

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
- The six telemetry reads of Stories 5-9 are all mapped now, so those stories only add view plugins: `vehicle.state.flight.state.gear`, `vehicle.state.flight.settings.ifcs_coupled.active`, `vehicle.state.flight.instruments.hydrogen_fuel`, `vehicle.state.flight.instruments.quantum_fuel`, `vehicle.state.quantum_travel.*`, `actor.state.operator_mode`.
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

Non-string enum values (an unknown numeric enum the loader did not resolve) map to `null`; if `vehicle` is present without `flight`, the gear, coupled and fuel fields are `null`.

**`DemoTelemetryClient`.** Dummy implementation for development and page tests: a fixed script of 12 `OnlineGameState` steps (table in Task 12), emitted every 500 ms and repeating modulo 12 - a cycle of 6 s, so a page attached at any time sees a value change within 1 s; step 0 is emitted synchronously inside `connect()` (a deliberate test of the collector's re-entrancy guard). The script covers every operator mode, all gear states, coupled/decoupled, low and critical fuel levels and the quantum drive phases `off` -> `idle` -> `aligning` -> `traveling` (eta and remaining distance counting down) -> `cooldown`, plus one step on foot (no vehicle) and one step without actor and vehicle. The session cancels its timer on `close()` and never calls `onClosed` itself.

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
- Origin guard (cross-site WebSocket hijacking): when the `Origin` header is present it must be a single string that parses as an `http:` URL whose `url.origin` equals the header value exactly (no credentials, path, query or hash; `new URL` lower-cases scheme and host) and whose `host` equals the request `Host` header lower-cased (since Story 4 the origin must be `http:` - the server's plain HTTP scheme - so `https:` is rejected; see the Story 4 design); otherwise the upgrade is answered with a raw `HTTP/1.1 403 Forbidden`, `Connection: close`, `Content-Length: 0` status line and the socket closed. A missing `Origin` is accepted (non-browser clients: the Node integration tests and the `ws` test client). An array-valued or unparseable header is rejected.
- `StateStreamHandler.broadcast`: iterates a copy of the socket set; a `send` that throws removes that socket, closes it (Core `StateSocket` gains `close(): void`) and continues with the rest, so a half-dead socket neither blocks the broadcast nor keeps a cap slot.
- Plain `ws://` on the LAN stays (no TLS, no authentication on the deck in Story 2). Telemetry stays on the player's own devices and is never persisted; the README states it. Known limit of Origin=Host at the time: DNS rebinding to `127.0.0.1` was not caught; accepted for a read-only LAN stream and revisited with the Action endpoint - closed in Story 4 by the local-host admission rule (`Host` must be `localhost` or an IP literal; see the Story 4 design).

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

## Technical Design — User Story 3: Offline state

### Scope and how the story is sliced

Story 3 renders the connection flag Story 2 already mirrors: while `game.connection === 'offline'`, every slot that holds a button shows the OFFLINE banner, is dimmed and shows no value; an empty placeholder stays a placeholder; a reconnect clears the banners and the buttons show live values again without a reload. Two facts shape the slicing:

- **No button type and no assignment path exist in production yet.** Button types arrive in Stories 5-9 and edit mode with slot assignment in Story 8, so the production page still shows 15 placeholders whatever the state says. Story 3 therefore wires the deck view to the mirror and delivers the offline presentation as a property of the slot shell, and verifies it with the production view classes plus a stub plugin in a second test-only page (the deck-view harness), as Story 2 did for its AC2.
- **The offline presentation is shared, not per plugin.** The slot shell owns it: while offline the slot destroys the mounted plugin instance and renders only the banner. A plugin never receives an offline `DeckState`, so no button type can show a stale value, needs its own offline look or keeps a dormant offline state.

Delivered: the deck view binding (`DeckStateMirror` -> `DeckPageView.showState` -> `DeckGridView.showState` -> 15 `DeckSlotView.showState` -> `resolveSlotContent` -> plugin mount/update/destroy); the shared offline presentation (`data-state="offline"`, `<deck-offline-banner>`, dimmed tile); the narrowed plugin contract `ButtonPluginInstance.update(state: OnlineDeckState)` with the Core guard `isOnlineDeckState`; the deck-view harness and the Story 3 acceptance tests; the hand-over fixes of the Story 2/Story 1 design text. No server, codec or Core state change: `game.connection: 'offline'` with a cleared actor and vehicle already arrives in the snapshot.

Where each acceptance criterion (or half) is covered:

| AC | Coverage |
| --- | --- |
| 1 - offline button: banner, dimmed, no value | Story 3: deck-view harness with the production view classes and a stub plugin (online -> offline and cold-start-offline cases). Real assigned button: Story 5 (plugin) + Story 8 (assignment). |
| 2 - tap sends no action | Story 3: the offline slot contains no plugin DOM and nothing focusable, so a tap, click or focus move cannot reach a plugin (tap assertions in the harness). The action dispatch itself is Story 4, whose AC repeats the offline gate: it must refuse to send while `game.connection === 'offline'`. |
| 3 - placeholder never shows a banner | Story 3: harness (null and unregistered type, online and offline) and the real 8430 offline page. |
| 4 - edit mode assignment works offline | Story 8. Story 3 gates nothing on the connection except the button's interactive content; the settings button and the future edit mode do not read `connection`. |
| 5 - reconnect clears banners, live values again, no reload | Story 3: harness (offline -> online snapshot over the mocked `/state`, fresh mount + `update`, no-reload marker). Real plugin: Story 5. |
| 6 - no STALE, no death tint | Story 3: only three slot states exist, the view owns no timers or time-based state and no death handling; static-state observation test. |

### Slot states (the 2 x 2 matrix)

| `resolveSlotContent` | `game.connection` | `data-state` | children of `deck-slot` | plugin instance |
| --- | --- | --- | --- | --- |
| placeholder (`null` or unregistered type) | online or offline | `empty` | none | none |
| button (registered plugin) | online | `button` | `<deck-button>` host, plugin content inside | mounted: `create(host)` once per plugin object, `update(state)` per snapshot |
| button (registered plugin) | offline | `offline` | `<deck-offline-banner>` with the text `OFFLINE` | destroyed; `create` is never called while offline |

- `deck-slot[data-state="empty"]` keeps its Story 1 look (`opacity: var(--slot-empty-opacity)`); `deck-slot[data-state="button"]` is the undimmed tile; `deck-slot[data-state="offline"]` is the dimmed tile (`opacity: var(--slot-offline-opacity)`) showing only the banner.
- DOM contract: `deck-button` is the host element passed to `plugin.create(host)`; `deck-offline-banner` exists only while the slot is offline, so presence and absence are assertable.
- The placeholder branch comes first: a `null` or unregistered assignment is a placeholder in both connection states and never shows a banner.

### View binding and plugin lifecycle

- `BrowserMain`: creates the registry (`new ButtonPluginRegistry()`, empty until Story 5 registers plugins), gets the `deck-page` element, calls `page.useButtonPlugins(registry)`, subscribes `mirror.subscribe((state) => page.showState(state))`, then `link.start()` - in that order, because `showState` throws when no registry was set. The module still runs the wiring on load; its default export becomes the main entry function (clears an old nit).
- `DeckPageView`: `useButtonPlugins(registry)` stores the registry and forwards it to its `deck-grid`; `showState(state)` forwards to `deck-grid`; both fail fast with a named error when the child element is missing or of the wrong class.
- `DeckGridView`: `useButtonPlugins(registry)` stores the registry and forwards it to the current `deck-slot` children (so the call works regardless of custom-element upgrade timing); `showState(state)` calls `slot.showState(state, index)` for each `deck-slot` child in order and throws a named error unless there are exactly `DeckLayout.slotCount` slot views.
- `DeckSlotView`: `useButtonPlugins(registry)`; `showState(state, slotIndex)`:
  1. `const content = resolveSlotContent(state.slots[slotIndex] ?? null, registry)`; `registry` unset -> named error (fail fast; a silent default to an empty registry would hide a missing wiring call).
  2. placeholder -> destroy any mounted instance, `replaceChildren()`, `data-state="empty"`.
  3. button + `isOnlineDeckState(state)` -> when the mounted plugin is not the same plugin object (`mounted.plugin !== content.plugin`) destroy the old instance, clear the slot and mount again: create the `<deck-button>` host, append it, `plugin.create(host)`, then `update(state)`; the same plugin object only gets `update(state)` (no remount per snapshot). Then `data-state="button"`.
  4. button + offline -> destroy the instance, clear the slot, append `<deck-offline-banner>` (`textContent = 'OFFLINE'`), `data-state="offline"`; no `create`, no `update`.
- Safeguards: a throw from the synchronous `plugin.create(host)` or the first `update(state)` destroys the instance and clears the slot (no orphan host, no half-rendered slot) and rethrows. The shell clears the host itself after `destroy()`; plugins do not need to empty their host.
- Contract statement: the shell calls `create(host)` only while the game connection is online and always calls `update(state)` synchronously right after it; `update` takes `OnlineDeckState` (Core: `type OnlineDeckState = DeckState & { readonly game: OnlineGameState }`, `isOnlineDeckState(state): state is OnlineDeckState`); `destroy()` is called when the connection goes offline, when the assignment changes to another plugin or to a placeholder.

### Offline presentation, tap inertness and reconnect

- CSS adds only: the offline tile rule, the banner layout and the variables `--slot-offline-opacity`, `--offline-color`; `deck-button` fills the slot (`inline-size`/`block-size: 100%`). No hiding rules are needed: the plugin DOM is not in the slot while offline.
- Banner: `<deck-offline-banner>` holds the text `OFFLINE`, centred, bold, with a `clamp()` font size that keeps it WCAG large text (>= 18.66 px computed bold) at both 2700 x 1224 and 1080 x 490, without wrapping. No `role="status"` and no `aria-live` (a disconnect would announce OFFLINE up to 15 times at once); the accessible content of an offline slot is the banner text. The dimmed opacity also dims the banner text, so the acceptance spec alpha-composites the banner colour and tile background against the page backdrop and asserts >= 3:1 (large bold text) at both viewports; if a variable has to move, only `deck.css` changes. Whether an offline slot should additionally name its button (caption) needs a caption in the plugin contract and is left to Story 5's accessibility follow-up.
- Tap inertness: while offline a slot contains no plugin DOM at all - no `<button>`, nothing focusable, no click listener on the slot - so a tap, click, Enter/Space or Tab cannot reach a plugin and nothing is sent. Tapping a non-interactive slot may move focus to `document.body`; the spec asserts focus is not inside the slot. The offline gate on the dispatch side arrives with Story 4; edit mode (Story 8) attaches to the slot/settings surface, not to the plugin host, and works regardless of the connection.
- Reconnect: the next online snapshot runs `showState` with the same assignment -> the slot mounts a fresh instance (`create`), calls `update(state)` with the current values and removes the banner by replacing its children; no page reload is involved.
- No STALE, no death tint: the slot state is derived only from the latest snapshot; the view owns no timers, no last-frame time and no death events. The only `data-state` values are `empty`, `button`, `offline`.
- A drop of the browser's own `/state` link is not part of this: the mirror keeps its last snapshot while `StateStreamLink` reconnects, and the slots show what that snapshot says.

### Test strategy within the no-button constraint

- Core unit test: `isOnlineDeckState` narrows online states and rejects offline.
- Deck-view harness: `test/functional/fixtures/deckViewHarness.ts` plus `stubProbePlugin.ts`, a second entry of the webpack `harness` config (`deck-view-harness.js`, still emitted to `build/harness/` only, never `dist/site/`). It defines the production elements, renders `<deck-page><deck-grid><deck-settings-button>` plus `output[data-probe]` counters, registers two stub plugins (`stub-probe`, `stub-other`) in a real `ButtonPluginRegistry`, and wires the production browser stack (`page.useButtonPlugins(registry)`, `mirror.subscribe(page.showState)`, `StateStreamLink` -> `DeckStateMirror`). The spec serves the page on the 8429 origin with `page.route` and the same file-level Chromium flag as the Story 2 harness spec (`--disable-features=LocalNetworkAccessChecksWebSockets`) and mocks `page.routeWebSocket('**/state')`, so each test pushes exactly the offline/online snapshots it needs: no server state, no `maxStateClients` slot, full control of the order (including offline as the very first snapshot).
- `test/functional/support/stateSnapshots.ts`: pure snapshot builders (no DOM, no Node, no Playwright imports) shared by the specs and the harness bundle; they produce strictly valid wire snapshots for `StateMessageCodec` (online snapshots carry `actor` and `vehicle`).
- Specs: `deck-view-harness.spec.ts` (online lifecycle), `story-3-acceptance.spec.ts` (AC-named tests at both viewports), `deck-offline.spec.ts` extended for the real page (waits for the first snapshot, then asserts no banner, no host and 15 `empty` slots on the 8430 offline server, and no banner on the 8429 demo page). Deferred halves appear as `test.skip` entries named after their owning story: Story 4 (action-path half of AC2) and Story 8 (AC4).

### Decisions and rejected alternatives

- **The slot shell owns the offline presentation; plugins never render offline.** Rejected: passing the offline state to `update(state: DeckState)` and letting every plugin blank its own value (offline handling duplicated in every button type, stale-value bugs); keeping the plugin mounted under a CSS overlay or a `hidden`/`inert` host (stale DOM stays in the page, focus and assistive-tech coordination across slots, plugin timers stay alive during long outages). Gemini confirmed: unmounting turns the ACs into structural guarantees.
- **Unmount on offline, fresh mount on reconnect.** Cost: plugin instances are re-created across a connection transition (up to 15 cheap element plugins; a disconnect drops ephemeral plugin-local UI state, which is intended).
- **`update(state: OnlineDeckState)` narrowing** (Gemini): the type makes reading offline data inside a plugin impossible; `isOnlineDeckState` narrows in the slot. Rejected: keeping `update(state: DeckState)` with a convention that the shell only calls it online.
- **Slot states `empty` / `button` / `offline` on `data-state`, banner as a real child element** (`deck-offline-banner`, only while offline). Rejected: banner text via a CSS pseudo-element `content` (weak assistive-tech support, not assertable as DOM text).
- **No live region on the banner; no per-slot accessible name for the offline button in Story 3** (the shell has no caption; captions belong to plugins, Story 5 follow-up).
- **Fail fast on a missing registry and missing slots** (named errors) rather than defaulting to an empty registry.
- **Wiring in `BrowserMain` in the order `useButtonPlugins`, `mirror.subscribe(page.showState)`, `link.start()`.** Rejected: the page subscribing to the mirror itself (view depending on the adapter).
- **Stub-plugin harness with mocked `routeWebSocket` snapshots** instead of a debug button type or test hook in the production bundle. Rejected: a built-in demo button (product scope belongs to Stories 5-9).
- **Hand-over design fixes in this round**: the session-release rule after `onClosed` in the Story 2 design (`TelemetryClient` row and collector bullet: the collector closes every session it drops, `session.close()` releases the gRPC client and channel, a failing `close()` is ignored); Story 1 `DeckStateMirror` rows and forward references rewritten to the post-Task-14 shape (`constructor(codec)`, `receive(text)`, `StateStreamLink`); Story 2 loader options corrected to `enums: String`, `longs: Number` plus `includeDirs`, and `TelemetryFrameMapper` listed as the sibling directory of `GrpcTelemetryClient/`; Toolchain wording re-checked against the five tsconfigs (unchanged, consistent).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) and released ("Yes - build it this way", no Blocker/Major). Taken in: unmount-and-remount over hidden/inert; the contract note that the shell always calls `update(state)` synchronously after `create(host)` and never calls `create` while offline; explicit `replaceChildren` after `destroy`; remount by plugin identity, not type alone; named fail-fast errors kept over the proposed empty-registry default; guard so a throwing `create`/first `update` leaves no orphan instance; `useButtonPlugins` stored on page and grid as well as forwarded; `stateSnapshots.ts` kept free of Node, DOM and Playwright imports; the module still runs its wiring on load when the default export changes; composited contrast check at both viewports with the banner as large bold text; wait for the first snapshot in the real-page specs; cold-start-offline case; focus assertion on the inert tap; MutationObserver check for the static period. Open (Nit, recorded as follow-ups): real assigned-button offline checks (Story 5 + 8), the action-path offline gate (Story 4), and an accessible offline button name (Story 5).

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no server, codec, Core state or protocol change.
- Caveat: the production page cannot display a button in Story 3 (no plugin type, no assignment). AC1 and AC5 are proven with the production view classes and a stub plugin in the deck-view harness; the real page is proven to stay placeholder-only with no banner offline. Real assigned-button checks arrive with Story 5 and Story 8.
- Caveat: the action-path half of AC2 is Story 4 and AC4 is Story 8; both are recorded as `test.skip` entries naming the owning story and as follow-ups.
- Caveat: no real phone here; the harness specs run Chromium at 2700 x 1224 and 1080 x 490, and the contrast check is computed from the CSS values, not from a camera image of the device.
- Risk: the dimmed slot opacity also dims the banner text; the banner is pinned as large bold text and the composited contrast (>= 3:1) is asserted at both viewports; only `deck.css` variables need to move if it fails.
- Risk: plugins are created and destroyed on every connection transition; Stories 5-9 plugins must keep `create` and `destroy` cheap and idempotent (stated in the contract).

## Technical Design — User Story 4: Actions from a tap

### Scope and how the story is sliced

Story 4 adds the write path. A tap on a button that has an action sends its command word to the server's Action endpoint (`POST /action`); the server maps the command word to the game action name and calls `TriggerGameAction` once; the outcome travels back in the same HTTP response; a refusal shows a short warning sign on the slot; an accepted action changes nothing in the view - values move only with the next telemetry snapshot. Offline and display-only buttons stay inert, and the server never triggers an action on its own.

No concrete button exists in production yet (Stories 5-9) and edit mode is Story 8. The browser side is therefore verified with stub plugins in the deck-view harness (a stub declaring a command word, and a display-only stub with `command: null`), the server side with Node tests against a fake `GameTelemetryService`, and both halves meet in the Story 4 acceptance tests. Edit-mode gating (AC 1 "edit mode is off", AC 5 "edit mode or offline") is Story 8: the single gate goes into the shell's tap handler, and the acceptance spec carries a `test.skip` naming Story 8. Story 3 left the action-path half of its AC 2 as a `test.skip`; Story 4 replaces it with a real test (an offline slot whose assigned stub has a command word sends no `/action` request).

| AC | Coverage |
| --- | --- |
| 1 - tap sends the command word to the Action endpoint (edit mode off) | Story 4: browser harness (`deck-action-harness.spec.ts`, `story-4-acceptance.spec.ts`): one `POST /action` with JSON `{ "command": "..." }` per trusted tap on a native `<button>` inside the plugin host. Edit-mode half: `test.skip` -> Story 8. |
| 2 - the endpoint maps the command word and calls `TriggerGameAction` once per tap | Story 4 Node tests: `CommandDispatcher` (catalog lookup), `GrpcTelemetryClient.triggerAction` (one unary call with `action_name`, Bearer metadata, no `hold_ms`), HTTP integration test (POST -> exactly one `TriggerGameAction`); harness: one POST per tap. |
| 3 - a refusal shows a short warning sign | Story 4: status mapping tests and harness: `<deck-action-warning>` on a refused outcome (visible, accessible name `Action refused`, about 2 s). |
| 4 - an accepted action does not change the button's own state | Story 4: harness: an accepted response leaves the DOM untouched (value, counters, snapshot count) - only the next snapshot changes the value; Node: an accepted trigger does not touch the store (no revision bump, no broadcast). |
| 5 - edit mode or offline -> no action sent | Offline half: Story 4 harness, the un-skipped Story 3 test, and the server-side dispatcher refusing `offline` with zero game calls. Edit-mode half: `test.skip` -> Story 8. |
| 6 - a display-only button sends no action | Story 4 harness: a stub with `command: null` sends nothing and shows no warning. |
| 7 - no tap -> the server never triggers on its own | Story 4 Node: telemetry frames and store changes cause zero `TriggerGameAction` calls; the only caller of `triggerAction` is `CommandDispatcher`, called only by `ActionEndpoint`; harness: state snapshots changing without taps cause zero `/action` requests. |

### Action vocabulary and command catalog (Core)

- `Core/Actions/CommandWord.ts` (the project's own kebab-case word, like `gear-toggle`), `GameActionName.ts` (game engine id, like `v_toggle_landing_system`), `ActionOutcome.ts`:

```typescript
type GameActionRefusal = 'unknown-action' | 'not-available' | 'blocked' | 'rate-limited' | 'failed';
type ActionRefusal = GameActionRefusal | 'unknown-command' | 'offline';
type GameActionOutcome = { status: 'accepted' } | { status: 'refused'; reason: GameActionRefusal };
type ActionOutcome = { status: 'accepted' } | { status: 'refused'; reason: ActionRefusal };
```

- `CommandCatalog` (constructor takes `CommandEntry { command, actionName }` entries; duplicate or empty commands and empty action names throw; `actionNameFor(command): GameActionName | undefined`) and `DeckCommands` (the production table). Story 4 ships two entries: `gear-toggle -> v_toggle_landing_system` and `decouple-toggle -> v_ifcs_vector_decoupling_toggle` (both names appear in a live 5.0 allowlist snapshot and the community keybind reference; Stories 6 and 7 verify them against a live `ListTriggerableActions`). Stories 6-8 add their entries; Story 8 adds the nine `operator-mode-*` words after verification - several operator modes may not be triggerable, and the game's `UNKNOWN_ACTION`/`MAP_INACTIVE` answer then shows the warning sign.
- One command word maps to one game action name (`ButtonPlugin.command: CommandWord | null` is fixed per plugin type); a configurable or two-action tile would widen the contract when one is needed.

### Server: the Action endpoint

Flow: `POST /action` (JSON `{ "command": "<command word>" }`) -> `DeckRequestRouter` -> `ActionEndpoint` (content-type check, body parse) -> `CommandDispatcher` -> `CommandCatalog` -> offline check -> `TelemetryClient.triggerAction(actionName)` -> `GrpcTelemetryClient` (unary `TriggerGameAction`) or `DemoTelemetryClient` -> `ActionOutcome` -> `200` JSON `{ "status": "accepted" }` or `{ "status": "refused", "reason": "..." }`.

| Component | Layer | Responsibility |
| --- | --- | --- |
| `Core/Actions/*` | Core | `CommandWord`, `GameActionName`, outcomes and refusal sets, `CommandCatalog`, `DeckCommands`, the `ActionClient` port (`sendAction(command): Promise<ActionOutcome>`) and the `ActionTransport` port (`post(requestText): Promise<{ ok, text }>`) for the browser - pure TypeScript. |
| `Application/Deck/ActionMessageCodec/` | Application | Strict JSON codec: request `{"command":"..."}` and outcome `{"status":"accepted"}` / `{"status":"refused","reason":"..."}`; parse throws on invalid input. Shared by the endpoint and the browser sender. |
| `Application/Deck/ActionSender/` | Application | Browser-side `ActionClient`: encodes with the codec, calls `ActionTransport.post`, maps a non-2xx status, a transport error, invalid JSON or an unknown outcome to `refused`/`failed`; never throws. |
| `Infrastructure/Deck/BrowserActionTransport/` | Infrastructure | `ActionTransport` over the browser `fetch` (`POST /action`, `Content-Type: application/json`, returns `{ ok, text }`); depends on Core only. |
| `Application/Deck/CommandDispatcher/` | Application | `dispatch(command): Promise<ActionOutcome>`: catalog lookup first -> `unknown-command`; `store.readState().game.connection === 'offline'` -> `offline` with zero game calls; otherwise `telemetryClient.triggerAction(actionName)`; an unexpected throw/rejection around the trigger becomes `refused`/`failed` so the endpoint still answers cleanly. |
| `Application/Deck/Controller/ActionEndpoint.ts` | Application | Implements `HttpRequestHandler` for `/action`: non-POST -> 405 `Allow: POST`; `Content-Type` media type (before any `;` parameters, lower-cased) must be `application/json` -> else 415; unparsable body -> 400; otherwise 200 with the JSON outcome and `Cache-Control: no-store`. |
| `DeckRequestRouter` | Application | Routes `POST /action` to the endpoint; non-POST on `/action` (including GET and OPTIONS) -> 405 `Allow: POST`; all other paths as before (`GET` assets, other methods -> 405 `Allow: GET`). |
| `TelemetryClient.triggerAction(actionName)` | Core port | `(actionName: GameActionName) => Promise<GameActionOutcome>`; implemented by `GrpcTelemetryClient` and `DemoTelemetryClient`. |
| `NodeWebServer` | Infrastructure | Admission rules for every HTTP request and the `/state` upgrade; reads the request body under the byte cap; fills `headers` (lower-case names) and `body` (text) into `HttpRequest`. |

`GrpcTelemetryClient.triggerAction`: one unary `TriggerGameAction` per call on a short-lived gRPC client created inside the call (the service constructor is loaded once at startup, never per call), closed in the callback on every path; metadata `authorization: Bearer <passphrase>`; request `{ action_name }` with no `hold_ms`; call deadline `Date.now() + 2000`; the passphrase never appears in an outcome or a log; no automatic retry of an action.

| `TriggerGameAction` result | Outcome |
| --- | --- |
| `OK` | `accepted` |
| `UNKNOWN_ACTION` | `refused` / `unknown-action` |
| `MAP_INACTIVE` | `refused` / `not-available` |
| `RATE_LIMITED` | `refused` / `rate-limited` |
| `FILTERED` | `refused` / `blocked` |
| `FAILED`, `HOLD_NOT_ALLOWED`, `UNSPECIFIED`, absent/empty/unknown status | `refused` / `failed` (never `accepted`) |
| gRPC error `RESOURCE_EXHAUSTED` | `refused` / `rate-limited` |
| any other gRPC error (`UNAUTHENTICATED`, `UNAVAILABLE`, `DEADLINE_EXCEEDED`, ...) | `refused` / `failed` |

`DemoTelemetryClient.triggerAction` resolves `accepted` for every action name (like CIG's mock); it does not change the scripted demo telemetry or touch the scheduler. `ServerMain` builds the catalog from `DeckCommands`, the dispatcher, the endpoint and the router (telemetry client created before the router). The only call chain to `triggerAction` is `ActionEndpoint` -> `CommandDispatcher` -> `TelemetryClient`; nothing on a timer or a telemetry change calls it.

### Browser: tap dispatch, warning sign and services

- `ButtonPlugin` gains `readonly command: CommandWord | null` (`null` = display only). Plugins stay pure renderers; the slot shell dispatches, like it owns the offline presentation.
- `DeckSlotView` delegates clicks on the mounted host. A click counts only when `event.isTrusted` (a real press; a synthetic `element.click()` does nothing) and when `event.target.closest('button')` is a native `<button>` inside the host - that covers taps on nested SVG or span content and keyboard Enter/Space (which dispatch a trusted click on the button). A listener is attached only when `plugin.command !== null`.
- On a tap: `ActionClient.sendAction(command)` (Core port, implemented by the Application adapter `ActionSender`, which encodes the request with `ActionMessageCodec` and posts it through the Core `ActionTransport` port; the Infrastructure `BrowserActionTransport` is the `fetch` adapter for `POST /action` with `Content-Type: application/json`). A non-2xx status (400, 403, 413, 415, 500), a transport/network failure, invalid JSON or an unknown outcome all resolve `{ status: 'refused', reason: 'failed' }` and never throw. Overlapping taps are not serialised: two rapid taps send two POSTs at once, and the game's 200 ms rate limit surfaces as a refusal and a warning. A throw or rejection from `sendAction` is mapped to `refused`/`failed` inside the shell.
- Refused outcome: `<deck-action-warning role="status"><span aria-hidden="true">!</span><span class="visually-hidden">Action refused</span></deck-action-warning>` is appended to the slot as an absolute top-right badge (`pointer-events: none`, slot `position: relative`), shown for 2000 ms via the `Scheduler` port and removed on timeout or when the slot is cleared. A new refusal cancels the previous timer and shows a fresh warning. A late refusal is ignored when the mounted plugin object is no longer the one that sent the tap (instance identity), so probe -> offline -> online -> probe cannot flash a stale warning. Accepted: nothing happens in the DOM - no warning, no re-mount, no `update`; the button's values change only with the next snapshot.
- `DeckViewServices { buttonPlugins, actionClient, scheduler }` replaces the single registry parameter: `useDeckServices(services)` on the page (forward), the grid (forward to its slots) and the slot; the unread stored registry fields of page and grid are dropped (Task 17 review Minor 2) and `MountedPlugin.host` is now read by the click delegation; `showState` before `useDeckServices` keeps its named fail-fast error. `BrowserMain` creates one `SystemScheduler` (link and services), `ActionSender(new BrowserActionTransport('/action'), actionCodec)`, the (empty) `ButtonPluginRegistry`, and wires `useDeckServices` -> `mirror.subscribe` -> `link.start()`.
- Edit mode (Story 8): the single gate goes into this tap handler before `sendAction`. Story 4 leaves the handler without an edit-mode flag because there is no edit mode to read yet; Story 8 adds the flag and the check.

### Write-path security

- Local-host admission applies to every HTTP request and to the `/state` upgrade: `Host` must be present exactly once (case-insensitive count over `rawHeaders`), parse as `http://<host>` with no credentials, path, query or hash, and its hostname must be `localhost` (exact - `localhost.` is rejected) or an IP literal (IPv4, or IPv6 in brackets, stripped before `net.isIP`), otherwise 403. `Origin`, when present, must be a single string that parses as an `http:` origin (the server is plain HTTP, so an `https:` origin is rejected), equal to its own normalised origin, with its host (and effective port) equal to the Host header's normalised host (default-port comparison). This closes the DNS-rebinding gap left open for `/state` (the Story 2 known limit), makes a missing `Host` fail closed (the Task 13 review minor) and protects the write path. Consequence: the deck is reached through `http://<pc-ip>:8420/` or `http://localhost:8420/` only; hostname URLs are refused (README note).
- `POST /action` additionally requires `Content-Type: application/json` (media type before `;` parameters, lower-cased) -> otherwise 415. A cross-origin browser POST with JSON content type preflights and fails because no CORS headers are ever sent; `OPTIONS /action` answers 405 (`Allow: POST`) with no CORS headers.
- `NodeWebServer` reads the body while counting raw bytes (chunk byte lengths, not string lengths) under a 1024-byte cap, independent of `Content-Length`; an oversized body answers 413 with `Connection: close` and the request stream is destroyed. The endpoint's own 400 body validation stays separate from this DoS cap.
- No authentication and no TLS on the LAN: any device that can reach port 8420 can open the deck and tap buttons, as it can already read the deck page. Accepted as LAN trust for this local tool and documented in the README ("do not expose port 8420 beyond your LAN"); an optional shared secret stays a later product decision, not part of Story 4's ACs. The passphrase stays on the server; the browser never sees it.

### Decisions and rejected alternatives

- **Shell-owned tap dispatch and warning sign** (Gemini confirmed): `ButtonPlugin.command`, `DeckSlotView` click delegation on the host's native button, shell-owned `<deck-action-warning>`. One choke point for Story 8's edit-mode gate and the display-only rule; every button type inherits identical warning timing, placement and cleanup; plugins stay pure renderers. Rejected: plugin-owned dispatch (each plugin wires its click, calls an injected `sendAction`, renders its own warning and repeats the edit-mode check).
- **HTTP `POST /action` instead of action messages over `/state`** (Gemini confirmed): per tap one request with one response - no correlation ids or timeouts over a 20 Hz stream; `/state` stays unidirectional, read-only and untouched (its `maxPayload`, client cap and backoff are unaffected by a slow action call); `Content-Type` gives browsers a CORS preflight that a WebSocket upgrade does not get.
- **`TelemetryClient.triggerAction` (client-level) with a short-lived gRPC client per call and a 2 s deadline**: keeps the collector and its session lifecycle untouched, the offline check an explicit store check, and needs no dispose path on the port. Rejected: a method on `TelemetrySession` (couples the action to the stream session), a long-lived lazily created action client (needs a shutdown hook on the port; loopback cold start is negligible against 2 s and the game rate-limits repeat taps).
- **Catalog with two verified entries now, the rest with their stories**: the game's `ListTriggerableActions` allowlist is authoritative; Stories 6-8 add and verify their own names. Rejected: guessing all action names now (especially operator modes that may not be triggerable).
- **Dispatcher order catalog -> offline -> trigger; unexpected failures -> `refused`/`failed`**: unknown commands fail as `unknown-command` in any game state; valid commands while offline return `offline` with zero game calls; a thrown trigger never turns into a 500 or a hanging request.
- **Warning element as real DOM with visually hidden text** instead of `aria-label` on a glyph: reliable `role="status"` announcements; the timer is cancelled and restarted on a new refusal.
- **`useDeckServices(services)` object replacing `useButtonPlugins(registry)`**: the slot now needs three collaborators (registry, action client, scheduler) and Story 8 will extend the same object; page and grid keep no unread stored copies.
- **Local-host admission at the boundary instead of tokens**: closes DNS rebinding for read and write, fails closed on a missing `Host`, and keeps the unauthenticated LAN model documented; rejected: per-page tokens (still served to a rebinding page unless Host is checked anyway).
- **Test strategy**: Node unit tests (catalog, codec, dispatcher, sender, endpoint, router, gRPC trigger mapping with a fake `GameTelemetryService`), an HTTP integration test (real `NodeWebServer` + router + endpoint + dispatcher + catalog + real `GrpcTelemetryClient` against the fake game server: one `TriggerGameAction` per POST with `action_name` and Bearer metadata, zero calls for unknown command, offline, frames or store changes), the deck-view harness with mocked `/state` and a `page.route('**/action')` mock (trusted tap sends one JSON POST; accepted -> no warning and no DOM change; refused -> warning with accessible name and 2 s timing; keyboard Enter sends; synthetic click sends nothing; display-only sends nothing; 500 or invalid JSON -> warning without page errors), and `story-4-acceptance.spec.ts` naming each AC (with `test.skip` entries for the Story 8 edit-mode halves). Optional live-demo harness spec (unmocked `/action` against the 8429 demo server) probes the Chromium launch flag first (`--disable-features=LocalNetworkAccessChecks` for that file only); its fallback is the mocked browser tests plus the Node HTTP integration test. Rejected: a built-in debug button in the production bundle.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) and released ("Yes - build it this way", no Blocker/Major). Taken in: `event.isTrusted` plus `closest('button')` inside the host (Playwright clicks are trusted, synthetic ones are not); Host/Origin single-valued from `rawHeaders`, credentials/path/query/hash rejected, IPv6 brackets stripped, `localhost.` rejected, default-port comparison; `Content-Type` media-type prefix; streaming byte cap (413, `Connection: close`, request stream destroyed); `OPTIONS /action` 405 with no CORS headers; proto loaded once and the per-call client closed on every callback path; absent/unknown status -> `failed`; `HOLD_NOT_ALLOWED`/`UNAUTHENTICATED` -> `failed`, `RESOURCE_EXHAUSTED` -> `rate-limited`; `hold_ms` omitted; sr-only text in the status element; timer cancel before restart; late refusal guarded by the mounted instance object; overlapping taps not serialised; badge absolute with `pointer-events: none`; all `ActionSender` failures resolve `refused`/`failed`; dispatcher catches unexpected trigger failures; route-specific `Allow` headers; the un-skipped Story 3 test uses a command-bearing stub. Open (Nit, recorded as follow-ups): real-button action checks with the first real plugins (Stories 6-8), edit-mode gate (Story 8), verification of the shipped game action names against a live allowlist (Stories 6/7).
- **Hand-over items picked up here**: the Story 2 DNS-rebinding known limit is closed by the local-host admission rule (Story 2 design note updated); Task 17 review Minor 2 is settled (unread stored registry fields dropped, `MountedPlugin.host` read by the click delegation); the Task 13 review minor (missing `Host` failed open) is closed by the same rule.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency (browser `fetch` and Node `net` are built in).
- Caveat: no concrete button exists in production until Stories 5-9; the browser dispatch and warning are proven with stub plugins in the harness, the real buttons follow in those stories.
- Caveat: AC 1's "edit mode is off" and AC 5's edit-mode half belong to Story 8 and appear as `test.skip` entries naming it.
- Caveat: the two shipped game action names come from a live 5.0 allowlist snapshot and the keybind reference, not from our own live game run; the game's allowlist is authoritative, so Stories 6 and 7 must verify each name against a live `ListTriggerableActions` (manual step). A wrong or unavailable name surfaces as `unknown-action`/`not-available` and the warning sign.
- Risk: several operator modes may not be triggerable in Story 8 (combat-related modes are limited); Story 8 verifies before adding those entries.
- Risk: the warning duration (2000 ms) and badge styling need a check on the physical phone (manual).
- Risk: the LAN write path is unauthenticated and plain HTTP; accepted and documented (LAN trust), not part of the story's ACs.

## Technical Design — User Story 5: Quantum Travel status

### Scope and how the story is sliced

Story 5 is the first real button plugin: the display-only `quantum-travel` button with the caption `QDRIVE`, reading `game.vehicle.quantumTravel` from the mirror. It brings the shared button face primitive that Stories 6-9 reuse, the plugin caption in the contract (and the caption shown on offline slots, closing the Story 3 follow-up), the production registration, and - because nothing assigns slots before edit mode (Story 8) - an optional `STARCONTROL_LAYOUT` seed so the first real button reaches the production page and can be verified end to end.

Delivered: the `ButtonFace` primitive and its CSS; `ButtonPlugin.caption` and the offline banner caption; the pure Quantum Travel display rules; the `quantum-travel` plugin; `createDeckButtonRegistry()` and its use in `BrowserMain`; `STARCONTROL_LAYOUT` (`ServerConfig`, `ServerMain`, README); Playwright servers 8431 (demo + layout) and 8432 (offline + layout) and the real-page specs; the Story 5 acceptance tests; the Story 2/4 design wording fixes (Origin scheme, see below).

Not in this story: edit mode and persisted assignment (Story 8; the seed is initial only), the other button types (Stories 6-9), icons or state art (the QDRIVE face is text only), per-state accent colours beyond the default and `unavailable` variants.

| AC | Coverage |
| --- | --- |
| 1 - TRAVELING with `eta_seconds` and `remaining_distance_m` set: ETA as minutes:seconds and the remaining distance in game units | Story 5: `quantumTravelDisplay.test.ts` (rules and boundaries), harness spec with the real plugin (`0:42` and `8.39 Gm`), real page on 8431 (demo steps show `0:42` / `23.50 Mm`, `0:38` / `21.00 Mm`, `0:27` / `15.10 Mm`). |
| 2 - state OFF, IDLE, ALIGNING or COOLDOWN shows that state word | Story 5: unit tests, harness spec (each word), real page on 8431 (all four words appear in one demo cycle). |
| 3 - no vehicle or no quantum drive -> `—` | Story 5: unit tests (null `quantumTravel`, null `phase`), harness spec (no vehicle, no drive, traveling with a missing value), real page on 8431 (`—` on the two no-vehicle demo steps). |
| 4 - a tap sends no action | Story 5: harness and real page: the tile is not a `<button>` (a `<button-face>` element), not focusable, no action request on a tap, no warning; the shell attaches dispatch only for `command !== null`. |
| 5 - caption `QDRIVE` | Story 5: unit test (`createDeckButtonRegistry()` plugin caption), harness and real page assert the `<button-face-caption>` text is `QDRIVE`. |
| "Given the button is assigned" | Story 5: `STARCONTROL_LAYOUT` seed on 8431/8432 and in the harness snapshots; persisted edit-mode assignment is Story 8 (the seed is an initial layout only). |

### Shared button face primitive and plugin contract (reused by Stories 6-9)

`src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts` (view layer, inside the Node-tested `View/Buttons/**` scope):

```typescript
createButtonFace({ caption, interactive }) => { root, content, setState(state) }
```

- `root`: a native `<button type="button">` when `interactive` (plugins whose `command !== null`), otherwise a `<button-face>` element (display-only plugins); the plugin appends `root` into its `<deck-button>` host.
- children: `<button-face-caption>` with the caption text, white space, `<button-face-content>` (the plugin fills it); value lines are `<button-face-value>` elements written by the shared `setFaceValues(content, lines)` helper (lines separated by white-space text nodes, so `textContent` reads `QDRIVE OFF` and `0:42 23.50 Mm`, not `QDRIVEOFF`).
- `setState(state)`: sets `data-state` on the face root (plugin-defined keys, e.g. `off`, `idle`, `aligning`, `traveling`, `cooldown`, `unavailable`). CSS targets the face explicitly (`deck-button > button[data-state=...]`, `deck-button > button-face[data-state=...]`), because `data-state` also exists on `deck-slot`.
- a blank caption throws (fail fast); `ButtonPluginRegistry.register` rejects a plugin with a blank caption.
- CSS (`deck.css`): every custom tag gets an explicit `display` (unknown tags default to inline); `deck-button > button` and `button-face` share the tile stack - caption small top-left in `--button-caption-color`, value(s) large centred in `--button-value-color` with `font-variant-numeric: tabular-nums`, `white-space: nowrap`; a thin accent ring drawn with `box-shadow: inset 0 0 0 2px var(--button-accent)`; `border-radius: inherit` chained `deck-slot` -> `deck-button` -> face root, so corners stay rounded without `overflow: hidden` on the slot (the action warning badge and `:focus-visible` outlines stay unclipped - settles the Task 17 review risk); the `unavailable` variant overrides `--button-accent` and `--button-value-color` to muted values.
- Plugin requirements restated for Stories 5-9 (Task 22 review): interactive plugins (`command !== null`) use the face's native `<button>` root filling the host, add no `stopPropagation`/`preventDefault`, are not `disabled`/`inert` while online, and keep `create(host)` DOM synchronous so the shell's trusted-click delegation finds `closest('button')` inside the host; display-only plugins (`command === null`) create the non-interactive `<button-face>` root - no `<button>`, not focusable, nothing for the shell to dispatch.

### Caption on offline slots

`ButtonPlugin` gains `readonly caption: string`. While offline the slot still destroys the plugin and renders only the banner, now with the caption and the word:

```html
<deck-offline-banner><button-face-caption>QDRIVE</button-face-caption> <button-face-value>OFFLINE</button-face-value></deck-offline-banner>
```

- visible caption (which button is offline) and the `OFFLINE` word; white-space text node between them keeps `textContent` as `QDRIVE OFFLINE`; Story 3's AC 1 ("shows the OFFLINE banner, dimmed, no value") still holds, the plugin DOM (values) is still absent.
- the dimming stays `--slot-offline-opacity` on the slot; the contrast check now measures the `OFFLINE` word (large bold, >= 3:1) and adds the caption (>= 4.5:1) with the same compositing helper. The Story 3/4 specs that asserted the banner's text was exactly `OFFLINE` and read the banner's own computed font are updated to the caption + word structure.
- the `deck-offline-banner` gets the same stack layout as the face (caption top-left, word centred).

### QDRIVE display rules (`quantumTravelDisplay`)

Pure module `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts` (in the view-tests scope, so `npm test` runs it):

```typescript
type QuantumTravelDisplay =
  | { kind: 'unavailable' }
  | { kind: 'state'; state: 'off' | 'idle' | 'aligning' | 'cooldown'; word: 'OFF' | 'IDLE' | 'ALIGNING' | 'COOLDOWN' }
  | { kind: 'traveling'; state: 'traveling'; eta: string; distance: string };
describeQuantumTravel(quantumTravel: QuantumTravelState | null | undefined): QuantumTravelDisplay
formatEta(seconds: number): string
formatDistance(metres: number): string
```

- `unavailable`: `quantumTravel` is null, `phase` is null, or `phase === 'traveling'` with either `etaSeconds` or `remainingDistanceM` missing or not a finite number. Rendered as the `unavailable` face state with the single value `—` (em dash, as the story writes it).
- `state`: the phases `off`, `idle`, `aligning`, `cooldown` with the words `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`.
- `traveling`: both numbers present; the plugin renders `state = 'traveling'` with two value lines, ETA first then distance.
- `formatEta(seconds)` (reference `sc-field-catalog/src/format.rs`, `duration`): `total = Math.ceil(Math.max(0, seconds))` (clamp before ceiling - never earlier than the real arrival); `h = floor(total / 3600)`, `m = floor((total % 3600) / 60)`, `s = total % 60`; `h > 0` -> `${h}:${mm}:${ss}` (minutes and seconds two digits), otherwise `${m}:${ss}`. Examples: `0` -> `0:00`, `42.2` -> `0:43`, `59.01` -> `1:00`, `3599.1` -> `1:00:00`, `3725` -> `1:02:05`, `36000` -> `10:00:00`, `-5` -> `0:00`.
- `formatDistance(metres)` (reference `format.rs`, `distance`): clamp below zero to `0`; pick the unit on the unrounded value, then JS `toFixed`: `>= 1e9` -> `Gm` with 2 decimals; `>= 1e6` -> `Mm` with 2 decimals; `>= 1e3` -> `km` with 1 decimal; otherwise `m` with 0 decimals; one space before the unit. Boundaries pinned: `0` -> `0 m`, `998.5` -> `999 m`, `999.6` -> `1000 m`, `1000` -> `1.0 km`, `1250` -> `1.3 km`, `999_960` -> `1000.0 km`, `999_999` -> `1000.0 km`, `1_000_000` -> `1.00 Mm`, `23_500_000` -> `23.50 Mm`, `999_999_999` -> `1000.00 Mm`, `1e9` -> `1.00 Gm`, `8_390_000_000` -> `8.39 Gm`, `-12` -> `0 m`.
- **Unit symbol vs the story example**: the story writes `8.39 GM`; the game's HUD and CIG's StarDeck formatter write `Gm` (SI casing, like `Mm`, `km`, `m`). The design follows the game's units (`Gm`, and `Mm` for the intermediate unit) and records `GM` as an uppercase typo in the example - "in the game's distance units" is the binding part. One constant changes if the product wants `GM`. The acceptance test titles name the game units so nobody "corrects" `Gm` back.
- DOM skip: `QuantumTravelPlugin` derives and formats the display first and keeps the last formatted key (`traveling:<eta>|<distance>`, `state:<word>`, `unavailable`); an equal key writes nothing (20 Hz snapshots, and `etaSeconds` 42.2 -> 42.1 is still `0:43`).
- Rendering by `QuantumTravelPlugin` (`type: 'quantum-travel'`, `command: null`, `caption: 'QDRIVE'`): `createButtonFace({ caption, interactive: false })`, append to the host, `setState(...)`, `setFaceValues(...)`; `destroy()` removes the face root. Display-only: no tap dispatch.

### Registration, assignment seed and test servers

- `createDeckButtonRegistry()` (`Application/Deck/View/Buttons/createDeckButtonRegistry.ts`): registers the production plugins (Story 5: `QuantumTravelPlugin`); `BrowserMain` passes it as `buttonPlugins`. The deck-view harness builds its registry on top of it and adds the `stub-*` plugins, so the real plugin is exercised in deterministic harness specs too; 8429/8430 stay unchanged (slots null).
- `STARCONTROL_LAYOUT` (optional): unset or blank -> no seed; otherwise exactly `DeckLayout.slotCount` comma-separated entries, one per slot: empty -> placeholder, a non-empty entry is a button type id in kebab-case shape (`^[a-z0-9]+(-[a-z0-9]+)*$`); invalid count or shape throws at startup naming the variable. The server keeps no button-type allowlist (an unknown id renders as a placeholder through `resolveSlotContent`). `ServerConfig.deckLayout: readonly SlotAssignment[] | undefined`; `ServerMain` calls `store.changeSlots(layout)` before the server starts (the first `/state` snapshot carries it; later game changes keep the slots). README: config row plus the reconciliation rule - the seed is an initial layout only, applied when no persisted layout exists yet; Story 8 owns persistence and the seed never overwrites saved assignments.
- Playwright: two new web servers, 8431 (`STARCONTROL_DEMO=1` + `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,`) and 8432 (game unreachable + passphrase + the same layout). 8429 (demo, empty deck) and 8430 (offline, empty deck) keep their env, so Stories 1-4 specs are untouched. Support constants `LAYOUT_DECK_URL` and `OFFLINE_LAYOUT_DECK_URL`.
- The demo script already covers every display shape on 8431 (steps 3/4/6 traveling with eta and distance, 0 off, 1/7 idle, 2 aligning, 5/10 cooldown, 9/11 no vehicle -> `—`); `DemoTelemetryClient` is unchanged.

### Decisions and rejected alternatives

- **Shared `ButtonFace` primitive + `ButtonPlugin.caption` + caption on offline slots** (Gemini confirmed): one tile structure (root, caption, content, value lines, state hook) for text, art (Story 6) and SVG faces (Story 9); caption resolves the Story 3 follow-up (which button is offline) visibly and in the accessible text. Rejected: accessible-name-only caption (nothing visible, needs a role), leaving the banner word-only, and a per-plugin tile markup.
- **Accent ring with `border-radius: inherit` instead of `overflow: hidden` on the slot**: settles the Task 17 review risk; the warning badge and focus outlines stay unclipped. Rejected: `overflow: hidden` on `deck-slot` (clips the badge and `:focus-visible` outline).
- **Display-only face is not a `<button>`**: no focusable control that does nothing; "tap sends nothing" holds because nothing is interactive and the shell only dispatches for `command !== null`. Rejected: rendering a native button for display-only plugins (useless focus stop, misleading role).
- **Game units `Gm`/`Mm`/`km`/`m` and the StarDeck formatter rules** (`ceil` seconds, `h:mm:ss` from one hour, unit on the unrounded value, `toFixed`); `GM` in the story example treated as a typo. Rejected: literal `GM` (deviates from the game and CIG's own formatter), rounding ETA down.
- **Traveling with one value missing -> `—`.** Rejected: a half-filled travel readout.
- **DOM write only when the formatted display changes.** Rejected: writing on every 20 Hz snapshot.
- **`STARCONTROL_LAYOUT` ENV seed** (Gemini confirmed): makes the first real button visible and testable on the production page (and on the phone) before edit mode exists; closes the Story 2/3 real-button follow-ups; two new Playwright servers instead of changing 8429/8430. Rejected: harness-only verification until Story 8 (invisible in production), seeding the layout in demo mode (surprising for a demo with an empty deck), a layout endpoint (that is Story 8's assignment).
- **White-space text nodes between custom elements** so `textContent` and screen readers read `QDRIVE OFFLINE` and `0:42 23.50 Mm`; explicit `display` on every custom tag; face `data-state` selectors scoped (`deck-button > button[...]`, `deck-button > button-face[...]`).
- **Harness stubs converted to `createButtonFace`** so the primitive is exercised (interactive and display-only roots) from Task 24; the two display-only harness tests switch their selector from `button` to `button-face`.
- **Host-outside-button guard tested on a deliberately unfilled harness stub** (Task 24 amendment, Gemini release 2026-12-29 — "Yes — do it this way"; catches adopted: the wrapper keeps the face root content-sized so the host stays exposed, the click sits 4 px inside the host's inline-end edge behind an `elementFromPoint` precondition, a positive control clicks the stub's own `<button>` and expects 1 POST, and the deliberate full-bleed convention break is noted in the Task docs while the stub stays out of the production registry): the compliant face root fills the host and inherits the slot radius, so with a compliant stub a trusted click can no longer land on the host outside its button. Task 22's `ignores a trusted click on the plugin host outside its button` is re-targeted to a fixture-only harness stub (`stub-exposed-host`) whose interactive face root is nested in a wrapper and stays content-sized at the host's top-left, clicked at the inline-end edge midpoint after asserting the point hits the `deck-button` host and no `<button>`. The shell's `closest('button')`/containment guard stays unchanged and Task 22's mutation check 2 stays alive. Rejected: dropping the test (leaves the write-path guard untested), removing the guard (a plugin whose button does not cover the host would send commands from a dead host area), and clicking the compliant stub's rounded corner (viewport-dependent: `clamp(6px, 1vmin, 14px)` puts a 4 px corner inset outside the host's rounded hit area at larger vmin, so the click reaches the slot and the test goes vacuous).
- **Doc wording fixes**: the Story 4 design's admission sentence now says `Origin` must be an `http:` origin whose host matches the `Host` header (an `https:` origin is rejected - the Task 21 review follow-up; the Host header carries no scheme, so the sentence names the server's `http:` scheme), and the Story 2 `/state` origin sentence carries the same note; the Story 4/2 texts otherwise stand.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes - build it this way", no Blocker/Major). Taken in from turn 2: `story-4-acceptance.spec.ts` drops its one `sentMessages` length assertion and the `snapshotsBefore` declaration (the page-to-socket list is always empty) and keeps the existing AC 4 anchors (value, `updates` counter and no warning unchanged after an accepted action; the next snapshot updates value and counter); Task 28 gives every cycle poll an explicit 8 s timeout (the 12-step cycle is 6 s, longer than the 5 s default expect timeout) and never assumes the cycle starts at step 0 (the docs already say 12 steps); the `OFFLINE` word keeps its size rule (`clamp(1.2rem, 4.4vmin, 2rem)`, 21.56 px at 1080 x 490) so it stays large bold for the 3:1 threshold while the caption is measured at 4.5:1; the Origin sentence names the `http:` scheme instead of a Host "scheme"; `setFaceValues` uses `replaceChildren(...)` with `textContent`; `STARCONTROL_LAYOUT` trims entries before the empty/regex checks and pins whitespace-only (unset) and 14 commas (15 empty entries) in the tests; the harness registry keeps `quantum-travel` and the `stub-*` ids without collision and 8431/8432 leave 14 slots empty so placeholders stay verified beside QDRIVE. Taken in from turn 1: `ButtonFace` with `border-radius: inherit` inset ring; `caption` in `ButtonPlugin` and the offline caption; white-space nodes between custom elements; explicit `display` and scoped `data-state` selectors; blank-caption rejection in the registry; `Gm` (not `GM`); the `STARCONTROL_LAYOUT` seed with server-side shape-only validation, a Story 8 reconciliation rule, demo-script coverage checked, and 8429/8430 left empty; clamp-before-ceil ETA and the boundary cases pinned; traveling with a missing value -> `—`; DOM skip on the formatted display key; fit checks at both viewports; the pure display module inside the view-tests glob. Open (Nit, recorded as follow-ups): the `GM` spelling if the product prefers it; the phone check of the QDRIVE tile; real-game QDRIVE verification; the Story 8 seed reconciliation.
- **Picked up from review follow-ups**: Story 2 AC 2 real-button DOM check within 1 s (real page on 8431); Story 3 real-button offline check on the production page (8432) and the offline caption (Story 3 follow-up); Task 22 plugin requirements restated; Task 17 `border-radius`/overflow risk settled; Task 22 `sendCommand` re-reading `requireServices()` (Task 24 captures the services at dispatch time); Task 23 review Minor 2 shared harness helpers/constants (Task 28 moves them into `support/deckViewPage.ts`); Task 21 review Minor 1 Origin wording; Task 19 Minor 1 test-count note and the rest stay recorded for the developer.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core state, codec, telemetry or browser transport change. Server changes are limited to the optional layout seed.
- Caveat: no real game is available here; travelling values are exercised with the demo script (8431) and crafted harness snapshots, and the real-game QDRIVE (live ETA/distance) stays a manual check.
- Caveat: the only assignment path is the `STARCONTROL_LAYOUT` seed until Story 8; persisted assignment, edit mode and the settings button stay Story 8.
- Open question (product): unit symbol `Gm` (game and StarDeck) vs `GM` (story example) - the design uses `Gm`, one constant to change.
- Accepted change (from the Story 3 follow-up): offline slots now show the caption above `OFFLINE`; Story 3's AC still holds, its banner text assertions are updated.
- Risk: text fit at 1080 x 490 (two-line travelling readout, `ALIGNING`/`COOLDOWN`) - pinned by fit assertions, only CSS `clamp()` values move.
- Risk: the real-page cycle spec takes about one 6 s demo cycle per viewport (suite time).

## Technical Design — User Story 6: Gear toggle

### Scope and how the story is sliced

Story 6 is the first interactive button plugin: `gear-toggle` with the caption `GEAR`, reading `game.vehicle.gear` from the mirror and sending the `gear-toggle` command word (`v_toggle_landing_system`). It adds the CIG landing-gear icons as static site assets with their licence notice, composes the four state arts in CSS on the existing `ButtonFace`, exercises the shell's trusted-click dispatch and refusal warning with a real button, and brings the real gear button onto the production page through two more seeded servers.

Delivered: the two CIG glyphs (byte-identical) with `LICENSE.md`, `LICENSES/Apache-2.0.txt` and the `.gitattributes` rule; the webpack copy to `dist/site/icons/`; the gear art, state-tinted ring and inside focus ring in `deck.css`; the pure `gearDisplay.ts`; the `GearTogglePlugin` and its registration in `createDeckButtonRegistry()`; the `gear` option in `stateSnapshots.ts`; the harness `/icons/*.svg` route; `gear-toggle-harness.spec.ts`; Playwright servers 8433 (demo + gear layout) and 8434 (offline + gear layout); `story-6-acceptance.spec.ts`; the review follow-up hygiene (Task 33).

Not in this story: edit mode, the button picker and persisted assignment (Story 8; the `STARCONTROL_LAYOUT` seed is the assignment path), animated motion on the moving states, sounds or haptics, hold-to-confirm, CIG fonts, a live `ListTriggerableActions` verification (manual, below), OS forced-colors mode.

| AC | Coverage |
| --- | --- |
| 1 - assigned + `vehicle.flight.state.gear` -> the state art of retracted, deploying, deployed or retracting | `gearDisplay.test.ts` (four states -> words, keys, accessible names); `gear-toggle-harness.spec.ts` (per state: face `data-state`, glyph `mask-image`, state colour, ring colour, motion marker, `aria-label`; Task 35 adds the art box and glyph/marker geometry at both viewports); `story-6-acceptance.spec.ts` AC 1 in the harness at both viewports (the four states are pairwise distinct, art and marker fit inside the tile); real page 8433 (all four art states appear within one demo cycle). |
| 2 - a tap sends the gear command word, the game deploys or retracts, the art changes only when telemetry reports the new state | `gear-toggle-harness.spec.ts` (trusted click on the native `<button>` -> exactly one `POST /action` with `{"command":"gear-toggle"}`; accepted -> no warning and the face unchanged until the next snapshot; the next snapshot moves the art; a refused answer -> `<deck-action-warning>` appears and clears); `story-6-acceptance.spec.ts` AC 2 in the harness and on 8433 (real `POST /action`, 200 accepted, no warning, art follows only the demo cycle). The mapping `gear-toggle -> v_toggle_landing_system` is pinned by `DeckCommands.test.ts` (Task 19). |
| 3 - no gear state -> `—` dimmed, stays tappable; a tap is sent; a refusal is shown as in Story 4 | harness: `gear: null` (vehicle present, including `{ gear: null }` as the first snapshot of a fresh slot - the cold start pinned by Task 35) and `vehicle: null` -> face `data-state="unavailable"`, one `<button-face-value>` `—`, the root is still the native `<button type="button">`; the tap sends the command; a refused answer shows the warning then clears; acceptance: the muted `—` contrast stays >= 4.5:1; 8433: the no-vehicle demo steps show `—`. |
| 4 - caption `GEAR` | `createDeckButtonRegistry.test.ts` (`GEAR`); harness and 8433/8434: `<button-face-caption>` is `GEAR` in every state and on the offline banner (`GEAR OFFLINE`). |
| "Given the button is assigned" | `STARCONTROL_LAYOUT` seed on 8433/8434 and slot 0 in the harness snapshots; edit-mode assignment is Story 8 (`test.skip`). |

### State art: assets, licence and bundling

- Source icons, verified in `cig-oss/sc-stardeck-plugin` `tools/sc-icons/6-flight/` (the only landing-gear glyphs in the 223-icon set):
  - `v_toggle_landing_system__icon_common_landing_gear.svg` (772 B, git blob `2169de15fdfd9b4dd515e7a1ed9765030aba94c7`) -> `src/Application/Deck/View/Icons/icon_common_landing_gear.svg` (the retracted glyph);
  - `v_deploy_landing_system__icon_common_landing_gear_down.svg` (722 B, git blob `febb67a115017e35587744a6f0ebba836d9fc8dd`) -> `src/Application/Deck/View/Icons/icon_common_landing_gear_down.svg` (the deployed glyph);
  - both copied byte-identical (64 x 64, white fills, CRLF line ends) from `main` commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`.
- `.gitattributes`: `src/Application/Deck/View/Icons/*.svg -text`, because the repository runs `core.autocrlf=true` and would otherwise store the files with LF, changing the blobs; verified with `git check-attr text` and `git hash-object --no-filters` equal to the upstream blob SHAs.
- Licence: the CIG Assets permission of the reference repository ("Copyright (c) Cloud Imperium Games. All rights reserved. ... you keep this notice with the files ... 6. You do not sell, rent, or charge for access ...") - `src/Application/Deck/View/Icons/LICENSE.md` carries the notice verbatim plus provenance (repository, commit, source path and blob SHA per file) and is copied next to the served icons (`dist/site/icons/LICENSE.md`), so the notice stays with the files in the repository and on the running server. `LICENSES/Apache-2.0.txt` at the repository root carries the Apache-2.0 text for the settings button's Material gear glyph, which `LICENSE.md` attributes (closes the Task 5 Minor 2 attribution gap without touching the settings button). README gets an `## Assets` section naming both.
- Bundling: webpack `site` CopyPlugin copies `Icons/*.svg` to `icons/[name][ext]` and `Icons/LICENSE.md` to `icons/LICENSE.md` into `dist/site/`; no inlining, no image pipeline, no preload (two files under 1 KB, same origin; caption and ring are painted before the glyph arrives). `FileWebAssets` already serves `.svg` as `image/svg+xml` and resolves nested paths.

### Four state arts and the placeholder (`deck.css` and the plugin DOM)

Inside `<button-face-content>` the plugin puts:

```html
<gear-art>
  <gear-art-glyph aria-hidden="true"></gear-art-glyph>
  <gear-art-motion aria-hidden="true"></gear-art-motion>
</gear-art>
```

| telemetry `gear` | face `data-state` | glyph (`mask-image`) | colour of glyph, motion marker and ring (`--button-accent`) | motion marker | visible content | accessible name |
| --- | --- | --- | --- | --- | --- | --- |
| `retracted` | `retracted` | `/icons/icon_common_landing_gear.svg` | `--gear-retracted-color: #9fb0c2` | none | art | `GEAR RETRACTED` |
| `deploying` | `deploying` | `/icons/icon_common_landing_gear_down.svg` | `--gear-deploying-color: #fac848` | down chevron | art | `GEAR DEPLOYING` |
| `deployed` | `deployed` | `/icons/icon_common_landing_gear_down.svg` | `--gear-deployed-color: #00e6b0` | none | art | `GEAR DEPLOYED` |
| `retracting` | `retracting` | `/icons/icon_common_landing_gear.svg` | `--gear-retracting-color: #e88c28` | up chevron | art | `GEAR RETRACTING` |
| `null` (no vehicle or no gear) | `unavailable` | none | existing `unavailable` face variant (ring `--slot-edge`, value `--button-muted-color`) | none | `<button-face-value>—</button-face-value>` | `GEAR NO DATA` |

- The palette follows StarDeck's derived gear tile (off slate, on nominal green, deploying amber light, retracting amber deep); the state colours measure 7.23, 9.89, 10.25 and 6.27:1 on the tile `#1a222c`; the muted `—` keeps the 4.60:1 measured in Story 5.
- The moving states use the glyph of the state they are moving towards (down glyph while deploying, up glyph while retracting) plus a direction chevron, so every state is distinct on three channels - glyph, colour and marker - not on colour alone.
- `<gear-art>` fills the content box in both axes: `button-face-content` is `position: relative` and `gear-art` is `position: absolute; inset: 0; display: grid; place-items: center;`. `button-face-content` is a grid with `place-items: center; align-content: center`, so its single auto row is content-sized and a percentage height on `gear-art` would resolve to `auto` and collapse; the absolute box gives it the content box as a definite height (Task 35).
- `<gear-art-glyph>` is a height-bound square (`block-size: 100%; aspect-ratio: 1; max-inline-size: 100%`) with `background-color: var(--gear-art-color)` and `mask: url("/icons/<glyph>.svg") center / contain no-repeat`, selected per `deck-button > button[data-state="..."] gear-art-glyph`. The absolute `/icons/...` URL resolves on the production page and on the `/__harness__/deck-view.html` page (whose stylesheet lives at `/__harness__/deck.css` on 8429).
- `<gear-art-motion>` is a `clip-path` triangle, `clamp(0.8rem, 2.2vmin, 1.3rem)`, at the bottom-right corner of `<gear-art>` (clear of the top-right `<deck-action-warning>` badge), `display: block` only for `deploying` (`polygon(50% 100%, 0 0, 100% 0)`, pointing down) and `retracting` (`polygon(50% 0, 0 100%, 100% 100%)`, pointing up).
- The ring: the four gear states set `--button-accent` to their state colour on the face root (`deck-button > button[data-state="..."]`), like StarDeck's state-tinted tile edge; `unavailable` keeps the existing `--button-accent: var(--slot-edge)` and `--button-value-color: var(--button-muted-color)`.
- Focus: the first focusable slot button exposes that the global `:focus-visible` outline (2 px at offset 2) reaches 4 px outside the full-bleed button and is clipped at the grid's outer edge by `deck-page`'s `overflow: hidden`. `deck.css` gains `deck-button > button:focus-visible { outline-offset: -6px; }`: the outline sits 4..6 px inside the border edge, 2 px clear of the 2 px accent ring (0..2 px) over the tile. The Settings button keeps its padded outside ring.

### Display rules (`gearDisplay.ts`)

Pure module `src/Application/Deck/View/Buttons/GearToggle/gearDisplay.ts` (inside the view-tests glob):

```typescript
export const GEAR_NO_DATA_TEXT = '—';
export type GearDisplay =
  | { readonly kind: 'unavailable'; readonly word: 'NO DATA' }
  | { readonly kind: 'state'; readonly state: GearDeployment; readonly word: 'RETRACTED' | 'DEPLOYING' | 'DEPLOYED' | 'RETRACTING' };
export default function describeGear(gear: GearDeployment | null | undefined): GearDisplay
export function gearDisplayKey(display: GearDisplay): string
export function gearAccessibleName(caption: string, display: GearDisplay): string
```

- `describeGear`: `null` or `undefined` -> the frozen `unavailable` display; the four `GearDeployment` members -> frozen `state` entries from a typed `Record<GearDeployment, StateWord>`.
- `gearDisplayKey`: `unavailable` or `state:<state>` - the DOM-skip key.
- `gearAccessibleName(caption, display)`: `${caption} ${display.word}` -> `GEAR RETRACTED`, `GEAR DEPLOYING`, `GEAR DEPLOYED`, `GEAR RETRACTING`, `GEAR NO DATA`.
- `GEAR_NO_DATA_TEXT` is the em dash U+2014 (the same placeholder as QDRIVE); each display module keeps its own constant until a third button needs it (rule of three).

### `GearTogglePlugin` and the accessible interactive face

`src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts`: `GEAR_TOGGLE_BUTTON_TYPE = 'gear-toggle'`, caption `GEAR`, `command = 'gear-toggle'`.

- `create(host)`: `createButtonFace({ caption, interactive: true })` - the native `<button type="button">` root appended to the host; the art DOM (`<gear-art>` with its two children) and the `<button-face-value>` `—` are built once; `create` performs no initial value write (the shell calls `update` synchronously right after).
- `update(state)`: `describeGear(state.game.vehicle?.gear ?? null)`; compute the key; while it equals the previous key (initialised to `undefined`, so a cold-start `null` still renders `—`) return without touching the DOM (20 Hz snapshots: many identical frames per demo step); otherwise `setState(display.kind === 'state' ? display.state : 'unavailable')`, set `aria-label` to `gearAccessibleName(caption, display)`, and replace the content only when the wanted child differs from `content.firstElementChild` (`artRoot` for a gear state, the `<button-face-value>` `noDataValue` for `unavailable`). The comparison against the DOM (Task 35) replaces the Task 31 `showingArt` flag, which started `false` and therefore skipped the first content write on a cold start.
- `destroy()`: removes the face root. No listeners, no timers, no `stopPropagation`/`preventDefault`, never `disabled` or `inert` (the restated interactive plugin requirements); the shell's `closest('button')` delegation and `isTrusted` check are unchanged. The button root is never recreated on state or placeholder changes, so keyboard focus survives every transition.
- State-to-state change vs. content write: a state-to-state change writes only the face root (`data-state` and `aria-label`); `<gear-art>` stays in `<button-face-content>` for all four gear states, so the content subtree is untouched and the glyph, marker, colour and ring follow the root's `data-state` in CSS. The only content writes are the art <-> placeholder swaps (`replaceChildren`), which the Task 31 DOM-skip harness test pins as the sole content mutations.
- Accessibility: the accessible name is the `aria-label` (`GEAR <state word>` / `GEAR NO DATA`), always starting with the visible caption (WCAG 2.5.3); the art children are `aria-hidden`; no `aria-pressed` (a four-state readout plus placeholder is not a binary toggle) and no `aria-live` (20 Hz values are not announced); the refusal badge stays the shell's `role="status"` element on the slot, outside the button.
- "The art changes only with telemetry": the plugin writes only in `update`; the accepted action path never touches the plugin DOM; the state-key skip means repeated snapshots write nothing.

### Registration, fixtures and real-page servers

- `createDeckButtonRegistry()` registers `QuantumTravelPlugin` and `GearTogglePlugin`; the harness registry starts from it and adds the `stub-*` plugins (the type `gear-toggle` does not collide with `stub-*`; `stub-probe` uses the same command word under another type).
- `stateSnapshots.ts`: `OnlineStateSnapshotOptions.gear?: GearDeployment | null`, default `'deployed'` - the value the builder already writes, so no existing snapshot changes.
- Harness page: `openDeckViewHarness` adds `page.route('**/icons/*.svg')`, registered after the broader routes (Playwright runs the last registered handler first), which resolves the URL pathname's file name strictly inside `dist/site/icons/` and fulfils it as `image/svg+xml`. The route serves the mask files from `dist/site/icons/` explicitly and fails on a missing icon in the build; Task 34 measured that without the route the same-origin mask fetch falls through to the real 8429 demo server and still loads (no Local Network Access block under the narrow flag), so Task 38 pins the route with a served-icons assertion instead of relying on a failure.
- Real-page servers: 8433 (demo + `STARCONTROL_LAYOUT` with `gear-toggle` in slot 0) and 8434 (offline + the same layout); 8429-8432 stay unchanged because Story 5's real-page specs pin slots 1..14 as empty placeholders on 8431/8432. Constants `GEAR_DECK_URL` and `OFFLINE_GEAR_DECK_URL` in `support/deckPage.ts`, the layout constant in `playwright.config.ts`. Six web servers under `workers: 4`; each server still sees at most four `/state` sockets against its cap of 8. From Story 7/8 on, a shared multi-button demo/offline pair replaces a pair per story (Gemini note).
- Demo script coverage: the 12 steps already show every gear shape in one 6 s cycle - 0 `retracted`, 1 `deploying`, 2/3 `deployed`, 4 `retracting`, 5 `retracted`, 6/7 `deployed`, 8 `deploying`, 9 no vehicle -> `—`, 10 `deployed`, 11 no vehicle -> `—`.
- `v_toggle_landing_system` evidence: the local LIVE client's `USER\Client\0\Profiles\default\actionmaps.xml` lists `<action name="v_toggle_landing_system">`, `english_global.ini` references `spaceship_movement|v_toggle_landing_system`, and StarDeck binds the `gear` field's toggle to it. Comparing against a live `ListTriggerableActions` needs the running game (port 2942 was not listening during design) and stays a manual check.

### Defect fix (Task 35)

`story-6-acceptance.spec.ts` exposed two defects in Task 31's gear button at both viewports; Task 35 fixes them and adds harness regression tests. The acceptance spec's assertions stay unchanged.

- **Cold-start placeholder.** Task 31's `GearTogglePlugin` started `showingArt = false` and replaced the content only when `wantsArt !== showingArt`; a first snapshot with `gear: null` set `data-state="unavailable"` and `aria-label="GEAR NO DATA"` but left `<button-face-content>` empty (no `—`). `showingArt` is removed: `update` compares the wanted child (`artRoot` or the `noDataValue` element) with `content.firstElementChild` and replaces the content only when they differ. The first `update` of a fresh slot now always renders its content, and a state-to-state change still writes no content.
- **Collapsed art box.** `gear-art { block-size: 100% }` resolved against the content-sized auto row of `button-face-content { display: grid; place-items: center; align-content: center }`, so `gear-art` and `<gear-art-glyph>` collapsed to 0 x 0 (harness probe 1080 x 490: `gear-art` 200.08 x 0, glyph 0 x 0; real 8433 page 2700 x 1224: `gear-art` 505.95 x 0, glyph 0 x 0) and the marker sat at the collapsed corner (top 64.36 vs face midpoint 71.66). `button-face-content` gains `position: relative` and `gear-art` becomes `position: absolute; inset: 0; display: grid; place-items: center;`, which gives the art the content box as a definite box; the glyph square and the bottom-right marker geometry are unchanged on paper and measure 134.28 px at 1080 x 490 and 354.44 px at 2700 x 1224 in the harness probe.
- **Regression pins.** `gear-toggle-harness.spec.ts` gains a cold-start placeholder test (first snapshot `{ gear: null }` on a fresh slot renders `—`), a cold-start art test and a geometry test at both viewports (`gear-art` equals the content box, the glyph is a non-zero square inside the box, the marker lies inside the slot, does not intersect the glyph and starts below the face midpoint).
- **Where it lives.** The fix is Task 35 (`Tasks/Task-35-GearToggleDefectFix.md`), a new task after Task 31; Task 34 stays spec-only and depends on Task 35. Task 31 stays committed and its document is unchanged apart from a trailing follow-up pointer.

### Decisions and rejected alternatives

- **State art from the two CIG glyphs in CSS (mask + colour + chevron), not generated art files** (Gemini confirmed): the upstream files stay byte-identical and reviewable, colour is one CSS rule per state, no SVG path data in TypeScript, sharp at both viewports. Rejected: four derived SVG or PNG files from a build script (new build tooling, generated binaries to review), inlining the path data in TypeScript (`fill="currentColor"` but a duplicated asset and an inline `<svg>` per button), recolouring with CSS `filter` on `<img>` (fragile), and text-only state words (not state art).
- **Four states from two glyphs: target-state glyph plus direction chevron** (Gemini confirmed): `deploying` shows the down glyph in amber with a down chevron, `retracting` the up glyph in amber-deep with an up chevron; `retracted` and `deployed` show the settled glyph without a marker. Rejected: StarDeck's single source glyph on all states (its derived tiles differ only in look and chevron; our CIG set has both glyphs), the source-state glyph during motion, colour-only states (fails colour-blind recognition).
- **State-tinted ring** (`--button-accent` per state, like StarDeck's state edge): the same palette as the glyph, state readable from the tile edge. Rejected: the constant cyan ring (state only in the glyph), an extra ring colour token.
- **`aria-label` on the native `<button>`** (`GEAR <state word>` / `GEAR NO DATA`) instead of visually hidden text or `aria-pressed` (Gemini confirmed): one attribute update per state change, keeps the caption prefix (Label in Name), suppresses speaking the em dash. Rejected: a visually hidden `<button-face-value>` (an extra node swapped with the art), `aria-pressed` (misleading for a four-state readout), `aria-live` (20 Hz speech churn).
- **Inside focus ring for slot buttons** (`outline-offset: -6px`, 2 px clear of the 2 px accent ring; the -4 px value touches the ring): the full-bleed button puts the default outside outline past the grid edge where `deck-page`'s `overflow: hidden` clips it. Rejected: an outside outline with grid padding (changes the Story 1 layout and its fit assertions), `overflow: visible` on the page.
- **Persistent button root and state-key DOM skip** (Gemini confirmed): `lastKey` starts `undefined`, the art nodes are created once, only a state-key change writes, focus survives art/placeholder and state transitions. Rejected: rebuilding the face per state (focus loss, churn), writing on every snapshot.
- **Static files copied to `dist/site/icons/` with absolute `/icons/...` URLs, no preload, no data URIs** (Gemini confirmed): works on the production page and on the harness page (`/__harness__/deck.css` on 8429), keeps `deck.css` readable, served as `image/svg+xml` by the existing `FileWebAssets`. Rejected: relative URLs (resolve to `/__harness__/icons/...` in the harness), webpack asset modules with data URIs (base64 blobs in the CSS, no caching), preload links (a fetch on every page even without a gear tile).
- **Harness fulfils `/icons/*.svg` from `dist/site/icons/`** (Gemini catch): the route serves the mask files from `dist/site/icons/` explicitly (a missing icon fails the route); measured in Task 34, without the route the same-origin fetch reaches the real 8429 server and still loads under the narrow WebSockets-only Local Network Access flag (no `ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`), so Task 38 pins the route with a served-icons assertion. Rejected: widening the harness flag to `--disable-features=LocalNetworkAccessChecks` (loses the narrow scope the Story 2/16 notes deliberately kept).
- **Two more servers 8433/8434** (Gemini confirmed) instead of changing 8431/8432: Story 5's real-page specs pin slots 1..14 as empty placeholders there. A shared multi-button pair comes with Story 7/8.
- **CIG licence notice shipped with the icons; Material settings glyph attributed too**: `Icons/LICENSE.md` copied to `dist/site/icons/LICENSE.md`, `LICENSES/Apache-2.0.txt` at the root; closes the Task 5 Minor 2 attribution gap without changing the settings button. Rejected: replacing the settings glyph with an own drawing in this story (Story 1 surface, not needed for attribution).
- **Test hygiene batch (Task 33) before the acceptance spec**: the remaining `sentMessages` assertions in `story-3-acceptance.spec.ts`, the `EMPTY_SLOT_STATE` copies, the callback selector literals, the duplicated Tab-walk and action-recorder blocks, the `ButtonFace.test.ts` blank-caption title and the 0-based "Slot n" wording in `ServerConfig` are closed first, so the Story 6 specs reuse the shared helpers.
- **Doc wording fix**: the Story 5 design's Gemini bullet now says `story-4-acceptance.spec.ts` dropped its one `sentMessages` length assertion and the `snapshotsBefore` declaration; the second assertion lives in `story-3-acceptance.spec.ts` and is removed in Task 33, which also corrects the Task 28 Implementation Notes wording.
- **Task 31 amendment (DOM-skip harness test)**: a state-to-state change is CSS-only (only `data-state` and `aria-label` on the face root change; `<gear-art>` stays in the content), so the DOM-skip test asserts zero content-subtree records after `deployed -> retracting` and content records only on the two art <-> placeholder swaps; the mutation checks split accordingly (`replaceChildren` on every state change breaks the zero-content assertion, dropping the state-key skip breaks the identical-snapshot root assertion). Released by Gemini (recorded in `.agent/MEMORY.md`).
- **Task 35 amendment (defect fix: DOM-compared content swap, absolute `<gear-art>`)** (Gemini confirmed): the content write compares the wanted child with `content.firstElementChild` instead of a `showingArt` flag, and the art box is made definite by `button-face-content { position: relative }` plus `gear-art { position: absolute; inset: 0 }`. Rejected: `showingArt: boolean | undefined` (fixes the cold start but keeps a second source of truth beside the DOM that can drift again), a definite grid track on the shared `button-face-content` (`grid-template-rows: minmax(0, 1fr)` or dropping `align-content: center` stretches QDRIVE's first value line and pushes its second into an implicit row, reopening Story 5's layout and fit assertions), `align-self: stretch` on `gear-art` (the auto row stays content-sized). Dismissed with a probe: adding `max-block-size: 100%` to `gear-art-glyph` (it duplicates the definite `block-size: 100%`; the existing `max-inline-size: 100%` does not clamp a taller-than-wide slot either, because the glyph's grid column grows with it, and the deck is landscape only). Released by Gemini (recorded in `.agent/MEMORY.md`).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes - build it this way", no Blocker/Major). Taken in from turn 2: the harness icon route registered last, pathname stripped, resolving strictly inside `dist/site/icons/` so a missing icon fails loudly and the site build runs before the harness specs (`test:functional` already does); `getComputedStyle(...).maskImage` asserted by the resolved pathname suffix with `mask-repeat: no-repeat`, `mask-position: center` and `mask-size: contain` pinned; `lastKey` initialised to `undefined`; `outline-offset: -6px` for the real 2 px gap (the -4 px value touches the accent ring; the ring/glyph outline corners checked at both viewports); the 8433 cycle walk ordered as the demo script (retracted, deploying, deployed, retracting, unavailable) with explicit 8 s polls and no step-0 assumption; the unavailable `—` contrast re-measured (4.60:1) and the registry tests checked (only `find` lookups, no size pin); focus persistence asserted on the same DOM node across state and placeholder swaps; `.gitattributes` checked with `git check-attr text`; the 1-based "Slot n" message and its `ServerConfig` tests; `GEAR OFFLINE` contrast on 8434 (word 3:1, caption 4.5:1); the future shared multi-button server pair note. Taken in from turn 1: CSS mask over the byte-identical SVGs instead of inline path data or derived files; the glyph/colour/chevron mapping with redundant cues; bottom-right chevron clear of the warning badge; `aria-label` instead of visually hidden text; no `aria-pressed`, no `aria-live`; the state-key DOM skip with a persistent root; 8433/8434 instead of touching 8431/8432. Open (Nit, recorded as follow-ups): forced-colors mode limitation of the masked art; the physical-phone check of the gear art, chevron and focus ring at 1080 x 490; the real-game tap and live `ListTriggerableActions` check for `v_toggle_landing_system`; the QDRIVE `GM` choice; the Story 8 seed reconciliation.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, codec, mapper, telemetry or server change - `gear` is already mapped and validated and `gear-toggle` is already in `DeckCommands`. Configuration changes are two Playwright servers and their layout constant.
- Caveat: no real game is available here; the four states are exercised with the demo cycle (8433) and crafted harness snapshots. The live `ListTriggerableActions` check for `v_toggle_landing_system` and a real deploy/retract tap remain manual (the local LIVE client's `actionmaps.xml` lists the action).
- Caveat: the only assignment path is the `STARCONTROL_LAYOUT` seed until Story 8; the edit-mode precondition is a `test.skip` naming Story 8.
- Risk: the art depends on CSS `mask-image` and on the two icon files in `dist/site/icons/`; a missing file leaves the glyph invisible without a page error - covered by the 8433/8434 tests asserting 200 `image/svg+xml` for both icon URLs, the harness icon route (fails on a missing file) and its Task 38 served-icons pin.
- Risk: the inside focus ring, the chevron and the glyph at 1080 x 490 - pinned by fit, overlap and contrast assertions at both viewports; only CSS `clamp()` values move.
- Risk: suite time grows (two more servers, a cycle walk of up to ~10 s per viewport, six harness tests); the shared helpers from Task 33 and the harness icon route keep the specs small.
- Accepted limitation: the masked art is not visible in OS forced-colors mode (recorded as a follow-up).

## Technical Design — User Story 7: Decouple toggle

### Scope and how the story is sliced

Story 7 is the second interactive toggle button: `decouple-toggle` with the caption `DECOUPLE`, reading `game.vehicle.ifcsCoupled` and sending the `decouple-toggle` command word (`v_ifcs_vector_decoupling_toggle`). It shows the two flight modes as state words with a state-coloured ring and word, extends the shared foundations the story depends on (a shared no-data placeholder constant, a single deck-server list with the multi-button test pair 8435/8436 instead of another port pair, offline servers that pin the demo flag), and closes the Story 6 review follow-ups the next specs build on.

Delivered: `NO_DATA_TEXT` in `ButtonFace.ts` (the three display modules keep their alias exports); the pure `decoupleDisplay.ts`; the `DecoupleTogglePlugin`, its registration in `createDeckButtonRegistry()` and the state styles in `deck.css`; the `ifcsCoupled` option in `stateSnapshots.ts`; the shared `test/functional/support/deckServers.ts` list, `playwright.config.ts` built from it with `STARCONTROL_DEMO: ''` on every offline entry, Playwright servers 8435 (demo + shared layout) and 8436 (offline + shared layout); `decouple-toggle-harness.spec.ts`; `story-7-acceptance.spec.ts`; the review follow-up hygiene (Task 38: `FileWebAssets` `.md` type, harness icon-route pin, shared geometry/contrast helpers, test fixes).

Not in this story: edit mode, the button picker and persisted assignment (Story 8; the `STARCONTROL_LAYOUT` seed is the assignment path), per-mode glyphs for coupled/decoupled, sounds or haptics, CIG fonts, a live `ListTriggerableActions` verification (manual), a shared state-colour palette (rule of three: the nominal/amber hex values stay per-button tokens), the gear art's forced-colors gap.

| AC | Coverage |
| --- | --- |
| 1 - assigned + `vehicle.flight.settings.ifcs_coupled`: `active` true -> coupled state, false -> decoupled state, clearly distinguishable | `decoupleDisplay.test.ts` (`true`/`false` -> words, keys, accessible names; `null`/`undefined` -> NO DATA); `decouple-toggle-harness.spec.ts` (state word, ring colour, word colour, `data-state`, `aria-label`); `story-7-acceptance.spec.ts` AC 1 at both viewports (the states differ by word, colour and name; fit incl. `DECOUPLED` at 1080 x 490; contrast); real page 8435 (both state words and the placeholder within one demo cycle). |
| 2 - a tap sends the decouple command word; the game toggles; the shown state changes only when telemetry reports it | harness (trusted click, Enter and Space -> exactly one `POST /action` with `{"command":"decouple-toggle"}`; accepted -> no warning and the word, colour and name unchanged until the next snapshot; the next snapshot moves them; refused -> the warning appears and clears); acceptance harness and 8435 real tap (real POST, 200 accepted, no warning, a further demo cycle shape observed); `DeckCommands.test.ts` pins `decouple-toggle -> v_ifcs_vector_decoupling_toggle` (Task 19). |
| 3 - no coupled setting -> `—` dimmed, stays tappable; a tap is sent; a refusal is shown as in Story 4 | harness: `ifcsCoupled: null` (including as the first snapshot of a fresh slot - cold start) and no vehicle -> `data-state="unavailable"`, one `<button-face-value>` `—`, the native `<button type="button">` root, `aria-label="DECOUPLE NO DATA"`, muted value (>= 4.5:1) and edge ring; tap sends the command; a refused answer shows the warning then clears; acceptance the same at both viewports. |
| 4 - caption `DECOUPLE` | `createDeckButtonRegistry.test.ts`; harness and acceptance: caption `DECOUPLE` in both states, unavailable, and the offline banner `DECOUPLE OFFLINE` (8436). |
| "Given the button is assigned" | shared layout on 8435/8436 and slot 0 in the harness snapshots; edit-mode assignment is Story 8 (`test.skip`). |

### Coupled and decoupled: words, colour and ring (no CIG glyph)

- CIG icon check: `tools/sc-icons` has only one decouple glyph - `6-flight/v_ifcs_vector_decoupling_toggle__icon_common_gimbal_mode.svg` (813 B; the same glyph as `v_ifcs_vector_decoupling__icon_common_gimbal_mode.svg`), a dial with a circular arrow; there is no coupled counterpart. A single glyph cannot name both states without colour carrying the distinction alone, and the glyph means "decouple", so showing it while coupled would mislabel the state. StarDeck derives `ifcs_coupled_{unknown,off,on}.png` from that action tile (on = nominal green tint, off = desaturated slate, unknown = NO DATA band).
- Decision: the state art is the text word `COUPLED` / `DECOUPLED` in `<button-face-value>` (the QDRIVE text convention), with the ring and the word in the state colour; no new asset and no change to `View/Icons/`.

| telemetry `ifcsCoupled` | face `data-state` | visible word | ring (`--button-accent`) and word colour | accessible name |
| --- | --- | --- | --- | --- |
| `true` | `coupled` | `COUPLED` | `--decouple-coupled-color: #00e6b0` (nominal green) | `DECOUPLE COUPLED` |
| `false` | `decoupled` | `DECOUPLED` | `--decouple-decoupled-color: #fac848` (amber) | `DECOUPLE DECOUPLED` |
| `null` (no vehicle, no flight settings or unknown flag) | `unavailable` | `—` | existing unavailable variant: ring `--slot-edge`, value `--button-muted-color` | `DECOUPLE NO DATA` |

- Contrast on the tile `#1a222c`: coupled 9.89:1, decoupled 10.25:1 (both pass the 4.5:1 text threshold and the 3:1 ring threshold); muted `—` 4.60:1.
- Why green and amber: coupled is the nominal flight-assist default (the same nominal green as GEAR DEPLOYED); decoupled is the active override where the ship drifts without counter-thrust, so amber (caution) calls it out; the two words make the states distinguishable without colour.
- CSS (scoped, no bare value rule, so a state rule cannot leak onto QDRIVE or the offline banner):
  - `:root`: `--decouple-coupled-color: #00e6b0; --decouple-decoupled-color: #fac848;` (literal hex, per-button tokens like the gear block; a shared state palette waits for a third repeat);
  - `deck-button > button[data-state="coupled"] { --button-accent: var(--decouple-coupled-color); }` and the `decoupled` twin; `deck-button > button[data-state="coupled"] button-face-value { color: var(--decouple-coupled-color); }` and the `decoupled` twin. The caption keeps `--button-caption-color`; `unavailable` keeps the existing rule.

### Display rules (`decoupleDisplay.ts`) and the shared no-data placeholder

Pure module `src/Application/Deck/View/Buttons/DecoupleToggle/decoupleDisplay.ts` (inside the view-tests glob):

```typescript
export const DECOUPLE_NO_DATA_TEXT = NO_DATA_TEXT;
export type DecoupleState = 'coupled' | 'decoupled';
export type DecoupleDisplay =
  | { readonly kind: 'unavailable'; readonly word: 'NO DATA' }
  | { readonly kind: 'state'; readonly state: DecoupleState; readonly word: 'COUPLED' | 'DECOUPLED' };
export default function describeDecouple(ifcsCoupled: boolean | null | undefined): DecoupleDisplay
export function decoupleDisplayKey(display: DecoupleDisplay): string
export function decoupleAccessibleName(caption: string, display: DecoupleDisplay): string
```

- `describeDecouple`: explicit `null`/`undefined` check first -> the frozen `unavailable` display; `true` -> frozen coupled (`COUPLED`), `false` -> frozen decoupled (`DECOUPLED`).
- `decoupleDisplayKey`: `unavailable` or `state:<state>` - the DOM-skip key.
- `decoupleAccessibleName(caption, display)`: `${caption} ${display.word}` -> `DECOUPLE COUPLED`, `DECOUPLE DECOUPLED`, `DECOUPLE NO DATA`.
- **Rule of three**: the em dash becomes `NO_DATA_TEXT` exported from `ButtonFace.ts` (next to `FACE_TEXT_SEPARATOR`); `quantumTravelDisplay.ts` and `gearDisplay.ts` keep their alias exports (`QUANTUM_TRAVEL_NO_DATA_TEXT`, `GEAR_NO_DATA_TEXT`) as `= NO_DATA_TEXT`, and `decoupleDisplay.ts` adds its own alias, so existing imports and tests stay unchanged. `ButtonFace.ts` touches `document` only inside its functions, so importing it in the Node display tests has no DOM effect (pinned by those tests).

### `DecoupleTogglePlugin` and the accessible interactive face

`src/Application/Deck/View/Buttons/DecoupleToggle/DecoupleTogglePlugin.ts`: `DECOUPLE_TOGGLE_BUTTON_TYPE = 'decouple-toggle'`, caption `DECOUPLE`, `command = 'decouple-toggle'`.

- `create(host)`: `createButtonFace({ caption, interactive: true })` - the native `<button type="button">` root appended to the host; `let lastKey: string | undefined`; no value DOM in `create` (the shell calls `update` synchronously right after).
- `update(state)`: `describeDecouple(state.game.vehicle?.ifcsCoupled ?? null)`; compute the key; equal -> return without touching the DOM (20 Hz snapshots); otherwise `lastKey = key`, `face.setState(display.kind === 'state' ? display.state : 'unavailable')`, `face.root.setAttribute('aria-label', decoupleAccessibleName(caption, display))`, `setFaceValues(face.content, [display.kind === 'state' ? display.word : DECOUPLE_NO_DATA_TEXT])`.
- `destroy()`: removes the face root. No listeners, no timers, no `stopPropagation`/`preventDefault`, never `disabled`/`inert`; the root is never recreated, so keyboard focus survives every state change.
- DOM write contract (the word is inside the content, unlike the gear art): an identical snapshot writes nothing (zero records on the root and on the content behind the slot `data-state` barrier); a state change writes the root (`data-state`, `aria-label`) and the content (`replaceChildren` with a fresh `<button-face-value>`); the same `<button>` node stays mounted and focused.
- Accessibility: the accessible name is the `aria-label` (`DECOUPLE <word>`), starting with the visible caption and matching the visible word for the two states (WCAG 2.5.3); `NO DATA` replaces the em dash; no `aria-pressed` (a telemetry readout, not a UI toggle state), no `aria-live`; the refusal badge is the shell's `role="status"` on the slot, outside the button; the inside focus ring (`deck-button > button:focus-visible { outline-offset: -6px }`) applies unchanged; the text states stay visible in forced-colors mode (the gear art's limitation does not apply).

### Registration, fixtures and the shared multi-button servers

- `createDeckButtonRegistry()` registers `QuantumTravelPlugin`, `GearTogglePlugin` and `DecoupleTogglePlugin`; the harness registry starts from it and adds the `stub-*` plugins (type `decouple-toggle` does not collide).
- `stateSnapshots.ts`: `OnlineStateSnapshotOptions.ifcsCoupled?: boolean | null`, default `true` - the value the builder already writes, so no existing snapshot changes.
- **Shared deck server list** (`test/functional/support/deckServers.ts`, pure - no `@playwright/test` import): `DeckServer { name, port, online, layout }`, `layoutEntries(layout)` (joins with `,`, `null` -> `''`), the layouts `EMPTY`, `QDRIVE`, `GEAR`, `SHARED` (`['quantum-travel', 'gear-toggle', 'decouple-toggle', ...12 nulls]`) and `DECK_SERVERS` with the eight entries 8429-8436 (the existing six with the same ports, modes and layouts, plus 8435 demo and 8436 offline with `SHARED`). `playwright.config.ts` maps `DECK_SERVERS` to `webServer` entries through one helper: `STARCONTROL_HOST`, `STARCONTROL_PORT`, `STARCONTROL_SITE_DIR`, `STARCONTROL_LAYOUT` always explicit, `STARCONTROL_DEMO: '1'` for online and `STARCONTROL_DEMO: ''` plus `STARCONTROL_GAME_PASSPHRASE: 'test-passphrase'`, `STARCONTROL_GAME_PORT: '1'` for offline - the empty string pins the merged Playwright env so an exported `STARCONTROL_DEMO=1` in the shell cannot turn an offline server into a demo server (Task 32 review Minor; `ServerConfig.readValue` trims a blank value to unset, so `''` selects game mode). The config imports the list as `./test/functional/support/deckServers.js`; the Playwright config loader resolves it to the `.ts` file (probed with a TS config importing `./playwright.config.js`, which listed the suite). `support/deckPage.ts` adds `SHARED_DECK_URL` (`http://127.0.0.1:8435/`) and `OFFLINE_SHARED_DECK_URL` (`http://127.0.0.1:8436/`); the specs import `SHARED` from `deckServers.js`.
- The Story 7 real-page specs run on the shared pair only: the layout puts `quantum-travel` in slot 0, `gear-toggle` in slot 1 and `decouple-toggle` in slot 2, so the 8435 page shows three real buttons side by side (display-only QDRIVE, interactive GEAR and DECOUPLE); slot indexes and the placeholder range are derived from the exported layout (`indexOf('decouple-toggle')`, entries `=== null`), so Stories 8/9 can append button types to `SHARED` without breaking the Story 7 assertions. The Tab order on 8435 is GEAR, then DECOUPLE, then Settings (a further interactive entry extends that order).
- Demo script coverage: the 12 steps show coupled (0, 2, 3, 5, 6, 8), decoupled (1, 4, 7, 10) and the no-vehicle placeholder (9, 11) in every 6 s cycle.
- `v_ifcs_vector_decoupling_toggle` evidence: the LIVE client's `actionmaps.xml` lists `<action name="v_ifcs_vector_decoupling_toggle">` and StarDeck binds the `ifcs_coupled` field's toggle to it (inverted: firing the action makes `ifcs_coupled` inactive); the live `ListTriggerableActions` check needs the running game and stays manual.
- Playwright now starts eight web servers (8429-8436) under `workers: 4`; each server still sees at most four `/state` sockets against its cap of 8. README `## Test` names eight servers 8429-8436. From Story 8/9 on, new button types extend `SHARED` instead of adding ports.

### Review follow-up hygiene (Task 38)

- `FileWebAssets`: `.md` -> `text/markdown; charset=utf-8` in the content-type map (plus a row in `FileWebAssets.test.ts`), so `/icons/LICENSE.md` displays instead of downloading (Task 29 review Minor).
- Harness icon route pin: `openDeckViewHarness` records the icon file names its route fulfils on the returned session (`servedIcons`, per call, no module state); `gear-toggle-harness.spec.ts` renders a gear-up and a gear-down state and asserts both glyph files were served through the route (Chromium fetches CSS mask URLs lazily, so the assertion runs after both states rendered). Without the route the mask fetches fall through to the real 8429 server and still load (measured in Task 34), so the pin is the assertion, not a failure.
- Shared spec helpers: `isInside` and `insetBox` move to `support/deckPage.ts` (with `boxOf` and `intersects`); `Surface`, `contrastOnTile` and `rgbStringOf` move to `support/contrast.ts`; `gear-toggle-harness.spec.ts` and `story-6-acceptance.spec.ts` import them (local copies removed) and the Story 7 specs reuse them.
- `story-6-acceptance.spec.ts`: `readGearFace` reads the tile background from the slot element (like the offline report); the AC 1 checks assert `aria-hidden="true"` on the glyph and the motion marker; the reconnect test requires `previousRoot` to be non-null before asserting it is disconnected.
- `gear-toggle-harness.spec.ts`: `sameSize` compares the box origin too (the art box equals the content box including x and y); the cold-start placeholder test drops the redundant third placeholder assertion.
- Doc wording: the Story 6 design's harness-route sentences (bullets and feasibility risk) now say the route serves the masks from `dist/site/icons/` explicitly and that Task 34 measured no Local Network Access block, with Task 38 pinning it by the served-icons assertion; Task 38 also corrects the Task 35 notes file count and dependency wording.

### Decisions and rejected alternatives

- **Text state words + state-coloured ring and word, no CIG glyph** (Gemini confirmed): the icon set has one decouple glyph without a coupled counterpart, so a glyph-based tile would make colour carry the distinction alone; `COUPLED` / `DECOUPLED` are legible without colour and match QDRIVE's text style. Rejected: the gimbal glyph on both states (means "decouple"; needs a marker to separate the states), the glyph only in the decoupled state (asymmetric tiles), colour-only (fails colour-blind recognition).
- **Coupled = nominal green `#00e6b0`, decoupled = amber `#fac848`** (Gemini confirmed): coupled is the nominal flight-assist default (same green as GEAR DEPLOYED); decoupled is the active drift override, called out in caution amber; slate-dim would read as off or broken and the shared cyan is neutral chrome and focus colour. Rejected: coupled cyan (blends with static chrome), coupled slate, decoupled slate (StarDeck's `off` look).
- **`aria-label` on all three states** (Gemini confirmed): `DECOUPLE COUPLED`, `DECOUPLE DECOUPLED`, `DECOUPLE NO DATA` - uniform with GEAR, caption first (Label in Name), `NO DATA` instead of the em dash, one attribute write per state change without set/remove branching. Rejected: content-computed names only (the placeholder would read `DECOUPLE —`).
- **Value colour scoped to `button-face-value`** (Gemini catch): `deck-button > button[data-state="coupled"] button-face-value { color: ... }` instead of overriding `--button-value-color` on the root, so a rule cannot leak onto QDRIVE or the offline banner; the ring stays `--button-accent` on the root.
- **`NO_DATA_TEXT` in `ButtonFace.ts`** (rule of three, Gemini confirmed): the third display module triggers the extraction; alias exports keep existing imports and tests unchanged; the module stays free of top-level DOM access.
- **Shared deck server list and multi-button pair 8435/8436** (Gemini confirmed): one pure `deckServers.ts` source for the config and the specs stops port sprawl and layout drift; `STARCONTROL_DEMO: ''` on offline entries closes the exported-env leak; slot indexes and placeholder ranges are derived from the exported layout so Stories 8/9 extend the pair instead of adding ports. Rejected: another single-button pair (two more ports for Story 8/9), leaving the duplicated `webServer` envelopes and the offline `STARCONTROL_DEMO` gap in place.
- **Per-button state colour tokens** (`--decouple-coupled-color`, `--decouple-decoupled-color` with literal hex like the gear block) instead of a shared semantic palette: the nominal green and the amber repeat for the second button; a shared state palette is extracted when a third button repeats them (rule of three).
- **Hygiene batch before the plugin (Task 38, after Task 37 because both edit `support/deckPage.ts`)** (Gemini catch): `.md` content type, icon-route pin, shared geometry and contrast helpers, the gear spec fixes and the notes wording are settled before the Story 7 specs reuse the helpers.
- **Doc wording fix**: the Story 6 design's harness-route bullet, decision bullet and feasibility risk bullet are corrected as described above (the route is pinned by the served-icons assertion; no Local Network Access block was measured).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes - build it this way", no Blocker/Major). Taken in from turn 2: the DOM-skip contract for a text-state plugin (identical snapshot zero records on root and content; a state change records on root and content with the same node mounted and focused, no zero-content claim as for gear); `DECOUPLED` width at 1080 x 490 named as a risk with fit assertions; `STARCONTROL_DEMO: ''` checked against `ServerConfig.readValue`; `deckServers.ts` free of Playwright imports and the config import (`./test/functional/support/deckServers.js`) verified with `npx playwright test --list` after wiring (the config loader resolves `.js` to `.ts`, probed with a TS config importing `./playwright.config.js`); `servedIcons` per harness session and asserted after both a gear-up and a gear-down state rendered; value colour selector anchored to `button-face-value`; Task 38 ordered after Task 37 because both edit `support/deckPage.ts`. Taken in from turn 1: words-only state + green/amber pairing; explicit `aria-label` on all three states; the shared 8435/8436 pair via `deckServers.ts` with layout-derived slot indexes and placeholder range; `NO_DATA_TEXT` in `ButtonFace.ts` with alias exports. Open (Nit, recorded as follow-ups): the physical-phone check of the DECOUPLE tile (fit of `DECOUPLED`, colour legibility); the real-game decouple tap and live `ListTriggerableActions` check for `v_ifcs_vector_decoupling_toggle`; the Story 8/9 Tab-order update when another interactive button joins the shared layout; the gear forced-colors limitation; the QDRIVE `GM` choice; the Story 8 seed reconciliation.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, codec, mapper, telemetry or server logic change (`ifcsCoupled` is already mapped and validated, `decouple-toggle` is already in `DeckCommands`). Changes outside the view: a `FileWebAssets` content-type entry, the Playwright config and the new test-support module.
- Caveat: no real game is available here; the two states are exercised with the demo cycle (8435) and crafted harness snapshots. The live `ListTriggerableActions` check for `v_ifcs_vector_decoupling_toggle` and a real decouple tap remain manual (the local LIVE client's `actionmaps.xml` lists the action).
- Caveat: the only assignment path is the `STARCONTROL_LAYOUT` seed until Story 8; the edit-mode precondition is a `test.skip` naming Story 8.
- Risk: `DECOUPLED` (nine characters) is the widest value word on the deck; fit assertions at 1080 x 490 pin it, and only the shared `button-face-value` clamp values would move if it does not fit.
- Risk: the Playwright config import from `test/functional/support/deckServers.js` relies on the config loader's `.js` -> `.ts` mapping (probed once; `npx playwright test --list` re-checks it in Task 37).
- Risk: eight web servers under `workers: 4` - each still sees at most four `/state` sockets; suite time grows by server start-up and the cycle walk per viewport.
- Accepted limitation (unchanged): the masked gear art is not visible in OS forced-colors mode; the DECOUPLE text states are unaffected.

## Technical Design — User Story 8: Operator mode buttons, edit mode and slot assignment

### Scope and how the story is sliced

Story 8, as extended by the user on 2026-12-30, delivers two halves that share one assignment path: the nine **operator mode buttons** (`operator-mode-<mode>`, CIG icons, active highlight from telemetry) and **edit mode with slot assignment**, including the server-side `PUT /layout` endpoint and a persisted layout file. It also activates the operator modes they need: the `operator-mode-*` command words in `DeckCommands`, listing metadata on the plugin contract (`title`, `icon`) and a registry listing, a browser layout client, and the shared palette extraction the rule of three calls for now.

Delivered: nine `DeckCommands` entries; nine CIG mode glyphs in `View/Icons/` with provenance; the pure `operatorModeCatalog.ts` and `operatorModeDisplay.ts`; `OperatorModePlugin` (one class, nine registered instances) and its styles; `ButtonPlugin.title`/`icon` and `ButtonPluginRegistry.plugins()`; the shared `--state-*` palette tokens; Core `LayoutDocument`, `LayoutStorage`, `LayoutClient`, `LayoutTransport`; `FileLayoutStorage`, `LayoutService`, `LayoutEndpoint`, `LayoutSender`, `BrowserLayoutTransport`; the `/layout` route, `STARCONTROL_LAYOUT_FILE`, startup reconciliation and the README/`.gitignore` updates; edit mode in `DeckPageView`, `DeckSlotView`, `DeckGridView`, `SettingsButtonView` and the new `DeckPickerView` (`<deck-picker>` with a native `<dialog>`); the shared layout with all nine modes on 8435/8436 and the editable server pair 8437/8438; the Story 8 acceptance and assignment specs; the five `test.skip`s replaced by real tests.

Not in this story: H2 Fuel and QT Fuel picker entries (Story 9; the picker list is derived from the registry, so the two entries appear as soon as their plugins register - delivered in Story 9: 14 production entries plus `Empty`, no skip left), a game UI or keybind change, which of the nine game action names are actually triggerable (manual live `ListTriggerableActions` check), a layout history or undo, per-device layouts (one layout for every device), authentication (LAN trust as documented in Story 4).

| AC | Coverage |
| --- | --- |
| 1 - the assignment list contains one button per seat mode with the game's icon and the mode name | `operatorModeCatalog.test.ts` (nine modes in enum order: type id, caption, title, icon file); `createDeckButtonRegistry.test.ts` (14 plugins in order after Story 9; 12 at Story 8 delivery); `picker-harness.spec.ts` (option buttons in registry order, nine mode options carry `<picker-icon>` with the mode mask, labels `Flight` ... `Salvage`, `Empty` last); `story-8-acceptance.spec.ts` on 8435 (the picker opens with exactly the 14 production entries plus `Empty`, no PUT; Story 9 replaced the former H2 Fuel/QT Fuel `test.skip` with the exact 15-option list). |
| 2 - `actor.state.operator_mode` highlights that mode's button and no other | `operatorModeDisplay.test.ts` (active only when the mode equals the reported mode); `operator-mode-harness.spec.ts` (per mode: `data-state="active"`, ring/glyph/marker colour, marker visible, `aria-label` `FLIGHT ACTIVE`; inactive otherwise); `story-8-acceptance.spec.ts` harness (nine tiles distinct by caption, mask file and title) and 8435 (one ~8 s observation of the demo cycle: each of the nine modes seen active at least once, `none` seen, never more than one active tile, the active tile always matches its mode). |
| 3 - a tap sends the command word of that mode; the highlight changes only with telemetry | `operator-mode-harness.spec.ts` (trusted click, Enter and Space -> exactly one `POST /action` `{"command":"operator-mode-flight"}`; accepted -> no warning, state unchanged until the next snapshot with another mode; refused -> warning appears and clears); `story-8-acceptance.spec.ts` on 8435 (real `POST /action` for an operator mode, 200 accepted, no warning, highlight keeps following the demo cycle); `DeckCommands.test.ts` pins the nine mappings. The live `ListTriggerableActions` check is manual. |
| 4 - no operator mode -> no highlight, buttons stay tappable; a refusal is shown as in Story 4 | harness: `operatorMode: null` -> all nine `data-state="inactive"`, no `disabled`/`inert`, tap sends the command, a refused answer shows `<deck-action-warning>` then clears; 8435: the `none` shape in the cycle observation (zero active tiles) and an accepted tap; 8436: `FLIGHT OFFLINE` banners. |
| 5 - a tap on Settings enters edit mode: visibly indicated, no action sent, every slot tappable | harness and 8435: click `Settings` -> page `data-edit-mode="on"`, `<edit-mode-indicator>` shows `EDIT MODE` while editing (empty in normal mode), the Settings button has `aria-pressed="true"`, all 15 slots carry the `[data-slot-edit]` button (`Assign slot N: <title>` / `: empty`), content children are `inert`, clicking a slot sends no `/action` and no warning (it opens the picker on the harness, closed with Escape), the overlay ring is drawn; in edit mode empty and offline slots compute `opacity: 1` so ring, edit button and focus outline render at full contrast while an offline slot's `<deck-offline-banner>` keeps `var(--slot-offline-opacity)` (`edit-mode-harness.spec.ts`); the grid box height is unchanged at both viewports. |
| 6 - a tap on a slot in edit mode opens the list of all assignable types | harness: clicking the slot's edit button opens the modal dialog titled `Assign slot N` with the options of the registry listing plus `Empty` (harness registry also lists the `stub-*` plugins); 8435: the exact production list with the nine mode icons. |
| 7 - picking an entry assigns it immediately, the list closes, edit mode stays | `picker-harness.spec.ts` (option click -> `PUT /layout` with the new slots, dialog closed, `data-edit-mode` still `on`; the server broadcast then re-renders the slot); `story-8-assignment.spec.ts` on 8437 (pick `Gear` -> PUT body -> slot 0 shows the GEAR tile while edit mode stays on). |
| 8 - a second tap on Settings ends edit mode and the buttons are active again | harness and 8435 (indicator hidden, `aria-pressed="false"`, edit buttons removed, `inert` cleared, focus ring back on the plugin buttons); harness: after leaving edit mode a tap on a button sends the action again; 8437: real tap accepted after leaving edit mode. |
| 9 - the same type in several slots shows that button in each | 8437: assign `Decouple` to slots 0 and 1 -> PUT body carries `decouple-toggle` twice, both slots show the DECOUPLE tile. |
| 10 - the server saves the assignment; it survives reload, reconnect and restart, applies to every device; the seed never overwrites a saved layout | `LayoutDocument.test.ts`, `FileLayoutStorage.test.ts`, `LayoutService.test.ts` (saved wins over seed, seed not written, restart = new storage and service over the same file, invalid file fails fast), `NodeWebServer.layout.test.ts` (PUT updates the store and broadcasts `/state` to two sockets; restart with the same file), 8437 (assignment visible in a second page without reload, after `page.reload()`), README/`.gitignore`/`ServerConfig` tests. |
| 11 - offline, edit mode assignment works as usual | `story-3-acceptance.spec.ts` AC 4 (replaced skip: harness offline snapshots, edit mode, pick -> mocked `PUT /layout`, the new offline snapshot shows the picked banner); `story-8-assignment.spec.ts` on 8438 (real offline server: pick `Quantum Travel` -> saved -> `QDRIVE OFFLINE`, reload keeps it). |
| "Given the button is assigned" (Stories 5/6/7) | Their `test.skip`s are replaced by harness tests: empty slots -> edit mode -> pick the type -> mocked PUT -> snapshot with the type -> the tile shows (`0:42` / `8.39 Gm`, the GEAR art, `COUPLED`). Story 4's edit-mode skip becomes a harness test: in edit mode a slot tap sends no `/action` and opens the picker; after leaving edit mode a tap sends the action. |

### Operator mode buttons: catalog, commands, icons

- **Catalog** (`src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts`, pure, inside the view-tests glob): the nine modes in `ActorOperatorMode` order (flight, combat, turret, missile, scanning, mining, quantum-navigation, refuel, salvage), each entry `{ mode, type, caption, title, icon }`:

| mode | type / command word | caption (tile) | title (picker) | icon (`/icons/...`, upstream `tools/sc-icons` path) |
| --- | --- | --- | --- | --- |
| flight | `operator-mode-flight` | `FLIGHT` | `Flight` | `icon_common_mode_scm_fly.svg` (`5-modes/v_set_flight_mode__...`) |
| combat | `operator-mode-combat` | `COMBAT` | `Combat` | `icon_common_mode_scm_gun.svg` (`5-modes/v_set_guns_mode__...`) |
| turret | `operator-mode-turret` | `TURRET` | `Turret` | `icon_common_turret.svg` (`4-seat/v_enter_remote_turret__...`) |
| missile | `operator-mode-missile` | `MISSILE` | `Missile` | `missile_bomb.svg` (`5-modes/missiles_mode__missile_bomb.svg`) |
| scanning | `operator-mode-scanning` | `SCANNING` | `Scanning` | `icon_common_mode_sca.svg` (`5-modes/v_set_scan_mode__...`) |
| mining | `operator-mode-mining` | `MINING` | `Mining` | `icon_common_mode_scm_min.svg` (`5-modes/v_set_mining_mode__...`) |
| quantum-navigation | `operator-mode-quantum-navigation` | `QUANTUM NAVIGATION` | `Quantum Navigation` | `quantum_travel.svg` (`5-modes/v_set_quantum_mode__quantum_travel.svg`) |
| refuel | `operator-mode-refuel` | `REFUEL` | `Refuel` | `icon_services_ship2ship_refuel.svg` (`5-modes/v_set_refuel_mode__...`) |
| salvage | `operator-mode-salvage` | `SALVAGE` | `Salvage` | `icon_common_mode_scm_sal.svg` (`5-modes/v_set_salvage_mode__...`) |

- **Icons**: the nine SVGs are copied byte-identical from `cig-oss/sc-stardeck-plugin` commit `a78d89f3...` under their upstream basenames into `src/Application/Deck/View/Icons/` (white fills, viewBox 32/40/64/130; blobs recorded in `Icons/LICENSE.md`); the existing `.gitattributes -text` rule and CopyPlugin `Icons/*.svg` glob cover them; the notice wording becomes "The Star Citizen icons in this directory" with nine more provenance rows. The existing harness icon route serves any `[a-z0-9_]+\.svg` from `dist/site/icons/` and now pins all eleven files through `servedIcons`.
- **Commands** (`Core/Actions/DeckCommands.ts`, command word = type id): `operator-mode-flight -> v_set_flight_mode`, `operator-mode-combat -> v_set_guns_mode`, `operator-mode-turret -> v_enter_remote_turret_1`, `operator-mode-missile -> v_set_missile_mode`, `operator-mode-scanning -> v_set_scan_mode`, `operator-mode-mining -> v_set_mining_mode`, `operator-mode-quantum-navigation -> v_set_quantum_mode`, `operator-mode-refuel -> v_set_refuel_mode`, `operator-mode-salvage -> v_set_salvage_mode`.
  - Evidence: the seven `v_set_*_mode` actions except missile are in StarDeck's `actions.toml`, a snapshot of the game's triggerable-action list, and in the 5.0.205 `english_global.ini` ("Set ... Operator Mode"); `v_set_missile_mode` appears only in the localisation ("Set Missile Operator Mode") and is unverified against `ListTriggerableActions`; no turret set-mode action exists in either source, so `v_enter_remote_turret_1` (present in the triggerable snapshot; the game's way into a remote turret) is the turret mapping - a semantic stretch flagged as unverified. Refusals surface as the Story 4 warning; the live check stays manual for all nine (Stories 6/7 pattern).

### Operator mode tile: display, visual and `OperatorModePlugin`

- Pure `operatorModeDisplay.ts`: `describeOperatorMode(mode, operatorMode)` -> `{ kind: 'active', word: 'ACTIVE' }` when `operatorMode === mode`, otherwise `{ kind: 'inactive', word: 'INACTIVE' }` (including `null`/`undefined`: no seat, on foot); `operatorModeDisplayKey` (`active` / `inactive`); `operatorModeAccessibleName(caption, display)` -> `FLIGHT ACTIVE` / `FLIGHT INACTIVE`; frozen displays. There is no `unavailable` state: AC 4 asks for no highlight and tappable buttons, not a placeholder.
- `OperatorModePlugin` (`View/Buttons/OperatorMode/OperatorModePlugin.ts`), constructed from a catalog entry (one class, nine registered instances): `type`, `caption`, `title`, `icon` from the entry, `command = type`; `create(host)` builds `createButtonFace({ caption, interactive: true })`, sets `data-button-type` = the type id on the face root (drives the per-mode mask and the picker icon), appends `<operator-art><operator-art-glyph aria-hidden="true"></operator-art-glyph><operator-art-marker aria-hidden="true"></operator-art-marker></operator-art>`; `lastKey` starts `undefined`; `update(state)`: `describeOperatorMode(entry.mode, state.game.actor?.operatorMode ?? null)`, skip when the key is unchanged, `setState('active' | 'inactive')`, `aria-label` = the accessible name; the art stays in place across state changes, so a state change writes only the root (zero content records, as for GEAR); `destroy()` removes the root; no listeners, no timers, never `disabled`/`inert`.
- Visual: `--operator-active-color` (nominal green) and `--operator-inactive-color` (idle slate); `deck-button > button[data-state="active"|"inactive"]` sets `--button-accent` and `--operator-mode-color`; `operator-art` is the same absolute box as `gear-art` (`inset: 0`, grid rows `1fr auto`), the glyph a height-bound mask square (`mask-image` per mode), the marker a rounded bar (`inline-size: 40%`, `block-size: clamp(0.25rem, 0.9vmin, 0.45rem)`) in the reserved second row, `visibility: hidden` when inactive so the layout does not shift. State is carried by colour (ring, glyph, bar), shape (the bar present only when active) and the accessible name - not colour alone.
- **Shared palette (rule of three)**: `:root` gains `--state-nominal-color: #00e6b0`, `--state-caution-color: #fac848`, `--state-caution-deep-color: #e88c28`, `--state-idle-color: #9fb0c2`; the existing gear and decouple tokens alias them (no computed colour changes; Story 6/7 tests stay green); the operator tokens alias nominal and idle.
- `createDeckButtonRegistry()` order: `QuantumTravelPlugin`, `GearTogglePlugin`, `DecoupleTogglePlugin`, then the nine `OperatorModePlugin`s in catalog order (12 plugins, pinned by test).

### Plugin listing metadata

- `ButtonPlugin` gains `readonly title: string` (assignment-list label) and `readonly icon: string | null` (icon file name below `/icons/`, or `null`). `ButtonPluginRegistry.register` rejects a blank title and an empty icon string (alongside the blank-caption check) and gains `plugins(): readonly ButtonPlugin[]` in registration order.
- Existing plugins: QDRIVE -> `Quantum Travel`, `null`; Gear -> `Gear`, `null`; Decouple -> `Decouple`, `null`. The harness stub plugins keep `title` = their caption and `icon: null`.

### Edit mode and the picker

- **State machine** (`DeckPageView`, the shell): `editMode` is client state (not part of `DeckState`). A single delegated click listener on `<deck-page>` (installed in `connectedCallback`): a click inside `<deck-settings-button>` toggles edit mode; in edit mode a click inside a `deck-slot` opens the picker for that slot. Entering edit mode: sets `data-edit-mode="on"` on the page, calls `settingsView.setEditMode(true)` and `gridView.setEditMode(true)`. Leaving: removes the attribute, `setEditMode(false)` on both. Edit mode survives snapshots and reconnects and is not persisted (a reload starts in normal mode).
- **Indicator**: `SettingsButtonView` renders an empty `<edit-mode-indicator>` before its button (always in the DOM, no text node in normal mode), inline in the slim bottom row; `setEditMode(true)` writes `EDIT MODE` into it and `setEditMode(false)` clears it with `textContent = ''`, so normal mode holds no text the Story 1 AC 4 document-wide text walk could find. The indicator rule carries text styles only (`display: block`, `min-block-size: 1em`, `margin-inline-end: auto`, `white-space: nowrap`, `line-height: 1`; no `visibility` toggle, no background/border/padding, no `aria-live`); the `1em` box stays below the 44 px gear button minimum and `margin-inline-end: auto` keeps the gear at the right edge, so the row height, the gear box and the grid box stay unchanged when toggling (pinned at both viewports). The button keeps the accessible name `Settings` and gets `aria-pressed="false" | "true"`; in edit mode it gets the caution-colour active style.
- **Edit controls** (`DeckGridView.setEditMode(editing)` -> `DeckSlotView.setEditMode(editing, slotIndex)`): in edit mode each slot has one full-size native `<button type="button" data-slot-edit>` appended as its last child, `aria-label` `Assign slot N: <plugin title>` (or `: empty` for a placeholder, also for an unknown type id the registry does not know); every other child of the slot gets `inert = true`, so the plugin host or the offline banner is not focusable or clickable and each slot has one tab stop. The edit button node is persistent: every content replacement in `DeckSlotView` goes through one private `setContent` that re-appends the edit button last, sets `inert` on the other children and only updates the button's `aria-label` when the slot title changes - 20 Hz snapshots and online <-> offline flips keep the node and its focus. Leaving edit mode removes the button and clears `inert`. Entering edit mode clears a visible `<deck-action-warning>` (its timer is cancelled). `dispatchTap` opens with a one-line `if (this.editMode) return;` gate beside the `isTrusted` and `closest('button')` checks (belt and braces: with the content inert the tap lands on the edit button).
- **Edit look** (`deck.css`): `deck-page[data-edit-mode="on"] deck-slot::after` draws an inset dashed caution-colour ring (`pointer-events: none`, `border-radius: inherit`); the edit button is transparent with the shared inside focus ring (`outline-offset: -6px`); `deck-settings-button[data-edit-mode="on"]` highlights the gear button. In edit mode empty and offline slots render at `opacity: 1` (`deck-page[data-edit-mode="on"] deck-slot[data-state="empty"], deck-page[data-edit-mode="on"] deck-slot[data-state="offline"]`): a slot `opacity` below 1 forms a compositing group, so the ring and the focus outline would otherwise be dimmed with the tile (2.83:1 / 2.35:1 at the empty-slot 0.4; 10.25:1 / 7.35:1 at 1); an offline slot's `<deck-offline-banner>` (which has no background of its own) keeps `opacity: var(--slot-offline-opacity)`, so the offline caption and word stay dimmed while every tile is a uniform edit target. Outside edit mode the slot opacities are unchanged. A small shared `View/EditModeAttributes.ts` owns `EDIT_MODE_ATTRIBUTE`/`EDIT_MODE_ON_VALUE` for the page and the settings view; the page's delegated click listener is added on connect and removed on disconnect; `DeckSlotView.sendCommand` shows the refusal warning only when `!this.editMode` (a refusal resolving after entering edit mode is dropped; leaving edit mode does not suppress it).
- **Picker** (`DeckPickerView`, `<deck-picker>`): created lazily by `DeckPageView` on the first slot tap in edit mode (so the page's children at load remain `deck-grid`, `deck-settings-button`, keeping the Story 1 structure assertions) and appended to the page; contains a native `<dialog>` with `padding: 0` and an inner `<picker-surface>` (so a click with `target === dialog` is the backdrop only). `open({ slotIndex, plugins, onChoose })`: heading `<picker-heading id=...>Assign slot N</picker-heading>` (`aria-labelledby`), `<picker-options>` with one native `<button type="button" data-button-type="<type>">` per registry plugin in order - `<picker-icon aria-hidden="true">` (masked via the per-type CSS rule) when `plugin.icon` is set, then the `plugin.title` text - followed by the `Empty` button (no `data-button-type`) and a `Close` button; `<picker-error role="alert" hidden>Could not save layout. Try again.</picker-error>`; `showModal()` (top layer, focus trap, Escape via `cancel`, focus restore to the edit button); `autofocus` on the first option; the options grid (`grid-template-columns: repeat(auto-fill, minmax(...))`) fits the 13 production entries with heading and Close inside 1080 x 490 without scrolling, labels wrap inside their buttons rather than clip.
- **Picking**: option click -> when a save is not running, disable all option buttons, remember an open token, `await onChoose(type | null)` (page: new slots from the last mirrored `slots` with the slot replaced by the type or `null`, then `layoutClient.saveLayout(newSlots)`). `'saved'` -> `dialog.close()` (native focus restore goes to the persistent edit button); `'failed'` -> show the alert text and re-enable the options (the dialog stays open for a retry). `Close`, Escape and a backdrop click close without saving. A save that resolves after the dialog was closed (Escape) or reopened for another slot is ignored through the token. If no snapshot has arrived yet (no `lastSlots`), the page does not open the picker.
- **Layout client**: `Core/Deck/LayoutClient.ts` (`saveLayout(slots): Promise<LayoutSaveOutcome>` with `'saved' | 'failed'`), `Core/Deck/LayoutTransport.ts` (`put(requestText): Promise<boolean>`), `Application/Deck/LayoutSender` (encodes with `encodeLayoutDocument`, `ok` -> `'saved'`, otherwise or a throw -> `'failed'`), `Infrastructure/Deck/BrowserLayoutTransport` (`fetch` `PUT /layout`, `Content-Type: application/json`). `DeckViewServices` gains `layoutClient`, wired in `BrowserMain` and the deck-view harness (`LayoutSender(new BrowserLayoutTransport('/layout'))`). The mirrored state stays the only source of button content: the picker never edits the slot optimistically; the server broadcast re-renders it.

### Server: layout document, persistence and the `PUT /layout` endpoint

- **Layout document** (`Core/Deck/LayoutDocument.ts`): `encodeLayoutDocument(slots)` -> compact JSON `{"slots":[...]}`; `parseLayoutDocument(text)` -> frozen-copy `SlotAssignment[]`, requiring an object with a `slots` array of exactly `DeckLayout.slotCount` entries, each `null` or a kebab-case button type id; the shared `isButtonTypeId` moves into `Core/Deck/ButtonTypeId.ts` and `ServerConfig`'s seed parser uses it (seed messages unchanged). Same format on the wire and in the file.
- **Storage port** (`Core/Deck/LayoutStorage.ts`): `read(): Promise<readonly SlotAssignment[] | undefined>` (`undefined` when no saved layout exists) and `write(slots): Promise<void>`.
- **`FileLayoutStorage`** (`Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts`): `read()` returns `undefined` only on ENOENT; any other error or an unparsable/invalid file throws with the resolved path (fail fast at startup - never silently overwritten by the next save); `write()` creates the parent directory (`mkdir recursive`; `dirname` `.` handled), writes `<file>.<pid>.<randomUUID()>.tmp` in the same directory and renames it over the target, removing the temp file when the write or rename fails.
- **`LayoutService`** (`Application/Deck/LayoutService/LayoutService.ts`): `start(seed)` reads the storage; a saved layout is applied (`store.changeSlots(saved)`, the seed is ignored) and returns `'saved'`; without a saved file a seed is applied and returns `'seed'`; neither returns `'unset'`. `start` never writes to disk (the seed stays an initial layout only; editing the env before the first save still works). `save(slots)` serialises saves through a tail promise (a failed save rejects its own caller but the chain is reset to a non-rejecting tail), writes the file first and only then calls `store.changeSlots(slots)`, so a failed write leaves the state unchanged. No button-type allowlist anywhere: unknown ids round-trip and show as placeholders. Concurrent saves from two devices are last-write-wins in arrival order.
- **Endpoint** (`Application/Deck/Controller/LayoutEndpoint.ts`, takes a `LayoutSave { save(slots): Promise<void> }`): `PUT` only (other methods 405 with `Allow: PUT`, `OPTIONS` included, no CORS headers); `Content-Type` media type `application/json` (415); body parsed by `parseLayoutDocument` (400 on any failure); on success 200 `application/json; charset=utf-8`, `Cache-Control: no-store`, body = the encoded saved layout; a thrown save (disk failure) is answered 500 `text/plain` `Internal error` without leaking the OS error. The 1024-byte body cap of `NodeWebServer` already bounds the request; the worst-case layout document (15 x `operator-mode-quantum-navigation`) is ~540 bytes and pinned by a unit test.
- **Router and config**: `DeckRequestRouter` gets `/layout` (third handler; non-PUT -> 405 `Allow: PUT`); `ServerConfig.layoutFile` from `STARCONTROL_LAYOUT_FILE` (unset/blank -> `starcontrol-layout.json` resolved against the working directory); `ServerMain` wires `FileLayoutStorage(config.layoutFile)`, `new LayoutService(store, storage)`, `await layoutService.start(config.deckLayout)` (replacing the direct seed call), `LayoutEndpoint(layoutService)` and logs one line (`StarControl layout: saved layout from <file>` / `initial layout from STARCONTROL_LAYOUT` / `empty`). Security is the existing local-host admission (Host `localhost` or IP literal, Origin equal to Host as an `http:` origin when present) and the 1024-byte cap; `PUT /layout` adds no authentication (LAN trust as in Story 4). README: `STARCONTROL_LAYOUT_FILE` row, the seed rule now implemented (a saved layout always wins; delete the file to fall back to the seed), and `.gitignore` gains `starcontrol-layout.json`.

### Test servers, fixtures and the replaced skips

- `support/deckServers.ts`: `SHARED_LAYOUT` becomes `quantum-travel`, `gear-toggle`, `decouple-toggle`, plus the nine operator mode type ids (12 assigned, 3 empty when Story 8 landed; Story 9 appended `h2-fuel` and `qt-fuel`, so the shared layout serves 14 assigned and 1 empty; built from the catalog lists); `DeckServer` gains `layout: readonly (string | null)[] | null` (`null` = no seed, env `STARCONTROL_LAYOUT: ''`) and `layoutFile` (`build/playwright-layouts/<port>.json` on every server, pinned so the default file in the repository root is never read or written by tests); two editable servers join: 8437 `edit demo` (online, no seed) and 8438 `edit offline` (offline, no seed). `playwright.config.ts` passes `STARCONTROL_LAYOUT_FILE`. Ten web servers 8429-8438 (README `## Test`), `workers: 4`; `build/` is wiped by `build:server` before each run, and the editable pair is reset through `PUT /layout` in its spec.
- `support/deckPage.ts`: `EDIT_DECK_URL` (8437) and `OFFLINE_EDIT_DECK_URL` (8438). `support/deckViewPage.ts`: `LAYOUT_ROUTE` (`**/layout`), `mockLayoutEndpoint(page, answer)` (records `{ method, contentType, body }` of PUT requests), `EMPTY_LAYOUT_VALUES`/`emptySlotsLayout()` helpers, picker/edit selectors (`EDIT_MODE_ATTRIBUTE`, `SLOT_EDIT_BUTTON_ATTRIBUTE`, `DECK_PICKER_TAG`, `PICKER_SURFACE_TAG`, `PICKER_HEADING_TAG`, `PICKER_OPTION_TAG`?) and an `openPickerForSlot` helper.
- `edit-mode-harness.spec.ts` (Task 47 spec, amended in Task 48): its test 5 clicks a slot centre in edit mode, which now opens the picker (AC 6), blocks the Settings click of `leaveEditMode` and could reach a real save; the test is amended (assert the `Assign slot 1` dialog opens, Escape closes it, assert focus is restored to the edit button and blur it, then the inert plugin-button focus/Enter check with the dialog still hidden, then leave edit mode and the one-POST positive control) and renamed accordingly; the whole spec registers `mockLayoutEndpoint` with a 500 guard in a `beforeEach` and test 5 asserts zero `/layout` requests; two tests are added: the edit-mode opacity/rendered-contrast check (empty and offline slot `opacity: 1`, offline banner `var(--slot-offline-opacity)`, ring and `--focus-color` contrast >= 3:1 via `contrastOnTile`, the old values restored after leaving) and the refused `/action` answer resolving after entering edit mode (no warning, edit button stays the last child). `edit-mode-harness.spec.ts` test 5 is the only existing spec click on a slot in edit mode (`story-3-acceptance.spec.ts` taps Settings twice without a slot tap in between). The other eight tests stay unchanged and the committed Task 47 task document is not edited.
- `story-7-acceptance.spec.ts` 8435 keyboard-order test derives the expected Tab sequence from `SHARED_LAYOUT` (skipping the display-only `quantum-travel` slot: GEAR, DECOUPLE, the nine operator tiles, then Settings), plus the two small helper cleanups (`contrastOfHexToken` -> `contrastOnTile(rgbStringOf(...))`, one `ACCEPTED_OUTCOME_BODY` constant).
- Replaced skips: `story-3-acceptance.spec.ts` AC 4 -> harness offline edit assignment (mocked PUT, new offline snapshot shows the picked banner); `story-4-acceptance.spec.ts` AC 1 / AC 5 -> harness edit-mode no-action test plus the positive control after leaving edit mode; `story-5/6/7` "Given the button is assigned" -> harness tests (empty slots -> edit mode -> pick -> mocked PUT body -> snapshot with the type -> the tile shows). The real editable-server flows live in the serial `story-8-assignment.spec.ts` (8437/8438 reset via `PUT /layout` with an explicit `Content-Type: application/json` in `beforeEach`).

### Decisions and rejected alternatives

- **Nine operator mode plugins from one class and a catalog, per-mode CIG glyph as a CSS mask** (Gemini confirmed): one class parameterised by the catalog entry keeps the nine registrations and tests small; the glyph set exists for all nine modes (unlike decouple); the mask is selected by `data-button-type` on the root, shared with the picker icon rule (the attribute selector is repeated on both sides of the selector list). Rejected: nine hand-written plugin classes (drift), text-only mode tiles (the AC asks for the game's icon and the mode name), inline SVG (duplicates the assets).
- **Active = nominal green ring/glyph plus an active bar; inactive = idle slate** (Gemini confirmed): ring and glyph alone would carry the state by colour; the bar in a reserved row is a shape cue without layout shift; the shared `--state-*` palette tokens are extracted now (rule of three: nominal/warning/idle appear in third button). The active bar sits in the second grid row (not a corner) to avoid the refusal badge zone. Rejected: colour-only highlight (colours-blind users cannot tell active from inactive), an em-dash unavailable state (AC 4 explicitly wants no highlight and tappable buttons), `aria-pressed` (telemetry state in `aria-label`, consistent with GEAR/DECOUPLE).
- **Command mapping with evidence, turret and missile flagged unverified** (Gemini confirmed): the eight `v_set_*_mode` names come from the game's localisation, seven of them also from StarDeck's triggerable-action snapshot; `v_enter_remote_turret_1` is the only triggerable turret action (a seat switch, flagged as a semantic stretch); `v_set_missile_mode` is localisation-only. Refusals show the Story 4 warning; a live `ListTriggerableActions` check decides whether any name needs replacing. Rejected: leaving turret/missile without a command (AC 3 says every mode button sends its command word), using `v_operator_mode_cycle_forward` (not a set).
- **Listing metadata on the plugin (`title`, `icon`) and registry `plugins()`** (Gemini confirmed): the picker list is derived from the production registry, so Stories 7/9 button types appear without a second list to maintain; the contract stays small and validated (`title` non-blank, `icon` non-empty when set). Rejected: a separate hand-written picker catalog (drift between registry and list), deriving the label from the caption (captions are tile abbreviations, e.g. `QDRIVE` vs `Quantum Travel`).
- **Edit mode = uniform overlay edit button per slot, inert content, one-line `dispatchTap` gate kept** (Gemini confirmed): every slot (button, offline banner, empty, unknown id) has exactly one tab stop and the same label shape `Assign slot N: <title>`; the plugin host is inert, so no plugin click can fire; the gate stays as belt and braces. Rejected: keeping plugin buttons focusable and gating only in `dispatchTap` (display-only and offline slots have no button; two interaction models; plugin buttons would be announced as their action while they open a picker), `aria-pressed`/role on the slot element (hand-rolled button semantics).
- **Lazily created `<deck-picker>` with a native `<dialog>` (`showModal`)** (Gemini confirmed): top layer, focus trap, Escape and focus restore come from the platform; lazy creation keeps the Story 1 page-children assertion and load-time structure untouched; `padding: 0` on the dialog with an inner `<picker-surface>` makes `target === dialog` a true backdrop test. Rejected: a custom non-modal panel with a hand-written focus trap, appending the picker at connect (changes the page's children at load and two Story 1 tests).
- **Picking saves through `PUT /layout`, the server broadcast re-renders; failed save keeps the dialog open with a disabled in-flight state and an alert** (Gemini confirmed): no optimistic slot edit (the mirrored state stays the only source), disabled options prevent double submits and out-of-order saves, an open token ignores results of a closed dialog, the alert is a `role="alert"` text instead of a silent no-op (the Story 4 warning badge stays reserved for game action refusals). Rejected: closing on click regardless (a failed save would look like a dead tap), an optimistic local update (diverges from the mirrored state).
- **`PUT /layout` with one Core layout document shared by wire and file; `FileLayoutStorage` atomic temp+rename; invalid saved file fails fast; seed never written** (Gemini confirmed): one validated format (`LayoutDocument`, strict `null` or kebab id, shared `isButtonTypeId`), only ENOENT means "no saved layout", a corrupt file stops startup with its path instead of being overwritten by the next save, and `start(seed)` never writes so the env seed stays an initial layout only. Rejected: falling back to the seed on a corrupt file (hides corruption, next save overwrites it), writing the seed at startup (changes behaviour when the env changes, creates files on read-only test servers), a second allowlist on the server (the seed has none; unknown ids show as placeholders).
- **Last-write-wins, no auth, 1024-byte body cap unchanged** (Gemini confirmed): two tabs saving concurrently keep arrival order; the existing admission (local Host, Origin = Host as `http:`) and body cap protect the write path; the worst-case layout document is ~540 bytes, pinned by a test.
- **Shared layout with the nine modes; editable server pair 8437/8438; per-server layout files under `build/playwright-layouts/`** (Gemini confirmed): 8435/8436 verify all nine mode tiles and the demo highlight cycle without adding ports; the editable pair needs no seed (env `''`) and its own files so builds never let a stray file override a seeded read-only server; the serial assignment spec resets through `PUT /layout` (with explicit `Content-Type: application/json`). Rejected: per-story port pairs (already replaced by the shared pair), editing on 8435/8436 (parallel specs would race).
- **`EDIT MODE` text exists only while editing; the empty `<edit-mode-indicator>` stays in the DOM** (Gemini confirmed): the delivered Story 1 AC 4 acceptance test walks every text node of `document.body` on the demo page in normal mode and expects none, so a hidden-but-present text node would fail it; writing the text in `setEditMode(true)` and clearing it keeps that test byte-identical, and the empty element with a `1em` box keeps the row and grid geometry. Rejected: an always-present hidden text node plus a relaxed Story 1 AC 4 helper that ignores hidden text (edits a delivered acceptance test, weakens its guard and adds an exception the AC does not state).
- **Story 9 caveat (H2 Fuel, QT Fuel)**: AC 6 names both entries, but their button types arrive with Story 9; the picker list is registry-derived, so the two entries appear when their plugins register; a `test.skip` in the picker list test names Story 9. Post-Story-9 state (Tasks 54/55): the two entries are registered last (`h2-fuel`, `qt-fuel`), the picker lists 14 production entries plus `Empty` (15 options on 8435, 22 in the harness), `SHARED_LAYOUT` serves 14 assigned and 1 empty, and no `test.skip` remains.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes - build it this way", no Blocker/Major). Taken in from turn 2: the 8435 cycle observation asserts each mode and `none` seen at least once and at most one active tile per sample (the 6 s cycle repeats modes in an 8 s window); the README ten-server sentence moves to Task 49 (Task 45 updates only the config row and the seed rule); the per-type mask selector repeats `[data-button-type=...]` on both sides of the comma; `operatorModeCatalog.ts` and `operatorModeDisplay.ts` stay in the view-tests glob and the registry order/count (12) is pinned; `LayoutService` resets its queue tail to a non-rejecting promise so one failed save cannot poison the chain; Task 46 checks every `DeckViewServices` construction site; the `EDIT MODE` indicator reserves its height so the grid box does not change when toggling; `setContent` clears `inert` when leaving edit mode and entering edit mode removes a live action warning; the picker guards an undefined last state; 8437/8438 resets send `Content-Type: application/json`, and no file is written for 8429-8436. Taken in from turn 1: uniform overlay + inert + kept `dispatchTap` gate; fail fast on a corrupt saved file, seed never written; picker stays open on failed save with disabled options and a `role="alert"` message; `v_enter_remote_turret_1`/`v_set_missile_mode` flagged unverified; settings name stable with `aria-pressed`; lazy picker, `<dialog>` with `padding: 0` + `<picker-surface>`, `PUT /layout`, default `starcontrol-layout.json`. Open (Nit, recorded as follow-ups): the manual live `ListTriggerableActions` check for the nine operator mode commands (turret/missile most likely to change); physical-phone check of the edit-mode look, the picker grid at 1080 x 490 and the operator captions (`QUANTUM NAVIGATION`); Story 9 adding H2 Fuel and QT Fuel to the picker and the two `SHARED_LAYOUT` entries; the gear forced-colors limitation; the QDRIVE `GM` choice; stale `createDeckButtonRegistry` fake tests if any assume the old size; `sitsInSlotOutsideButton` third copy and the cold-start page fixture note stay recorded. **Amendment 2026-12-30 (Task 47 indicator):** the Story 1 AC 4 conflict (a document-wide text walk on the demo page in normal mode rejects the hidden `EDIT MODE` text) is resolved by writing the text only while editing; submitted to the same session and released ("Yes — build it this way", no Blocker/Major). Taken in: text-only indicator styles with any frame scoped to `deck-settings-button[data-edit-mode="on"] edit-mode-indicator`, `min-block-size: 1em` + `white-space: nowrap` below the 44 px gear button with the gear kept at the right edge, `textContent = ''` leaving no stray text node in normal mode, the harness spec asserts `textContent` instead of visibility, no `aria-live` on the indicator; checked in the repository that no Story 1 test pins the children of `deck-settings-button`. **Amendment 2026-12-30 (Task 48):** the Task 47 spec `edit-mode-harness.spec.ts` test 5 clicks a slot centre in edit mode, which Story 8 AC 6 makes open the picker (the modal blocked its Settings click and an Enter could reach a real save); resolved by amending that one test (assert the `Assign slot 1` dialog, Escape, assert focus restored to the edit button and blur it, the inert focus/Enter attempt with the dialog still hidden, leave edit mode, the one-POST positive control, zero `/layout` requests) and adding a file-level `mockLayoutEndpoint` 500 guard in that spec and in `picker-harness.spec.ts`, instead of suppressing the picker; the Task 47 review follow-ups are folded into Task 48 (edit-mode slot opacity 1 with only the offline banner dimmed plus a rendered-contrast test in `edit-mode-harness.spec.ts`, the `!this.editMode` warning gate plus a late-refusal test, listener removal, shared `View/EditModeAttributes.ts`, `lastSlots` from `undefined`). Submitted to the same session in three turns and released ("Yes — build it this way", no Blocker/Major). Taken in: assert dialog visibility on the dialog (not on `display: contents` `<deck-picker>`), expect the 500 console error only in the intentional failed-save test through `expectedPageErrors`, assert route recordings against the test's own handle (LIFO), guard `assignSlot` on `lastSlots === undefined` (a named fail-fast error that the picker's catch turns into `'failed'`, so nothing is saved from an empty array), keep one stable click-listener reference; the narrow enter-and-leave-edit-mode-before-a-POST-settles sub-case stays out. The committed Task 47 task document is untouched.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core telemetry or mapper change (`operatorMode` is already mapped and validated). The server gains one endpoint, one config variable and a file-backed layout service; the view gains edit mode, a picker dialog and nine small plugins.
- Caveat: no real game is available; the nine mode buttons are exercised with the demo cycle (8435: flight, combat, scanning, quantum-navigation, mining, turret, missile, refuel, salvage, none) and crafted harness snapshots. Whether the nine game action names are triggerable - especially `v_enter_remote_turret_1` and `v_set_missile_mode` - is a manual live `ListTriggerableActions` check; a wrong name shows the Story 4 refusal warning.
- Caveat: H2 Fuel and QT Fuel picker entries are deferred to Story 9 (registry-derived; a `test.skip` names it) - delivered in Story 9 (Tasks 54/55): the two entries are registered last, the picker has 15 options on 8435 and 22 in the harness, and no `test.skip` remains.
- Risk: `QUANTUM NAVIGATION` is the longest caption and picker label; fit assertions at both viewports in the harness and picker specs pin it, only clamp values or a shorter caption move.
- Risk: the edit-mode overlay depends on `inert` (baseline) and on every slot content write going through one `setContent` path; a snapshot during editing must keep the edit button node and focus (pinned by a harness test across 20 Hz snapshots and online <-> offline flips).
- Risk: the serial assignment spec mutates 8437/8438; a failed run could leave a non-empty layout until the `beforeEach` reset, and builds must be wiped (`build/` is wiped by `npm run build`) so stale layout files do not override seeded servers.
- Risk: ten web servers under `workers: 4` and the ~8 s cycle observation per viewport grow the suite time.
- Accepted limitations (unchanged): no authentication on the LAN write path; the masked gear art is not visible in OS forced-colors mode (operator glyphs are masked too; the text states and edit controls are plain DOM).

## Technical Design — User Story 9: H2 and QT fuel arcs

### Scope and how the story is sliced

Story 9 is the last story: the display-only `h2-fuel` and `qt-fuel` buttons, drawn as E-F arcs with the percentage as a number. Both values are already mirrored since Task 9: `VehicleGameState.hydrogenFuel: number | null` and `quantumFuel: number | null` (0..1). `hydrogen_fuel` is a non-optional float, so a present `instruments` message without the field maps to `0` (a valid level, shown as `0%` critical); `quantum_fuel` is `optional`, so absent maps to `null` (a vehicle without quantum fuel capacity); no vehicle or no `flight` message gives `null` for both. No Core, codec, mapper, endpoint or server change: the story is a pure display module, one parameterised plugin registered twice, its CSS and the tests.

Delivered: `View/Buttons/Fuel/fuelDisplay.ts` (thresholds, rounding, clamping, display key, value text); `fuelCatalog.ts` (two entries: kind, type, caption, title); `FuelPlugin` (one class, two instances, `command: null`); the `<fuel-art>`/`<fuel-dial>`/`<fuel-arc>`/`<fuel-value>`/`<fuel-end>` DOM and its conic-gradient CSS; the `--state-critical-color` palette token, the fuel tokens and state rules; the registry entries `h2-fuel` and `qt-fuel` last; `SHARED_LAYOUT` with the two fuel types (14 assigned, 1 empty); the Story 9 `test.skip` in `story-8-acceptance.spec.ts` removed and the picker/shared-layout literals of Stories 7/8 followed; `fuel-harness.spec.ts` and `story-9-acceptance.spec.ts` at both viewports.

Not in this story: a fuel command (display only, AC 6), game thresholds (the agreed 25 % / 10 % are the product rule; StarDeck's `fields.toml` uses 50 % / 20 %), segmented wedges or rounded arc caps, CIG fuel icons (none exist for the arc in `tools/sc-icons`), animation, unit conversion, a separate `%` element.

### Acceptance criteria coverage

| AC | Proof |
| --- | --- |
| 1 - H2 Fuel shows hydrogen fuel as an E-F arc filled in proportion and the percentage as a number | `fuelDisplay.test.ts` (percent/fill/threshold table); `fuel-harness.spec.ts` (art, fill sweep in degrees, `70%` value, caption `H2 FUEL`, fit and contrast at both viewports); `story-9-acceptance.spec.ts` (harness and the 8435 demo) |
| 2 - QT Fuel shows quantum fuel in the same style and percentage | the same tests for `qt-fuel`; `createDeckButtonRegistry.test.ts` (types, captions, titles, icons, commands) |
| 3 - low <= 25 % orange, critical <= 10 % red, above 25 % cyan | `fuelDisplay.test.ts` boundary table; `fuel-harness.spec.ts` and `story-9-acceptance.spec.ts` (`data-state`, arc colour, ring accent, fill sweep, value text, contrast >= 3:1 arc and >= 4.5:1 text) |
| 4 - no `quantum_fuel` shows `—` on QT | harness `quantumFuel: null` with `hydrogenFuel: 0.9`: QT `unavailable` with one `—` and no art, H2 `90%` normal |
| 5 - no vehicle data shows `—` on both | harness `withVehicle: false` and `hydrogenFuel: null`; 8435 demo steps 9 and 11 |
| 6 - a tap on a fuel button sends no action | display-only `<button-face>` root and `command: null`; harness and real-page click/tap with zero `/action` after the negative settle and no warning; `Tab` never focuses a fuel tile |
| 7 - captions `H2 FUEL` / `QT FUEL` | catalog and registry tests; harness, 8435 and the 8436 offline banners `H2 FUEL OFFLINE` / `QT FUEL OFFLINE` |

### Fuel display rules (`fuelDisplay.ts`)

Pure module `src/Application/Deck/View/Buttons/Fuel/fuelDisplay.ts` (view-tests scope, so `npm test` runs it; imports only `NO_DATA_TEXT` from `ButtonFace.ts`):

```typescript
type FuelLevel = 'normal' | 'low' | 'critical';
type FuelDisplay =
  | { kind: 'unavailable' }
  | { kind: 'reading'; level: FuelLevel; percent: number; fill: number };
describeFuel(value: number | null | undefined): FuelDisplay
fuelDisplayKey(display: FuelDisplay): string
fuelValueText(display: FuelDisplay): string
LOW_FUEL_PERCENT = 25; CRITICAL_FUEL_PERCENT = 10;
```

- `unavailable`: `value` is `null`, `undefined` or not finite (the mapper already maps non-finite floats to `null`; the module stays total for direct calls). Rendered with the shared `unavailable` face state and a single `<button-face-value>—</button-face-value>` (`FUEL_NO_DATA_TEXT = NO_DATA_TEXT`, em dash U+2014).
- reading: `clamped = min(1, max(0, value))`; `percent = Math.round(clamped * 100)`; `fill = percent / 100` (the arc matches the printed number: `0.004` shows `0%` and an empty arc, not a sliver).
- **level is decided on the rounded percent** (Gemini confirmed): `percent <= 10` -> `critical`, `percent <= 25` -> `low`, otherwise `normal`. The printed number and the colour never disagree: `0.254` shows `25%` low (orange), `0.255` shows `26%` normal (JS `0.255 * 100 = 25.5` rounds up), `0.104` shows `10%` critical, `0.105` shows `11%` low. Rejected: classifying on the raw ratio (a tile could print `25%` in cyan or `10%` in orange and contradict the AC).
- `fuelDisplayKey`: `'unavailable'` or `${level}:${percent}`; `0.70` -> `0.72` changes, `0.701` -> `0.704` keeps `normal:70` and writes nothing (the 20 Hz DOM skip).
- `fuelValueText`: `—` or `${percent}%`.
- Frozen displays; thresholds and the boundary table pinned in `fuelDisplay.test.ts` (`1` -> 100 normal fill 1, `0.26` -> 26 normal, `0.255` -> 26 normal, `0.25` -> 25 low, `0.254` -> 25 low, `0.11` -> 11 low, `0.105` -> 11 low, `0.10` -> 10 critical, `0.104` -> 10 critical, `0.006` -> 1 critical, `0.004` -> 0 critical fill 0, `-0.5` -> 0 critical, `1.5` -> 100 normal, `null`/`undefined`/`NaN`/`±Infinity` unavailable).

### The E-F arc tile: DOM, CSS and `FuelPlugin`

- **Catalog** (`fuelCatalog.ts`, pure, in the view-tests glob): `FuelEntry { kind: 'hydrogen' | 'quantum'; type: ButtonTypeId; caption: string; title: string }`; `FUEL_ENTRIES` (frozen, hydrogen then quantum): `h2-fuel` / `H2 FUEL` / `H2 Fuel`, `qt-fuel` / `QT FUEL` / `QT Fuel`; `FUEL_BUTTON_TYPES`; default `fuelEntryFor(kind)` throwing `Unknown fuel kind "<kind>".`. `icon` is `null` for both (no arc asset exists in `tools/sc-icons`; the tile draws its own arc), so the picker entries carry no `<picker-icon>`.
- **`FuelPlugin`** (`FuelPlugin.ts`): `constructor(entry: FuelEntry)`; `type`/`caption`/`title` from the entry, `icon = null`, `command = null`. `create(host)` builds a display-only `createButtonFace({ caption, interactive: false })`, appends it to the host, and creates once: the art root `<fuel-art>` with `<fuel-dial>` holding `<fuel-arc aria-hidden="true">`, `<fuel-value>` (readable text), `<fuel-end data-end="empty" aria-hidden="true">E</fuel-end>` and `<fuel-end data-end="full" aria-hidden="true">F</fuel-end>`; and the cached no-data `<button-face-value>—</button-face-value>`. `lastKey` starts `undefined`.
- `update(state)`: `value = entry.kind === 'hydrogen' ? state.game.vehicle?.hydrogenFuel ?? null : state.game.vehicle?.quantumFuel ?? null`; `display = describeFuel(value)`; `key = fuelDisplayKey(display)`; equal -> return (zero writes). Otherwise `lastKey = key`; `face.setState(display.kind === 'reading' ? display.level : 'unavailable')`; reading: `root.style.setProperty('--fuel-fill', String(display.fill))` and `value.textContent = fuelValueText(display)` (write only when the text differs); unavailable: `root.style.removeProperty('--fuel-fill')` so no stale inline fill remains; the content swap compares `face.content.firstElementChild` with the wanted node (art root or no-data value) and replaces only when different - cold-start safe (the first `update` renders art or `—`), like `GearTogglePlugin` after Task 35. `destroy()` removes the face root.
- **DOM** per tile: `<button-face>` -> `<button-face-caption>H2 FUEL</button-face-caption>` + separator + `<button-face-content>`; a reading puts the art root there; `unavailable` puts one `<button-face-value>—</button-face-value>`.
- **CSS** (`deck.css`): the shared palette adds `--state-critical-color: #ff5a52` (the first red; the existing tokens are nominal `#00e6b0`, caution `#fac848`, caution-deep `#e88c28`, idle `#9fb0c2`); fuel tokens `--fuel-low-color: var(--state-caution-deep-color)`, `--fuel-critical-color: var(--state-critical-color)`, `--fuel-track-color: var(--slot-edge)`, `--fuel-arc-thickness: clamp(6px, 1.5vmin, 14px)`. Face state rules (scoped like the gear/decouple rules): `deck-button > button-face[data-state="normal"] { --fuel-color: var(--button-accent); }` (the default cyan `#4db8ff`, no new token), `[data-state="low"]` and `[data-state="critical"]` set `--button-accent` and `--fuel-color` to their token, so the ring follows the level; `unavailable` keeps the shared edge-ring/muted-value rule. Rig (probed in Chromium 161 at 1080 x 490):

```css
fuel-art { position: absolute; inset: 0; display: grid; place-items: center; }
fuel-dial { position: relative; display: grid; place-items: center; block-size: 100%; max-inline-size: 100%; max-block-size: 100%; aspect-ratio: 1; }
fuel-arc {
  grid-area: 1 / 1;
  display: block;
  inline-size: 100%;
  block-size: 100%;
  border-radius: 50%;
  --fuel-sweep: calc(var(--fuel-fill, 0) * 270deg);
  background:
    conic-gradient(from 225deg, var(--fuel-color) 0 var(--fuel-sweep), transparent var(--fuel-sweep)),
    conic-gradient(from 225deg, var(--fuel-track-color) 0 270deg, transparent 270deg);
  mask-image: radial-gradient(closest-side, transparent calc(100% - var(--fuel-arc-thickness)), #000 calc(100% - var(--fuel-arc-thickness)));
}
fuel-value { grid-area: 1 / 1; display: block; color: var(--button-value-color); font-weight: 700; font-size: clamp(0.95rem, 3vmin, 1.6rem); font-variant-numeric: tabular-nums; white-space: nowrap; line-height: 1; }
fuel-end { position: absolute; inset-block-end: 0; display: block; color: var(--button-caption-color); font-weight: 700; font-size: clamp(0.62rem, 1.6vmin, 0.9rem); line-height: 1; }
fuel-end[data-end="empty"] { inset-inline-start: 10%; }
fuel-end[data-end="full"] { inset-inline-end: 10%; }
```

- The arc spans 270 deg from bottom-left (225 deg) clockwise through the top to bottom-right (135 deg); the bottom quadrant is the gap with the `E` and `F` ends (E at the empty end, F at the full end). `--fuel-sweep` lives on `fuel-arc` (not `:root`) so it re-evaluates the `--fuel-fill` written on the root; the fill gradient is listed before the track gradient; `0` is `0 0deg, transparent 0deg` (no sliver) and `100` fills the full 270 deg. The dial is a `min(content height, content width)` square (109 px at 1080 x 490; value box ~30 x 18 px, fit inside the ring hole) and the whole art sits absolutely in the `position: relative` content box (the Task 35 lesson). Explicit `display` on every new tag.
- Probed computed values: `getComputedStyle(root).getPropertyValue('--fuel-fill')` returns the inline number (`0.22`); `getComputedStyle(arc).backgroundImage` serializes the substituted angles (`conic-gradient(from 225deg, rgb(232, 140, 40) 0deg, rgb(232, 140, 40) 59.4deg, rgba(0, 0, 0, 0) 59.4deg), conic-gradient(from 225deg, rgb(44, 57, 71) 0deg, rgb(44, 57, 71) 270deg, rgba(0, 0, 0, 0) 270deg)` for fill 0.22 = 59.4 deg); `--fuel-color` and `--button-accent` resolve to `#e88c28` in `low`.

### Registration, picker entries and the shared layout

- `createDeckButtonRegistry()` registers `new FuelPlugin(entry)` for `FUEL_ENTRIES` after the nine operator modes; order (14): `quantum-travel`, `gear-toggle`, `decouple-toggle`, nine `operator-mode-*`, `h2-fuel`, `qt-fuel` - the order Story 8 AC 6 names (Quantum Travel, Gear, Decouple, operator modes, H2 Fuel, QT Fuel, Empty).
- The picker is registry-derived, so the two entries appear with the titles `H2 Fuel` and `QT Fuel`, no icon, before `Empty`: 15 options on the shared page (14 + Empty) and 22 in the harness (14 + 7 stubs + Empty). Still 3 rows of 8 at 1080 x 490 in the harness and 2 rows on the shared page (fit pinned by the picker fit tests).
- `support/deckServers.ts`: `SHARED_LAYOUT = layoutStartingWith('quantum-travel', 'gear-toggle', 'decouple-toggle', ...OPERATOR_MODE_BUTTON_TYPES, ...FUEL_BUTTON_TYPES)` (imported from the catalog), 14 assigned + 1 empty; 8435/8436 serve it automatically. No new server ports; README unchanged.
- The specs that pin the lists: `story-8-acceptance.spec.ts` (`PRODUCTION_OPTIONS` + 2, `HARNESS_OPTION_COUNT` 22, `SHARED_OPTION_COUNT` 15, the "fourteen assignable buttons" test title, `SHARED_EDIT_LABELS` with `Assign slot 13: H2 Fuel`, `Assign slot 14: QT Fuel`, `Assign slot 15: empty`, the `SHARED_LAYOUT` expectation `[...PRODUCTION_OPTIONS.map(type), null]`, and the Story 9 `test.skip` removed); `picker-harness.spec.ts` (`OPTION_COUNT` 22, `PRODUCTION_OPTIONS` built with `...FUEL_ENTRIES`); `story-7-acceptance.spec.ts` derives placeholders and Tab stops from `SHARED_LAYOUT` and the registry (`command !== null`), so the two display-only types are skipped without a code change (verify only).
- Story 7's 8435 Tab-order test and Story 8's operator tests keep working because both derive from the registry and `SHARED_LAYOUT`.

### Display-only behaviour and accessibility

- `command: null` and the non-interactive `<button-face>` root: `DeckSlotView` attaches no dispatch listener, the tile is not focusable and a tap sends nothing. Story 9's specs assert a trusted click/tap sends zero `/action` requests after the negative settle and shows no warning; `Tab` never lands in a fuel slot.
- Accessible text: the face reads `H2 FUEL 70%` (caption, white-space separator, value text); `E`, `F` and the arc are `aria-hidden="true"`. No `aria-label` on `<button-face>` (a generic role must not be named), no `aria-pressed`, no `aria-live`; the colour never carries the information alone - the percentage is the readable, colour-independent cue (WCAG 1.4.1) and the arc is decorative emphasis.
- Contrast on the tile `#1a222c` (same formula as the earlier stories): normal cyan `#4db8ff` 7.35:1, low `#e88c28` 6.27:1, critical `#ff5a52` 5.22:1 (arc and ring >= 3:1 non-text threshold; all also >= 4.5:1); value `#e8eef5` 13.73:1, caption `#9fb0c2` 7.23:1, unavailable value `#7d8b99` 4.60:1, offline banner word/caption 5.06:1 (as before). The track `#2c3947` (1.36:1) is a decorative track, not information.
- Known limitation: the conic-gradient arc (a background image plus a mask) disappears in OS forced-colors mode, like the masked gear/operator art; the percentage text stays. Recorded as a follow-up.

### Tests and the replaced skip

- `fuel-harness.spec.ts` (own `pageErrors` fixture, `BROWSER_ARGS`, `VIEWPORTS` loop): reading tiles (state, fill, sweep angle, value, caption, art parts); the boundary table; `quantumFuel: null` (QT `—`, H2 value); `withVehicle: false` and `hydrogenFuel: null` (both `—`); the two hydrogen layers named apart (`hydrogenFuel: 0` is the mapper's absent-field-in-present-instruments case, `0%` critical; `hydrogenFuel: null` is the no-vehicle/non-finite case, `—`); cold start `—` <-> art; DOM skip for an identical snapshot and a repeated key (`0.701` -> `0.704`); value change (`0.70` -> `0.72`) keeps the same `<fuel-art>` node while the root `style` and the `<fuel-value>` text change, level change (`0.30` -> `0.25`) writes only the expected root/style/value updates, and `--fuel-fill` is empty after returning to `unavailable`; no `/action` on click and not focusable; fit, geometry and contrast at both viewports (dial square, arc = dial, value inside the hole incl. `100%`, E/F inside the dial, no content overflow); offline banner `H2 FUEL OFFLINE` / `QT FUEL OFFLINE`, no face, reconnect.
- `story-9-acceptance.spec.ts` (AC-named, both viewports): AC 1/2 (H2 and QT reading, E-F arc, percent, captions); AC 3 (threshold boundary states and colours); AC 4 (QT `—` with a vehicle, H2 unaffected); AC 5 (no vehicle, both `—`; `hydrogenFuel: null` vs `hydrogenFuel: 0` named apart); AC 6 (tap sends nothing, not focusable); AC 7 (captions in all states and offline); fit/contrast; 8435: first snapshot equals `SHARED_LAYOUT`, the two fuel slots show the demo values, the tiles are awaited to a non-empty state first, then an 8 s sample every 50 ms (the 6 s cycle repeats, so 8 s covers every step) read atomically inside one `page.evaluate` per tick: per sample `—` <-> `unavailable`, otherwise `data-state` equals the level of the printed percent and fill = percent / 100; H2 sees normal values, `22%` low and `—`; QT sees normal values, `8%` critical and `—`; a real tap on both tiles sends zero `/action`; 8436: `H2 FUEL OFFLINE` / `QT FUEL OFFLINE` banners, no `deck-button`/`button-face`, banner opacity 0.55, contrast, inert tap, not focusable.
- Existing specs updated with the layout: see the registration section. The single remaining `test.skip` (`story-8-acceptance.spec.ts`, file level) is replaced by the exact 15-option picker list on 8435.

### Decisions and rejected alternatives

- **One `fuelDisplay` for both fuels, level on the rounded percent** (Gemini confirmed): percent, fill, level and the display key all derive from one rounded integer, so the number, the arc sweep, the colour and the DOM skip never disagree (0.254 prints `25%` orange; 0.255 prints `26%` cyan; 0.004 prints `0%` with an empty arc). Rejected: classifying on the raw ratio (a printed `25%` in cyan contradicts the AC); separate H2/QT display modules (identical rules, drift).
- **Continuous 270 deg conic-gradient arc with a radial-gradient mask (no SVG, no segments)** (Gemini confirmed): pure CSS, no SVG namespace in the plugin, crisp at 109 px and 311 px, the sweep angle serializes in `backgroundImage` and is directly assertable; `--fuel-fill` written on the root, `--fuel-sweep` declared on `fuel-arc`. Rejected: the reference's segmented wedges (quantize the fill, cramped in a 109 px dial, needs a repeating mask or 20 elements), an inline SVG arc with `pathLength`/`stroke-dashoffset` (namespace DOM, an extra SVG-bearing element), a conic gradient without a mask (a pie, not an arc).
- **Colours: cyan = the existing accent, orange = `--state-caution-deep-color`, red = the new `--state-critical-color`; white number; the ring follows the level** (Gemini confirmed): one new literal (`#ff5a52`, 5.22:1), the low colour reuses the palette's orange instead of adding a second amber; the number stays white (13.73:1) because tinted digits are harder to read in a dark cockpit and the number is the colour-independent cue; the ring carries the same warning colour as the arc. Rejected: `--state-caution-color` amber for low (the AC says orange; amber is the edit-mode/decouple colour), colouring the number (lower contrast, colour-only warning), a ring that stays cyan (weaker at-a-glance warning).
- **`command: null`, display-only `<button-face>`, no `aria-label`** (as Stories 5-7): a tap sends nothing by construction; the accessible text is `H2 FUEL 70%` with `E`/`F` and the arc hidden; no focus stop that does nothing. Rejected: an interactive button with a no-op command (a dead control), naming the generic `button-face` with `aria-label`.
- **Clear `--fuel-fill` on `unavailable`** (Gemini catch): no stale inline property on the root when the arc is not shown; `—` uses the shared muted rule. Rejected: leaving the previous fill inline (harmless today, misleading in snapshots and DOM checks).
- **Fuel tiles join `SHARED_LAYOUT` (8435/8436) and the Story 8 skip is removed**: the shared pair exercises both real tiles on the demo cycle (H2 normal -> `22%` low -> `—`; QT normal -> `8%` critical -> `—`; the cycle has no H2 critical and no QT low step) and the offline banners; the picker gains its two entries with no code beyond the registry; no new servers or ports. Rejected: a new fuel server pair (port sprawl; the shared pair already covers the story), keeping the two types out of the layout (the real page would not show the new buttons).
- **The two fuel plugins are last in the registry** (one class, two entries, shared with the catalog like the operator modes): the picker order matches Story 8 AC 6, the titles `H2 Fuel`/`QT Fuel` differ from the tile captions like the other buttons (`GEAR`/`Gear`).
- **Review hygiene in the same story (Task 53)**: the duplicated operator/picker/edit/layout reading helpers and the mutation probe move into `support/deckViewPage.ts` before the fuel specs are written, so the new specs import them instead of adding a fifth copy (picks up the Task 43 Minor, the Task 50 Minor 2, the Task 51 Minor and the Task 40 `sitsInSlotOutsideButton` Nit).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes — build it this way", no Blocker/Major). Turn 1 answered "Yes — build it this way" (continuous arc without segments, level on the rounded percent, white number with coloured arc and ring) and its catches were taken in: `--state-caution-deep-color` is the existing token name (the low token aliases it); `--fuel-sweep` is declared on `fuel-arc` and `--fuel-fill` is removed (`style.removeProperty`) when the tile becomes `unavailable`; `fuel-dial` carries `max-block-size: 100%` beside `max-inline-size: 100%`, the fill gradient is listed before the track gradient, and `0%`/`100%` are probed for a sliver/seam; the picker fits with 15 entries at 1080 x 490 (22 in the harness, still 3 rows of 8) and the Story 7/8 specs are audited for hardcoded 12-assigned / 3-empty expectations; the proto presence asymmetry (absent `hydrogen_fuel` inside present instruments = `0` -> `0%` critical, absent `quantum_fuel` = `null` -> `—`) is covered beside the cold-start and repeated-key (`0.701` -> `0.704`) cases; the 8435 cycle assertions name every level the demo cycle actually produces with an 8 s window. Turn 2 (release) took in: Task 55 deletes the transitional `TWELVE_PRODUCTION_TYPES` constant outright; the two-hydrogen-layer cases are named apart in the harness and acceptance specs; the 0.70 -> 0.72 update keeps the same `<fuel-art>` node and `--fuel-fill` is empty after `unavailable`; the picker checks both horizontal fit (`Quantum Navigation`) and total height for the 22-option harness picker and the 15-option shared picker at 1080 x 490; the 8435 sample loop awaits a non-empty state on both fuel tiles first and reads state, text and fill atomically inside one `page.evaluate` per tick; `layoutSlotIndex` stays pure in `deckServers.ts` (no `@playwright/test` import, so `playwright.config.ts` keeps loading it); Task 55 scans for any remaining hardcoded 12/3 slot counts (the 8435 Tab walk is unchanged because the fuel types are display-only).
- **Picked up from review follow-ups**: the helper consolidation Nits of Tasks 43, 50 and 51 and the `sitsInSlotOutsideButton` Nit of Task 40 (Task 53); the Story 9 `test.skip` and the fuel picker entries (Tasks 54/55). Not picked up here and still open: the manual live `ListTriggerableActions` checks, the real-game taps, the physical-phone checks (fuel tiles added to that list), the `GM` choice, the Task 44 `FileLayoutStorage` read-error wording, the Task 48 failed-save focus minor and the narrow edit-mode sub-case, the Task 39 `NodeStateSocket` flake note, the `--repeat-each=2` note for the serial assignment spec (the fuel specs are read-only and repeat safely), and the remaining recorded Nits.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, codec, telemetry, mapper, server or endpoint change. The view gains one pure display module, one catalog, one plugin class registered twice, one palette token and the arc CSS; the tests gain one harness spec, one acceptance spec and the list updates of Stories 7/8.
- Caveat: no real game here; the demo cycle and crafted harness snapshots exercise every level the cycle produces (the cycle has no H2 critical step and no QT low step; those come from harness snapshots). A real-game check of the two telemetry fields against the HUD stays a manual check.
- Caveat: the reference E-F arc is a segmented dial; this design draws a continuous 270 deg arc (Gemini confirmed) - a visual difference, not an AC deviation ("an E-F arc filled in proportion to the value").
- Risk: `100%` inside the 109 px dial at 1080 x 490 - the fit check pins the value box inside the ring hole for `100%`; only the clamp values or the ring thickness move.
- Risk: the `aria-hidden` `E`/`F` letters are small (~9.9 px at 1080 x 490) - decorative ends of the arc, contrast 7.23:1; the phone check covers the look.
- Risk: the forced-colors limitation of masked/conic-gradient art is inherited (the percentage stays readable).
- Caveat: the Story 7/8 layout literals are updated with the layout (Task 55); a missed literal shows up as a failing story-7/8 test at both viewports.

## Task Breakdown

### User Story 1 — Deck page and slot grid

- [x] [Task 1 — Project scaffold, toolchain and deck layout](./Tasks/Task-01-ProjectScaffold.md) — depends on: none — size: S
- [x] [Task 2 — Core deck state, store and state message codec](./Tasks/Task-02-DeckStateAndCodec.md) — depends on: Task 1 — size: M
- [x] [Task 3 — HTTP server and deck page serving](./Tasks/Task-03-HttpServing.md) — depends on: Task 1 — size: M
- [x] [Task 4 — WebSocket state stream on the server](./Tasks/Task-04-StateStreamServer.md) — depends on: Task 2, Task 3 — size: M
- [x] [Task 5 — Site bundle, deck page shell and landscape layout](./Tasks/Task-05-DeckPageShell.md) — depends on: Task 3 — size: L
- [x] [Task 6 — Button plugin seam and slot placeholder](./Tasks/Task-06-PluginSeamAndPlaceholder.md) — depends on: Task 5 — size: S
- [x] [Task 7 — Browser state stream client and mirror](./Tasks/Task-07-BrowserStateClient.md) — depends on: Task 4, Task 5 — size: M
- [x] [Task 8 — Story 1 acceptance tests](./Tasks/Task-08-AcceptanceTests.md) — depends on: Task 6, Task 7 — size: M

### User Story 2 — Live state on the deck

- [x] [Task 9 — Mirrored game state, codec validation and Core import gate](./Tasks/Task-09-GameStateAndCoreGate.md) — depends on: Task 8 — size: M
- [x] [Task 10 — Game connection config, telemetry port and frame mapper](./Tasks/Task-10-TelemetryPortAndMapper.md) — depends on: Task 9 — size: M
- [x] [Task 11 — gRPC telemetry client and vendored protos](./Tasks/Task-11-GrpcTelemetryClient.md) — depends on: Task 10 — size: L
- [x] [Task 12 — Reconnect timing, demo telemetry source and collector](./Tasks/Task-12-CollectorAndDemoSource.md) — depends on: Task 9, Task 10, Task 11 — size: M
- [x] [Task 13 — `/state` hardening](./Tasks/Task-13-StateStreamHardening.md) — depends on: Task 9 — size: S
- [x] [Task 14 — Browser stream reconnect and mirror rework](./Tasks/Task-14-BrowserReconnect.md) — depends on: Task 9, Task 12 — size: M
- [x] [Task 15 — Story 2 functional tests and fixture rework](./Tasks/Task-15-Story2FunctionalTests.md) — depends on: Task 12, Task 13, Task 14 — size: M
- [x] [Task 16 — Test-only live-state harness](./Tasks/Task-16-LiveStateHarness.md) — depends on: Task 15 — size: M

### User Story 3 — Offline state

- [x] [Task 17 — Deck view binding, online slot lifecycle and deck-view harness](./Tasks/Task-17-DeckViewBinding.md) — depends on: Task 16 — size: L
- [x] [Task 18 — Offline slot presentation, reconnect and Story 3 acceptance tests](./Tasks/Task-18-OfflinePresentation.md) — depends on: Task 17 — size: M

### User Story 4 — Actions from a tap

- [x] [Task 19 — Action vocabulary, command catalog and telemetry action trigger](./Tasks/Task-19-ActionVocabularyAndTrigger.md) — depends on: Task 18 — size: L
- [x] [Task 20 — HTTP admission rules, request headers and body limit](./Tasks/Task-20-HttpAdmissionAndBody.md) — depends on: Task 18 — size: M
- [x] [Task 21 — Action endpoint and command dispatch](./Tasks/Task-21-ActionEndpoint.md) — depends on: Task 19, Task 20 — size: M
- [x] [Task 22 — Browser action dispatch, warning sign and view services](./Tasks/Task-22-BrowserActionDispatch.md) — depends on: Task 19, Task 21 — size: L
- [x] [Task 23 — Story 4 acceptance tests, Story 3 un-skip and end-to-end check](./Tasks/Task-23-Story4AcceptanceTests.md) — depends on: Task 21, Task 22 — size: M

### User Story 5 — Quantum Travel status

- [x] [Task 24 — Shared button face primitive, plugin caption and offline caption](./Tasks/Task-24-ButtonFaceAndCaption.md) — depends on: Task 23 — size: M
- [x] [Task 25 — Quantum Travel display rules and formatting](./Tasks/Task-25-QuantumTravelDisplay.md) — depends on: Task 23 — size: S
- [x] [Task 26 — QDRIVE plugin, production registry and harness specs](./Tasks/Task-26-QdrivePlugin.md) — depends on: Task 24, Task 25 — size: M
- [x] [Task 27 — Deck layout seed and real-page test servers](./Tasks/Task-27-LayoutSeedAndServers.md) — depends on: Task 23 — size: M
- [x] [Task 28 — Story 5 acceptance tests](./Tasks/Task-28-Story5AcceptanceTests.md) — depends on: Task 26, Task 27 — size: M

### User Story 6 — Gear toggle

- [x] [Task 29 — Gear state art assets, licence notices and site copy](./Tasks/Task-29-GearIconAssets.md) — depends on: Task 28 — size: S
- [x] [Task 30 — Gear display rules](./Tasks/Task-30-GearDisplay.md) — depends on: Task 28 — size: S
- [x] [Task 31 — Gear toggle plugin, production registry, face styles and harness specs](./Tasks/Task-31-GearTogglePlugin.md) — depends on: Task 29, Task 30, Task 33 — size: M
- [x] [Task 32 — Gear real-page test servers](./Tasks/Task-32-GearTestServers.md) — depends on: Task 28 — size: S
- [x] [Task 33 — Review follow-up hygiene and small doc fixes](./Tasks/Task-33-ReviewHygiene.md) — depends on: Task 28 — size: S
- [x] [Task 35 — Fix Gear toggle cold-start placeholder and collapsed art box](./Tasks/Task-35-GearToggleDefectFix.md) — depends on: Task 31 — size: S
- [x] [Task 34 - Story 6 acceptance tests](./Tasks/Task-34-Story6AcceptanceTests.md) - depends on: Task 31, Task 32, Task 33, Task 35 - size: M

### User Story 7 — Decouple toggle

- [x] [Task 36 — Shared no-data placeholder and Decouple display rules](./Tasks/Task-36-DecoupleDisplay.md) — depends on: Task 35 — size: S
- [x] [Task 37 — Shared deck server list, offline demo pin and the multi-button server pair](./Tasks/Task-37-SharedDeckServers.md) — depends on: Task 35 — size: S
- [x] [Task 38 — Review follow-up hygiene: manifest content type, icon route pin and shared spec helpers](./Tasks/Task-38-ReviewHygiene.md) — depends on: Task 37 — size: S
- [x] [Task 39 — Decouple toggle plugin, production registry, state styles and harness specs](./Tasks/Task-39-DecoupleTogglePlugin.md) — depends on: Task 36, Task 38 — size: M
- [x] [Task 40 — Story 7 acceptance tests](./Tasks/Task-40-Story7AcceptanceTests.md) — depends on: Task 37, Task 38, Task 39 — size: M

### User Story 8 — Operator mode buttons, edit mode and slot assignment

- [x] [Task 41 — Operator mode commands, icon assets and operator mode catalog](./Tasks/Task-41-OperatorModeCommandsAndIcons.md) — depends on: Task 40 — size: S
- [x] [Task 42 — Button listing metadata and registry listing](./Tasks/Task-42-ButtonListingMetadata.md) — depends on: Task 40 — size: S
- [x] [Task 43 — Shared state palette, operator mode display rules, plugin, styles and harness specs](./Tasks/Task-43-OperatorModePlugin.md) — depends on: Task 41, Task 42 — size: M
- [x] [Task 44 — Layout document, file layout storage and layout service](./Tasks/Task-44-LayoutDocumentAndStorage.md) — depends on: Task 40 — size: M
- [x] [Task 45 — Layout endpoint, router route, layout file config and startup wiring](./Tasks/Task-45-LayoutEndpointAndWiring.md) — depends on: Task 44 — size: M
- [x] [Task 46 — Browser layout client and view services wiring](./Tasks/Task-46-BrowserLayoutClient.md) — depends on: Task 44 — size: S
- [x] [Task 47 — Edit mode shell: settings toggle, slot edit controls and edit styles](./Tasks/Task-47-EditModeShell.md) — depends on: Task 42, Task 43, Task 46 — size: M
- [x] [Task 48 — Assignment picker dialog and save flow](./Tasks/Task-48-AssignmentPicker.md) — depends on: Task 46, Task 47 — size: M
- [x] [Task 49 — Shared layout with operator modes and the editable server pair](./Tasks/Task-49-SharedLayoutAndEditableServers.md) — depends on: Task 43, Task 45 — size: M
- [x] [Task 50 — Story 8 operator mode acceptance tests and the Story 3-7 un-skips](./Tasks/Task-50-Story8OperatorModeAcceptance.md) — depends on: Task 43, Task 48, Task 49 — size: M
- [x] [Task 51 — Story 8 edit mode, picker and assignment acceptance tests](./Tasks/Task-51-Story8EditModeAcceptance.md) — depends on: Task 46, Task 47, Task 48, Task 49, Task 50 — size: L

### User Story 9 — H2 and QT fuel arcs

- [x] [Task 52 — Fuel display rules](./Tasks/Task-52-FuelDisplay.md) — depends on: Task 51 — size: S
- [x] [Task 53 — Review follow-up hygiene: shared spec helpers in `support/deckViewPage.ts`](./Tasks/Task-53-ReviewHygiene.md) — depends on: Task 51 — size: M
- [x] [Task 54 — Fuel catalog, H2/QT fuel plugins, tile styles, registry entries and picker list pins](./Tasks/Task-54-FuelPlugin.md) — depends on: Task 52, Task 53 — size: M
- [x] [Task 55 — Shared layout with the fuel tiles and the Story 9 picker un-skip](./Tasks/Task-55-SharedLayoutAndUnskip.md) — depends on: Task 54 — size: M
- [x] [Task 56 — Story 9 acceptance tests](./Tasks/Task-56-Story9AcceptanceTests.md) — depends on: Task 54, Task 55 — size: M

## Suggested Implementation Order

1. Task 1 first: it fixes the tsconfig set (five configs by Task 8) and the npm scripts every other task relies on.
2. Task 2 and Task 3 are independent of each other (codec/state vs. HTTP serving) and can run in either order; Task 3 gives a runnable server.
3. Task 4 (server stream) after Tasks 2 and 3; Task 5 (site bundle and layout) can start right after Task 3 and in parallel with Task 4, because it only needs the server to serve `dist/site`.
4. Task 6 (plugin seam and placeholder) after Task 5; Task 7 (browser client) after Tasks 4 and 5, so a real stream is available to verify against.
5. Task 8 last: it maps every Story 1 acceptance criterion to a named Playwright test at both landscape viewports.

### User Story 2 — Live state on the deck

1. Task 9 first: the `game` section changes `DeckState`, the codec and every test that builds a state; everything else builds on it. Task 13 (`/state` hardening) only needs Task 9 and can run right after it.
2. Task 10 then Task 11: config, telemetry port and mapper before the gRPC client, whose fake-server tests use the vendored protos.
3. Task 12 wires demo source, collector and `ServerMain`; Task 14 (browser reconnect) follows and reuses the `Core/Time` types from Task 12.
4. Task 15 after Tasks 12-14, because the Playwright config needs demo mode and the reconnect; Task 16 last, because its harness reuses the reworked fixtures.

### User Story 3 — Offline state

1. Task 17 first: it narrows the plugin contract (`OnlineDeckState`), wires the view to the mirror and adds the deck-view harness with the online lifecycle tests.
2. Task 18 builds on it: the offline branch in the slot, the banner CSS and the Story 3 acceptance tests plus the real-page offline checks.

### User Story 4 — Actions from a tap

1. Task 19 (action vocabulary, catalog, telemetry trigger) and Task 20 (HTTP admission, headers/body) are independent and can run in either order; Task 21 needs both.
2. Task 21 adds the server endpoint (codec, dispatcher, router, wiring) and the HTTP integration test; Task 22 then wires the browser dispatch, warning sign and `useDeckServices` on top of it.
3. Task 23 last: the AC-named acceptance spec, the un-skipped Story 3 action-path test and the optional live-demo check.

### User Story 5 — Quantum Travel status

1. Task 24 (face primitive, caption, offline caption), Task 25 (display rules) and Task 27 (layout seed and test servers) are independent of one another and can run in any order after Task 23.
2. Task 26 builds the QDRIVE plugin on the face primitive and the display rules, registers it in the production registry and adds the harness specs.
3. Task 28 last: the AC-named acceptance spec at both viewports and the real-page checks on 8431 and 8432.

### User Story 6 — Gear toggle

1. Tasks 29 (icon assets, licence notices, site copy), 30 (display rules), 32 (gear real-page servers) and 33 (review follow-up hygiene) are independent of one another and can run in any order after Task 28.
2. Task 31 builds the plugin on the assets and the display rules, adds its styles, registers it in the production registry and adds the harness specs; it runs after Task 33 because both touch `support/deckViewPage.ts` and the harness spec reuses the hygiene helpers.
3. Task 35 next: it fixes the two Task 31 defects the acceptance spec surfaced (cold-start placeholder, collapsed art box) and pins them in `gear-toggle-harness.spec.ts`.
4. Task 34 last: the AC-named acceptance spec at both viewports and the real-page checks on 8433 and 8434; it stays spec-only and depends on Task 35 for its green run.

### User Story 7 — Decouple toggle

1. Task 36 (shared placeholder constant and Decouple display rules) and Task 37 (shared deck server list with the 8435/8436 pair and the offline demo pin) are independent after Task 35 and can run in either order.
2. Task 38 next: it closes the review follow-up hygiene; it runs after Task 37 because both edit `support/deckPage.ts`.
3. Task 39 builds the Decouple plugin on the display rules (Task 36) and the shared spec helpers (Task 38), adds its state styles, registers it in the production registry and adds the harness specs.
4. Task 40 last: the AC-named acceptance spec at both viewports and the real-page checks on the shared pair 8435/8436.

### User Story 8 — Operator mode buttons, edit mode and slot assignment

1. Tasks 41 (operator mode commands, icons, catalog), 42 (listing metadata) and 44 (layout document, storage, layout service) are independent after Task 40 and can run in any order.
2. Task 43 (operator plugin) follows 41 and 42; Task 45 (layout endpoint, config, wiring) and Task 46 (browser layout client) follow 44 and can run in parallel.
3. Task 47 (edit mode shell) follows 42, 43 and 46; it runs after 43 because both edit `deck.css` and both touch the page view.
4. Task 48 (picker) follows 46 and 47; Task 49 (shared layout with operator modes, editable servers 8437/8438, story-7 keyboard update) follows 43 and 45 and can run alongside 47 and 48.
5. Task 50 (operator mode acceptance tests and the Story 3-7 un-skips) follows 43, 48 and 49, and runs after 49 so the story-7 spec file is not edited twice.
6. Task 51 last: the edit-mode and picker acceptance tests at both viewports and the serial editable-server assignment spec on 8437/8438.

### User Story 9 — H2 and QT fuel arcs

1. Tasks 52 (fuel display rules) and 53 (review hygiene: shared spec helpers) are independent after Task 51 and can run in either order; Task 53 runs before the fuel specs so they reuse the moved helpers.
2. Task 54 builds the catalog and the `FuelPlugin` on the display rules (Task 52), adds the CSS, registers `h2-fuel` and `qt-fuel`, updates the picker list pins of `picker-harness.spec.ts` and `story-8-acceptance.spec.ts` (it runs after Task 53 because both edit those specs) and adds `fuel-harness.spec.ts`.
3. Task 55 extends `SHARED_LAYOUT` with the two fuel types, updates the layout-derived literals of `story-7-acceptance.spec.ts` and `story-8-acceptance.spec.ts` and removes the Story 9 `test.skip`.
4. Task 56 last: the AC-named acceptance spec at both viewports and the real-page checks on 8435 and 8436.
