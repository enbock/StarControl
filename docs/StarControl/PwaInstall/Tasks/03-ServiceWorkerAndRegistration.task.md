# Task 03 - Minimal service worker and registration

## Dependencies

Task 02 (the manifest and page head are in place)

## Size

M

## Progress

- [ ] Not started

## Goal

Add the minimal pass-through service worker `/sw.js`, register it from `BrowserMain` behind the secure-context guard, let every real-page spec wait for the active worker, and pin the worker contract (root scope, activation, fetch pass-through, no cache, unaltered `/state`, `/action`, `/layout`, silent insecure origin, no install UI) with `pwa-service-worker.spec.ts`.

## Files to create / change

- `src/Application/Deck/View/sw.js` (new)
- `webpack.config.js` (CopyPlugin: `sw.js` to the site root)
- `src/CompositionRoot/BrowserMain.ts` (`registerServiceWorker()` in `startDeck()`)
- `test/functional/support/deckPage.ts` (`awaitServiceWorkerActive`, called in `openDeckAt`)
- `test/functional/story-1-acceptance.spec.ts` (remove the service-worker controller assertion)
- `test/functional/pwa-service-worker.spec.ts` (new)

## Implementation instructions

### `View/sw.js`

Plain static JS (no imports), exactly the contract from `Stories/ServiceWorker/ServiceWorker.architecture.md`:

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

- No `caches`, no precache list, no offline fallback.
- `webpack.config.js` site `CopyPlugin`: `{ from: path.resolve(viewDirectory, 'sw.js'), to: 'sw.js' }` (site root; served as `text/javascript; charset=utf-8` by the existing `.js` mapping; the production minimizer may minify the copied file, behaviour unchanged). No router or `FileWebAssets` change (the service-worker script update request bypasses the HTTP cache by spec default; no cache header is added).

### `BrowserMain.ts`

- Add `registerServiceWorker()` and call it in `startDeck()` after `link.start()`:

```ts
function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    return;
  }
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}
```

- Keep everything else in `startDeck()` unchanged; no registration in the test harnesses (`deckViewHarness.ts`, `liveStateHarness.ts` load no `deck.js`).

### Support (`test/functional/support/deckPage.ts`)

- `awaitServiceWorkerActive(page: Page): Promise<void>`: `await page.evaluate(() => navigator.serviceWorker.ready)`; then if `navigator.serviceWorker.controller` is null, wait for one `controllerchange` event in the page (`new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))`), event-driven (no polling loop). Called at the end of `openDeckAt` so every real-page spec starts with the worker active and the page claimed (and post-open request records stay empty). Do not call it from the harness helpers or the insecure-origin opener.

### `story-1-acceptance.spec.ts`

- In the AC 1 test remove the remaining service-worker controller assertion (`navigator.serviceWorker?.controller ?? null` and its `toBeNull()`); the load checks stay. (`story-1-acceptance` then carries no PWA negatives; the manifest assertion was removed in Task 02.)

### `pwa-service-worker.spec.ts` (new)

Own `pageErrors` auto fixture (the `recordPageErrors` pattern), `VIEWPORTS` loop where the AC is viewport-relevant (at least the lifecycle test), real server 8429 via `openDeck`. Reuse `watchStateSocket` and `openDeck` from the support module; add the insecure-origin opener as a spec-local helper (or in support if reused later).

1. **AC 1 - served at the root**: `page.request.get('/sw.js')` -> 200, `content-type` exactly `text/javascript; charset=utf-8`, non-empty body; on the 8429 page `navigator.serviceWorker.register('/sw.js')` resolves a registration with `scope === origin + '/'`.
2. **AC 2 - registers, installs, activates, passes through, caches nothing**: `const { firstSnapshot } = watchStateSocket(page); await openDeck(page); await firstSnapshot;` then in the page `navigator.serviceWorker.ready` resolves with `active.state === 'activated'`, `installing` and `waiting` null, `navigator.serviceWorker.controller.scriptURL` ending `/sw.js` and `controller.state === 'activated'`. Pass-through proof: `await page.route('**/manifest.webmanifest', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"probe":"routed"}' }))`; `fetch('/manifest.webmanifest')` in the controlled page returns the real manifest (the page route is bypassed because the worker answered from the network) - compare its body with the JSON fields (`name === 'StarControl'`). Control: in a second context created with `browser.newContext({ serviceWorkers: 'block' })` (same route installed on its page) the same fetch returns the sentinel `{"probe":"routed"}`, proving the route pattern itself matches. Contrast: `page.route('**/action', ...)` intercepts a POST `fetch('/action', { method: 'POST', ... })` from the controlled page (e.g. `{"status":"accepted"}`), proving non-GET requests pass through the worker untouched. `caches.keys()` is `[]`; a second GET (e.g. `/deck.css`) returns the same body as `page.request.get('/deck.css')`.
3. **AC 3 - plain HTTP LAN, no errors**: the insecure-origin opener serves `http://starcontrol.test/` entirely through `page.route('http://starcontrol.test/**', ...)`: the pathname maps to `dist/site/<pathname>` (`/` -> `index.html`; html, css, js, ttf, svg, png, webmanifest content types; 404 otherwise), and `page.routeWebSocket('**/state', (ws) => ws.send(online snapshot))` mocks the state socket (`onlineStateSnapshot()` from the support snapshots, e.g. with a `stub`-free empty layout). `await page.goto('http://starcontrol.test/')`; assert in the page `window.isSecureContext === false` and `'serviceWorker' in navigator === false` (the genuine Chromium insecure context); record `page.on('request')` and assert no request pathname is `/sw.js`; zero `pageErrors` (page errors and console errors); the deck renders (15 `deck-slot` elements) and the mocked snapshot is applied (slot states);
4. **AC 4 - `/state`, `/action`, `/layout` untouched, no cache** (on 8429 with the worker active): the first `/state` snapshot arrives and the socket stays open (from test 2's watch); `page.route('**/action', ...)` intercepts a POST and `page.route('**/layout', ...)` intercepts a PUT from the page (both routed with sentinel answers); `caches.keys()` is still `[]`.
5. **AC 5 - no install UI**: `deck-page` children are `deck-grid`, `deck-settings-button`; the body text walk is empty (no text nodes); the body imagery is only the Settings SVG; normal mode has only the Settings button focusable (re-check light, the Story 1 / DeckLook assertions stay untouched).

## Constraints

- No cache API, no precache, no install button, no update UI, no HTTPS; no change to `DeckRequestRouter`, `FileWebAssets` or the server; no change to the harnesses (they must stay worker-free).
- Real-page specs keep `page.routeWebSocket` mocks; no real-page HTTP `page.route` mocks are introduced outside the new spec (which restores `page.route` only in its own tests/contexts).
- No comment in `sw.js` or `BrowserMain.ts`; names carry intent.

## Verification

- `npm run typecheck`; `npm test`; `npm run build` (`dist/site/sw.js` at the site root); `npm run build:harness`; `npm run test:functional` all green (413 at HEAD plus the manifest and worker tests; zero skipped). `openDeckAt` now waits for `navigator.serviceWorker.ready` + claim, so the existing specs run with a controlling worker - watch for regressions in `deck-placeholder.spec.ts` (`requests` empty after open), `story-1-acceptance.spec.ts` AC 5, `deck-stream.spec.ts`, `deck-reconnect.spec.ts` and `deck-look-fonts.spec.ts` (same-origin request filter).
- Probes on 8429: `GET /sw.js` 200 `text/javascript; charset=utf-8`; after `openDeck` the controller is `/sw.js`, `registration.scope === origin + '/'`, `caches.keys()` `[]`, `context.serviceWorkers()` lists `/sw.js`.
- Insecure probe: `http://starcontrol.test` page shows `isSecureContext === false`, no `navigator.serviceWorker`, no `/sw.js` request, zero errors, 15 slots rendered from the mocked snapshot.
- Mutation checks: removing the `isSecureContext`/`serviceWorker` guard (calling `register` unconditionally) fails the insecure test (a `TypeError`/console error); a cache write in the fetch handler (`caches.open(...).then(c => c.put(...))`) fails the empty-caches assertion; a fetch handler that answers with an offline fallback instead of `fetch(request)` fails the pass-through proof (the sentinel route would return or the body would not be the live manifest); removing `clients.claim()` fails the controller/claim wait (timeout).
