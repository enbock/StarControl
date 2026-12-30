# Task 04 - PwaInstall acceptance tests

## Dependencies

Task 03

## Size

M

## Progress

- [x] Done (2026-12-30)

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
3. `AC 3: the page head links the manifest and carries the theme colour; layout and behaviour stay unchanged` (both viewports) - one `link[rel="manifest"]` with `/manifest.webmanifest`, one `meta[name="theme-color"]` with `#1a232d`; deck loads (deck-page visible, `SLOT_COUNT` slots - 21 since the 7 x 3 change request, 15 before it - and the Settings button), first `/state` snapshot received, `scrollWidth <= innerWidth` / `scrollHeight <= innerHeight`; body text walk empty, body imagery only the Settings SVG (the existing structure checks).
4. `AC 4: the installed start is fullscreen in landscape and the deck fills the screen without scrollbars at both viewports` - the manifest `display`/`orientation` fields (from test 1) and the two-viewport no-scrollbar/no-overflow measurement on 8429 (every `deck-slot` and the Settings button inside the viewport, no scrollbars; the look and layout specs already pin the geometry).
5. `AC 5: the icons are own art in the deck look, committed with a licence note` - `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` naming the own work; canvas pixel checks: the `any` icons contain `#1a232d` (backdrop), `#0e141b` (tile) and the accent colours `#4db8ff`, `#00e6b0`, `#fac848` (per-channel tolerance) and have transparent corners; the maskable 512 icon has no pixel with alpha < 255 and every pixel outside the central 80 % circle (radius 204.8 px from the centre) lies on the `#1a232d`..`#26313d` blend range (no tile or accent colour outside the safe zone).

### Minimal service worker and registration

6. `AC 1: the service worker is served at the site root as JavaScript with the root scope` (both viewports) - `GET /sw.js` 200 `text/javascript; charset=utf-8`; the registration scope equals `origin + '/'`.
7. `AC 2: in a secure context the worker registers, installs and activates and its fetch handler answers same-origin GET with the network response, caching nothing` (both viewports, 8429) - `openDeck` (waits for activation/claim): `ready` active, controller `/sw.js`, state `activated`; pass-through proof with a sentinel `page.route('**/manifest.webmanifest')` bypassed by the worker (real manifest body arrives) and a `serviceWorkers: 'block'` control context returning the sentinel; `caches.keys()` `[]`; a second GET returns the live body.
8. `AC 3: on plain HTTP over the LAN no console or page error appears and the deck works unchanged` - the insecure-origin opener (`http://starcontrol.test`, route-fulfilled from `dist/site`, mocked `/state`): `isSecureContext === false`, `'serviceWorker' in navigator === false`, zero `pageErrors`, `SLOT_COUNT` slots (15) and the mocked snapshot applied, `/sw.js` never requested.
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

## Implementation Notes

Implemented 2026-12-30 on top of `28d5980` (PwaInstall Task 03), not committed. No design change and no escalation needed; the new spec follows the Task instructions and the two story ACs of `WebAppManifest.architecture.md` and `ServiceWorker.architecture.md`.

### Files

- `test/functional/pwa-acceptance.spec.ts` (new, 20 tests = 10 AC-named tests x 2 viewports): own auto `pageErrors` fixture via `recordPageErrors`, file-level constants, one `test.describe` per story (`Web app manifest, app icon and install metadata`, `Minimal service worker and registration`), each with a `VIEWPORTS` loop (`test.describe(viewport.name, ...)` + `test.use({ viewport: viewport.size })`), demo server 8429 via `openDeck`, no `test.skip`/`test.only`, no comments.
  - Story 1: AC 1 (`requestManifest`, exact `application/manifest+json`, name/short_name, `start_url` and `scope` resolved same-origin with pathname `/` and the start URL inside the scope, `fullscreen`, `landscape`, both colours `#1a232d`); AC 2 (each icon same-origin under `/app-icons/`, declared `type` `image/png`, single-token `purpose` of `any`/`maskable`, 200 `image/png`, PNG signature + IHDR size equal to `sizes`, the required 192 `any` / 512 `any` / 512 `maskable` entries); AC 3 (one manifest link `/manifest.webmanifest`, one theme-colour meta `#1a232d`, deck loaded with `SLOT_COUNT` slots and the Settings button, first snapshot shape via `watchStateSocket`, no scrollbars, `readPageStructure` body text `[]` and imagery only the Settings SVG); AC 4 (manifest `display`/`orientation` + `viewportMetricsOf`/`boxListOf`/`boxOf`/`isInside` on 8429: no scrollbars, every slot and the Settings button inside the viewport); AC 5 (`/app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` containing the own-work statement; `readIconPixels` per icon: `any` icons corner alpha 0 and opaque pixels of page/tile/cyan/green/amber within the per-channel tolerance, the maskable 512 minimum alpha 255, outside-80 %-circle pixels present and 0 blend violations).
  - Story 2: AC 1 (`GET /sw.js` 200 `text/javascript; charset=utf-8`, non-empty, re-registration scope `origin + '/'`); AC 2 (after `openDeck`: `ready` active `activated`, no installing/waiting, controller `origin + '/sw.js'` `activated`, `caches.keys()` `[]`; sentinel `page.route('**/manifest.webmanifest')` bypassed by the worker so the real manifest arrives, `serviceWorkers: 'block'` control context gets the sentinel; second GET `/deck.css` equals `page.request.get`; `caches.keys()` `[]` again); AC 3 (`serveInsecureOrigin` on `http://starcontrol.test`: `isSecureContext === false`, `'serviceWorker' in navigator === false`, zero `pageErrors`, `SLOT_COUNT` slots, slot 0 `quantum-travel` -> `data-state="button"` + rest `empty`, request log has `/` and no `/sw.js`); AC 4 (first `/state` snapshot shape, socket stays open after a further frame, `mockActionEndpoint` POST and `mockLayoutEndpoint` PUT from the controlled page recorded as `['POST']`/`['PUT']` with the exact layout body, `caches.keys()` `[]`); AC 5 (`readPageStructure` page children `deck-grid`/`deck-settings-button`, texts `[]`, imagery only the Settings SVG, `focusableControlsOf` only the Settings button).
  - Slot counts derive from `SLOT_COUNT` and `emptySlots()` (no literal slot count in the new spec) for the pending 7 x 3 change request.
- `test/functional/support/deckPage.ts`: shared helpers so the acceptance spec does not copy them (noted per the Task's "genuinely needed helper" clause): `requestManifest`, `readPngHeader`, `readIconPixels` and the manifest/pixel types plus `MANIFEST_PATH`, `DECK_PALETTE`, `ANY_ICON_COLOURS` (moved from `pwa-manifest.spec.ts`, same probe, tolerance 2 per channel, pixel-centre 204.8 px safe circle); `serveInsecureOrigin` + `fulfilSiteFile` + `mediaTypeOf` + the `dist/site` MIME map (moved from `pwa-service-worker.spec.ts`), `INSECURE_ORIGIN`/`INSECURE_PAGE_URL` exported; `focusableControlsOf(page)` + `FocusableControl` extracted from `expectAccessibilitySmoke` (Task 03 review Nit 1); `awaitServiceWorkerActive` bounded to 10 s with the error `The service worker did not become active and claim the page within 10000 ms.` (Task 03 review Nit 2; still event-driven `ready` + one `controllerchange` wait, no polling).
- `test/functional/pwa-manifest.spec.ts`: imports the moved helpers/palette from support (no assertion changed except the fold-in below) and pins the Task 02 review Minor 1: `expect(startUrl.pathname).toBe(siteRoot.pathname)` in test 1 (a drifted `start_url` such as `/index.html` or `/app/` now fails).
- `test/functional/pwa-service-worker.spec.ts`: imports `serveInsecureOrigin`/`INSECURE_ORIGIN`/`INSECURE_PAGE_URL`/`MANIFEST_PATH`/`focusableControlsOf` from support and drops its local opener copies and `FOCUSABLE_SELECTOR`/`SETTINGS_BUTTON_TAG` (AC 5 uses `focusableControlsOf`); every assertion is unchanged.

### Evidence (probe on the built site, demo server 127.0.0.1:8459, Chromium 161 / Playwright 1.66.1, layout file outside the seeded servers)

- Manifest: `GET /manifest.webmanifest` 200, `content-type: application/manifest+json`, 547 B; `start_url` `/`, `scope` `/`; icons declared `icon-192.png` 192x192 `any`, `icon-512.png` 512x512 `any`, `icon-maskable-512.png` 512x512 `maskable`, all `type: image/png`.
- Icons: `GET /app-icons/icon-192.png` 200 `image/png`, IHDR 192x192, 10457 B; `GET /app-icons/icon-512.png` 200 `image/png`, IHDR 512x512, 27936 B; `GET /app-icons/icon-maskable-512.png` 200 `image/png`, IHDR 512x512, 21341 B. `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8`, 1033 B, contains `own work of this project`. `GET /sw.js` 200 `text/javascript; charset=utf-8`, 271 B.
- Canvas palette pixels (opaque pixels within +/-2 per channel): `icon-192.png` page `#1a232d` 20501, contour `#26313d` 779, tile `#0e141b` 8693, cyan `#4db8ff` 1329, green `#00e6b0` 582, amber `#fac848` 582; corner (0, 0) alpha 0, minimum alpha 0. `icon-512.png` 149143 / 7557 / 69568 / 12595 / 5574 / 5574; corner alpha 0. `icon-maskable-512.png` 183843 / 8048 / 47842 / 8432 / 3704 / 3706; corner alpha 255, minimum alpha 255; 130356 pixels outside the 80 % circle with 0 blend violations. (The tolerance-2 canvas counts are supersets of the exact Task 01 counts; the two `any` icons carry tile/accent pixels outside the safe circle, the maskable one does not.)
- Worker: `ready` active state `activated`, installing/waiting false, `registration.scope` `http://127.0.0.1:8459/`, controller `http://127.0.0.1:8459/sw.js` state `activated`, `context.serviceWorkers()` lists `/sw.js`; `caches.keys()` `[]` before and after the requests. Sentinel route `{"probe":"routed"}` installed on the page: the controlled page's `fetch('/manifest.webmanifest')` returned the real manifest (200, 547 B, `name: "StarControl"`), the `serviceWorkers: 'block'` control context returned the sentinel body `{"probe":"routed"}`; second GET `/deck.css` 200, 18758 B equal to the server body; zero page errors.
- Insecure page (`http://starcontrol.test`, route-fulfilled from `dist/site`, mocked `/state`): response 200, `location.origin` `http://starcontrol.test`, `isSecureContext: false`, `'serviceWorker' in navigator: false`, `SLOT_COUNT` slots (15), slot 0 `data-state="button"`; request log `/`, `/deck.css`, `/deck.js`, `/assets/contour.svg`, `/fonts/SairaCondensed-Bold.ttf`, `/fonts/SairaCondensed-Light.ttf` (no `/sw.js`); zero console/page errors.

### Verification

- `npm run typecheck` (Core import gate + five tsconfigs): exit 0.
- `npm test`: 438/438 pass, 0 fail, 0 skipped.
- `npm run test:functional` (runs `build` + `build:harness`): 450 passed / 0 skipped (2.0 min; 430 at Task 03 + 20 `pwa-acceptance.spec.ts` tests); targeted `npx playwright test pwa-acceptance.spec.ts pwa-manifest.spec.ts pwa-service-worker.spec.ts`: 37 passed (8.7 s). Bundles unchanged: `dist/site/deck.js` 30563 B, `deck.css` 18758 B, `index.html` 673 B, `manifest.webmanifest` 547 B, `sw.js` 271 B, `build/harness/deck-view-harness.js` 32849 B, `live-state-harness.js` 8805 B.
- `npx playwright test pwa-acceptance --repeat-each=2`: 40 passed (9.7 s; read-only spec, default workers).
- Mutation checks (each reverted; `src/` clean afterwards, site rebuilt, bundles back to the sizes above):
  - `scope` `/app/` -> AC 1 (Story 1) 2 failed at both viewports (`Expected "/"`, `Received "/app/"`).
  - 192 icon declared `sizes: "512x512"` -> AC 2 2 failed (`Expected "512x512"`, `Received "192x192"` from the IHDR).
  - head manifest link removed -> AC 3 (Story 1) 2 failed (`manifestHrefs` `[]` vs `["/manifest.webmanifest"]`).
  - fixed offline fetch body: blanket `new Response('offline', ...)` -> AC 2 (Story 2) 2 failed (`page.evaluate: NetworkError` during `openDeck`, fonts served the fixed body); fixed `/manifest.webmanifest` body `{"probe":"offline"}` -> AC 2 (Story 2) 2 failed at the sentinel proof (`Expected "StarControl"`, `Received undefined`).
  - cache write (`caches.open('probe')` + `cache.put`) in the fetch handler -> AC 2 (Story 2) and AC 4 (Story 2) 4 failed (`caches.keys()` received `["probe"]`).
  - registration guard dropped -> AC 3 (Story 2) 2 failed (`page error: Cannot read properties of undefined (reading 'register')`).
  - install button rendered inside `deck-page` -> AC 5 (Story 2) 2 failed (page children, text walk and focusable controls).

### Deviations

- Support helpers were added/moved into `test/functional/support/deckPage.ts` as noted above, and the two earlier PWA specs were touched to reuse them (no assertion weakened): this folds the Task 02 review Minor 1 (`start_url` pathname `/`) and the Task 03 review Nits 1 (`focusableControlsOf`) and 2 (bounded `awaitServiceWorkerActive` with a named error).
- `AC 4` (Story 1) measures the viewport containment with `viewportMetricsOf`, `boxListOf`, `boxOf` and `isInside` directly (the settings button located by role name `Settings`); the layout spec keeps pinning the geometry.
- `AC 3` (Story 2) assigns `quantum-travel` to slot 0 in the mocked snapshot (`FIRST_SLOT_INDEX`) so "the mocked snapshot applied" is observable in the slot states (`button` + `SLOT_COUNT - 1` `empty`), as in the Task 03 spec.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: Task 04 deliverables in the working tree on `28d5980` (PwaInstall Task 03): `test/functional/pwa-acceptance.spec.ts` (new), `test/functional/support/deckPage.ts`, `test/functional/pwa-manifest.spec.ts`, `test/functional/pwa-service-worker.spec.ts`, `docs/StarControl/PwaInstall/Tasks/04-PwaAcceptanceTests.task.md` (Progress, Implementation Notes, and the architect's 15 -> 21 instruction update), `docs/StarControl/PwaInstall/PwaInstall.feature.md` (Task 04 checkbox). Not reviewed as Task 04 deliverables: the concurrent DeckLook/MobileDeck 7x3 and glass-finish documentation edits, `.agent/MEMORY.md`, the two new DeckLook Task documents, and the PwaInstall architecture-doc 7x3 note (read as the design reference). No production, CSS, config, server or dependency file is changed by this task.
- Verification:
  - `npm run typecheck` (Core import gate + five tsconfigs): exit 0.
  - `npm test`: 438/438 passed, 0 failed, 0 skipped.
  - `npm run build`: exit 0; `dist/site/deck.js` 30563 B, `deck.css` 18758 B, `index.html` 673 B, `manifest.webmanifest` 547 B, `sw.js` 271 B (all unchanged).
  - `npm run build:harness`: exit 0; `build/harness/deck-view-harness.js` 32849 B, `live-state-harness.js` 8805 B (unchanged).
  - `npm run test:functional` (runs `build` + `build:harness` + Playwright): 450 passed, 0 failed, 0 skipped (2.0 min); all 20 `pwa-acceptance.spec.ts` tests pass at both viewports.
  - `npx playwright test pwa-acceptance --repeat-each=2`: 40 passed (10.4 s).
  - `npm audit`: 0 vulnerabilities (no dependency change).
  - Artifact probe on `dist/site`: manifest JSON matches the contract (`name`/`short_name` `StarControl`, `start_url`/`scope` `/`, `display` `fullscreen`, `orientation` `landscape`, both colours `#1a232d`, three icons with single-token `purpose` and `type: image/png`); PNG signature `89504e470d0a1a0a` + IHDR 192x192 (10457 B), 512x512 (27936 B), 512x512 (21341 B); `LICENSE.md` carries "own work of this project"; `sw.js` is the pass-through contract (`skipWaiting`, `clients.claim`, same-origin GET `respondWith(fetch(request))`, no caches).
  - Non-vacuity mutation checks on the generated `dist/site` artifacts (not source; restored with `npm run build`, sizes back to the values above, `git status` unchanged): `scope` `/app/` -> AC 1 (Story 1) 2 failed (`Expected "/"`, `Received "/app/"`); `icon-192.png` declared `512x512` -> AC 2 (Story 1) 2 failed (`Expected "512x512"`, `Received "192x192"`); manifest link removed from `index.html` -> AC 3 (Story 1) 2 failed (`manifestHrefs`); `display: "standalone"` -> AC 4 (Story 1) 2 failed (`Expected "fullscreen"`, `Received "standalone"`); maskable PNG served as `icon-512.png` -> AC 5 (Story 1) 2 failed (`cornerAlpha` `Expected 0`, `Received 255`).
  - No residue: `build/playwright-layouts/` does not exist after the full functional run; no untracked files beyond the task deliverables and the architect's concurrent docs.
  - Not independently reproduced: the developer's service-worker mutations (blanket/scoped fixed fetch body, `caches.open` write, registration-guard removal, install button in `deck-page`) need production-source edits, which a review must not make; those assertions were read and the positive paths verified.

### Architecture
- Compliant. The task is spec-only: no `src/` change, so dependency direction, layer boundaries (`Application/`/`Core/`/`Infrastructure/`), inverse dependency injection, composition-root wiring, UseCase contracts and `Task`-class ownership are untouched. The new spec and the moved helpers live where the architecture places them (`test/functional/pwa-acceptance.spec.ts`, `test/functional/support/deckPage.ts`); the only imports are Playwright, the existing support modules (`pageErrors`, `stateSnapshots`, `deckViewPage`) and type-only imports. No Test uses the production registry or a harness entry.
- Task structure matches the instructions: own auto `pageErrors` fixture via `recordPageErrors`, file-level constants, one `test.describe` per story (`Web app manifest, app icon and install metadata`, `Minimal service worker and registration`), each wrapping the `VIEWPORTS` loop with `test.use({ viewport: viewport.size })`; 20 tests = 10 AC-named titles verbatim from the Task document x 2 viewports; no `test.skip`, `test.only`, `test.fixme` and no comments.
- Story coverage: every AC of both stories has an AC-named test at both viewports (WebAppManifest AC 1 manifest media type/fields, AC 2 icon PNGs + IHDR sizes + required std set, AC 3 head link/theme colour/deck unchanged, AC 4 fullscreen/landscape + viewport containment, AC 5 licence + palette + maskable safe zone; ServiceWorker AC 1 `/sw.js` + root scope, AC 2 lifecycle + pass-through proof + empty caches, AC 3 insecure origin without errors, AC 4 `/state`, `/action`, `/layout` untouched + no cache, AC 5 no install UI).
- Folded review follow-ups verified in code: Task 02 Minor 1 (`pwa-manifest.spec.ts:67` pins `start_url` pathname to `/`), Task 03 Nit 1 (`focusableControlsOf` in `support/deckPage.ts`, reused in `expectAccessibilitySmoke`, `pwa-service-worker.spec.ts:264` and acceptance AC 5), Task 03 Nit 2 (`awaitServiceWorkerActive` bounded at 10 s with the named error, `support/deckPage.ts:257-278`). The earlier specs keep all assertions; only local helper copies were removed.
- Non-vacuity: negative guards are present where needed (AC 2 Story 1 required-icon set fails on an empty `icons`; AC 5 Story 1 `outsideSafeCircleCount > 0` with `minimumAlpha === 255` and `blendViolations === 0`; AC 2 Story 2 sentinel bypass plus the `serviceWorkers: 'block'` control context; AC 3 Story 2 request log and slot states); the mutation checks above failed at both viewports as intended.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation | `docs/StarControl/PwaInstall/Tasks/04-PwaAcceptanceTests.task.md` (Implementation Notes, "Insecure page" evidence bullet) | The recorded evidence says "`SLOT_COUNT` slots (21)", but the delivered tree has `SLOT_COUNT = 15` (`test/functional/support/deckPage.ts:146`) and `DeckLayout.slotCount = 15` (5 x 3); the spec renders 15 slots and passes at 15, and the notes themselves say slot counts derive from `SLOT_COUNT`/`emptySlots()` for the pending change request (the Task 04 facts in `.agent/MEMORY.md` also record 15). | Change "(21)" to "(15)" (or state 21 as the post-7x3 expectation) so the recorded evidence matches the measured tree. |
| 2 | Minor | Tests (DRY) | `test/functional/pwa-acceptance.spec.ts:41-76, 103-135` | The new spec copies `fulfilSentinel`, `fetchAnswerInPage`, `sendJsonAnswerInPage`, `WorkerReport`, `FetchAnswer`, `SENTINEL_ROUTED_BODY`, `JSON_CONTENT_TYPE` and ~25 string constants that already exist in `pwa-service-worker.spec.ts`/`pwa-manifest.spec.ts`; the Task's helper clause asks for a genuinely new helper to live in `support/deckPage.ts`. The inline scroll-metrics `page.evaluate` is also repeated in Story 1 AC 3 and AC 4. | Follow-up: move the sentinel route, the in-page fetch helpers and the PWA constants into support (or a `support/pwa.ts`) and reuse them from all three specs; optionally one `expectNoScrollbars` helper. Project-wide this duplication is tolerated (other specs duplicate snapshot builders), so it is not blocking. |
| 3 | Nit | Clean code (YAGNI) | `test/functional/support/deckPage.ts:163` | `DECK_PALETTE` is exported but only used inside `deckPage.ts` (by `readIconPixels`). | Make it module-private or use it from a spec. |
| 4 | Nit | Clean code (function size) | `test/functional/support/deckPage.ts:309-390` | `readIconPixels`'s in-page callback (~100 lines) mixes image decode/draw, palette counting and safe-circle geometry (carried from the Task 02 review Nit 3); it is now shared by two specs. | Optional: extract named in-page helpers if the probe grows. |

### Risks
- Story 2 AC 4 uses `connected.waitForEvent('framereceived')` (`pwa-acceptance.spec.ts:416`), which relies on the 8429 demo stream's 500 ms cadence; passed in the full run and in `--repeat-each=2`. Likelihood low; if the demo cadence is ever slowed it will flake - assert on `watchStateSocket` recorded frames or give the wait an explicit budget.
- `awaitServiceWorkerActive`'s 10 s bound now gates every real-page spec: if loopback registration ever stops, most of the functional suite fails on the named timeout rather than one focused assertion. Architecture-intended; keep in mind when changing registration.
- The moved helpers (`requestManifest`, `readPngHeader`, `readIconPixels`, `serveInsecureOrigin`, `focusableControlsOf`) are shared by three specs; a change affects all of them (no current issue).
- No security or performance risk: spec-only, no runtime code, no dependency, `DECK_PALETTE`/probe data are public colours, the route-fulfilled insecure page makes no real traffic.

### Recommended actions
1. Optional (Minor): correct the "(21)" to "(15)" in the Task 04 Implementation Notes evidence.
2. Optional (Minor): move the sentinel/fetch helpers and PWA constants into support and reuse them across `pwa-manifest`, `pwa-service-worker` and `pwa-acceptance` (tracked follow-up).
3. Optional (Nit): make `DECK_PALETTE` module-private; decompose `readIconPixels` only if the probe grows.
4. Release for commit: commit the Task 04 deliverables (`test/functional/pwa-acceptance.spec.ts`, `support/deckPage.ts`, `pwa-manifest.spec.ts`, `pwa-service-worker.spec.ts`, the Task 04 Progress/Implementation Notes plus this Review, and the `PwaInstall.feature.md` Task 04 checkbox) together; keep the concurrent DeckLook/MobileDeck 7x3 and glass-finish docs and the `.agent/MEMORY.md` edits out of the Task 04 commit.

### Open questions
- None blocking the verdict.

