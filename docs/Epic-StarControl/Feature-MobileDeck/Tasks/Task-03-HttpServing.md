# Task 3 — HTTP server and deck page serving

## Dependencies

Task 1

## Size

M

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented as designed; no design changes and no dependencies added (`package.json` only gained the `start` script; `package-lock.json` untouched).

- `src/Core/Web/`: `HttpRequest`, `HttpResponse`, `HttpRequestHandler`, `WebServer` default-export interfaces; `WebAssets` default-export interface plus named `WebAsset`. Pure types, no Node/DOM/`ws` imports; `tsc -p tsconfig.core.json` stays green.
- `src/Application/Deck/Controller/DeckRequestRouter.ts`: `GET /` reads `index.html`, `GET /<path>` reads `<path>` without the leading slash; missing asset `404` `Not found`; any other method `405` with `Allow: GET` and `Method not allowed`, both `text/plain; charset=utf-8`.
- `src/Infrastructure/Config/ServerConfig.ts`: default-export `loadServerConfig`, named `ServerConfig`. Defaults `0.0.0.0`, `8420`, `dist/site` resolved against `process.cwd()`; blank values count as unset; the port must match `/^\d+$/` and lie in 1..65535, otherwise it throws.
- `src/Infrastructure/Network/LocalAddresses/LocalAddresses.ts`: `selectLocalIpv4` (non-internal IPv4, `Set` + `sort`), default-export `listLocalIpv4Addresses` over `os.networkInterfaces()`; `undefined` interface entries are skipped.
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`: decodes with `decodeURIComponent` (malformed → `undefined`), rejects null byte and absolute path, resolves against the resolved root and requires `resolved === root || resolved.startsWith(root + path.sep)`, reads only regular files (`stat` + `isFile`), maps only the listed file errors (`ENOENT`, `EISDIR`, `ENOTDIR`, `ENAMETOOLONG`, `ELOOP`) to `undefined` and rethrows any other error; content types via a `Map` on the lower-cased extension, fallback `application/octet-stream`.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`: options `NodeWebServerOptions { host, port, requestHandler }`; `path` from `new URL(request.url ?? '/', 'http://localhost').pathname`; handler or URL failure answers `500` `text/plain; charset=utf-8` `Internal error`; listen errors reject `start()` and reset the server; `readPort()` throws when not listening; `stop()` closes, calls `closeAllConnections()` and resolves, safe twice and before start. `socketListener` and the `/state` upgrade stay for Task 4.
- `src/CompositionRoot/ServerMain.ts`: default-export `main`, runs on load; wires config → `FileWebAssets` → `DeckRequestRouter` → `NodeWebServer`, logs `http://localhost:<port>/` and one line per `listLocalIpv4Addresses()` entry, `SIGINT`/`SIGTERM` stop the server, a config or start failure prints the error message and sets exit code 1.
- `README.md` created; `package.json` gained `"start": "node build/CompositionRoot/ServerMain.js"`.

Verification evidence:

- `npm run typecheck` → exit 0 (all three configs).
- `npm test` → 44 tests, 44 pass, 0 fail (20 new Task 3 tests: router 4, config 4, file assets 4, local addresses 2, node web server 6; Task 1 and Task 2 tests also present in the shared tree).
- Spawned `node build/CompositionRoot/ServerMain.js` with `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8431`, `STARCONTROL_SITE_DIR=<temp site with index.html>`: `GET /` → `200`, `text/html; charset=utf-8`, body `<!doctype html>…`; log printed `StarControl deck: http://localhost:8431/` and `StarControl deck: http://192.168.15.230:8431/`.
- Same command with `STARCONTROL_SITE_DIR=does-not-exist`: `GET /` → `404`, `text/plain; charset=utf-8`, body `Not found`; log still listed localhost and the LAN address.
- `STARCONTROL_PORT=abc` → exit code 1, stderr `STARCONTROL_PORT must be an integer from 1 to 65535, got "abc"`.
- Second server on an occupied port `8433` → exit code 1, stderr `listen EADDRINUSE: address already in use 127.0.0.1:8433`.
- Note: `SIGINT`/`SIGTERM` delivery via Ctrl+C cannot be exercised from the automated spawn on Windows (process kill terminates the process); the registered handlers call `server.stop()` only.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `HEAD` (`9219670`), Task 3 deliverables only: `src/Core/Web/HttpRequest.ts`, `HttpResponse.ts`, `HttpRequestHandler.ts`, `WebAssets.ts`, `WebServer.ts`; `src/Application/Deck/Controller/DeckRequestRouter.ts` + `.test.ts`; `src/Infrastructure/Config/ServerConfig.ts` + `.test.ts`; `src/Infrastructure/Network/LocalAddresses/LocalAddresses.ts` + `.test.ts`; `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts` + `.test.ts`; `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` + `.test.ts`; `src/CompositionRoot/ServerMain.ts`; `README.md`; `package.json` (`start` script). Task 2 files (`src/Core/Deck/**`, `src/Application/Deck/StateMessageCodec/**`) were not reviewed; nothing in Task 3 imports or touches them and their tests stay green.
- Verification:
  - `npm run typecheck` → exit 0 (server, core purity gate, browser config).
  - `npm test` → exit 0, 44 tests, 44 pass, 0 fail (20 Task 3 tests: router 4, config 4, file assets 4, local addresses 2, node web server 6; Task 1 and Task 2 tests unchanged and green).
  - `npm audit` → 0 vulnerabilities; `package.json` gained only the `start` script, `package-lock.json` untouched, no new dependency.
  - `node build/CompositionRoot/ServerMain.js` with `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8455`, temp site dir: log lines `StarControl deck: http://localhost:8455/` and `StarControl deck: http://192.168.15.230:8455/`; `GET /` → 200 `text/html; charset=utf-8` with the file body; `GET /deck.js` → 200 `text/javascript; charset=utf-8`; `GET /missing.js` → 404 `text/plain; charset=utf-8` `Not found`; `POST /` → 405 `Allow: GET` `Method not allowed`; `HEAD /` → 405; `GET /..%2f..%2fWindows%2fwin.ini` → 404.
  - Same start with `STARCONTROL_SITE_DIR=does-not-exist`: `GET /` → 404 `Not found`, log still lists localhost and the LAN address.
  - `STARCONTROL_PORT=abc` → exit code 1, stderr `STARCONTROL_PORT must be an integer from 1 to 65535, got "abc"`; second instance on the occupied port → exit code 1, stderr `listen EADDRINUSE: address already in use 127.0.0.1:8456`.
  - `SIGINT` path exercised with a throw-away script importing `ServerMain` and calling `process.emit('SIGINT')`: subsequent `fetch` fails with `ECONNREFUSED` and the process exits with code 0 (real Ctrl+C delivery on Windows remains unverifiable, as the developer noted).
  - Grep over `src/**/*.ts` for comments (`//`, `/*`): none found.

### Architecture
- Compliant. Core/Web holds ports only (`HttpRequest`, `HttpResponse`, `HttpRequestHandler`, `WebAssets`/`WebAsset`, `WebServer`); no `node:*`, DOM or `ws` imports and `tsc -p tsconfig.core.json` stays green. Dependency direction is correct: `DeckRequestRouter` (Application) imports only Core; `ServerConfig`, `LocalAddresses`, `FileWebAssets`, `NodeWebServer` (Infrastructure) import only Core and Node built-ins; concrete classes are wired only in `src/CompositionRoot/ServerMain.ts` through the Core ports (`HttpRequestHandler`, `WebAssets`, `WebServer`). File placement and DDD names match the Task document and the Feature `## Technical Design`. Each file default-exports its main element; no Task-class was extracted, so no Task ownership issue. Tests are colocated and use fake ports (`FakeWebAssets`) or real port `0` servers with `t.after` cleanup; no comments; no magic numbers (named constants in `DeckRequestRouter`, `FileWebAssets`, `NodeWebServer`, `ServerConfig`).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation | `README.md:18` vs `package.json:9-14` | The README's Build section instructs `npm run build`, but the script does not exist yet (it arrives with Task 5). Anyone following the README today gets `Missing script: "build"`. The README content itself is what Task 3 prescribes, so this is a transient state mismatch, not a deviation. | Track as a Task 5 follow-up: Task 5 adds `build`; confirm the README builds after it lands, or state in the README that the site build ships with Task 5. |
| 2 | Nit | Correctness / UX of the startup log | `src/CompositionRoot/ServerMain.ts:15-17` | The log lists every non-internal IPv4 address unconditionally. Observed with `STARCONTROL_HOST=127.0.0.1`: an unreachable `http://192.168.15.230:<port>/` line is printed. This matches the Task 3 instruction literally, so it is not counted against the implementation. | Optional future task: when `STARCONTROL_HOST` is a specific address instead of `0.0.0.0`/`::`, log only the matching address (or a note). |
| 3 | Nit | Test coverage | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.test.ts` | `start()` rejecting on a listen error is verified only manually (developer evidence), not by a test. | Add a test that starts two servers on the same port and asserts the second `start()` rejects. |
| 4 | Nit | Error handling | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts:73-81` | `.catch(() => { response.destroy(); })` swallows any write error silently (practically unreachable, since `createAnswer` already maps failures to a 500). | Optional: keep `response.destroy()` and leave a hook for a diagnostic, or narrow the catch to the write step. |
| 5 | Nit | Security hardening | `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts:59-63` | Symlinks inside the site directory are followed (`stat`, not `lstat`/`realpath`). The site directory is generated by the build and the traversal guard already blocks path-based escapes. | Optional: resolve with `realpath` before the root check if the threat model ever changes. |
| 6 | Nit | Implementation notes wording | `Task-03-HttpServing.md` Implementation Notes, ServerConfig bullet | "blank values count as unset" is true for `STARCONTROL_HOST` and `STARCONTROL_SITE_DIR`, but `STARCONTROL_PORT=''` throws (as the test asserts and the port rule requires). | Clarify the wording when touching the notes next. |
| 7 | Nit | File placement convention | `src/Infrastructure/Config/ServerConfig.ts` | `ServerConfig` is a file under `Config/`, while the other Infrastructure classes use a per-class directory (`Deck/FileWebAssets/FileWebAssets.ts`). The Task document prescribes this exact path. | Design-level nit only; no change required for Task 3. |

### Risks
- `SIGINT`/`SIGTERM` delivery cannot be exercised end-to-end on Windows from an automated spawn — low likelihood, low impact; the handler path was verified in-process (server stops, process exits 0), and the Task 5 Playwright `webServer` uses process termination anyway.
- No cache headers and one `readFile` per request — negligible on a LAN for a static page of a few files; acceptable until measured.

### Recommended actions
- None needed before commit. Tracked follow-ups for later tasks: README/build consistency when Task 5 lands (finding 1), and optionally the nits 2–5 in the Tasks that own them.

### Open questions
- None blocking.
