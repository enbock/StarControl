# Task 3 — HTTP server and deck page serving

## Dependencies

Task 1

## Size

M

## Progress

- [ ] Not started

## Goal

Serve the built deck site from a `node:http` server bound to the LAN: Core web ports, the request router, the file asset reader, the ENV configuration, the LAN address list, the server composition root and the run section of the README. The WebSocket upgrade is added in Task 4.

## Files to create

- `src/Core/Web/HttpRequest.ts` — interface `{ readonly method: string; readonly path: string }` (`path` is the URL pathname only, no query, always starting with `/`).
- `src/Core/Web/HttpResponse.ts` — interface `{ readonly status: number; readonly headers: Readonly<Record<string, string>>; readonly body: string | Uint8Array }`.
- `src/Core/Web/HttpRequestHandler.ts` — interface `{ handle(request: HttpRequest): Promise<HttpResponse> }`.
- `src/Core/Web/WebAssets.ts` — default export interface `{ readAsset(path: string): Promise<WebAsset | undefined> }` and named interface `WebAsset { readonly contentType: string; readonly body: Uint8Array }`. `path` is the request-relative path without the leading `/` (percent-encoding allowed).
- `src/Core/Web/WebServer.ts` — interface `{ start(): Promise<void>; stop(): Promise<void> }`.
- `src/Application/Deck/Controller/DeckRequestRouter.ts` and `DeckRequestRouter.test.ts`
- `src/Infrastructure/Config/ServerConfig.ts` and `ServerConfig.test.ts`
- `src/Infrastructure/Network/LocalAddresses/LocalAddresses.ts` and `LocalAddresses.test.ts`
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts` and `FileWebAssets.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` and `NodeWebServer.test.ts`
- `src/CompositionRoot/ServerMain.ts`
- `README.md`

All Core files are pure interfaces/data types: no `node:*` imports, no `ws` types, no DOM types (`tsc -p tsconfig.core.json` must stay green).

## Implementation instructions

### DeckRequestRouter (implements `HttpRequestHandler`)

- `GET /` serves `assets.readAsset('index.html')` with `Content-Type` from the asset.
- `GET /<path>` serves `assets.readAsset(<path without the leading slash>)`.
- A missing asset answers `404`, `text/plain; charset=utf-8`, body `Not found`.
- Any method other than `GET` answers `405`, `Content-Type: text/plain; charset=utf-8`, header `Allow: GET`, body `Method not allowed`.
- No state, no direct file access: only the injected `WebAssets`.

### ServerConfig

`loadServerConfig(env: NodeJS.ProcessEnv): ServerConfig` with `ServerConfig { host: string; port: number; siteDirectory: string }`:

- `STARCONTROL_HOST`, default `0.0.0.0`;
- `STARCONTROL_PORT`, default `8420`; must parse to an integer between 1 and 65535, otherwise throw (fail fast);
- `STARCONTROL_SITE_DIR`, default `dist/site` resolved against `process.cwd()`.

### FileWebAssets (implements `WebAssets`)

- `constructor(rootDirectory: string)`.
- Decode the path (`decodeURIComponent`; a malformed encoding answers `undefined`), reject a null byte and an absolute path.
- Resolve against the root and require the resolved path to stay at or below the root (`resolved === root || resolved.startsWith(root + path.sep)`); otherwise `undefined`.
- Read only regular files; a directory or a missing file answers `undefined`.
- Explicit content-type map: `.html` `text/html; charset=utf-8`, `.css` `text/css; charset=utf-8`, `.js` `text/javascript; charset=utf-8`, `.json` `application/json; charset=utf-8`, `.svg` `image/svg+xml`, `.png` `image/png`, `.ico` `image/x-icon`, `.woff2` `font/woff2`; any other extension `application/octet-stream`.

### LocalAddresses

- Pure function `selectLocalIpv4(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[]` returning the non-internal IPv4 addresses (family `IPv4`, `internal === false`), sorted, duplicates removed.
- `listLocalIpv4Addresses(): Promise<string[]>` reads `os.networkInterfaces()` and delegates.

### NodeWebServer (implements `WebServer`)

- Options `{ host: string; port: number; requestHandler: HttpRequestHandler }` (`socketListener: StateSocketListener` is required by Task 4).
- `start()`: create the `node:http` server; for every request build `HttpRequest { method, path: new URL(request.url ?? '/', 'http://localhost').pathname }`, await `requestHandler.handle(request)`, write the status, each header and the body (strings as UTF-8). If the handler throws, answer `500` with `text/plain; charset=utf-8` body `Internal error` (no details leaked, the error is not rethrown into the request callback). Listen on `{ host, port }` and resolve on `listening`. A listen error (for example `EADDRINUSE`) rejects `start()`.
- `readPort(): number` — the bound port (needed with port `0` in tests); throws when not listening.
- `stop()`: close the server, `closeAllConnections()` for keep-alive sockets, resolve when closed; safe to call twice.

### ServerMain (composition root)

- `loadServerConfig(process.env)`, `FileWebAssets(config.siteDirectory)`, `DeckRequestRouter`, `NodeWebServer`; `await server.start()`.
- Log `StarControl deck: http://localhost:<port>/` and one line `StarControl deck: http://<lan-ip>:<port>/` per `listLocalIpv4Addresses()` entry. Never log only `0.0.0.0`.
- On `SIGINT`/`SIGTERM` call `server.stop()` and exit; on a start failure print the error and exit with code 1.
- `package.json` gains `"start": "node build/CompositionRoot/ServerMain.js"`.

### README.md

Short sections: what StarControl is (one sentence), requirements (Node 24), install (`npm install`), build (`npm run build`), start (`npm start`), open `http://<pc-ip>:8420/` in the phone browser in landscape on the same network, allow port 8420 in the Windows firewall prompt, the environment variables `STARCONTROL_HOST`, `STARCONTROL_PORT`, `STARCONTROL_SITE_DIR`.

## Verification

Unit tests (all through `npm test`):

- `DeckRequestRouter.test.ts` with a fake `WebAssets`: `/` serves the index asset with its content type; `/deck.js` serves that asset; a missing asset answers 404 text/plain; `POST /` answers 405 with `Allow: GET`; the router never passes the leading slash.
- `ServerConfig.test.ts`: defaults; overrides; invalid ports (`abc`, `0`, `70000`, `1.5`) throw.
- `FileWebAssets.test.ts` against a temporary directory fixture (created with `fs.mkdtemp` and removed afterwards): serves html/css/js with the mapped content types; missing file, directory, `..%2fsecret`, `%2e%2e%2fsecret`, `%2e%2e/secret`, `/etc/passwd` and `a%00b` answer `undefined`; a file whose name has a space is served.
- `LocalAddresses.test.ts`: selects only non-internal IPv4 addresses, sorted, no duplicates.
- `NodeWebServer.test.ts` (integration, port `0`, real `fetch` to `127.0.0.1:<readPort()>`): the request handler receives method and path; status, headers and body arrive; a handler that throws yields 500 `Internal error`; `stop()` ends the server.
- `npm start` on a machine with a built `dist/site` serves `index.html`; without `dist/site` it answers 404 (expected until Task 5) and the log lists the LAN address.
