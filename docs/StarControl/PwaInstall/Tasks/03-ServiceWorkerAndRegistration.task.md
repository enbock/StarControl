# Task 03 - Minimal service worker and registration

## Dependencies

Task 02 (the manifest and page head are in place)

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 on top of `2cd4498` (PwaInstall Task 02), not committed. No design change and no escalation needed; the files follow the Task instructions and the worker contract of `ServiceWorker.architecture.md`.

### Files

- `src/Application/Deck/View/sw.js` (new, 426 B, LF, no comment): the plain static worker of the architecture contract - `install` -> `self.skipWaiting()`; `activate` -> `event.waitUntil(self.clients.claim())`; `fetch` -> return without `respondWith` for non-`GET` or cross-origin requests, otherwise `event.respondWith(fetch(request))`; no `caches`, no precache list, no offline fallback, no state.
- `webpack.config.js`: site `CopyPlugin` pattern `{ from: path.resolve(viewDirectory, 'sw.js'), to: 'sw.js' }` added after the `manifest.webmanifest` pattern; the production minimizer shrinks the copy to 271 B in `dist/site/sw.js` (behaviour unchanged), served by the existing `.js` mapping as `text/javascript; charset=utf-8`. No router/`FileWebAssets` change, no cache header.
- `src/CompositionRoot/BrowserMain.ts`: `registerServiceWorker()` added (guard `!('serviceWorker' in navigator) || !window.isSecureContext` -> return; otherwise `void navigator.serviceWorker.register('/sw.js').catch(() => undefined)`) and called in `startDeck()` after `link.start()`; the rest of `startDeck()` is unchanged. No harness registers (the harness entries do not load `deck.js`).
- `test/functional/support/deckPage.ts`: exported `awaitServiceWorkerActive(page)` - one `page.evaluate` that awaits `navigator.serviceWorker.ready` and, while `navigator.serviceWorker.controller` is still `null`, awaits one `controllerchange` event (`{ once: true }`), event-driven, no polling; called at the end of `openDeckAt` after `awaitFontsReady`. Harness helpers and the insecure-origin opener do not call it.
- `test/functional/story-1-acceptance.spec.ts`: AC 1 lost the `navigator.serviceWorker?.controller ?? null` / `toBeNull()` assertion; the load checks stay.
- `test/functional/pwa-service-worker.spec.ts` (new, 8 tests): own auto `pageErrors` fixture via `recordPageErrors` (the `deck-look-*.spec.ts` pattern), no `launchOptions`, real demo server 8429 via `openDeck`, support imports `watchStateSocket`, `openDeck`, `readPageStructure`, `slotStatesOf`, `expectSnapshotShape`, `mockActionEndpoint`, `mockLayoutEndpoint`, `emptySlots`/`onlineStateSnapshot`/`stateMessageText`, and a spec-local insecure-origin opener (`serveInsecureOrigin` + `fulfilSiteFile` + `mediaTypeOf`: routes `http://starcontrol.test/**` to `dist/site/<pathname>` - `/` -> `index.html`, MIME map for html/css/js/ttf/svg/png/webmanifest, 404 otherwise - and mocks `**/state` with an online snapshot). One top-level test each for AC 1 and AC 4; AC 2, AC 3 and AC 5 run inside the `VIEWPORTS` loop (`test.use({ viewport: viewport.size })`):
  1. AC 1: `page.request.get('/sw.js')` 200, `content-type` exactly `text/javascript; charset=utf-8`, non-empty body; on the 8429 page after `openDeck`, `navigator.serviceWorker.register('/sw.js')` resolves `scope === origin + '/'`.
  2. AC 2 (per viewport): `watchStateSocket` before `openDeck` and `await firstSnapshot`; `navigator.serviceWorker.ready` -> `active.state === 'activated'`, `installing`/`waiting` null, `controller.scriptURL === origin + '/sw.js'`, `controller.state === 'activated'`, `caches.keys()` `[]`, `page.context().serviceWorkers()` pathnames contain `/sw.js`. Pass-through proof: `page.route('**/manifest.webmanifest', ...)` returns sentinel `{"probe":"routed"}` but the controlled page's `fetch('/manifest.webmanifest')` returns the real manifest (`name === 'StarControl'`); control: a second context `browser.newContext({ baseURL: deckOrigin, serviceWorkers: 'block' })` with the same route returns the sentinel body, proving the route pattern matches. Contrast: `mockActionEndpoint` intercepts the controlled page's POST `/action` with sentinel `{"status":"accepted"}` (method recorded). Second GET `/deck.css` in the page equals `page.request.get('/deck.css')`; `caches.keys()` still `[]`.
  3. AC 3 (per viewport): `serveInsecureOrigin` with `onlineStateSnapshot` slot 0 `quantum-travel` and 14 empty slots; `page.goto('http://starcontrol.test/')` 200; in the page `origin === 'http://starcontrol.test'`, `window.isSecureContext === false`, `'serviceWorker' in navigator === false`; 15 `deck-slot` elements, slot 0 `data-state="button"` and the other 14 `empty` (the mocked snapshot applied); `page.on('request')` recorded before the goto contains `/` and no `/sw.js`; `pageErrors` `[]`.
  4. AC 4: on 8429 the first `/state` snapshot arrives, a further frame arrives and the socket stays open (`isClosed()` false); `mockActionEndpoint`/`mockLayoutEndpoint` sentinel answers for a POST `/action` and a PUT `/layout` (body `{"slots":[...15 null]}`), recorded methods `['POST']`/`['PUT']`; `caches.keys()` still `[]`.
  5. AC 5 (per viewport): `readPageStructure` -> `pageChildren` `['deck-grid','deck-settings-button']`, `texts` `[]`, `imagery` `[{ tag: 'svg', inSettingsButton: true }]`; the only element matching the focusable selector is the Settings `button`.

### Verification

- `npm run typecheck` (Core import gate + five tsconfigs): exit 0.
- `npm test`: 438/438 pass, 0 fail, 0 skipped. (The first run failed one `NodeWebServer.stream.test.ts` test with `Connection to ws://127.0.0.1:2049/state failed.`; immediate rerun 438/438 - the known ephemeral-port flake, no server file touched.)
- `npm run build`: exit 0; `dist/site/sw.js` 271 B (minified from the 426 B source) at the site root; `dist/site/deck.js` 30563 B (+110 B for `registerServiceWorker`); `dist/site/deck.css` 18758 B, `dist/site/manifest.webmanifest` 547 B, `dist/site/index.html` 673 B unchanged.
- `npm run build:harness`: exit 0; `build/harness/deck-view-harness.js` 32849 B, `live-state-harness.js` 8805 B (unchanged).
- `npm run test:functional`: 430 passed / 0 skipped (2.1 min; 422 at the previous HEAD + 8 new `pwa-service-worker.spec.ts` tests); `npx playwright test pwa-service-worker.spec.ts` 8/8 (6.6 s). One intermediate full run failed only harness specs with `ENOENT build/harness/deck-view-harness.js`; `npm run build:harness` + full `npm run test:functional` rerun green 430/430 (unreproducible afterwards; the final run left `build/harness/deck-view-harness.js` present).
- Worker probes (via the new spec assertions on 8429): `GET /sw.js` 200 `text/javascript; charset=utf-8`; after `openDeck` the controller is `/sw.js` (`activated`), `registration.scope === origin + '/'`, `caches.keys()` `[]`, `context.serviceWorkers()` lists `/sw.js`; the sentinel manifest route is bypassed for the controlled GET but intercepts the POST `/action`; the insecure `http://starcontrol.test` page reports `isSecureContext === false`, no `navigator.serviceWorker`, zero errors, 15 slots with the mocked snapshot applied.
- Mutation checks (each reverted, site rebuilt / specs rerun afterwards):
  - guard removed (`register('/sw.js')` unconditionally): `pwa-service-worker.spec.ts -g "AC 3"` 2 failed at both viewports (page error in the insecure page, `pageErrors` not empty).
  - cache write in the fetch handler (`caches.open('probe').then(cache => cache.put(...))`): `-g "AC 2"` 2 failed at both viewports (`worker.cacheKeys` not `[]`).
  - offline fallback (`event.respondWith(new Response('offline', ...))`) instead of `fetch(request)`: `-g "AC 2"` 2 failed at both viewports (the page's fonts/style requests got the fallback, `awaitFontsReady` rejected).
  - `clients.claim()` removed from `activate`: `-g "AC 1" --timeout=6000` 1 failed (test timed out in `awaitServiceWorkerActive` waiting for the controller claim).
- After the mutation checks the source was restored (`git diff` shows only the intended edits), `dist/site/sw.js` rebuilt to 271 B and the full suite ran green again (430 passed / 0 skipped).

### Deviations

- `awaitServiceWorkerActive` awaits `ready`, checks the controller and waits for one `controllerchange` inside a single `page.evaluate` (an evaluate returning the `ServiceWorkerRegistration` would need serialisation); the contract (event-driven, no polling) is unchanged.
- AC 2, AC 3 and AC 5 run in the `VIEWPORTS` loop; AC 1 and AC 4 are single top-level tests because they assert viewport-independent HTTP/worker state.
- AC 3's mocked online snapshot assigns `quantum-travel` to slot 0 (otherwise empty) so "the mocked snapshot is applied" is observable in the slot states (`button` + 14 `empty`); the layout is still stub-free.
- AC 2 additionally asserts that `page.context().serviceWorkers()` lists `/sw.js` (the Verification probe fact).
- `dist/site/sw.js` is minified by webpack's production minimizer (271 B) as the Task anticipated; the source `sw.js` is the contract verbatim (426 B).

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: Task 03 deliverables in the working tree on `b1e289a` (docs-only commit after Task 02 `2cd4498`): `src/Application/Deck/View/sw.js` (new), `webpack.config.js` (site CopyPlugin rule), `src/CompositionRoot/BrowserMain.ts`, `test/functional/support/deckPage.ts`, `test/functional/story-1-acceptance.spec.ts`, `test/functional/pwa-service-worker.spec.ts` (new), `docs/StarControl/PwaInstall/PwaInstall.feature.md` (Task 03 checkbox), and this Task document's Progress / Implementation Notes. Not reviewed: `.agent/MEMORY.md` edits and the DeckLook/MobileDeck 7x3/glass change-request docs.
- Verification:
  - `npm run typecheck` (Core import gate + five tsconfigs): exit 0.
  - `npm test`: 438/438 pass, 0 fail, 0 skipped.
  - `npm run build`: exit 0; `dist/site/sw.js` 271 B (minified from the 426 B source; semantics verified: install -> `skipWaiting`, activate -> `waitUntil(clients.claim())`, fetch -> `respondWith(fetch(request))` only for same-origin GET, everything else untouched); `dist/site/deck.js` 30563 B contains the guarded registration after `link.start()` (`"serviceWorker"in navigator&&window.isSecureContext&&navigator.serviceWorker.register("/sw.js").catch(()=>{})`); `deck.css` 18758 B, `manifest.webmanifest` 547 B, `index.html` 673 B.
  - `npm run build:harness`: exit 0; `build/harness/deck-view-harness.js` 32849 B, `live-state-harness.js` 8805 B; no `serviceWorker`, `isSecureContext` or `/sw.js` string in either harness bundle (harnesses stay worker-free).
  - `npm run test:functional`: 430 passed, 0 failed, 0 skipped (2.0 min).
  - `npx playwright test pwa-service-worker.spec.ts`: 8/8 passed (6.7 s).
  - `src/Application/Deck/View/sw.js`: 426 B, LF only (0 CRLF), no comments, the architecture contract verbatim.
  - Not independently reproduced: the developer's four mutation checks (guard removal, cache write, offline fallback, missing `clients.claim()`), because a review must not modify production code; the claim was checked by reading the assertions (the guard-removal failure follows directly from the AC 3 assertions `'serviceWorker' in navigator === false` and `pageErrors === []`).

### Architecture
- Compliant. No layer boundary or dependency-direction change: `BrowserMain.ts` remains the only composition root and wires a browser delivery concern next to the existing `customElements`/transport wiring; no use case or business flow depends on the worker, so no `Core/` interface is warranted. `sw.js` is a dependency-free static View asset copied by webpack like `index.html`/`manifest.webmanifest`; no Core, Infrastructure, Application, router, `FileWebAssets` or server file was touched. No UseCase `Request`/`Response` or Task-class rule applies to this change.
- Worker contract: `sw.js` is the architecture text verbatim and has no `caches`, no precache, no offline fallback, no message channel and no state; the production minifier preserves that behaviour.
- Registration: `registerServiceWorker()` matches the fixed contract (`!('serviceWorker' in navigator) || !window.isSecureContext` -> return; `void navigator.serviceWorker.register('/sw.js').catch(() => undefined)`), is called in `startDeck()` right after `link.start()`, and the silent `.catch` is the architecture-confirmed decision (keeps the deck independent of the worker and avoids any console/page error on insecure origins), not an accidental swallow.
- Support: `awaitServiceWorkerActive(page)` awaits `ready` and, only if the controller is still null, one `controllerchange` event with `{ once: true }` in the same synchronous task, so there is no missed-event race and no polling; it is called only at the end of `openDeckAt`, not from the harness helpers or the insecure-origin opener.
- Tests: the 8 tests map to the five story ACs (AC 2, 3, 5 at both viewports; AC 1 and AC 4 top-level, documented deviation), use fresh contexts (F.I.R.S.T.; service-worker storage is isolated per test), assert exact values (status, exact content type, `caches.keys() === []`, slot states, page structure/focusables) and the pass-through proof has both a positive (real manifest through the sentinel route) and a `serviceWorkers: 'block'` control, so the assertion cannot pass vacuously. No Chromium launch flags are added (not needed: the insecure-origin WebSocket is a pure `routeWebSocket` mock).
- Clean code: no comments added in code files; intent-revealing names; named constants instead of magic values; function-keyword named functions; `BrowserMain.ts` keeps its default export, `sw.js` is a standalone worker script and the spec follows the Playwright test-file convention.
- Security: pass-through only, same-origin GET only, no cache, no message handler, no secret or config handling, no new dependency (`package.json` unchanged).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Best practices (DRY) | `test/functional/pwa-service-worker.spec.ts:56-58`, `213-321` | `FOCUSABLE_SELECTOR` and `SETTINGS_BUTTON_TAG` duplicate the private selector and `deck-settings-button` literal in `test/functional/support/deckPage.ts:114-115,441-449`, and the same focusable-controls query exists in both places | Optional follow-up: export the selector or a small `focusableControlsOf(page)` helper from `support/deckPage.ts` and reuse it in `expectAccessibilitySmoke` and AC 5 |
| 2 | Nit | Tests (diagnostics) | `test/functional/support/deckPage.ts:169-178` | `awaitServiceWorkerActive` has no bound or message; a broken or non-registering worker makes every `openDeck` spec hang until the 30 s test timeout without naming the cause | Optional follow-up: add a short bounded wait that rejects with a message such as "service worker did not become active/claim the page" |

### Risks
- AC 2's route-bypass proof depends on Playwright's observed behaviour that `page.route` does not intercept a controlled page's GET routed through the worker's own `fetch()`. Likelihood low, impact test-only: a future Playwright/Chromium change would fail AC 2 with the sentinel body; the `serviceWorkers: 'block'` control keeps the failure diagnosable. Reproduce the probe if the toolchain is upgraded.
- AC 4's `connected.waitForEvent('framereceived')` (`pwa-service-worker.spec.ts:185`) relies on the 8429 demo stream emitting another frame inside Playwright's default 5 s timeout, the same pattern as `deck-stream.spec.ts`; if the demo cadence is ever slowed beyond that it will flake. Mitigate by asserting on `deckStream.receivedFrames` with the documented 1 s budget, as `deck-stream.spec.ts` does.
- `openDeckAt` now gates every real-page spec on the worker lifecycle; any future change that stops registering the worker on `127.0.0.1` (for example a feature flag) will fail nearly the whole functional suite through timeouts rather than a focused assertion. This is the architecture's intended design; keep it in mind when changing the registration.
- No security, performance or scalability risk found: the worker adds one pass-through fetch hop per same-origin GET and holds no state or cache.

### Recommended actions
- None required before commit; the two Nits are optional follow-ups in the tracked `## Follow-ups` list.
- Commit the six Task 03 deliverables together with the Task document's Progress/Implementation Notes and the `PwaInstall.feature.md` Task 03 checkbox.

### Open questions
- None blocking the verdict. The implementation notes name `2cd4498` as the base while the working tree sits on the docs-only commit `b1e289a`; this has no effect on the reviewed code.
