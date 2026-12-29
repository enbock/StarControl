# Task 16 — Test-only live-state harness

## Dependencies

Task 15

## Size

M

## Progress

- [ ] Not started

## Goal

Prove the whole browser chain of Story 2 - decode, mirror, subscribe, DOM update, reconnect - in a real browser with the production classes, without any hook or debug element in `dist/site/`.

## Files to create / change

- `test/functional/fixtures/liveStateHarness.ts` (new)
- `test/functional/live-state-harness.spec.ts` (new)
- `webpack.config.js` (named configs `site` and `harness`, exported as an array)
- `tsconfig.browser.json`: add `test/functional/fixtures/**/*.ts` to `include`
- `package.json`: `build:site` -> `webpack --config-name site`, `build:harness` -> `webpack --config-name harness`, `test:functional` runs `npm run build && npm run build:harness && playwright test`

## Implementation instructions

### Harness script (`test/functional/fixtures/liveStateHarness.ts`)

- Imports the production browser-side classes from `src/`: `StateMessageCodec`, `DeckStateMirror`, `StateStreamLink`, `BrowserStateConnection`, `ReconnectBackoff`, `SystemScheduler`.
- Builds the page wiring like `BrowserMain`: codec; mirror; link with factory `() => new BrowserStateConnection(streamUrl(location))` (`ws:`/`wss:` + `location.host` + `/state`), `ReconnectBackoff(250, 2000)`, `SystemScheduler`; `link.onMessage((text) => mirror.receive(text))`; `mirror.subscribe((state) => render(state))`; `link.start()`.
- `render(state)` writes into four `<output>` elements that the served HTML provides: `data-probe="connection"` -> `state.game.connection`; `data-probe="hydrogen-fuel"` -> `state.game.connection === 'online' ? String(state.game.vehicle?.hydrogenFuel ?? '-') : '-'`; `data-probe="revision"` -> `String(state.revision)`; `data-probe="snapshots"` -> an incrementing count of notifications. A missing probe element throws (fail fast).
- No `ButtonPlugin` mounting: the slot mount lifecycle stays with Story 5; the harness reads the mirror directly. Default export a `startHarness()` function that `index.html`-less module side effects call once.

### Webpack

- `webpack.config.js` exports an array: the existing site config with `name: 'site'`, plus `name: 'harness'`: `entry: './test/functional/fixtures/liveStateHarness.ts'`, `output: { path: <root>/build/harness, filename: 'live-state-harness.js', clean: true }`, `target: 'web'`, `mode: 'production'`, `devtool: 'source-map'`, the same `ts-loader` rule (`configFile: 'tsconfig.browser.json'`, `compilerOptions: { noEmit: false }`) and `resolve.extensionAlias`/`resolve.extensions` as the site config, no copy plugin.
- `tsconfig.browser.json` includes the fixture so the harness is type-checked with DOM lib and `types: []` (no Node globals).
- `npm run build` (server + site) must not emit the harness; `npm run test:functional` does.

### live-state-harness.spec.ts

- Constants: the harness page URL `http://127.0.0.1:8429/__harness__/live-state.html` and the HTML body carrying the four `<output data-probe=...>` elements and `<script type="module" src="/__harness__/live-state-harness.js"></script>`.
- `page.route('**/__harness__/live-state.html', route => route.fulfill({ contentType: 'text/html', body: HARNESS_HTML }))` and `page.route('**/__harness__/live-state-harness.js', route => route.fulfill({ path: 'build/harness/live-state-harness.js', contentType: 'text/javascript' }))`; then `page.goto(harness URL)`. The page origin is the 8429 server, so the WebSocket to `/state` is same-origin and passes the server's Origin guard.
- Test 1 "shows a live value and changes within 1 s": the connection probe becomes `online`; the hydrogen-fuel probe shows a number; within 1000 ms it changes to a different text and `snapshots` increases.
- Test 2 "keeps updating after the socket drops": `page.routeWebSocket('**/state', ...)` - the first connection is closed at once (`ws.close()`, no upstream), every later one uses `connectToServer()` with manual forwarding (`upstream.onMessage(message => ws.send(message))`), count invocations; after navigating to the harness the connection probe becomes `online` through the second connection, and the hydrogen-fuel probe changes again within 1000 ms. No page errors.
- Keep the harness out of `dist/site`: assert in the verification, not in a test.

## Verification

- `npm run typecheck` green (the fixture is checked under `tsconfig.browser.json`); `npm run build && npm run build:harness` emits `build/harness/live-state-harness.js` and leaves `dist/site/` with only `index.html`, `deck.css`, `deck.js` (and its map).
- `npm run test:functional` green including both harness tests.
- Mutation check: make `DeckStateMirror.receive` skip the `game` field -> the harness tests fail.
