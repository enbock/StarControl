# Task 45 — Layout endpoint, router route, layout file config and startup wiring

## Dependencies

Task 44

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no view change, no allowlist, no authentication, no change to the admission rules or the 1024-byte cap. `FileLayoutStorage.ts` is untouched (see notes).

### Files

- `src/Application/Deck/Controller/LayoutEndpoint.ts` (new): exports `interface LayoutSave { save(slots): Promise<void>; }` and default `LayoutEndpoint(saver)`. `PUT` only (else 405 `text/plain; charset=utf-8` `Method not allowed` with `Allow: PUT`, no CORS header, `OPTIONS` included); `Content-Type` media type (before `;`, trimmed, lower-cased) must be `application/json` (else 415 `Unsupported Media Type`); `parseLayoutDocument(request.body)` before any save (throw -> 400 `Bad request`); `try { await saver.save(slots); } catch { 500 'Internal error'; }` (no OS text); success 200 with `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store` and the encoded layout as body. Local `isJsonContentType`/`textResponse` mirror `ActionEndpoint` (second occurrence, not extracted).
- `src/Application/Deck/Controller/LayoutEndpoint.test.ts` (new, 8 tests): 415 for missing/plain-text/form media types; `application/json` with and without parameters; 400 table for invalid JSON and invalid documents; 200 echo with headers and the parsed slots passed to the saver; unknown kebab-case id passes without an allowlist; rejecting saver -> 500 `Internal error` and the thrown message absent from the body; 405 table (`GET`/`POST`/`OPTIONS`/`DELETE`) with `Allow: PUT` and no `Access-Control-*` header; worst-case document (15 x `operator-mode-quantum-navigation`) pins 536 bytes and `< 1024`, 200 with the same body. Every rejected request asserts the saver was never called (pins `parseLayoutDocument` before `save`, Task 44 review finding 4).
- `src/Application/Deck/Controller/DeckRequestRouter.ts`: third constructor parameter `layoutEndpoint`; `LAYOUT_PATH = '/layout'` delegates any method to the layout endpoint; action and asset routes unchanged.
- `src/Application/Deck/Controller/DeckRequestRouter.test.ts`: `FakeLayoutEndpoint` stub (non-PUT -> 405 `Allow: PUT`), constructor updated, two new tests (`PUT` routed to the layout endpoint, `GET`/`POST`/`OPTIONS` routed to the endpoint which owns the 405 `Allow: PUT`, assets and action endpoint untouched).
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts`, `NodeWebServer.action.test.ts`: third constructor argument `UNUSED_LAYOUT_ENDPOINT` (the only other construction sites; `NodeWebServer.test.ts` never constructs the router).
- `src/Infrastructure/Config/ServerConfig.ts`: `ServerConfig.layoutFile` from `STARCONTROL_LAYOUT_FILE` (`readValue(...) ?? 'starcontrol-layout.json'`, `path.resolve(process.cwd(), value)`); the private `resolveDirectory` helper is renamed `resolvePath` and reused for the site directory, proto directory and layout file (no behaviour change for the first two).
- `src/Infrastructure/Config/ServerConfig.test.ts` (20 -> 24 tests): default `<cwd>/starcontrol-layout.json` (also in game mode), empty/whitespace -> default, relative path resolved against the working directory (whitespace trimmed), absolute path kept.
- `src/CompositionRoot/ServerMain.ts`: direct seed call replaced by `LayoutService(store, new FileLayoutStorage(config.layoutFile))`, `const layoutSource = await layoutService.start(config.deckLayout)` before the handlers and the server start; `LayoutEndpoint(layoutService)` passed to `DeckRequestRouter`; one line after the deck URLs: `StarControl layout: saved layout from <file>` / `StarControl layout: initial layout from STARCONTROL_LAYOUT` / `StarControl layout: empty`.
- `.gitignore`: adds `starcontrol-layout.json`.
- `README.md` (configuration section only): `STARCONTROL_LAYOUT_FILE` row (default `starcontrol-layout.json`, resolved against the working directory), `STARCONTROL_LAYOUT` reworded as an initial layout only, reconciliation paragraph (saved layout file always wins, seed never written, file written on the first assignment `PUT /layout`, delete the file to fall back to the seed), demo example sentence qualified. `## Test` server count untouched.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.ts` (new, 9 tests, temp directory per test cleaned in `t.after`): real `NodeWebServer` on `127.0.0.1:0` with `DeckRequestRouter(FileWebAssets(siteDir), stubActionEndpoint, new LayoutEndpoint(layoutService))`, a `DeckStateStore`, `FileLayoutStorage(layoutFile)`, `LayoutService` and `StateStreamHandler(store, new StateMessageCodec())`; tests: `PUT` round trip (200 echo, `no-store`, store slots, file parsed with `parseLayoutDocument`, both `/state` clients receive a snapshot with the new slots and a higher revision); restart (after a server-written file, new store + `FileLayoutStorage(same file)` + `LayoutService.start(seed)` -> `'saved'` and the saved layout, seed ignored; seed-only file -> `'seed'`, store seeded, file not created); admission (`Host: evil.example` 403, `Origin` foreign host / port / `https:` 403, raw HTTP/1.0 request without `Host` 403, store and file untouched); body cap (1031-byte document -> 413 `Payload Too Large`, store unchanged, no file); method (`POST`/`GET`/`OPTIONS` -> 405, `Allow: PUT`, no `Access-Control-*` header); 415 for missing/non-JSON content type; 400 for invalid JSON/layout bodies (store unchanged, no file); write failure (parent of the layout file is a regular file -> 500 `Internal error`, store deep-equal to before, no second `/state` message after a 50 ms settle); worst-case document (15 x `operator-mode-quantum-navigation`, 536 bytes) -> 200, store and file carry it.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> exit 0; 414 tests / 414 pass (391 + 4 `ServerConfig` + 8 `LayoutEndpoint` + 2 router + 9 `NodeWebServer.layout`).
- `npm run build` -> exit 0 (`dist/site/deck.js` 21270 B, `deck.css` 9966 B, unchanged: no browser change); `npm run build:harness` -> exit 0 (`deck-view-harness.js` 23666 B, unchanged).
- `npm run test:functional` -> exit 0; 220 passed / 6 skipped (56.9 s, eight servers); no `starcontrol-layout.json` in the repository root before or after the run.
- Manual probe (`STARCONTROL_DEMO=1 STARCONTROL_LAYOUT_FILE=build/probe-layout.json node build/CompositionRoot/ServerMain.js`): first start logs `StarControl layout: empty`; `PUT http://127.0.0.1:8420/layout` with `{"slots":["gear-toggle","decouple-toggle",null x 13]}` -> 200 with the compact echo; `build/probe-layout.json` exists with the saved layout; restart with the same env and `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,` logs `StarControl layout: saved layout from C:\Users\endre\Projects\StarControl\build\probe-layout.json` and the first `/state` snapshot carries the saved slots (revision 2: saved change + first demo frame); the probe file was deleted afterwards (root `starcontrol-layout.json` absent).
- Mutation checks (each applied alone, `npm run build:server`, targeted suites, restored, rebuilt): (1) `writeThenApply` calling `changeSlots` before `write` -> `NodeWebServer.layout.test.js` 8/9 (the write-failure test sees the changed store); (2) 500 body carrying the thrown error text -> `LayoutEndpoint.test.js` + `NodeWebServer.layout.test.js` 15/17 (the unit leak assertion and the integration write-failure test); (3) saved branch also applying the seed -> `NodeWebServer.layout.test.js` + `LayoutService.test.js` 14/16 (restart test and saved-wins test).

### Deviations and implementation notes

- `FileLayoutStorage.ts` is not touched by this task, so the Task 44 review Minor (non-ENOENT read errors rethrown without the resolved path) stays open and is recorded in `.agent/MEMORY.md` -> `## Follow-ups`.
- The integration fixture constructs `LayoutService` without calling `start`: the write-failure test needs a layout path whose `read()` would fail startup (parent is a regular file), and the restart test exercises `LayoutService.start(seed)` explicitly over the file the running server wrote. `ServerMain` is the only place that must (and does) `await layoutService.start(config.deckLayout)` before the server listens.
- `ServerMain` logs the resolved layout file path (the `ServerConfig.layoutFile` value), so the `saved layout from <file>` line shows the absolute path and ends with the configured relative path (`...\build\probe-layout.json`).
- `layoutSource` is a local constant in `main`; the log line is emitted after the deck URL lines and before `collector.start()`, like the telemetry lines.
- No `starcontrol-layout.json` or probe file was left in the repository; `git add`/commit was not run.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted change set against `96f76ed` — `src/Application/Deck/Controller/LayoutEndpoint.ts` (new), `LayoutEndpoint.test.ts` (new), `DeckRequestRouter.ts`, `DeckRequestRouter.test.ts`, `src/CompositionRoot/ServerMain.ts`, `src/Infrastructure/Config/ServerConfig.ts`, `ServerConfig.test.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.ts` (new), `NodeWebServer.stream.test.ts`, `NodeWebServer.action.test.ts`, `.gitignore`, `README.md`, `Feature-MobileDeck.md` (Task 45 checkbox only), `.agent/MEMORY.md`, `Task-45-LayoutEndpointAndWiring.md` (Progress + Implementation Notes)
- Verification (2026-12-30, Node v24.15.0):
  - `npm run typecheck` (Core import gate + five tsconfigs) -> exit 0
  - `npm test` -> exit 0; 414 tests, 414 pass, 0 fail (`LayoutEndpoint.test.js` 8, `NodeWebServer.layout.test.js` 9, router +2, `ServerConfig` 24)
  - `npm run build` -> exit 0 (`dist/site/deck.js` 21270 B, `deck.css` 9966 B, unchanged - no browser change)
  - `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 23666 B, unchanged)
  - `npm run test:functional` -> exit 0; 220 passed / 6 skipped (56.9 s, eight servers)
  - `Test-Path starcontrol-layout.json` -> `False` before and after the functional run; `git status` shows no layout file in the root
  - `npm audit --omit=dev` -> 0 vulnerabilities (no new dependency added)
  - Read every changed/added file against the Task instructions and the Story 8 `## Technical Design` section (`### Server: layout document, persistence and the PUT /layout endpoint`, `### Decisions and rejected alternatives`)

### Architecture
- Compliant. `LayoutEndpoint` (Application) imports only `Core/Deck/DeckState.js`, `Core/Deck/LayoutDocument.js` and `Core/Web/*` types; the `LayoutSave` interface lives beside the endpoint in `Application/Deck/Controller/` exactly as the task and the Feature design prescribe, and `LayoutService.save(slots: readonly SlotAssignment[]): Promise<void>` satisfies it structurally. The `LayoutStorage` port stays in `Core/Deck/` and `FileLayoutStorage` in `Infrastructure/Deck/`, wired only in `ServerMain` (composition root). `ServerConfig` (Infrastructure) depends on Core only (`isButtonTypeId`, `DeckLayout`). `DeckRequestRouter` gains `/layout` with a third `HttpRequestHandler` without importing any concrete endpoint. Core import gate passes.
- File placement and DDD naming: new endpoint and its colocated test in `Application/Deck/Controller/`, new integration test next to `NodeWebServer`; every file has a default export of its main element (tests follow the existing no-default-export test convention).
- Clean code: meaningful names, named constants for every status/byte count/header, small single-responsibility functions, exception-based error handling, fail-closed 400/405/415/500, no comments in any changed or added file, no rule-of-three violation except the `textResponse` copy recorded as finding 1 below.
- Task rules: no Task classes involved; `HttpRequestHandler` contract honoured; endpoint follows the existing `ActionEndpoint` shape (check order: method -> media type -> parse -> save).
- No architecture finding rising above Minor.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | DRY / doc accuracy | `src/Application/Deck/Controller/LayoutEndpoint.ts:62-64`, `ActionEndpoint.ts:55-57`, `DeckRequestRouter.ts:56-58`; Task 45 Implementation Notes ("second occurrence, not extracted") | `textResponse` is now a third identical copy in the same `Controller/` folder (`isJsonContentType` is a second copy, which is fine under the rule of three; `textResponse` has reached three), and the Task notes describe both as a "second occurrence", which is inaccurate for `textResponse`. Behaviour is correct. | In the next task that touches the Controller folder (Task 46/47), extract `textResponse` (and optionally `isJsonContentType`) into a small shared helper in `Application/Deck/Controller/`, following the Task 36 `NO_DATA_TEXT` precedent, and correct the Task 45 note wording. |
| 2 | Minor | Observability / error handling | `src/Application/Deck/Controller/LayoutEndpoint.ts:41-45` | `catch { return textResponse(500, {}, 'Internal error'); }` swallows the write failure with no server-side log; the client response is correct (no leak, task-prescribed), but an operator gets no diagnostic when a disk write fails. | In a follow-up, pass a log callback (same pattern as `TelemetryCollector`'s status logger) into `LayoutEndpoint`/`LayoutService` and log the failure server-side without changing the 500 body. Not required by this task's instructions, so not blocking. |
| 3 | Nit | Tests | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.ts:396-408` | The "broadcasts nothing" assertion relies on a 50 ms wall-clock settle after the 500 reply; the deterministic guard is the `store.readState()` deep-equality assertion above it, so a real regression is still caught. | Optional: replace the settle with an observable barrier (e.g. a `LayoutService`/store write hook or a second request's response as the barrier) if the test ever proves flaky. |

### Risks
- Interim risk until Task 49 pins `STARCONTROL_LAYOUT_FILE` per test server: the eight functional servers read the default `starcontrol-layout.json` in the repository root. `.gitignore` hides the file but does not stop the server writing it, so a manual probe or dev run from the repo root that saves a layout would let that saved layout override every seeded test server's `STARCONTROL_LAYOUT` and change functional expectations. Likelihood medium (manual save in repo root), impact: confusing functional test failures. Reduction: delete any root `starcontrol-layout.json` after manual probes (already stated in the task constraints; none present now); Task 49 removes the risk.
- Startup now fails fast when the layout file is corrupt (`Layout file "<path>" is invalid: ...`) or unreadable. A misconfigured `STARCONTROL_LAYOUT_FILE` pointing at a directory still exits with a bare `EISDIR` without the path (Task 44 open Minor, recorded in `.agent/MEMORY.md` `## Follow-ups`; `FileLayoutStorage.ts` untouched by this task). Likelihood low, impact: confusing startup error. Reduction: the Task 44 follow-up (wrap non-ENOENT read errors with the resolved path).
- `ServerMain` logs the absolute resolved layout path (`saved layout from C:\...`), which is informative for ops and documented in the Implementation Notes; on a shared screen it reveals the working directory. Accepted by design.
- No security regression: admission (Host/Origin/no-Host HTTP/1.0 -> 403) and the 1024-byte body cap are unchanged and proven by the new integration test; 500/400/415/405 bodies leak no internals; no CORS headers on any layout response; no secrets in code, config or logs; no new dependency.

### Recommended actions
- Commit the task as is; no blocking change required.
- Track finding 1 (extract `textResponse` at the rule of three, correct the "second occurrence" note) and finding 2 (server-side log of layout write failures) as follow-ups in `.agent/MEMORY.md` `## Follow-ups`.
- Keep the root `starcontrol-layout.json` absent until Task 49 pins `STARCONTROL_LAYOUT_FILE` per server.

### Open questions
- None blocking the verdict. (No Gemini consultation was needed: the implementation matches the released Story 8 design, and the only findings are Minor/Nit clean-code and observability items verifiable in the repository.)
