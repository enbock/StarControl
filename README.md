# StarControl

StarControl turns a phone in landscape orientation into a Stream Deck–style control deck for Star Citizen, served as a web page on the local network.

![Deck](image.png)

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

The server listens on port 8420 and logs the deck addresses. Open `http://<pc-ip>:8420/` in the browser of the phone, in landscape orientation, on the same network as the PC. Allow port 8420 when the Windows firewall asks for it. With `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` set (see Configuration), the server serves the same host and port over HTTPS and logs `https://` addresses instead of `http://`; the phone then needs a certificate it trusts, see the HTTPS on the phone section below.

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
| `STARCONTROL_TLS_CERT_FILE` | unset | PEM certificate file for HTTPS: the certificate first, any chain certificates from the CA below it; resolved against the working directory. Set together with `STARCONTROL_TLS_KEY_FILE` to serve HTTPS. |
| `STARCONTROL_TLS_KEY_FILE` | unset | PEM private key file of that certificate, unencrypted (no passphrase is read); resolved against the working directory. Set together with `STARCONTROL_TLS_CERT_FILE`. |

The server loads the layout file when it exists, and that saved layout always wins. `STARCONTROL_LAYOUT` is applied only as an initial layout while no saved layout file exists; the server never writes the seed and writes the saved layout file on the first assignment (`PUT /layout`). Delete the layout file to fall back to the seed on the next start.

An existing `starcontrol-layout.json` with 15 slots is migrated once on startup: slots 1-15 stay as saved, slots 16-21 are empty, and the server rewrites the file with 21 slots. Any other slot count fails startup with the invalid-file message, and `STARCONTROL_LAYOUT` must list exactly 21 entries.

With `STARCONTROL_DEMO=1` and `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,,,,,,,` the demo deck shows the QDRIVE button while no saved layout file exists.

`STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` are set together or not at all. With both unset the server serves plain HTTP as before and reads no certificate file; a blank value counts as unset. With only one of the two set, the server stops at startup. A certificate or key file that is missing, unreadable, empty, not PEM or not a matching pair stops the server before it listens, with an error naming the file. The key must be unencrypted. The server reads both files once at startup, so replacing them needs a restart. Whether the phone trusts the certificate is the browser's decision, not the server's.

## Game telemetry

Enable Game Telemetry and Game Telemetry Actions in the game under `Options > Comms, FOIP, VR & Head Tracking`, and copy the passphrase shown there into `STARCONTROL_GAME_PASSPHRASE`. The passphrase is never logged and never shown in error messages. The game's telemetry service listens on `127.0.0.1:2942` by default; `STARCONTROL_GAME_HOST` and `STARCONTROL_GAME_PORT` change the address. Changing the passphrase in the game requires a restart of the StarControl server with the new passphrase.

With `STARCONTROL_DEMO=1` the server serves a scripted demo without the game.

Telemetry stays on your local network and is never stored.

Open the deck through `http://<pc-ip>:8420/` or `http://localhost:8420/`. A request whose `Host` header is a hostname is refused over plain HTTP: only `localhost` and IP addresses are accepted, which protects the state stream and the action endpoint against DNS rebinding. Over HTTPS the server also accepts host names covered by the configured certificate, the certificate being the declaration of the names the server answers to; a host name the certificate does not cover is still refused. Do not expose port 8420 beyond the LAN.

## HTTPS on the phone (installing the app)

Chrome on Android installs the deck as an app and registers the service worker only on a secure origin. `http://<pc-ip>:8420/` is not one, so over the LAN the deck stays a browser page on the phone with no install entry. `http://localhost:8420/` is a secure origin because Chrome treats loopback as trustworthy, which is why the install works when the deck is opened in a browser on the PC itself.

### Serving the deck over HTTPS

Set `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` to a certificate and key the phone trusts (see Configuration), start the server as usual and open `https://<pc-ip>:8420/` or, with a certificate for a host name, `https://<host-name>:8420/`. The server logs the `https://` addresses it serves. The page, manifest, service worker, `/state` stream, `/action` and `/layout` are the same as over HTTP.

HTTP and HTTPS do not run at the same time: without the two variables the server is the plain HTTP server as before. The port stays `STARCONTROL_PORT`, 8420 by default; nothing defaults to 80 or 443. Ports below 1024, such as 443, can need extra operating-system privileges on Linux and macOS; 8420 needs none.

### Certificates the phone trusts

The phone has to trust the certificate without a warning. Two routes:

- A local CA installed as a trusted certificate on the phone. With mkcert on the PC, run `mkcert -install` once, then `mkcert 192.168.x.y` with the PC's LAN address; mkcert writes a certificate and key for that address, signed by a local CA it creates. Install that CA on the phone: copy `rootCA.pem` from the directory `mkcert -CAROOT` prints, then on the phone under Settings → Security → Encryption & credentials → Install a certificate → CA certificate pick it (the path differs by Android version and phone maker). Point `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` at the certificate and key files mkcert wrote. Keep the CA's private root key off shared machines: it signs certificates the phone trusts. With such a certificate at a private LAN address Chrome treats the deck as a secure origin and registers the service worker, and Android may install it as a fullscreen web-app shortcut rather than a WebAPK app, because the WebAPK service cannot reach a private LAN address.
- A real certificate from a public CA for a host name that resolves to the PC. Either a name with an A record at the PC's LAN address and a Let's Encrypt certificate obtained with the DNS-01 challenge (no port 80 needed), or the PC's tailnet name with a Tailscale HTTPS certificate from `tailscale cert`, with the phone on the tailnet. Over HTTPS the server accepts host names covered by the configured certificate, so `https://<host-name>:8420/` needs no extra setting. A name the WebAPK service can reach lets Android install the full WebAPK app.

A self-signed certificate that the browser only accepts after clicking through the warning is not a secure origin: Chrome registers no service worker and offers no install entry. The certificate must be trusted by the phone without a warning.

### Test-only workarounds (not for normal use)

- Chrome's insecure-origin flag: open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<pc-ip>:8420` and relaunch Chrome. It is unsuitable as a permanent setup.
- `localhost` port forwarding: connect the phone by USB and forward port 8420 to the PC, with Chrome's port forwarding in `chrome://inspect` or with `adb forward tcp:8420 tcp:8420`. Then open `http://localhost:8420/` on the phone; Chrome treats `localhost` as secure.

## Licence

StarControl's own source code and documentation are released under the MIT License (`LICENSE`). The third-party materials included in the repository are not covered by it and stay under their own terms: the Star Citizen icons under `src/Application/Deck/View/Icons/` (CIG Assets permission, notice and provenance in `LICENSE-CIG-ASSETS.md`), the vendored telemetry proto files under `proto/` (see `proto/README.md`), the Saira Condensed fonts (`src/Application/Deck/View/Fonts/OFL.txt`) and the Material Design glyphs (`LICENSES/Apache-2.0.txt`).

## Assets

The Star Citizen icons under `src/Application/Deck/View/Icons/` (the landing-gear icons, the operator-mode icons and the landing, docking and unlock-all-ports request icons) come from `cig-oss/sc-stardeck-plugin` and are used under the CIG Assets permission for non-commercial Star Citizen use. The notice and the provenance of every file are in `src/Application/Deck/View/Icons/LICENSE.md`, which the server ships next to the icons as `/icons/LICENSE.md`.

The settings button's glyph and the fullscreen button's enter and exit glyphs are Material Design icons (`settings`, `fullscreen`, `fullscreen_exit`), licensed under the Apache License 2.0 (`LICENSES/Apache-2.0.txt`).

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

The functional test script builds the deck site and starts its twelve test servers on ports 8429 to 8440 by itself:

```sh
npm run test:functional
```

The HTTPS functional tests (`test/functional/pwa-https.spec.ts`) start their own HTTPS server on a free port with the test-only certificate under `test/fixtures/tls/`; that certificate and key are fixtures for the tests only and must never be configured on the real server. The unit and integration tests of `npm test` need no certificate from you.

Type-check all sources and test files:

```sh
npm run typecheck
```
