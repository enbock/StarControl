# MEMORY

## Current state
- Docs created and confirmed by user (2026-12-29):
  - `docs/Epic-StarControl/Epic-StarControl.md`
  - `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` — 9 user stories (1 Deck page/slots, 2 Live state, 3 Offline state, 4 Actions from a tap, 5 Quantum Travel status, 6 Gear toggle, 7 Decouple toggle, 8 Operator Mode buttons, 9 H2/QT fuel arcs) + Out of Scope.
- Story 1 technical design appended to `Feature-MobileDeck.md` (2026-12-29) with the foundation for the whole feature (layers + `tsconfig.core.json` purity gate, `DeckState` snapshot stream `/state`, button plugin seam, ENV config, port 8420, site in `dist/site`) and released by Gemini (see Design approvals). Task docs under `docs/Epic-StarControl/Feature-MobileDeck/Tasks/`:
  - `Task-01-ProjectScaffold.md` (S, deps: none) · `Task-02-DeckStateAndCodec.md` (M, Task 1) · `Task-03-HttpServing.md` (M, Task 1) · `Task-04-StateStreamServer.md` (M, Tasks 2+3) · `Task-05-DeckPageShell.md` (L, Task 3) · `Task-06-PluginSeamAndPlaceholder.md` (S, Task 5) · `Task-07-BrowserStateClient.md` (M, Tasks 4+5) · `Task-08-AcceptanceTests.md` (M, Tasks 6+7)
- Next step: Project Owner hands Task 1→8 to developer one at a time, review per task (Task 2 and Task 3 are independent). After Story 1, stories 2→9 go to the same technical-architect session one at a time; later designs extend the Story 1 foundation (no new toolchain or layer decisions needed).
- Task 1 (scaffold/toolchain/DeckLayout) implemented, reviewed, re-reviewed `approved` and committed 2026-12-29: `package.json` + `package-lock.json` (typescript 7.1.2), tsconfig quartet, `.gitignore`, `src/Core/Deck/DeckLayout.ts` + test (3 tests green). No other code yet.
- Next step: Task 2 (`Task-02-DeckStateAndCodec.md`) and Task 3 (`Task-03-HttpServing.md`) depend only on Task 1 and can run in parallel; then Task 4 (deps 2+3), Task 5 (dep 3, parallel to 4), Task 6 (dep 5), Task 7 (deps 4+5), Task 8 (deps 6+7). Review gates every commit; after Story 1, stories 2→9 go to the technical-architect session `ses_d3d702a37ffeAOsK0g7q0pnTx6` one at a time.
## Decisions
- Terminology: "StarDeck" = CIG's official Stream Deck plugin + Telemetry API reference; "StarControl" = our project.
- Architecture (user): one central collector reads Telemetry API frames into a storage; the complete storage is mirrored to the view over a WebSocket stream; each button is an independent frontend plugin reading only from that mirror. A tap sends a command word to an Action endpoint that maps it to TriggerGameAction.
- View: page served by NodeJS, opened in the phone browser via LAN URL (no app); landscape only; Fairphone 6 resolution 1224×2700.
- Grid: 5×3 = 15 slots, single page; NO page indicator, NO lock badges; settings gear bottom-right.
- Slots: freely assignable (same type may repeat), empty slots are dimmed placeholders (tappable only in edit mode); assignment persisted server-side, shared by all devices.
- Buttons: Quantum Travel status (display only), Gear toggle (state art), Decouple toggle, Operator Mode buttons for all seat modes in the telemetry enum (Flight, Combat, Turret, Missile, Scanning, Mining, Quantum Navigation, Refuel, Salvage; exclude Unspecified/Inactive), H2 Fuel + QT Fuel (E-F arc, color change at low/critical).
- QDrive when not travelling: state word OFF / IDLE / ALIGNING / COOLDOWN; no vehicle data → "—".
- Fuel warning colors at low/critical (no thresholds agreed yet; proposal: low ≤ 25 %, critical ≤ 10 %).
- States: ONLY Offline (no STALE, no death tint). Offline = no telemetry connection on server → all assigned slots inactive + OFFLINE banner, no values, no actions sent.
- Connected but no vehicle data (on foot): placeholder "—"/dimmed, button stays tappable, press is sent and the game refusal is shown as a short warning.
- Icons: CIG game icons from the CIG repos (sc-stardeck-plugin/tools/sc-icons, CIG Asset License, non-commercial Star Citizen use); gear state art and mode icons from there.
- Config: game connection host/port/passphrase (and demo mode) via server config file / ENV, not UI.
- Edit mode: gear tap → edit mode (no actions sent); tap slot → list of all button types + Empty; choice applied immediately; list closes; stays in edit mode until gear tapped again.

## Conventions
- Project stack (from instructions): TypeScript, Node 24 unit tests, Playwright functional tests, Webpack.
- Docs layout: `docs/Epic-<Slug>/Epic-<Slug>.md`, `docs/Epic-<Slug>/Feature-<Slug>/Feature-<Slug>.md`, `.../Tasks/Task-<NN>-<Slug>.md`.

## Verified facts — Toolchain
- Node v24.15.0, npm 11.17.0 (Windows). `npm install` pulls `typescript@7.1.2` + `@types/node@24.19.5` (`typescript: ^7.1.2`; `ts-loader@10.0.1`, needed in Task 5, requires `typescript >= 7.1.2` — do not pin 5.x again).
- `npm run typecheck` (tsconfig.json + tsconfig.core.json + tsconfig.browser.json) and `npm test` (clean `build/` via `node -e "require('node:fs')..."`, `tsc -p tsconfig.json`, `node --test "build/**/*.test.js"`) work as specified on TypeScript 7.1.2 with the unchanged tsconfig trio; `node -e` stays CommonJS under `"type": "module"`.
- Purity gate verified on 7.1.2: `tsconfig.core.json` fails on `document`/`process` (TS2584/TS2591), on `import 'node:fs'` (TS2591) and on imports outside `src/Core` (TS2307); server `tsconfig.json` fails on DOM use outside the three excluded browser-only paths.

## Verified facts — Star Citizen Telemetry API
- gRPC server in game client, default `127.0.0.1:2942`; enabled in Options > Comms, FOIP, VR & Head Tracking > Game Telemetry, Game Telemetry Actions, Game Telemetry Debug Info; `user.cfg`: `server.game.telemetry.enabled`, `server.game.telemetry.trigger.actions.enabled`, `server.game.telemetry.debug.displayinfo`; `stream.interval.ms` default 50 (20 Hz).
- Auth: gRPC metadata `authorization: Bearer <passphrase>`; unencrypted; errors UNAUTHENTICATED / RESOURCE_EXHAUSTED / UNAVAILABLE.
- Service `GameTelemetryService`: `TelemetryStream` (server streaming, ~20 Hz), `ListTriggerableActions` (unary), `TriggerGameAction` (unary; `hold_ms` up to 10 s for holdable actions; status codes for unknown/unavailable/blocked/rate-limited; heavily rate limited; no combat actions).
- Frame `TelemetryStreamResponse`: `header` (seq, game time), `game` (always; session, mode, `debug` stats), `actor` (vitals, locomotion, seat, crew role, operator mode, credits, location, jurisdiction, CrimeStat, handle, tracked contract, environment), `vehicle` (state, doors, annunciators, flight state/settings/instruments, g_force, boost, power, shields, master_mode, quantum_travel), `weapons`, `turret`, `events`, `force_feedback` (not yet filled).
- Tracked contract sent in full once per revision.
- SDK 5.0.4: proto files + Rust crates (`sc-telemetry-proto`, `sc-telemetry-client`, `sc-telemetry-mock`, `sc-field-catalog`), Telemetry Viewer (Tauri 2, Rust + TS). SDK has no TS/JS client published.
- Rules (Developer Terms): free, non-commercial, no ads/paywall, mark unofficial, player controls every action, telemetry stays on player's device (§5), no bots/macros/file changes.

## Verified facts — StarDeck reference
- Sources: github.com/cig-oss/sc-stardeck-plugin (Rust, `com.cloudimperiumgames.stardeck.sdPlugin`), developers.robertsspaceindustries.com/resources/streamdeck/ (+ /features/, /options/, /changelog/), Elgato Marketplace + explorer article, RSI KB article 45890973872663, scnews comparison article (Dec 22 2026).
- Keys (15 types): Trigger Action, State Toggle, Gauge (bar/ring/line graph/bar graph/tape; digits), Boost, Annunciator (10 warning lamps), Flight Instrument (heading, speed, altitude, radar altitude, vertical speed, atmosphere), Master Mode, Operator Mode, Quantum Drive, Ship Status (shields, hull, fuel, quantum fuel), Navigation, Mission, Pilot (CrimeStat, name, armistice badge), Game (connection/session/FPS), Profile Navigation.
- Dials (Stream Deck + / + XL / Galleon): Flight Instruments, Ship, Navigation, Mission, Pilot, Master Mode, Game; tabs on touch strip; turn = change tab, tap tab or push = change view; dial turn directions can trigger actions/shortcuts.
- Profile pages: PILOT (Flight), SHIP, WEP, IFCS, SELF (On Foot), SOCIAL, MINE, SALV, SCAN; auto-switch by seat / role / operator mode; XL & + XL have WEP+IFCS; + has PILOT, SELF, MINE, SALV, SCAN (README) vs "Flight, Ship, On Foot, Social, Mining, Salvage, Scanning" (dev site features page) — naming differs between pages.
- States: OFFLINE (greyed), STALE (no fresh frame 5 s, keeps last value greyed, bar "STALE"), dead = red tint (death timeout 30 s default), INOP on press while not connected; Game-only keys show DEBUG OFF without debug info.
- Profiles for: Stream Deck +, + XL, XL, MK.2, Mini, Neo, Mobile (grids 8x4/5x3/3x4/3x2), Galleon 100 SD, Virtual Stream Deck. Only + tested on hardware.
- Settings: host/port/remote, passphrase (read from game profile by default), death timeout, profile switching delays + per-deck switch toggle, demo/fake data mode.
- Key styling: label, colours, background PNG, opacity, death tint, fonts (Saira Condensed default; CIG HUD, Orbitron, Electrolize, Aldrich, Audimat Mono, VT323).
- Upstream note: deckview/ browser deck (real plugin + demo data, http://127.0.0.1:8642/), sc-telemetry-mock fake game server, golden-image tests, `cargo xtask` codegen from TOML tables.
- Reference images downloaded to C:\Users\endre\AppData\Local\Temp\opencode\stardeck-ref\ (keys-and-dials.webp 87 key views + 45 dial views, plus 4 Elgato marketing images).

## Gemini-Berater
- Session: https://gemini.google.com/app/e37ac042a8008ed7
- Last used: 2026-12-29 — MobileDeck User Story 1: turn 1 foundation layer split, turn 2 design release ("Yes — you can build it this way", no Blocker/Major, 1 Nit)

## Design approvals
- MobileDeck — Freigabe: ja — 2026-12-29 — Gemini https://gemini.google.com/app/e37ac042a8008ed7 — open: 1

## Follow-ups
- (MobileDeck Story 1, Nit) When the first real button plugin lands, connect `DeckSlotView` to `ButtonPluginRegistry` and exercise mount/update/destroy with a stub plugin in a Playwright fixture; Story 1 ships only the tested pure seam (`ButtonPlugin`, registry, `resolveSlotContent`).
- (MobileDeck Story 1, open product details, not blocking) Gear assumed in a slim bottom row under the grid instead of overlapping slot 15 (only `deck.css` changes if not wanted); gear is shown before Story 8 gives it behaviour; physical phone/LAN check (`http://<pc-ip>:8420/`, firewall) stays a manual step in Task 8.
- (MobileDeck, Task 5 note) Playwright TS files (`playwright.config.ts`, `test/functional/*.spec.ts`) are outside every tsconfig `include`, so `npm run typecheck` does not check them — cover them when the Playwright setup lands (Task 8).
