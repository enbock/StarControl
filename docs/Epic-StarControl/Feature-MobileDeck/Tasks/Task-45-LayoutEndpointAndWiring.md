# Task 45 — Layout endpoint, router route, layout file config and startup wiring

## Dependencies

Task 44

## Size

M

## Progress

- [ ] Not started

## Goal

Expose `PUT /layout` on the server, route it through the request router, configure the layout file path, wire the layout service and endpoint into `ServerMain` (saved layout wins over the seed), and prove the round trip, admission, body cap, write failure and restart in a Node integration test.

## Files to create / change

- `src/Application/Deck/Controller/LayoutEndpoint.ts` and `LayoutEndpoint.test.ts` (new)
- `src/Application/Deck/Controller/DeckRequestRouter.ts` and `DeckRequestRouter.test.ts`
- every test that constructs `DeckRequestRouter` (e.g. `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts`, `NodeWebServer.action.test.ts`, `NodeWebServer.test.ts` - grep for `new DeckRequestRouter`)
- `src/Infrastructure/Config/ServerConfig.ts` and `ServerConfig.test.ts`
- `src/CompositionRoot/ServerMain.ts`
- `.gitignore`
- `README.md` (configuration section only; the `## Test` server count is Task 49)
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.ts` (new)

## Implementation instructions

### `LayoutEndpoint` (`Application/Deck/Controller/LayoutEndpoint.ts`)

- Export `interface LayoutSave { save(slots: readonly SlotAssignment[]): Promise<void>; }` (implemented by `LayoutService`); default class `LayoutEndpoint implements HttpRequestHandler` with `constructor(saver: LayoutSave)`.
- `handle(request)`: method must be `PUT`, otherwise 405 `text/plain; charset=utf-8` `Method not allowed` with `Allow: PUT` (this includes `OPTIONS`; never any CORS header); `Content-Type` media type (split on `;`, trim, lower-case) must be `application/json`, else 415 `Unsupported Media Type`; `parseLayoutDocument(request.body)` throwing -> 400 `Bad request`; `try { await saver.save(slots); } catch { return textResponse(500, {}, 'Internal error'); }` (no OS error text leaks, the store stays unchanged); success -> 200, headers `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`, body `encodeLayoutDocument(slots)`.
- Tests: each status and message; `Allow: PUT` on 405 and no `Access-Control-*` headers; the save receives the parsed slots; a rejecting saver yields 500 `Internal error` and the body does not contain the thrown message; unknown kebab ids pass through; worst-case document (15 x `operator-mode-quantum-navigation`) encodes to fewer than 1024 bytes (pinned assertion).

### Router (`DeckRequestRouter.ts`)

- Constructor `(assets, actionEndpoint, layoutEndpoint)`; `LAYOUT_PATH = '/layout'`: a request to `/layout` (any method) is delegated to the layout endpoint (which owns the 405 `Allow: PUT`). Other routes unchanged. Update the router tests (constructor arg, `/layout` routing to the stub endpoint, non-PUT handled by the endpoint) and every other construction site.

### Config (`ServerConfig.ts`)

- `ServerConfig.layoutFile: string` from `STARCONTROL_LAYOUT_FILE`: `readValue(env.STARCONTROL_LAYOUT_FILE) ?? DEFAULT_LAYOUT_FILE` with `DEFAULT_LAYOUT_FILE = 'starcontrol-layout.json'`, resolved with `path.resolve(process.cwd(), value)`.
- `ServerConfig.test.ts`: unset -> `<cwd>/starcontrol-layout.json`; blank/whitespace -> default; a relative path is resolved against the working directory; an absolute path is kept.

### `ServerMain.ts`

- Replace the direct seed call: create `FileLayoutStorage(config.layoutFile)`, `LayoutService(store, layoutStorage)`, `const layoutSource = await layoutService.start(config.deckLayout);` before the handlers and the server start; `const layoutEndpoint = new LayoutEndpoint(layoutService);` and pass it to `DeckRequestRouter(assets, actionEndpoint, layoutEndpoint)`.
- Log one line after the deck URLs (like the telemetry lines): `StarControl layout: saved layout from <file>` (`'saved'`), `StarControl layout: initial layout from STARCONTROL_LAYOUT` (`'seed'`), `StarControl layout: empty` (`'unset'`).

### `.gitignore` and `README.md`

- `.gitignore`: add `starcontrol-layout.json` (the default saved layout file).
- `README.md` configuration section: add the `STARCONTROL_LAYOUT_FILE` row (default `starcontrol-layout.json` in the working directory; the file in which the server saves the slot assignment) and update the existing `STARCONTROL_LAYOUT` / reconciliation wording: the server now loads the saved layout when the file exists (it always wins), applies `STARCONTROL_LAYOUT` only as an initial layout when no saved file exists, never writes the seed, and writes the saved layout on the first assignment (`PUT /layout`). Do not change the `## Test` server count here.

### `NodeWebServer.layout.test.ts` (integration, temp directory per test, cleaned in `t.after`)

Real `NodeWebServer` (ephemeral port, loopback) with `DeckRequestRouter(FileWebAssets(siteDir), stubActionEndpoint, new LayoutEndpoint(layoutService))`, a `DeckStateStore`, `FileLayoutStorage(layoutFile)`, `LayoutService`, `StateStreamHandler(store, new StateMessageCodec())` and two `ws` `/state` clients. Tests:

1. `PUT /layout` with `{"slots":["gear-toggle",null,...]}` (Content-Type json) -> 200, body equals the encoded layout, the store slots equal it, the file exists with the saved layout, and both `/state` clients receive a snapshot carrying the new slots (revision increased).
2. Restart: a new store + `FileLayoutStorage(same file)` + `LayoutService.start(seed)` -> `'saved'` and the store carries the saved layout (seed ignored); the seed alone (no file) -> `'seed'` and the file is not created.
3. Admission: `Host: evil.example` -> 403; `Origin` with a foreign host/port or `https:` scheme -> 403; a request without the local host cannot change the layout.
4. Body cap: a layout document over 1024 bytes -> 413 (the store is unchanged).
5. Method and media type: `POST /layout`, `GET /layout`, `OPTIONS /layout` -> 405 `Allow: PUT` without CORS headers; wrong content type -> 415; invalid JSON/body -> 400.
6. Write failure: point the layout file at a path whose parent is a file (or make the target a directory) so the write fails -> 500 `Internal error` (no OS message in the body), store unchanged, no `/state` broadcast.
7. Worst-case document (15 x `operator-mode-quantum-navigation`) is accepted (200) - it stays under the 1024-byte cap.

## Constraints

- No view change; no allowlist; no authentication added (LAN trust as documented); no change to the admission rules or the 1024-byte cap.
- Existing Playwright servers need no change yet: a missing default layout file returns `undefined` and nothing writes (Task 49 pins `STARCONTROL_LAYOUT_FILE` per server). Do not leave a `starcontrol-layout.json` in the repository root after manual probes.

## Verification

- `npm run typecheck`, `npm test` (new endpoint/router/config/storage integration tests; all router construction sites updated), `npm run build`, `npm run test:functional` green (existing servers unaffected as long as no default layout file exists in the repository root).
- Manual probe: `STARCONTROL_DEMO=1 STARCONTROL_LAYOUT_FILE=build/probe-layout.json node build/CompositionRoot/ServerMain.js` -> `PUT http://127.0.0.1:8420/layout` with a valid slots document -> 200; the file exists; restart with the same env and a different `STARCONTROL_LAYOUT` -> the log says `saved layout from build/probe-layout.json` and the `/state` slots equal the saved layout; delete the probe file afterwards.
- Mutation checks: swapping `write` and `changeSlots` in the service fails the write-failure integration test; returning 500 with the error message fails the leak assertion; letting the seed overwrite the saved layout fails the restart test.
