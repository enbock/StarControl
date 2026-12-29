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
