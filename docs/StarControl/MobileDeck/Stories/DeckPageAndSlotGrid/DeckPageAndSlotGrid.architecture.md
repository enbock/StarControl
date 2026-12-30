# Deck page and slot grid — Architecture

### Scope and foundation

**Change request 2026-12-30 (contract v5): the grid is 7 x 3 = 21 slots.** `DeckLayout` is `columns = 7`, `rows = 3`, `slotCount = 21`; `createEmptyDeckState()` builds 21 `null`s; a layout document and the `STARCONTROL_LAYOUT` seed carry 21 entries, and a stored legacy 15-slot layout file is migrated once to 21 (slots 1-15 kept, 16-21 empty, file rewritten) - the layout contracts live in the Story 8 architecture (Operator mode buttons, edit mode and slot assignment). The `deck.css` description and the bottom-row gear design in "Layout and accessibility (Story 1)" describe the Story 1 original and were superseded by DeckLook (free right column, settings button bottom right); the slot count is 21 since the change request and the implementation is DeckLook Task 08.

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
| `DeckLayout` | Core | `columns = 7`, `rows = 3`, `slotCount = 21`, `isSlotIndex(index)`. The only place the grid size is defined (5 x 3 = 15 before the 2026-12-30 change request, contract v5). |
| `ButtonTypeId` | Core | Type alias `string`; the key of a button type and of a registry entry. |
| `DeckState` | Core | Open data object `{ revision: number; slots: SlotAssignment[] }` as of Story 1 (Story 2 adds `game: GameState`; see the Story 2 design), `SlotAssignment = ButtonTypeId \| null`, `DeckStateListener`, `createEmptyDeckState()` (21 `null`, `revision` 0). |
| `DeckStateStore` | Core | The central storage: `readState()`, `changeSlots(slots)` (validates the slot count, increments `revision`, notifies subscribers), `subscribe(listener)` returning an unsubscribe function; Story 2 adds `changeGame(game)` with `sameGameState` dedup. Pure in-memory, synchronous. |
| `Core/Web/*` | Core | Port interfaces only, no I/O and no library types: `HttpRequest`, `HttpResponse`, `HttpRequestHandler`, `WebAssets`/`WebAsset`, `WebServer`, `StateSocket`, `StateSocketListener`, `StateStreamConnection`. |
| `StateMessageCodec` | Application | Wire format `{ type: 'state', state: DeckState }`: `encode(state)`, `decode(text)` with strict validation, throws on invalid input. |
| `DeckRequestRouter` | Application | Implements `HttpRequestHandler`: `GET /` -> `index.html`, `GET /<path>` -> asset, missing -> 404, any other method -> 405 with `Allow: GET`. |
| `StateStreamHandler` | Application | Implements `StateSocketListener`: keeps the open sockets, sends the current snapshot when a socket opens, broadcasts one snapshot to every socket when the store changes. |
| `DeckStateMirror` | Application | Browser-side mirror (reworked in Story 2 Task 14): `constructor(codec)`, `receive(text)`, `readState(): DeckState \| undefined`, `subscribe(listener)`; decodes, stores and notifies subscribers (failure-isolated). The connection and reconnect live in `StateStreamConnection` / `StateStreamLink` (see the Story 2 design); Story 1 had `start()` on the mirror. |
| `DeckPageView`, `DeckGridView`, `DeckSlotView`, `SettingsButtonView` | Application (View) | Custom elements `deck-page`, `deck-grid`, `deck-slot`, `deck-settings-button` (since the FullscreenToggle change request 2026-12-30 also `deck-fullscreen-button`: `View/Fullscreen/FullscreenButtonView.ts` with `View/Fullscreen/FullscreenController.ts`, registered in `BrowserMain.ts` - [FullscreenButton.architecture.md](../../../FullscreenToggle/Stories/FullscreenButton/FullscreenButton.architecture.md)). |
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
4. In Story 1 the page renders 21 placeholders from `DeckLayout` independently of the state and nothing subscribes to the mirror yet, because no view shows a value and no button type exists. The first story that shows state subscribes the page to the mirror (Story 3 wires `mirror.subscribe` to `DeckPageView.showState` and renders the offline presentation; the first concrete plugin arrives in Story 5).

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

- `index.html` carries the document data only: `deck-page` (`role="main"`) with `deck-grid` (`role="group"`, `aria-label="Deck slots"`) and `deck-settings-button` (change request 2026-12-30, FullscreenToggle: `<deck-fullscreen-button></deck-fullscreen-button>` sits between them, hidden when the browser offers no fullscreen API; [FullscreenButton.architecture.md](../../../FullscreenToggle/Stories/FullscreenButton/FullscreenButton.architecture.md)). No text inside the body, no page indicator and no lock badge elements, `<link rel="icon" href="data:,">` (no favicon request failure).
- `deck.css` carries the layout: `deck-page` is a grid with rows `1fr auto`, `100dvw × 100dvh`, `box-sizing: border-box`, safe-area padding; `deck-grid` is `repeat(5, minmax(0, 1fr))` x `repeat(3, minmax(0, 1fr))` with a small `clamp()` gap; `html, body` are `overflow: hidden` with `overscroll-behavior: none`; `body` has `touch-action: manipulation`.
- `DeckGridView` creates `DeckLayout.slotCount` `deck-slot` elements in row-major order.
- The settings gear sits in the auto-height bottom row, right aligned: a native `<button type="button" aria-label="Settings">` with an inline SVG gear (`aria-hidden="true"`, `focusable="false"`), at least 44 x 44 CSS px, visible `:focus-visible` style. It never covers the last slot (slot 21 since the 2026-12-30 change request, slot 15 in Story 1). It has no behaviour in Story 1 (Story 8).
- An empty slot is the styled `deck-slot` element itself: `data-state="empty"`, dimmed (`--slot-empty-opacity` below 1), no child element, no `<button>`, no `tabindex`. Only the Settings button is focusable.

### Key decisions and rejected alternatives

- **Complete snapshot on every change.** `{ type: 'state', state: { revision, slots } }`; `type` leaves room for later message kinds. Rejected: incremental patches (ordering and reconnect complexity for a state of a few bytes) and a boot id or revision-based dropping (the mirror replaces its state on every snapshot, so a server restart that resets `revision` to 0 cannot freeze a page; Story 2's reconnect treats every new socket as a new sequence).
- **Stream in Story 1, reconnect in Story 2.** The transport is part of the foundation so Story 2 only adds telemetry fields and the reconnect behaviour its acceptance criteria demand.
- **Ports stay in Core as pure interfaces.** The project instruction puts every interface in Core; Gemini suggested moving the HTTP and asset ports out of Core and this was dismissed with that instruction. The Core compile gate (`tsconfig.core.json`: `lib: ["ES2024"]`, `types: []`, `rootDir: "src/Core"`, `noEmit`) rejects DOM and Node globals in Core, but not npm-package imports (TypeScript 7.1.2 removed `baseUrl`, and a `paths` mapping does not block bare specifiers - probed; Task 4 review Minor 1). Story 2 Task 9 closes that gap with `scripts/CheckCoreImports.mjs` in `npm run typecheck`, which rejects any non-relative specifier and any import leaving `src/Core`.
- **Views stay in `Application`.** The instruction fixes three layers with views inside Application; Gemini's proposed separate presentation ring was dismissed with that instruction. Taken from Gemini: the DOM plugin contract lives in the view layer under `Application/Deck/View/Buttons`, so Core contains no DOM type.
- **Plugin seam without an unexercised mount branch.** Contract, registry and the pure resolver are delivered and unit-tested in Story 1; `DeckSlotView` renders only the placeholder until the first real plugin, which adds mount/update/destroy and exercises it. Rejected: shipping an untested mount path; a stub-plugin Playwright fixture is recorded as a follow-up for that story.
- **Empty slots are not buttons.** Rejected: a disabled or `aria-disabled` `<button>` (focusable, announces a control that does nothing). A native `<button>` appears inside a slot only when a plugin mounts it.
- **Gear in a sized bottom row.** Rejected: overlay on the last slot's corner (slot 15 in Story 1, slot 21 since the 2026-12-30 change request; accidental taps, loses corner space). Taken from Gemini: the row is sized by the button (`min-block-size: 44px`), not a `dvh` cap, so it also works at the ~1080 x 490 CSS px phone viewport.
- **Codec in Application, not Core.** The wire format is an I/O boundary concern; `decode` validates strictly and throws on invalid input.
- **No gap when a socket opens.** The stream handler subscribes to the store at construction and adds a socket to its set before sending the snapshot.
- **`node:http` + `ws`.** One dependency; `ws` runs with `noServer` so only `/state` upgrades, all other upgrade attempts destroy the socket; `NodeStateSocket` attaches an `error` listener so malformed frames cannot raise an uncaught exception. Rejected: hand-written RFC 6455 framing and Server-Sent Events (the agreed transport is a WebSocket).
- **Toolchain.** Server and Node tests: `tsc` (ESM, `NodeNext`, `.js` import suffixes) emitting to `build/`, tests run with `node --test "build/**/*.test.js"`; browser: `webpack` + `ts-loader` with `tsconfig.browser.json` (`lib` with DOM, `types: []`, `noEmit: true` for the `typecheck` script; the loader rule sets `compilerOptions: { noEmit: false }` so webpack receives the emitted output without writing into `src/`, `resolve.extensionAlias: { '.js': ['.ts', '.js'] }`) emitting `dist/site`; `tsconfig.core.json` as the purity gate. A fourth config, `tsconfig.view-tests.json` (`rootDir: "src"`, `outDir: "build"`, `lib: ["ES2024", "DOM", "DOM.Iterable"]`, `types: ["node"]`, `include: ["src/Application/Deck/View/Buttons/**/*.ts"]`), compiles the DOM-typed plugin seam and its colocated `node:test` files: `typecheck` runs it with `--noEmit`, and `npm test` runs `build:server` then `build:view` (`tsc -p tsconfig.view-tests.json`) before `node --test "build/**/*.test.js"`. It exists because the seam names `HTMLElement` (DOM lib) and its tests import `node:test`/`node:assert` (Node types), which neither the DOM-free server config nor the no-emit, `types: []` browser config can compile; the server no-DOM gate and the browser scope stay untouched, and the re-emitted `Core/Deck` files land byte-identical in `build/` (verified on 7.1.2). Rejected: running TypeScript directly on Node's type stripping (requires `.ts` import suffixes, forbids parameter properties, clashes with `allowImportingTsExtensions` under ts-loader), full project references (heavier than the single purity gate needs), adding DOM to the server tsconfig (loses the server no-DOM gate), replacing `HTMLElement` in the plugin contract with a hand-rolled structural host type (a fake abstraction every real plugin would have to widen) and moving the seam out of `View/` (still needs the DOM lib). A fifth config, `tsconfig.functional.json` (`lib`: ES2024 + DOM + DOM.Iterable, `types: ["node"]`, `noEmit`, `include` of `playwright.config.ts` and `test/functional/**/*.ts`), type-checks the Playwright config and functional specs as the last step of `typecheck` (Task 8). `build/` is cleaned before `tsc` so deleted tests do not keep running.
- **LAN binding and startup log.** Default `0.0.0.0:8420` (ENV override); `ServerMain` logs `http://localhost:<port>/` and one `http://<lan-ip>:<port>/` per non-internal IPv4 interface. Change request 2026-12-30 #4: with `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` set the same lines log `https://` addresses; plain HTTP logs `http://` as here (see [HttpsServing](../../../PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md)).
- **No authentication or TLS on the LAN in Story 1.** The page is read-only. The Action endpoint of Story 4 is the first write path and needs its own decision then.
- **Gemini review.** Submitted to Gemini session https://gemini.google.com/app/e37ac042a8008ed7 and released ("Yes - you can build it this way", no Blocker/Major). Taken in: DOM-free Core and plugin contract, `destroy()` on the instance, add-before-send and subscribe-at-construction, no revision-based dropping, codec in Application, gear in a sized bottom row, separate browser tsconfig and `rootDir` in the Core tsconfig, clean `build/` before `tsc`, path-traversal and MIME details for `FileWebAssets`, `Allow: GET` on 405, temp-directory tests, LAN address log, `data:` favicon, gear SVG attributes, four inert-tap assertions, socket URL from `location`, no plugin mount branch yet. Dismissed with reason: moving the port interfaces out of Core, and a separate presentation layer. Remaining Nit: exercise the mount lifecycle with a stub plugin once the first plugin lands.
- **Gemini review, Task 6 toolchain amendment (2026-12-29).** Submitted the fourth-config option for the Node tests of the DOM-typed seam to the same session and released ("Yes — build it this way"): a fourth tsconfig is a fair price for keeping `host: HTMLElement`, the `View/Buttons` directory and the server no-DOM gate. Taken in: name the config for the view tests, keep its `include` limited to `View/Buttons/**` until Node tests spread in `View` (DOM/`@types/node` global overlap such as the `setTimeout` return type), keep `build:server` and `build:view` strictly sequential with the clean first, and give the config its own `outDir` if declarations, source maps or `--incremental` are added later. No Blocker or Major.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker. The stack (Node 24, TypeScript, Webpack, Playwright) covers every part of Story 1; no external service is involved yet.
- Caveat: a real phone and a real LAN cannot be exercised by the automated tests. Playwright verifies the layout at 2700 x 1224 CSS px and at 1080 x 490 CSS px (approximating the Fairphone 6 browser viewport at roughly 2.5 device pixel ratio); the physical phone check stays a manual step (open `http://<pc-ip>:8420/` in landscape, allow port 8420 in the Windows firewall).
- Caveat: the acceptance criterion gives the phone size in physical pixels (1224 x 2700). The page uses viewport-relative units and no fixed pixel dimensions, so it applies to the real CSS viewport as well.
- Risk: mobile browser chrome changes the dynamic viewport height; `100dvh` plus `overflow: hidden` handles it, a fixed-pixel layout would not.
- Open question (product): the design places the settings gear in a slim bottom row so it never covers the last slot (slot 21 since the 2026-12-30 change request, slot 15 in Story 1). If the gear is meant to overlay the corner of the last slot, only `deck.css` changes.
- Open question (product, not blocking Story 1): whether the gear should look enabled before Story 8 gives it behaviour.
