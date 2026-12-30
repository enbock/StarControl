# StarControl

StarControl turns a phone in landscape orientation into a Stream Deck–style control deck for Star Citizen, served as a web page on the local network.

## Requirements

- Node.js 24 or newer

## Install

```sh
npm install
```

## Build

```sh
npm run build
```

## Start

```sh
npm start
```

The server listens on port 8420 and logs the deck addresses. Open `http://<pc-ip>:8420/` in the browser of the phone, in landscape orientation, on the same network as the PC. Allow port 8420 when the Windows firewall asks for it.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `STARCONTROL_HOST` | `0.0.0.0` | Address the server binds to. |
| `STARCONTROL_PORT` | `8420` | Port the server listens on (integer from 1 to 65535). |
| `STARCONTROL_SITE_DIR` | `dist/site` | Directory holding the built deck site. |
| `STARCONTROL_DEMO` | unset | `1` selects the demo telemetry source; unset or empty selects the game connection; any other value stops the server at startup. |
| `STARCONTROL_GAME_HOST` | `127.0.0.1` | Host of the game's telemetry service. |
| `STARCONTROL_GAME_PORT` | `2942` | Port of the game's telemetry service (integer from 1 to 65535). |
| `STARCONTROL_GAME_PASSPHRASE` | - | Telemetry passphrase from the game; required unless `STARCONTROL_DEMO=1`; never logged. |
| `STARCONTROL_TELEMETRY_PROTO_DIR` | `proto` | Directory holding the vendored telemetry proto files, resolved against the working directory. |
| `STARCONTROL_LAYOUT` | unset | Optional initial deck layout: 21 comma-separated slots, each a button type id (for example `quantum-travel`) or empty; unset leaves all slots empty. |
| `STARCONTROL_LAYOUT_FILE` | `starcontrol-layout.json` | File in which the server saves the slot assignment, resolved against the working directory. |

The server loads the layout file when it exists, and that saved layout always wins. `STARCONTROL_LAYOUT` is applied only as an initial layout while no saved layout file exists; the server never writes the seed and writes the saved layout file on the first assignment (`PUT /layout`). Delete the layout file to fall back to the seed on the next start.

An existing `starcontrol-layout.json` with 15 slots is migrated once on startup: slots 1-15 stay as saved, slots 16-21 are empty, and the server rewrites the file with 21 slots. Any other slot count fails startup with the invalid-file message, and `STARCONTROL_LAYOUT` must list exactly 21 entries.

With `STARCONTROL_DEMO=1` and `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,,,,,,,` the demo deck shows the QDRIVE button while no saved layout file exists.

## Game telemetry

Enable Game Telemetry and Game Telemetry Actions in the game under `Options > Comms, FOIP, VR & Head Tracking`, and copy the passphrase shown there into `STARCONTROL_GAME_PASSPHRASE`. The passphrase is never logged and never shown in error messages. The game's telemetry service listens on `127.0.0.1:2942` by default; `STARCONTROL_GAME_HOST` and `STARCONTROL_GAME_PORT` change the address. Changing the passphrase in the game requires a restart of the StarControl server with the new passphrase.

With `STARCONTROL_DEMO=1` the server serves a scripted demo without the game.

Telemetry stays on your local network and is never stored.

Open the deck through `http://<pc-ip>:8420/` or `http://localhost:8420/`. A request whose `Host` header is a hostname other than `localhost` is refused; only `localhost` and IP addresses are accepted, which protects the state stream and the action endpoint against DNS rebinding. Do not expose port 8420 beyond the LAN.

## Assets

The Star Citizen icons under `src/Application/Deck/View/Icons/` (the landing-gear icons and the operator-mode icons) come from `cig-oss/sc-stardeck-plugin` and are used under the CIG Assets permission for non-commercial Star Citizen use. The notice and the provenance of every file are in `src/Application/Deck/View/Icons/LICENSE.md`, which the server ships next to the icons as `/icons/LICENSE.md`.

The settings button's glyph is the Material Design "settings" icon, licensed under the Apache License 2.0 (`LICENSES/Apache-2.0.txt`).

The deck typeface is Saira Condensed (Light 300 and Bold 700) from `google/fonts` (`ofl/sairacondensed`, commit `c8e951a1`), used under the SIL Open Font License 1.1. The font files and the licence text are in `src/Application/Deck/View/Fonts/`, and the server ships the licence as `/fonts/OFL.txt`.

The contour-line page background `src/Application/Deck/View/Assets/contour.svg` is own work of this project.

The app icons under `src/Application/Deck/View/AppIcons/` are own work of this project (no third-party assets). Their SVG masters (`icon.svg` for the `any` icons, `icon-maskable.svg` for the maskable icon) are turned into the committed PNGs by `scripts/generate-app-icons.mjs` (`node scripts/generate-app-icons.mjs`, after the one-time `npx playwright install chromium` described under Test); the licence note is shipped as `/app-icons/LICENSE.md`.

StarControl is an unofficial fan project, not affiliated with or endorsed by Cloud Imperium Games.

## Test

Unit tests run on Node:

```sh
npm test
```

Functional tests run in Chromium with Playwright. Install the Chromium build once per machine:

```sh
npx playwright install chromium
```

The functional test script builds the deck site and starts its ten test servers on ports 8429 to 8438 by itself:

```sh
npm run test:functional
```

Type-check all sources and test files:

```sh
npm run typecheck
```
