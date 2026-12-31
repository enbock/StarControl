# MobileDeck

MobileDeck turns a phone in landscape orientation into a Stream Deck-style control deck for Star Citizen. The deck is a single page with 21 freely assignable button slots, shows live state from the game's Telemetry API, and sends the selected game actions back to the running game.

## Stories

- [Deck page and slot grid](./Stories/DeckPageAndSlotGrid/DeckPageAndSlotGrid.story.md)
- [Live state on the deck](./Stories/LiveStateOnTheDeck/LiveStateOnTheDeck.story.md)
- [Offline state](./Stories/OfflineState/OfflineState.story.md)
- [Actions from a tap](./Stories/ActionsFromATap/ActionsFromATap.story.md)
- [Quantum Travel status](./Stories/QuantumTravelStatus/QuantumTravelStatus.story.md)
- [Gear toggle](./Stories/GearToggle/GearToggle.story.md)
- [Decouple toggle](./Stories/DecoupleToggle/DecoupleToggle.story.md)
- [Operator mode buttons, edit mode and slot assignment](./Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.story.md)
- [H2 and QT fuel arcs](./Stories/FuelArcs/FuelArcs.story.md)
- [Landing request, docking request and unlock-all-ports buttons](./Stories/RequestAndPortButtons/RequestAndPortButtons.story.md)

## Out of Scope

- No physical Stream Deck devices, no Stream Deck plugin (`.sdPlugin`), no dials or touch strip, no portrait orientation.
- No second page, no page indicator, no page switching or automatic profile switching, no profiles.
- No STALE state, no death tint, no lock badges.
- No other StarDeck buttons such as shields, hull, boost, annunciators, flight instruments, master mode, navigation, missions, pilot and CrimeStat, game and frame rate, or profile navigation.
- No key styling customization (colours, fonts, background images) and no per-key settings.
- The Quantum Travel button is display only and does not engage or abort a jump.
- No configuration of the game connection (host, port, passphrase) or of a demo mode in the UI; those live in the server configuration file or environment variables.
- No localisation; the deck texts are English.

## Task Breakdown

### User Story 1 — Deck page and slot grid

Change request 2026-12-30 (7 x 3 = 21 slots, glass finish): the Story 1 grid size, the Story 8 layout document/migration and the seed are updated by [DeckLook Task 08](../DeckLook/Tasks/08-Grid7x3LayoutAndMigration.task.md) (contract v5, `DeckLook/Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md`); the glass finish is the DeckLook story [Glass finish](../DeckLook/Stories/GlassFinish/GlassFinish.story.md) (DeckLook Task 09). Change request #2 2026-12-30: the Story 3 offline presentation gains the grey resting image (operator mode glyph, gear-up glyph, static grey fuel arc) for buttons that have an image, delivered by [DeckLook Task 10](../DeckLook/Tasks/10-OfflineGreyImages.task.md); the Story 8 `quantum-navigation` labels become `QUANTUM NAV.` / `Quantum Nav.` (mode id, command word and action mapping unchanged), delivered by [DeckLook Task 11](../DeckLook/Tasks/11-QuantumNavLabel.task.md); change request #3 2026-12-30: the art of the operator, gear and fuel tiles and the offline resting art are drawn 15 % smaller and centred (`DeckLook` Story 4 and Story 3 ACs), delivered by [DeckLook Task 12](../DeckLook/Tasks/12-ArtScale.task.md); designs in `MobileDeck/Stories/OfflineState/OfflineState.architecture.md` and `MobileDeck/Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.architecture.md`.

- [x] [Task 1 — Project scaffold, toolchain and deck layout](./Tasks/01-ProjectScaffold.task.md) — depends on: none — size: S
- [x] [Task 2 — Core deck state, store and state message codec](./Tasks/02-DeckStateAndCodec.task.md) — depends on: Task 1 — size: M
- [x] [Task 3 — HTTP server and deck page serving](./Tasks/03-HttpServing.task.md) — depends on: Task 1 — size: M
- [x] [Task 4 — WebSocket state stream on the server](./Tasks/04-StateStreamServer.task.md) — depends on: Task 2, Task 3 — size: M
- [x] [Task 5 — Site bundle, deck page shell and landscape layout](./Tasks/05-DeckPageShell.task.md) — depends on: Task 3 — size: L
- [x] [Task 6 — Button plugin seam and slot placeholder](./Tasks/06-PluginSeamAndPlaceholder.task.md) — depends on: Task 5 — size: S
- [x] [Task 7 — Browser state stream client and mirror](./Tasks/07-BrowserStateClient.task.md) — depends on: Task 4, Task 5 — size: M
- [x] [Task 8 — Story 1 acceptance tests](./Tasks/08-AcceptanceTests.task.md) — depends on: Task 6, Task 7 — size: M

### User Story 2 — Live state on the deck

- [x] [Task 9 — Mirrored game state, codec validation and Core import gate](./Tasks/09-GameStateAndCoreGate.task.md) — depends on: Task 8 — size: M
- [x] [Task 10 — Game connection config, telemetry port and frame mapper](./Tasks/10-TelemetryPortAndMapper.task.md) — depends on: Task 9 — size: M
- [x] [Task 11 — gRPC telemetry client and vendored protos](./Tasks/11-GrpcTelemetryClient.task.md) — depends on: Task 10 — size: L
- [x] [Task 12 — Reconnect timing, demo telemetry source and collector](./Tasks/12-CollectorAndDemoSource.task.md) — depends on: Task 9, Task 10, Task 11 — size: M
- [x] [Task 13 — `/state` hardening](./Tasks/13-StateStreamHardening.task.md) — depends on: Task 9 — size: S
- [x] [Task 14 — Browser stream reconnect and mirror rework](./Tasks/14-BrowserReconnect.task.md) — depends on: Task 9, Task 12 — size: M
- [x] [Task 15 — Story 2 functional tests and fixture rework](./Tasks/15-Story2FunctionalTests.task.md) — depends on: Task 12, Task 13, Task 14 — size: M
- [x] [Task 16 — Test-only live-state harness](./Tasks/16-LiveStateHarness.task.md) — depends on: Task 15 — size: M

### User Story 3 — Offline state

- [x] [Task 17 — Deck view binding, online slot lifecycle and deck-view harness](./Tasks/17-DeckViewBinding.task.md) — depends on: Task 16 — size: L
- [x] [Task 18 — Offline slot presentation, reconnect and Story 3 acceptance tests](./Tasks/18-OfflinePresentation.task.md) — depends on: Task 17 — size: M

### User Story 4 — Actions from a tap

- [x] [Task 19 — Action vocabulary, command catalog and telemetry action trigger](./Tasks/19-ActionVocabularyAndTrigger.task.md) — depends on: Task 18 — size: L
- [x] [Task 20 — HTTP admission rules, request headers and body limit](./Tasks/20-HttpAdmissionAndBody.task.md) — depends on: Task 18 — size: M
- [x] [Task 21 — Action endpoint and command dispatch](./Tasks/21-ActionEndpoint.task.md) — depends on: Task 19, Task 20 — size: M
- [x] [Task 22 — Browser action dispatch, warning sign and view services](./Tasks/22-BrowserActionDispatch.task.md) — depends on: Task 19, Task 21 — size: L
- [x] [Task 23 — Story 4 acceptance tests, Story 3 un-skip and end-to-end check](./Tasks/23-Story4AcceptanceTests.task.md) — depends on: Task 21, Task 22 — size: M

### User Story 5 — Quantum Travel status

- [x] [Task 24 — Shared button face primitive, plugin caption and offline caption](./Tasks/24-ButtonFaceAndCaption.task.md) — depends on: Task 23 — size: M
- [x] [Task 25 — Quantum Travel display rules and formatting](./Tasks/25-QuantumTravelDisplay.task.md) — depends on: Task 23 — size: S
- [x] [Task 26 — QDRIVE plugin, production registry and harness specs](./Tasks/26-QdrivePlugin.task.md) — depends on: Task 24, Task 25 — size: M
- [x] [Task 27 — Deck layout seed and real-page test servers](./Tasks/27-LayoutSeedAndServers.task.md) — depends on: Task 23 — size: M
- [x] [Task 28 — Story 5 acceptance tests](./Tasks/28-Story5AcceptanceTests.task.md) — depends on: Task 26, Task 27 — size: M

### User Story 6 — Gear toggle

- [x] [Task 29 — Gear state art assets, licence notices and site copy](./Tasks/29-GearIconAssets.task.md) — depends on: Task 28 — size: S
- [x] [Task 30 — Gear display rules](./Tasks/30-GearDisplay.task.md) — depends on: Task 28 — size: S
- [x] [Task 31 — Gear toggle plugin, production registry, face styles and harness specs](./Tasks/31-GearTogglePlugin.task.md) — depends on: Task 29, Task 30, Task 33 — size: M
- [x] [Task 32 — Gear real-page test servers](./Tasks/32-GearTestServers.task.md) — depends on: Task 28 — size: S
- [x] [Task 33 — Review follow-up hygiene and small doc fixes](./Tasks/33-ReviewHygiene.task.md) — depends on: Task 28 — size: S
- [x] [Task 35 — Fix Gear toggle cold-start placeholder and collapsed art box](./Tasks/35-GearToggleDefectFix.task.md) — depends on: Task 31 — size: S
- [x] [Task 34 - Story 6 acceptance tests](./Tasks/34-Story6AcceptanceTests.task.md) - depends on: Task 31, Task 32, Task 33, Task 35 - size: M

### User Story 7 — Decouple toggle

- [x] [Task 36 — Shared no-data placeholder and Decouple display rules](./Tasks/36-DecoupleDisplay.task.md) — depends on: Task 35 — size: S
- [x] [Task 37 — Shared deck server list, offline demo pin and the multi-button server pair](./Tasks/37-SharedDeckServers.task.md) — depends on: Task 35 — size: S
- [x] [Task 38 — Review follow-up hygiene: manifest content type, icon route pin and shared spec helpers](./Tasks/38-ReviewHygiene.task.md) — depends on: Task 37 — size: S
- [x] [Task 39 — Decouple toggle plugin, production registry, state styles and harness specs](./Tasks/39-DecoupleTogglePlugin.task.md) — depends on: Task 36, Task 38 — size: M
- [x] [Task 40 — Story 7 acceptance tests](./Tasks/40-Story7AcceptanceTests.task.md) — depends on: Task 37, Task 38, Task 39 — size: M

### User Story 8 — Operator mode buttons, edit mode and slot assignment

- [x] [Task 41 — Operator mode commands, icon assets and operator mode catalog](./Tasks/41-OperatorModeCommandsAndIcons.task.md) — depends on: Task 40 — size: S
- [x] [Task 42 — Button listing metadata and registry listing](./Tasks/42-ButtonListingMetadata.task.md) — depends on: Task 40 — size: S
- [x] [Task 43 — Shared state palette, operator mode display rules, plugin, styles and harness specs](./Tasks/43-OperatorModePlugin.task.md) — depends on: Task 41, Task 42 — size: M
- [x] [Task 44 — Layout document, file layout storage and layout service](./Tasks/44-LayoutDocumentAndStorage.task.md) — depends on: Task 40 — size: M
- [x] [Task 45 — Layout endpoint, router route, layout file config and startup wiring](./Tasks/45-LayoutEndpointAndWiring.task.md) — depends on: Task 44 — size: M
- [x] [Task 46 — Browser layout client and view services wiring](./Tasks/46-BrowserLayoutClient.task.md) — depends on: Task 44 — size: S
- [x] [Task 47 — Edit mode shell: settings toggle, slot edit controls and edit styles](./Tasks/47-EditModeShell.task.md) — depends on: Task 42, Task 43, Task 46 — size: M
- [x] [Task 48 — Assignment picker dialog and save flow](./Tasks/48-AssignmentPicker.task.md) — depends on: Task 46, Task 47 — size: M
- [x] [Task 49 — Shared layout with operator modes and the editable server pair](./Tasks/49-SharedLayoutAndEditableServers.task.md) — depends on: Task 43, Task 45 — size: M
- [x] [Task 50 — Story 8 operator mode acceptance tests and the Story 3-7 un-skips](./Tasks/50-Story8OperatorModeAcceptance.task.md) — depends on: Task 43, Task 48, Task 49 — size: M
- [x] [Task 51 — Story 8 edit mode, picker and assignment acceptance tests](./Tasks/51-Story8EditModeAcceptance.task.md) — depends on: Task 46, Task 47, Task 48, Task 49, Task 50 — size: L

### User Story 9 — H2 and QT fuel arcs

- [x] [Task 52 — Fuel display rules](./Tasks/52-FuelDisplay.task.md) — depends on: Task 51 — size: S
- [x] [Task 53 — Review follow-up hygiene: shared spec helpers in `support/deckViewPage.ts`](./Tasks/53-ReviewHygiene.task.md) — depends on: Task 51 — size: M
- [x] [Task 54 — Fuel catalog, H2/QT fuel plugins, tile styles, registry entries and picker list pins](./Tasks/54-FuelPlugin.task.md) — depends on: Task 52, Task 53 — size: M
- [x] [Task 55 — Shared layout with the fuel tiles and the Story 9 picker un-skip](./Tasks/55-SharedLayoutAndUnskip.task.md) — depends on: Task 54 — size: M
- [x] [Task 56 — Story 9 acceptance tests](./Tasks/56-Story9AcceptanceTests.task.md) — depends on: Task 54, Task 55 — size: M

### User Story 10 — Landing request, docking request and unlock-all-ports buttons

- [x] [Task 57 — `doorsLocked` vehicle state field](./Tasks/57-DoorsLockedState.task.md) — depends on: none — size: M
- [x] [Task 58 — Request and port button plugins, commands and picker pins](./Tasks/58-RequestAndPortButtons.task.md) — depends on: Task 57 — size: M
- [x] [Task 59 — Story 10 functional coverage: harness spec, acceptance spec and servers](./Tasks/59-Story10Acceptance.task.md) — depends on: Task 57, Task 58 — size: M
- [x] [Task 60 — Request button icon assets and provenance](./Tasks/60-RequestButtonIconAssets.task.md) — depends on: none — size: S
- [x] [Task 61 — Request button glyphs in catalog, plugin, CSS, picker and specs](./Tasks/61-RequestButtonGlyphs.task.md) — depends on: Task 60 — size: M
- [x] [Task 62 — Unlock-all-ports icon, tile glyph stack and pins](./Tasks/62-UnlockAllPortsIcon.task.md) — depends on: none — size: M

### Housekeeping

- [x] [Task 63 — Project licence (MIT) and CIG assets notice](./Tasks/63-ProjectLicenceAndCigAssetsNotice.task.md) — depends on: none (implement after Task 62, which also edits `README.md`) — size: S — change request #8 2026-12-31 (root `LICENSE` MIT with third-party carve-outs, root `LICENSE-CIG-ASSETS.md`, README `## Licence`, `package.json` `"license": "MIT"`)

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

### User Story 10 — Landing request, docking request and unlock-all-ports buttons

1. Task 57 first: `doorsLocked` through Core state, codec, mapper, demo script and `support/stateSnapshots.ts`; it changes no view and breaks no functional spec, and its mapper/codec tests pin the state contract the unlock tile reads.
2. Task 58 next: `DeckCommands` +3, the `RequestAndPort` catalog/plugins/display, registry entries (14 -> 17) and the two value-colour CSS rules, with the picker/command/registry/keyboard pin updates in the same commit (`createDeckButtonRegistry.test.ts`, `DeckCommands.test.ts`, `picker-harness.spec.ts`, `story-8-acceptance.spec.ts`, `story-7-acceptance.spec.ts`) so the suite stays green.
3. Task 59 last: `REQUESTS_LAYOUT` and the servers 8439/8440, `REQUESTS_DECK_URL`/`OFFLINE_REQUESTS_DECK_URL`, the README test-server count, `request-and-port-harness.spec.ts` and `story-10-acceptance.spec.ts` (AC 1-6 at both viewports; AC 4 with mocked `doorsLocked` snapshots, real taps on 8439, real offline tiles on 8440).
4. Change request #5 (`docs/StarControl/MobileDeck/Stories/RequestAndPortButtons/RequestAndPortButtons.architecture.md`, contract v2): Task 60 first - the two upstream glyph SVGs (`hud_message_bubble_atc.svg`, `icon_common_mode_scm_doc.svg`) byte-identical into `src/Application/Deck/View/Icons/`, the two `LICENSE.md` provenance rows and the README `## Assets` sentence; no code, no test, verifiable by the upstream blob SHAs.
5. Task 61 last: catalog `icon`, `RequestPlugin` `icon`/`offlineArt`/`data-button-type`/`<request-art>`, the request-art rules and the two per-type mask rules in `deck.css`, the catalog/registry unit pins, the two picker rows, the `readTileFit` selector extension and the two Story 10 specs (7-AC title renumbering, new AC 2 glyph tests, offline and fit glyph assertions); it needs Task 60's files in `dist/site/icons/` so the masks and the harness icon route resolve.
6. Change request #6 (`docs/StarControl/MobileDeck/Stories/RequestAndPortButtons/RequestAndPortButtons.architecture.md`, contract v3): Task 62 - the unlock-all-ports glyph `icon_common_unlock_action.svg` (upstream blob, provenance row, README sentence), the catalog `icon: string` for all three entries (`RequestEntry` removed), the shared `requestArt.ts` helper, the catalog-driven `UnlockAllPortsPlugin` with `data-button-type`, the `<request-art>` + persistent `<button-face-value>` DOM, the two-row content stack and the active glyph-colour rule in `deck.css`, the unlock mask rule, the unit pins, the two picker rows and both Story 10 specs (unlock glyph active/inactive, three grey offline glyphs, fit).

### Housekeeping

1. Task 63 (change request #8): repository-only, no code or test change; runs after Task 62 because both edit `README.md` (Task 62 changes the `## Assets` sentence, Task 63 inserts `## Licence` before it). The root `LICENSE` (MIT + third-party carve-outs), the root `LICENSE-CIG-ASSETS.md` (verbatim CIG Assets notice + trademark note + other notices), the README `## Licence` section and `package.json` `"license": "MIT"` land in one commit; `git diff --check`, `npm test` and `npm run typecheck` stay green and `dist/site` is unchanged.
