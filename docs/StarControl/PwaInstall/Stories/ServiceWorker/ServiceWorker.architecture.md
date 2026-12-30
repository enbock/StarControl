# Minimal service worker and registration — Architecture

## Scope and how the story is sliced

The story adds one static file `sw.js` at the site root and one guarded registration call in `BrowserMain`. No caching, no offline page, no app-shell, no push/background sync, no update UI, no install button. The registration runs after the deck is wired (`link.start()`), so the live deck does not depend on the worker; failures are swallowed; on insecure origins the guard skips silently. The only existing spec assertion touched is the second half of Story 1 AC 1 (no service-worker controller), removed in Task 03 when the registration lands.

Delivered: `src/Application/Deck/View/sw.js` (copied by `CopyPlugin` to `dist/site/sw.js`); `registerServiceWorker()` in `src/CompositionRoot/BrowserMain.ts`; `awaitServiceWorkerActive(page)` in `test/functional/support/deckPage.ts` called from `openDeckAt`; `test/functional/pwa-service-worker.spec.ts`; the service-worker ACs of `pwa-acceptance.spec.ts` (Task 04).

## Service worker contract (`/sw.js`)

- At the site root, served by the existing static pipeline as `text/javascript; charset=utf-8` (the `.js` mapping). Registering `/sw.js` gives the default scope `/` (the whole site root); no `Service-Worker-Allowed` header is needed. `FileWebAssets`/`DeckRequestRouter` send only `Content-Type` for assets; the service-worker script update request bypasses the HTTP cache by spec default (`updateViaCache: 'imports'`), so no cache header is added.
- Source (plain static JS, no imports; `CopyPlugin` copies it, the production minimizer may minify it - behaviour unchanged):

```js
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  event.respondWith(fetch(request));
});
```

- `install`: `skipWaiting()` - the worker activates without waiting for the page to close, so the page that registered it gets an active worker at once (AC 2: registers, installs and activates after the page has loaded).
- `activate`: `waitUntil(clients.claim())` - the registering page becomes controlled without a reload, so the fetch handler serves it immediately and the pass-through is observable in the same page.
- `fetch`: only same-origin `GET` requests are answered, with `respondWith(fetch(request))` - the network response; everything else returns without `respondWith` and behaves exactly as without a worker. WebSocket handshakes (`/state`) never reach a fetch handler; `/action` (POST) and `/layout` (PUT) are non-GET and pass through untouched; cross-origin requests are not touched (the page makes none).
- No `caches`, no `CacheStorage`, no precache list, no offline fallback; the worker holds no state.

## Registration (`BrowserMain.ts`)

- `registerServiceWorker()`:

```ts
function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    return;
  }
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}
```

- Called in `startDeck()` after `link.start()` (the page, services, mirror and stream are wired first; registration is fire-and-forget). On insecure origins Chromium exposes no `navigator.serviceWorker`, so the first clause skips; `window.isSecureContext` keeps the intent explicit; `.catch(() => undefined)` swallows a rejected registration (e.g. the server stops between load and register) so no console or page error appears.
- On the normal phone use (`http://<pc-ip>:8429`) `isSecureContext` is false and `navigator.serviceWorker` is undefined -> nothing happens, no error, no `/sw.js` request. On `http://127.0.0.1` (loopback, a potentially trustworthy origin - Playwright's servers), `localhost` and HTTPS the worker registers.
- No update UI, no `updatefound` handling, no message channel, no reload on `controllerchange` (the current page keeps its DOM; the next navigation is served by the worker). The test-only harnesses (`deckViewHarness.ts`, `liveStateHarness.ts`) do not load `deck.js` and register nothing.

## What must not change

- `/state` WebSocket, `/action` POST and `/layout` PUT keep working with the worker active (WebSockets are never intercepted; non-GET requests are not answered by the handler). `caches.keys()` stays `[]`. No install button or install UI is added: `deck-page` children stay `deck-grid`, `deck-settings-button`, the body text/imagery stays as delivered (Story 1 AC 4/5 and DeckLook `readPageStructure` stay green). (Change request 2026-12-30, FullscreenToggle: a `deck-fullscreen-button` child with its own decorative icon is now part of the page - a fullscreen control, not install UI; the `pageChildren`/`imagery`/focusable assertions of this story's specs were updated to the three children, the two SVGs and the two focusable buttons - [FullscreenButton.architecture.md](../../../FullscreenToggle/Stories/FullscreenButton/FullscreenButton.architecture.md).)
- Existing behaviour and specs stay green apart from the Story 1 AC 1 controller assertion removed in Task 03 (the manifest-link assertion in Task 02).

## Test strategy

- **Support** (`support/deckPage.ts`): `awaitServiceWorkerActive(page)` - `await page.evaluate(() => navigator.serviceWorker.ready)` and then, if `navigator.serviceWorker.controller` is still null, wait for one `controllerchange` event (event-driven, no polling): e.g. `page.evaluate(() => navigator.serviceWorker.controller !== null ? undefined : new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })))`. Called at the end of `openDeckAt`, so every real-page spec starts with the worker active and controlling the page: the SW-handled GETs are deterministic and the post-open request records (`deck-placeholder.spec.ts`, `story-1-acceptance.spec.ts` AC 5) stay empty. The harness pages and the insecure-origin opener do not call it.
- **Probed facts (Chromium 161, Playwright 1.66.1, 2026-12-30, tiny local server)**: after load the worker is `activated`, `registration.scope` is the origin root, `navigator.serviceWorker.controller.scriptURL` ends `/sw.js`, `caches.keys()` is `[]`, `context.serviceWorkers()` lists `sw.js`; `page.on('request')` still records the worker-handled GET; `page.route` is bypassed for a worker-handled GET (a `page.route` on `/manifest.webmanifest` still yields the real server body - the worker's own `fetch()` went to the network) but still intercepts a POST (`/action`) from the controlled page; a route-fulfilled `http://starcontrol.test` page reports `isSecureContext === false` and `'serviceWorker' in navigator === false` with zero errors.
- **New spec `pwa-service-worker.spec.ts`** (own `pageErrors` fixture):
  1. **AC 1 - served at the root**: `GET /sw.js` answers 200, `content-type` exactly `text/javascript; charset=utf-8`, non-empty body; `navigator.serviceWorker.register('/sw.js')` on the real 8429 page resolves a registration whose `scope` equals `origin + '/'`.
  2. **AC 2 - registers, installs, activates, passes through, caches nothing**: after `openDeck` on 8429 (`awaitServiceWorkerActive` inside it): `ready` resolves with `active.state === 'activated'`, `installing`/`waiting` null, `controller.scriptURL` ends `/sw.js`. Pass-through proof: install `page.route('**/manifest.webmanifest', ...)` returning a sentinel body `{"probe":"routed"}`, then `fetch('/manifest.webmanifest')` in the page returns the real manifest (the page route is bypassed because the worker answered from the network); control in a second context created with `serviceWorkers: 'block'` (same route) returns the sentinel, proving the route pattern matches. Contrast: `page.route('**/action', ...)` intercepts a POST from the controlled page (non-GET passes through the worker). `caches.keys()` is `[]` and `caches.has(...)` false; a second GET returns the live asset body equal to `page.request.get` (nothing stored).
  3. **AC 3 - plain HTTP LAN, no errors**: an own opener serves the insecure origin `http://starcontrol.test/` by routing every request under it to `dist/site/<pathname>` (index.html for `/`, with a MIME map covering html, css, js, ttf, svg, png, webmanifest; 404 otherwise) and mocks `ws://starcontrol.test/state` via `page.routeWebSocket('**/state', ...)` with an online snapshot; the page is opened with `page.goto('http://starcontrol.test/')`. Asserts `window.isSecureContext === false` and `'serviceWorker' in navigator === false` (the genuine Chromium insecure context), zero `pageErrors` (page errors and console errors), the deck renders (21 slots since the 7 x 3 = 21 change request; 15 before it) and applies the mocked snapshot, and no request to `/sw.js` was made.
  4. **AC 4 - `/state`, `/action`, `/layout` untouched, no cache**: on 8429 with the worker active: `watchStateSocket(page)` receives the first snapshot and the socket stays open; a mocked `page.route('**/action')` POST is routed; a mocked `page.route('**/layout')` PUT is routed (or the editable server 8437 answers 200 and the store broadcasts); `caches.keys()` is `[]` after those calls.
  5. **AC 5 - no install UI**: `deck-page` children are `deck-grid`, `deck-settings-button`; the body text walk is empty; the only imagery is the Settings SVG; the only focusable control in normal mode is Settings (the existing Story 1/DeckLook assertions; a light re-check here). Change request 2026-12-30 (FullscreenToggle): children are now `deck-grid`, `deck-fullscreen-button`, `deck-settings-button`, the imagery is the fullscreen and Settings SVGs and the focusable controls are the fullscreen button and Settings - still no install UI ([FullscreenButton.architecture.md](../../../FullscreenToggle/Stories/FullscreenButton/FullscreenButton.architecture.md)).
- **`pwa-acceptance.spec.ts`** (Task 04): the AC-named Story 2 tests at both viewports, re-asserting the served worker, the secure-context lifecycle and pass-through, the insecure origin, the untouched endpoints and the absent install UI.
- **Existing specs**: only `story-1-acceptance.spec.ts` AC 1 loses the `serviceWorkerController` toBeNull assertion (Task 03). No real-page spec mocks HTTP via `page.route` (only the harness pages do, and they load no `deck.js`); `page.routeWebSocket` mocks on real pages (`deck-stream`, `deck-reconnect`) are unaffected; `page.request.*` calls bypass the worker. `openDeckAt` waits for activation and claim, so post-open request lists stay empty and the SW-covered behaviour is exercised by every real-page spec. The full suite runs after Task 03 (413 tests plus the new spec).

## Out of scope and caveats

- HTTPS was out of this story (change request 2026-12-30: the sibling [Optional HTTPS serving](../HttpsServing/HttpsServing.architecture.md) story adds an optional HTTPS mode with a configured certificate and key; plain HTTP stays the default; the worker script, the registration guard and this story's tests are unchanged; over HTTPS the guard passes and the worker registers on the LAN). The on-load install prompt exists in secure contexts only; on the LAN phone the browser's own menu entry is the only path (not guaranteed). Manual phone check.
- No offline capability (no cache), no push/background sync/periodic sync/share target, no update UI, no in-app install button, no iOS meta/splash screens (feature Out of Scope).
- Headless Chromium has no install UI: installability is proven by the manifest fields, icons, head link, the worker lifecycle and the pass-through behaviour, not by an install prompt.
- A worker stays registered in the browser profile of a secure origin until cleared; the reload of a changed `sw.js` is picked up on the next update check (byte comparison, no update UI by decision).
- Loopback `127.0.0.1` is always a potentially trustworthy origin, so the insecure case is simulated by a route-fulfilled non-loopback `http://` origin (`http://starcontrol.test`), which Chromium genuinely treats as insecure (probed); no LAN interface is needed and no test is skipped.
- The insecure-origin page is a route-fulfilled copy of the built site; fonts, icons, contour and the manifest route to `dist/site` like real assets so no console error comes from a missing mock asset.

## Decisions and rejected alternatives

- **Pass-through fetch handler instead of no fetch handler** (Gemini confirmed): AC 2 asks that the handler answers same-origin GET with the network response; a worker without a fetch listener would not demonstrate the contract. Rejected: no fetch listener (the AC wording unmet), a network-first cache (offline caching is out of scope).
- **`skipWaiting()` + `clients.claim()`** (Gemini confirmed): the registering page is controlled without a reload, so activation is observable on the first load and the pass-through is proven in the same page; with a pass-through worker there is no stale-content risk. Rejected: the default lifecycle (the worker waits until the page closes; AC 2 "activates after the page has loaded" not observable without a reload).
- **Guard `'serviceWorker' in navigator && window.isSecureContext` with `.catch(() => undefined)` in `BrowserMain`, after `link.start()`** (Gemini confirmed): on insecure origins Chromium exposes no `navigator.serviceWorker`; the `isSecureContext` clause states the intent; the catch prevents an unhandled rejection in any browser that exposes the API but rejects; registering after the deck is wired keeps the deck independent of the worker. Rejected: an unguarded `register` (a TypeError / rejected promise on every LAN phone load, console errors), a dynamic `import()` of a registration module (extra chunk and request), registering in the harness (the harness stays worker-free so its `page.route` mocks keep working).
- **No Cache API at all** (user decision, Gemini confirmed): `caches.keys()` empty is the testable guarantee; nothing is precached. Rejected: precaching the shell (out of scope).
- **Insecure-origin test with a route-fulfilled `http://starcontrol.test` page** (Gemini confirmed): loopback is always trustworthy and a LAN IP depends on the machine's network; the non-loopback HTTP origin is genuinely insecure in Chromium; an own opener serves every asset from `dist/site` with matching MIME types and mocks `/state`. Rejected: conditional skip on a missing LAN interface (would break the zero-skip gate), overriding `isSecureContext`/`navigator.serviceWorker` in a loopback page (not the real guard path).
- **Event-driven `awaitServiceWorkerActive` in `openDeckAt`** (Gemini catch): `navigator.serviceWorker.ready`, then one `controllerchange` wait if the controller is still null, instead of polling; every real-page spec starts with the worker active and claim done, so request records stay deterministic. Rejected: polling `waitForFunction` (busier, slower), not waiting at all (races in post-open request assertions).
- **`page.route` bypass proof with a sentinel body plus a `serviceWorkers: 'block'` control context** (Gemini catch): the real manifest body arriving through a page route that returns a sentinel proves the worker answered; the control context proves the route pattern itself matches. Rejected: asserting only `controller !== null` (does not prove the handler answers).
- **No cache header on `/sw.js`**: the service-worker script update request bypasses the HTTP cache by spec default (`updateViaCache: 'imports'`), so `FileWebAssets`/`DeckRequestRouter` stay unchanged. Rejected: adding `Cache-Control: no-store` to the router (a server change with no effect on the worker script fetch).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) on 2026-12-30; answered "Yes — build it this way" (the manifest, pass-through worker, 2 x 2 icon masters, insecure-origin simulation and four-task sequence fit the architecture and the no-HTTPS / no-cache / no-install-UI decisions). Catches taken in: split the Story 1 AC 1 removals across Tasks 02 (manifest link) and 03 (controller); `awaitServiceWorkerActive` event-driven (`controllerchange`) and a scan of pre-open request assertions (only the same-origin filter in `deck-look-fonts.spec.ts` and post-open records exist); the route-bypass proof with a sentinel body and a `serviceWorkers: 'block'` control; the exact `Content-Type` strings in the tests; the insecure-origin helper serving every asset type `deck.js` fetches; the maskable outside-circle pixel range; `.gitattributes` `*.svg -text` / `*.png binary`.

## Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, telemetry, server-logic, config or plugin-contract change. Files: `src/Application/Deck/View/sw.js` (new), `webpack.config.js` (copy rule), `src/CompositionRoot/BrowserMain.ts` (registration), `test/functional/support/deckPage.ts` (`awaitServiceWorkerActive`), `story-1-acceptance.spec.ts` (one assertion removed in Task 03), `pwa-service-worker.spec.ts` (new), `pwa-acceptance.spec.ts` (Task 04).
- Caveat: on plain HTTP LAN the worker never registers (by design, no error); with the optional HTTPS mode of the sibling HttpsServing story the phone reaches a secure context and the worker registers as here. The install prompt and installed-app behaviour stay a manual phone check.
- Caveat: the worker adds nothing offline; a lost connection shows the existing offline presentation, not a cached page.
- Risk: the insecure-origin test depends on Chromium treating route-fulfilled non-loopback `http://` hosts as insecure (probed true on Chromium 161) and on the own opener serving every asset `deck.js` fetches (fonts, contour, icons, manifest) so zero console errors are guaranteed; the full suite runs after Task 03.
