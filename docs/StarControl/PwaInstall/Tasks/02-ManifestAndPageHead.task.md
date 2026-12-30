# Task 02 - Web app manifest, MIME type and page head

## Dependencies

Task 01 (the icons exist for the manifest and its tests)

## Size

S

## Progress

- [ ] Not started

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
