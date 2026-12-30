# Task 02 - Web app manifest, MIME type and page head

## Dependencies

Task 01 (the icons exist for the manifest and its tests)

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Publish the static web app manifest at the site root with the manifest media type, link it and the theme colour in the page head, and pin the manifest, head and icon serving with the focused `pwa-manifest.spec.ts`.

## Files to create / change

- `src/Application/Deck/View/manifest.webmanifest` (new)
- `webpack.config.js` (CopyPlugin: manifest to the site root)
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts` and `FileWebAssets.test.ts` (`.webmanifest` -> `application/manifest+json`)
- `src/Application/Deck/View/index.html` (head link + theme-colour meta)
- `test/functional/story-1-acceptance.spec.ts` (remove the manifest-link absence assertion)
- `test/functional/pwa-manifest.spec.ts` (new)

## Implementation instructions

### Manifest (`View/manifest.webmanifest`)

- Copy the JSON from `Stories/WebAppManifest/WebAppManifest.architecture.md` ("Manifest contract"): `name` and `short_name` `StarControl`, `start_url` `/`, `scope` `/`, `display` `fullscreen`, `orientation` `landscape`, `background_color` and `theme_color` `#1a232d`, and the three icons (`/app-icons/icon-192.png` 192x192 `any`, `/app-icons/icon-512.png` 512x512 `any`, `/app-icons/icon-maskable-512.png` 512x512 `maskable`, each `type: "image/png"`). Formatted readable JSON, no comments.
- `webpack.config.js` site `CopyPlugin`: `{ from: path.resolve(viewDirectory, 'manifest.webmanifest'), to: 'manifest.webmanifest' }` (site root, copied verbatim - no minimizer for this extension).
- `FileWebAssets.ts` `CONTENT_TYPES`: add `['.webmanifest', 'application/manifest+json']` (exact value, no charset suffix); `FileWebAssets.test.ts`: add the mapping row (`manifest.webmanifest` file and expected type).

### Page head (`View/index.html`)

- After `<link rel="icon" href="data:,">` add:

```html
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#1a232d">
```

- Nothing else in `index.html` changes (the body, the stylesheet link and the module script stay).

### `story-1-acceptance.spec.ts`

- In the AC 1 test remove only the manifest-link assertion (`await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);`); the service-worker controller assertion stays for Task 03. Keep the load checks (200, html content type, deck visible, 15 slots, Settings button visible) and the title.

### `pwa-manifest.spec.ts` (new)

Own `pageErrors` auto fixture (the `recordPageErrors` pattern used by `deck-look-*.spec.ts`); `VIEWPORTS` loop for the page tests; demo server 8429 via `openDeck(page)`.

1. **Manifest served with the manifest media type and the AC fields**: `page.request.get('/manifest.webmanifest')` -> 200, `content-type` exactly `application/manifest+json`; body parses as JSON; `name` and `short_name` equal `StarControl`; `start_url` and `scope` resolved against the manifest URL are same-origin and inside the site root (`/`), the start URL lies within the scope; `display` `fullscreen`; `orientation` `landscape`; `background_color` and `theme_color` `#1a232d`; every icon entry has `type: 'image/png'` and a single `purpose` token of `any` or `maskable`.
2. **Every listed icon exists as PNG with the declared size**: iterate the manifest icons: `src` resolves same-origin under `/app-icons/`; `page.request.get(src)` -> 200 `image/png`; the body starts with the PNG signature (`89 50 4E 47 0D 0A 1A 0A`) and the IHDR width/height equal the declared `sizes`; the list contains a 192x192 `any`, a 512x512 `any` and a 512x512 `maskable` entry.
3. **Head link and theme colour, deck unchanged** (both viewports): `document.head` has exactly one `link[rel="manifest"]` with `href` `/manifest.webmanifest` and exactly one `meta[name="theme-color"]` with `content` `#1a232d`; the deck loads as before (deck-page visible, 15 slots, Settings button visible, first `/state` snapshot received), `scrollWidth <= innerWidth` and `scrollHeight <= innerHeight`; the body text walk is empty and the only imagery in the body is the Settings SVG (the Story 1 AC 4 checks stay green unchanged).
4. **Own art provenance and deck palette**: `GET /app-icons/LICENSE.md` -> 200 `text/markdown; charset=utf-8` (contains the own-work statement); load each icon into a canvas in the page (`Image` -> 2D canvas -> `getImageData`): both `any` icons show opaque pixels of `#1a232d`, `#0e141b` and each of `#4db8ff`, `#00e6b0`, `#fac848` (small per-channel tolerance for anti-aliasing) and transparent corner pixels (alpha 0 at (0, 0)); the maskable 512 icon has no pixel with alpha < 255 and every pixel outside the central 80 % circle (radius 204.8 px from (256, 256)) lies on the `#1a232d`..`#26313d` blend range (each channel between the two colours' min and max with a small tolerance).
5. **Serving**: a `GET /` page and `GET /manifest.webmanifest` request use the existing server (no route mocks); the manifest link does not add requests on load in headless Chromium (optional check: requests recorded before `openDeck`/during the load are same-origin and include `/sw.js` only after Task 03 - omit the strict list here, the request assertions belong to the worker tests).

## Constraints

- No service-worker code, no `BrowserMain` change, no CSS/layout change (Tasks 03/04); no change to the Story texts; no comment in `manifest.webmanifest`/`index.html`.
- No real-page HTTP `page.route` mocks in the new spec; `page.request.get` bypasses any worker (the worker lands in Task 03).

## Verification

- `npm run typecheck`; `npm test` (FileWebAssets row); `npm run build` (`dist/site/manifest.webmanifest` at the site root, `dist/site/app-icons/` from Task 01, `dist/site/index.html` carries the link + meta); `npm run build:harness`; `npm run test:functional` (413 tests at the current HEAD plus the new manifest tests, zero skipped).
- Probes on 8429: `GET /manifest.webmanifest` 200 `application/manifest+json`; the four manifest tests pass at both viewports; `story-1-acceptance.spec.ts` AC 1 and AC 4 stay green.
- Mutation checks: removing the `FileWebAssets` `.webmanifest` row fails the media-type assertion; changing `scope` to `/app/` fails the root/scope assertion; removing the head link fails the head test; claiming a 512 size for the 192 icon fails the IHDR assertion.

## Implementation Notes

Implemented 2026-12-30 on top of `61bcb64` (PwaInstall Task 01), not committed. No design change and no escalation needed; the files follow the Task instructions and the manifest contract of `WebAppManifest.architecture.md`.

### Files

- `src/Application/Deck/View/manifest.webmanifest` (new, 547 B, LF, no comment): the JSON from the architecture's manifest contract, formatted readable - `name` and `short_name` `StarControl`, `start_url` and `scope` `/`, `display` `fullscreen`, `orientation` `landscape`, `background_color` and `theme_color` `#1a232d`, the three icon entries (`/app-icons/icon-192.png` 192x192 `any`, `/app-icons/icon-512.png` 512x512 `any`, `/app-icons/icon-maskable-512.png` 512x512 `maskable`, each `type: "image/png"`), one icon entry per line.
- `webpack.config.js`: site `CopyPlugin` pattern `{ from: path.resolve(viewDirectory, 'manifest.webmanifest'), to: 'manifest.webmanifest' }` added after the `index.html` pattern; the file lands at the site root verbatim (547 B, SHA-256 `45760C53...FEBFB0E` equal to the source, no minimizer touches `.webmanifest`).
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`: `['.webmanifest', 'application/manifest+json']` added to `CONTENT_TYPES` after `.json` (exact value, no charset suffix).
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.test.ts`: fixture file `manifest.webmanifest` in `createSite` and the mapping row `['manifest.webmanifest', 'application/manifest+json']` in the mapped-content-types test.
- `src/Application/Deck/View/index.html` (673 B): after `<link rel="icon" href="data:,">` the two lines `<link rel="manifest" href="/manifest.webmanifest">` and `<meta name="theme-color" content="#1a232d">`; the rest of the head, the body, the stylesheet link and the module script are unchanged.
- `test/functional/story-1-acceptance.spec.ts`: only the `await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);` assertion is removed from AC 1; the load checks (200, html content type, deck visible, 15 slots, Settings button), the title and the service-worker controller assertion stay.
- `test/functional/pwa-manifest.spec.ts` (new, 9 tests): own auto `pageErrors` fixture via `recordPageErrors` (the `deck-look-*.spec.ts` pattern), no `launchOptions`, no `page.route` mocks. Four tests inside the `VIEWPORTS` loop (`test.use({ viewport: viewport.size })`, demo server 8429, `openDeck(page)` where the page is opened): (1) manifest media type `application/manifest+json` and the install fields (`name`/`short_name`, resolved `start_url`/`scope` same-origin with scope `/` and the start URL inside the scope, `display`, `orientation`, colours, icon `type` + single `purpose` token); (2) every icon `src` same-origin under `/app-icons/`, 200 `image/png`, PNG signature + IHDR type `IHDR` and width/height equal to the declared `sizes`, and the required 192 `any`, 512 `any`, 512 `maskable` entries; (3) head with exactly one `link[rel="manifest"]` `href` `/manifest.webmanifest` and one `meta[name="theme-color"]` `content` `#1a232d`, deck-page visible, 15 slots, Settings button, first `/state` snapshot shape via `watchStateSocket` before `openDeck`, no scroll overflow, `readPageStructure` body text walk `[]` and imagery `[{ tag: 'svg', inSettingsButton: true }]`; (4) `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` containing the own-work statement and the canvas pixel probe (page opened first so the same-origin icons stay untainted): every icon on a canvas -> `getImageData`, each `any` icon has opaque pixels of `#1a232d`, `#0e141b`, `#4db8ff`, `#00e6b0`, `#fac848` (per-channel tolerance 2) and corner (0, 0) alpha 0, the maskable 512 icon has minimum alpha 255 and every pixel centre outside the central 80 % circle (radius 204.8 px from (256, 256)) inside the `#1a232d`..`#26313d` per-channel range (+/- 2); (5) one top-level `serving` test: `page.on('request')` registered before `openDeck`, every recorded URL same-origin, no request for `/manifest.webmanifest` during the load (headless Chromium does not fetch it), and `page.request.get('/manifest.webmanifest')` 200 from the same origin.

### Verification

- `npm run typecheck` (Core import gate + five tsconfigs): exit 0.
- `npm test`: 438/438 pass, 0 fail, 0 skipped (the `FileWebAssets` mapping row included).
- `npm run build`: exit 0; `dist/site/manifest.webmanifest` 547 B byte-identical to the source (SHA-256 equal); `dist/site/index.html` 673 B byte-identical to the source and carries the link + meta; `dist/site/app-icons/` from Task 01 present; `dist/site/deck.js` 30453 B and `dist/site/deck.css` 18758 B unchanged.
- `npm run build:harness`: exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
- `npm run test:functional`: 422 passed / 0 skipped (2.0 min; 413 at the previous HEAD + 9 new `pwa-manifest.spec.ts` tests). Targeted run `npx playwright test pwa-manifest.spec.ts story-1-acceptance.spec.ts`: 21 passed; story-1 AC 1 and AC 4 green at both viewports.
- Server probe on a demo server (127.0.0.1:8451, built site, temp layout file): `GET /manifest.webmanifest` 200 `application/manifest+json` 547 B; `GET /` 200 `text/html; charset=utf-8` 673 B; `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` 1033 B; built `index.html` contains the manifest link and the theme-colour meta.
- Mutation checks (each reverted and rebuilt afterwards): removing the `FileWebAssets` `.webmanifest` row -> test 1 fails at both viewports (`Expected "application/manifest+json"`, `Received "application/octet-stream"`); `scope` `/app/` -> test 1 fails at both viewports (`Expected "/"`, `Received "/app/"`); head link removed -> test 3 fails at both viewports (`manifestHrefs` `[]` vs `["/manifest.webmanifest"]`); `icon-192.png` declared `512x512` -> test 2 fails at both viewports (`Expected "512x512"`, `Received "192x192"` from the IHDR).

### Deviations

None. Notes: tests 1 and 2 run inside the `VIEWPORTS` loop (they are viewport-independent, matching "the four manifest tests pass at both viewports") and test 5 is a single top-level test; the canvas pixel probe in test 4 runs after `openDeck(page)` so the same-origin icons do not taint the canvas; the tolerance is 2 per channel; the outside-safe-circle distance uses pixel centres.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree on `61bcb64` (PwaInstall Task 01) — uncommitted diff in `src/Application/Deck/View/index.html`, `src/Application/Deck/View/manifest.webmanifest` (new), `webpack.config.js`, `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`, `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.test.ts`, `test/functional/story-1-acceptance.spec.ts`, `test/functional/pwa-manifest.spec.ts` (new); docs delta `.agent/MEMORY.md`, `docs/StarControl/PwaInstall/PwaInstall.feature.md`, this Task document
- Verification:
  - `npm run typecheck` (Core import gate + five tsconfigs) → exit 0
  - `npm test` → 438/438 passed, 0 failed, 0 skipped
  - `npm run build` → exit 0; `dist/site/manifest.webmanifest` 547 B, SHA-256 `45760C53…FEBFB0E` identical to the source; `dist/site/index.html` 673 B byte-identical to the source and carrying the manifest link + theme-colour meta; `dist/site/app-icons/` holds the three PNGs + `LICENSE.md` from Task 01; `dist/site/deck.js` 30453 B, `deck.css` 18758 B unchanged
  - `npm run build:harness` → exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged
  - `npm run test:functional` (first run) → 421 passed / 1 failed: `deck-look-acceptance.spec.ts:1334` AC 2 ("value: Saira Condensed family", 2700 x 1224) — outside the Task 02 change surface; targeted re-run `-g "AC 2: every text uses Saira Condensed" --repeat-each=2` → 4/4 passed; a second direct `npx playwright test` on the fresh build → **422 passed / 0 skipped (1.9 min)**, including all 9 `pwa-manifest.spec.ts` tests and the 12 `story-1-acceptance.spec.ts` tests (AC 1 and AC 4 green at both viewports). A rebuild invocation between the two runs exited natively with `0xC0000409` (the Node v24.15.0 gRPC/nghttp2 teardown crash already recorded in MEMORY); its leftover servers on 8429–8431 were stopped before the re-run
  - Server probe on 127.0.0.1:8471 against the built `dist/site`: `GET /manifest.webmanifest` → 200 `application/manifest+json` 547 B; `GET /` → 200 `text/html; charset=utf-8` 673 B; `GET /app-icons/LICENSE.md` → 200 `text/markdown; charset=utf-8` 1033 B; `GET /app-icons/icon-192.png` → 200 `image/png` 10457 B
  - `npm audit --omit=dev` → 0 vulnerabilities (no dependency change)
  - Developer mutation checks were not re-run by me; the assertions they target were read and the positive path was verified

### Architecture
- Compliant. The manifest is a static asset next to `index.html`/`deck.css`/`Icons/` in `Application/Deck/View/` and goes through the existing webpack `CopyPlugin` → `dist/site` → `FileWebAssets`/`DeckRequestRouter` pipeline; the MIME mapping lives in the Infrastructure implementation `FileWebAssets` (which implements `Core/Web/WebAssets`) and the Core interface is untouched. No Core, Application TS, composition-root, config or dependency change; dependency direction and layer rules unchanged. Test placement is right: unit test colocated with `FileWebAssets`, functional spec under `test/functional/` with the shared helpers.
- Manifest JSON matches the architecture "Manifest contract" field for field (`name`/`short_name` `StarControl`, `start_url`/`scope` `/`, `display` `fullscreen`, `orientation` `landscape`, both colours `#1a232d`, three icons with single-token `purpose` and `type: "image/png"`); no extra fields (YAGNI).
- Clean code: no comments in the new/changed files, named constants instead of magic numbers/strings, `function` keyword helpers, `function`-style in-page probes, `readPngHeader`/`readIconPixels` single-purpose helpers, spec follows the existing `base.extend` `pageErrors` fixture pattern. `index.html` and `story-1-acceptance.spec.ts` changes are minimal (two head lines; one assertion removed, controller assertion kept for Task 03).
- Tests: F.I.R.S.T. holds — fast (74–412 ms per test), read-only against shared servers, deterministic, self-validating, viewport loop as instructed. Test 5 (`serving`) guards against vacuous passes (`requestedUrls.length > 0`); test 4 guards the safe-circle check with `outsideSafeCircleCount > 0`.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `test/functional/pwa-manifest.spec.ts:227-233` | Test 1 pins `scope` to `/` (`scopeUrl.pathname === siteRoot.pathname`) but only checks `startUrl.pathname.startsWith(scopeUrl.pathname)`, so a drifted `start_url` such as `/index.html` or `/app/` would still pass although the architecture contract fixes `start_url` to `/`. | Add `expect(startUrl.pathname).toBe(siteRoot.pathname)` in test 1. |
| 2 | Nit | Docs | `docs/StarControl/PwaInstall/Tasks/02-ManifestAndPageHead.task.md` ("Deviations: None") | Tests 1 and 2 do not call `openDeck(page)`; they use `page.request` against baseURL 8429 without navigating (documented in the Implementation Notes only, not listed under Deviations). Acceptable for pure HTTP contract tests. | Optional: mention it under Deviations or leave as is. |
| 3 | Nit | Tests | `test/functional/pwa-manifest.spec.ts:133-214` | `readIconPixels`'s in-page callback mixes image decode/draw, palette counting, alpha check and safe-circle geometry in one ~75-line function. Matches existing evaluate-callback style in `support/deckViewPage.ts`. | Optional: extract named in-page helpers if the probe grows. |

### Risks
- Concurrent runs in one workspace: the first full functional run showed one unrelated `deck-look-acceptance.spec.ts` font-family failure and a later invocation crashed natively (`0xC0000409`), both while builds/tests likely overlapped with other activity in the shared tree. Likelihood low; impact is a false red on an unrelated spec. Reduce by not rebuilding or running suites concurrently in the same checkout, re-running once on collision (as MEMORY already prescribes).
- `manifest.webmanifest` has no `.gitattributes` rule; with `core.autocrlf=true` it will be checked out with CRLF on Windows, so the "LF, 547 B" note is checkout-dependent. JSON parsing and the verbatim CopyPlugin copy are unaffected.

### Recommended actions
1. Optional (Minor): pin `start_url` to `/` in `pwa-manifest.spec.ts` test 1.
2. Optional (Nit): record the no-`openDeck` API-only tests 1/2 under Deviations; extract the pixel-probe helpers only if the probe grows.
3. No blocking action — release the task for commit.

### Open questions
- None blocking the verdict.
