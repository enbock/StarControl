# Task 04 - PwaInstall acceptance tests

## Dependencies

Task 03

## Size

M

## Progress

- [ ] Not started

## Goal

Pin every PwaInstall acceptance criterion, AC-named, at both viewports: the manifest fields and media type, the icon files with their declared sizes and purposes in the deck palette (including the maskable safe zone), the head link and theme colour with the deck unchanged, the root-scoped pass-through service worker with nothing cached, the silent plain-HTTP origin and the absent install UI - on the real servers and without touching production code.

## Files to create / change

- `test/functional/pwa-acceptance.spec.ts` (new)

## Implementation instructions

Spec-only task: use the support helpers (`openDeck`, `openDeckAt`, `awaitServiceWorkerActive` through `openDeckAt`, `watchStateSocket`, `boxListOf`, `viewportMetricsOf`, `readPageStructure`, `recordPageErrors`, `onlineStateSnapshot`, `VIEWPORTS`, the unsafe/insecure opener from Task 03 moved into support if reused); no spec-local copy of a helper that lives in support (a genuinely new helper goes into `support/deckPage.ts` and is noted).

Structure: own `pageErrors` auto fixture, file-level constants, `VIEWPORTS` loop with `test.use({ viewport: viewport.size })`, two `test.describe` blocks named for the two stories.

### Web app manifest, app icon and install metadata

1. `AC 1: the manifest is served at the site root with the manifest media type and the install metadata` (both viewports) - `GET /manifest.webmanifest` 200 `application/manifest+json`; JSON: `name` and `short_name` `StarControl`, `start_url` and `scope` resolve inside the site root (`/`, same origin, start URL within scope), `display` `fullscreen`, `orientation` `landscape`, `background_color` and `theme_color` `#1a232d`.
2. `AC 2: every listed icon exists as a PNG in the declared size; 192, 512 and a maskable 512 exist` (both viewports) - iterate `icons`: same-origin `src` under `/app-icons/`, 200 `image/png`, PNG signature + IHDR width/height equal to `sizes`; the set has 192x192 `any`, 512x512 `any`, 512x512 `maskable` (one purpose token each).
3. `AC 3: the page head links the manifest and carries the theme colour; layout and behaviour stay unchanged` (both viewports) - one `link[rel="manifest"]` with `/manifest.webmanifest`, one `meta[name="theme-color"]` with `#1a232d`; deck loads (deck-page visible, 15 slots, Settings button), first `/state` snapshot received, `scrollWidth <= innerWidth` / `scrollHeight <= innerHeight`; body text walk empty, body imagery only the Settings SVG (the existing structure checks).
4. `AC 4: the installed start is fullscreen in landscape and the deck fills the screen without scrollbars at both viewports` - the manifest `display`/`orientation` fields (from test 1) and the two-viewport no-scrollbar/no-overflow measurement on 8429 (every `deck-slot` and the Settings button inside the viewport, no scrollbars; the look and layout specs already pin the geometry).
5. `AC 5: the icons are own art in the deck look, committed with a licence note` - `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` naming the own work; canvas pixel checks: the `any` icons contain `#1a232d` (backdrop), `#0e141b` (tile) and the accent colours `#4db8ff`, `#00e6b0`, `#fac848` (per-channel tolerance) and have transparent corners; the maskable 512 icon has no pixel with alpha < 255 and every pixel outside the central 80 % circle (radius 204.8 px from the centre) lies on the `#1a232d`..`#26313d` blend range (no tile or accent colour outside the safe zone).

### Minimal service worker and registration

6. `AC 1: the service worker is served at the site root as JavaScript with the root scope` (both viewports) - `GET /sw.js` 200 `text/javascript; charset=utf-8`; the registration scope equals `origin + '/'`.
7. `AC 2: in a secure context the worker registers, installs and activates and its fetch handler answers same-origin GET with the network response, caching nothing` (both viewports, 8429) - `openDeck` (waits for activation/claim): `ready` active, controller `/sw.js`, state `activated`; pass-through proof with a sentinel `page.route('**/manifest.webmanifest')` bypassed by the worker (real manifest body arrives) and a `serviceWorkers: 'block'` control context returning the sentinel; `caches.keys()` `[]`; a second GET returns the live body.
8. `AC 3: on plain HTTP over the LAN no console or page error appears and the deck works unchanged` - the insecure-origin opener (`http://starcontrol.test`, route-fulfilled from `dist/site`, mocked `/state`): `isSecureContext === false`, `'serviceWorker' in navigator === false`, zero `pageErrors`, 15 slots and the mocked snapshot applied, `/sw.js` never requested.
9. `AC 4: with the worker active, /state, /action and /layout are unchanged and there is no offline or app-shell cache` - first `/state` snapshot and open socket; mocked `/action` POST and `/layout` PUT intercepted by `page.route` from the controlled page; `caches.keys()` `[]`; (no cache entries after the requests).
10. `AC 5: the page shows no install button or install UI` - `deck-page` children `deck-grid`, `deck-settings-button`; empty body text walk; only the Settings SVG as body imagery; normal mode has Settings as the only focusable control.

## Constraints

- Spec-only task: no production, CSS, config, server or support change beyond a genuinely needed helper (noted); no new server, no new dependency, no `test.skip`, no comments.
- 8429 is the demo server (read-only): no `/layout` write against a seeded server; the `/layout` and `/action` checks use `page.route` mocks in the spec's own page; the insecure page is route-fulfilled (no real traffic).
- The earlier specs stay as delivered in Tasks 01-03; this spec adds the AC-named end-to-end proof without weakening them.

## Verification

- `npm run typecheck`, `npm run test:functional` green with zero skipped (413 at HEAD plus the manifest/worker/acceptance tests); `npx playwright test pwa-acceptance --repeat-each=2` passes (read-only spec; note the project rule that the serial editable-layout spec needs `--workers=1`, this one does not).
- Record the measured evidence in the Implementation Notes: manifest response headers/body, IHDR sizes of the three icons, palette pixels found, the sentinel vs real manifest bodies in the pass-through proof, `caches.keys()` before/after, the insecure-context flags (`isSecureContext`, `'serviceWorker' in navigator`), the request log of the insecure page (no `/sw.js`).
- Mutation checks (revert each): changing `scope` to `/app/` fails AC 1; declaring `sizes: "512x512"` for the 192 icon fails AC 2; dropping the head link fails AC 3; replacing the pass-through fetch body with a fixed offline response fails AC 2's sentinel proof; adding a `caches.open` write fails AC 2/AC 4; dropping the registration guard fails AC 3 (error on the insecure page); rendering an install button fails AC 5.
