# Web app manifest, app icon and install metadata — Architecture

## Scope and how the story is sliced

The story publishes a static web app manifest, three own app icons and the page-head link/meta that reference them. Everything goes through the existing static-site pipeline: `FileWebAssets` reads files below `dist/site` and `DeckRequestRouter` answers `GET /<path>` with the asset's content type. No new endpoint, no server code, no configuration, no Core or telemetry change. The only browser files touched by the feature are `index.html` (this story) and `BrowserMain.ts` (the service-worker registration of the sibling story).

Delivered: `src/Application/Deck/View/manifest.webmanifest` (copied by `CopyPlugin` to `dist/site/manifest.webmanifest`); `FileWebAssets` content type `.webmanifest` -> `application/manifest+json` (and its `FileWebAssets.test.ts` row); `src/Application/Deck/View/AppIcons/` with the SVG masters `icon.svg`, `icon-maskable.svg`, the committed PNGs `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `LICENSE.md`, copied by `CopyPlugin` to `dist/site/app-icons/`; `scripts/generate-app-icons.mjs` (regenerates the PNGs from the masters); `.gitattributes` (`AppIcons/*.svg -text`, `AppIcons/*.png binary`); `README.md` `## Assets`; `index.html` head link + theme-colour meta; `test/functional/pwa-manifest.spec.ts` and the manifest/icon checks of `pwa-acceptance.spec.ts`.

Not in this story: HTTPS (out of scope of the feature; delivered since change request 2026-12-30 by the sibling [Optional HTTPS serving](../HttpsServing/HttpsServing.architecture.md) story, which serves this manifest, the head link and the icons unchanged over HTTPS), the service-worker registration and its tests (sibling story), offline caching, push/background sync, iOS meta tags or splash screens, an in-app install button.

## Manifest contract (`/manifest.webmanifest`)

- File `src/Application/Deck/View/manifest.webmanifest`, copied verbatim to the site root (the JSON must stay byte-meaningful; no minimizer touches `.webmanifest`). Served at `GET /manifest.webmanifest` with `Content-Type: application/manifest+json` (exact value in `FileWebAssets` `CONTENT_TYPES`, no charset suffix).
- Content:

```json
{
  "name": "StarControl",
  "short_name": "StarControl",
  "start_url": "/",
  "scope": "/",
  "display": "fullscreen",
  "orientation": "landscape",
  "background_color": "#1a232d",
  "theme_color": "#1a232d",
  "icons": [
    { "src": "/app-icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/app-icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/app-icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- `start_url` and `scope` are `/` (the site root: same origin, inside the root, the start URL within the scope); `display: "fullscreen"` and `orientation: "landscape"` are the agreed install metadata; `background_color` and `theme_color` are the DeckLook page colour `#1a232d` (`--deck-bg`); `short_name` `StarControl` stays legible under an icon label.
- Each icon is its own entry with a single `purpose` token (`any` or `maskable`) and `type: "image/png"`, so a test reads the declared sizes and purposes directly. `src` paths are absolute (resolve against the origin root).
- No `id`, `description`, `lang`, `dir`, shortcuts, screenshots, display_override or share target (not in the AC; YAGNI).

## App icon (concept, assets and generation)

- **Gemini icon concept** (2026-12-30, same session; recorded as the drawing brief):
  "Motif: a miniature 2 x 2 button deck over topographic contour lines - it reads unmistakably as StarControl at 192 px without shrinking a full 5 x 3 grid into noise or relying on text (the deck was 5 x 3 when the concept was drawn; 7 x 3 = 21 since the 2026-12-30 change request - the 2 x 2 motif is unaffected). 512 x 512 'any' master: a rounded-square #1a232d backdrop (rx 96) crossed by 3-4 subtle sweeping #26313d contour paths (stroke-width 6, clipped to the base); centred on (256, 256) a 2 x 2 cluster of square #0e141b tiles spanning 336 x 336 px (156 x 156 px each, 24 px gap, rx 16, x/y 88..424), each with an inset accent ring (stroke-width 8) and one plain geometric glyph in the accent colour: top-left (#4db8ff ring) a 270-degree open fuel-gauge arc over a #26313d track; top-right (#00e6b0 ring) a crisp upward flight chevron; bottom-left (#fac848 ring) a downward chevron (caution states); bottom-right (#4db8ff ring) a minimal circle-and-ticks reticle. Maskable 512 x 512: no outer rounding (rx 0, the #1a232d background and #26313d contours bleed to all four edges), the 2 x 2 cluster scaled down to 284 x 284 px (132 x 132 px tiles, 20 px gap, rx 14, stroke-width 7, x/y 114..398); the furthest corner curve sits ~195 px from the centre, inside the 80 % safe circle (204.8 px radius)."
- **Files** (`src/Application/Deck/View/AppIcons/`):
  - `icon.svg` - the `any` master, `viewBox="0 0 512 512"`, 512 x 512 units: rounded `#1a232d` backdrop `rx="96"` on a transparent canvas, 3-4 `#26313d` contour `<path>` strokes (`stroke-width="6"`, clipped to the backdrop), the 2 x 2 `#0e141b` tile cluster (tiles at x/y 88..244 and 268..424, 156 x 156, `rx="16"`, gap 24) with inset rings (`stroke-width="8"`) and the four glyphs (cyan 270-degree fuel arc over a `#26313d` track, green upward chevron, amber downward chevron, cyan circle-and-ticks reticle). No text, no raster image, no external reference.
  - `icon-maskable.svg` - the maskable master, `viewBox="0 0 512 512"`, full-bleed `#1a232d` background (`rx="0"`, opaque to all four edges), the contour paths bleeding to the edges, the 2 x 2 cluster at x/y 114..398 (132 x 132 tiles, gap 20, `rx="14"`, rings `stroke-width="7"`, glyphs scaled with the tiles); every non-background pixel stays inside the central 80 % circle (radius 204.8 px from (256, 256); the outer tile corner is ~195 px from the centre, the outer ring stroke edge ~198.5 px, about 6 px inside the safe radius).
  - `icon-192.png` (192 x 192), `icon-512.png` (512 x 512), `icon-maskable-512.png` (512 x 512) - the committed PNGs rasterised from the masters.
  - `LICENSE.md` - own work of this project (no third-party assets, no third-party licence), the masters it was derived from and the regeneration command.
- **Route (reproducible, no new dependency)**: the SVG masters are the editable source; `scripts/generate-app-icons.mjs` rasterises them with the Playwright Chromium already installed for the functional tests (`chromium.launch()` from `@playwright/test`, a context with `deviceScaleFactor: 1`, the page content a full-viewport wrapper - `margin: 0; padding: 0; overflow: hidden; background: transparent` and `svg { display: block; width: 100%; height: 100% }` - holding the master inline; `page.setViewportSize({ width: size, height: size })` for 192 and 512; `page.screenshot({ omitBackground: true })` for the rounded `any` master and `omitBackground: false` for the full-bleed maskable master; the files written to `View/AppIcons/`). The `viewBox` makes the 192 x 192 render a scaled-down copy of the 512 layout instead of a cropped detail. The PNGs are committed, so the build and `npm test` never rasterise and need no browser; running `node scripts/generate-app-icons.mjs` (after the README's one-time `npx playwright install chromium`) reproduces them. Same Chromium build -> same pixels; byte identity across Chromium versions is not promised (the tests check type, dimensions, palette and safe zone, not a hash).
- **Palette**: `#1a232d` (page, `--deck-bg`), `#26313d` (contour lines, `--page-contour`), `#0e141b` (tile, `--slot-bg`), `#4db8ff` (cyan accent, `--button-accent`), `#00e6b0` (nominal green, `--state-nominal-color`), `#fac848` (caution amber, `--state-caution-color`).
- **Copy and serving**: `CopyPlugin` copies `AppIcons/*.png` to `app-icons/[name][ext]` and `AppIcons/LICENSE.md` to `app-icons/LICENSE.md` (the `Icons/LICENSE.md` precedent); `FileWebAssets` already maps `.png` -> `image/png` and `.md` -> `text/markdown; charset=utf-8`. `README.md` `## Assets`: the app icons are own work of this project (`View/AppIcons/`, licence note shipped as `/app-icons/LICENSE.md`), with the masters and the generator. `.gitattributes`: `src/Application/Deck/View/AppIcons/*.svg -text` and `src/Application/Deck/View/AppIcons/*.png binary` (`LICENSE.md` stays a normal text file).

## Page head

- `index.html` head, after `<link rel="icon" href="data:,">`:

```html
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#1a232d">
```

- The absolute `/manifest.webmanifest` resolves to the site root from `/` and from `/index.html`. The body (`deck-page`, `deck-grid`, `deck-settings-button`) and the rest of the head are untouched; DeckLook's look and layout and the page behaviour stay unchanged.
- Head elements add no body text and no imagery: the Story 1 AC 4 body walk and `readPageStructure` (both body-only) stay green. Headless Chromium does not fetch the manifest on page load (probe below), so no existing request list grows.
- **Superseded assertion**: `story-1-acceptance.spec.ts` AC 1 asserted the absence of a manifest link and of a service-worker controller for "loads without installing an app". The story still holds (loading never requires installing), but the two negative assertions describe the pre-PWA page: the manifest-link assertion is removed in Task 02 (when the link lands) and the controller assertion in Task 03 (when the registration lands), each in the task that makes it fail; the load checks (`200`, html content type, deck visible, 21 slots since the 7 x 3 = 21 change request, Settings button) stay.
- **DeckLook note**: DeckLook's Story 1 architecture says "`index.html` stays unchanged"; it gets a one-line note that PwaInstall adds the manifest link and the theme-colour meta to the head while the body stays unchanged (the look and the measurements are not affected).

## Test strategy

- **New spec `pwa-manifest.spec.ts`** (own `pageErrors` fixture, `VIEWPORTS` loop for the page checks; helpers in `support/deckPage.ts` where shared):
  1. **AC 1 - manifest served with the right type and fields**: `page.request.get('/manifest.webmanifest')` answers 200, `content-type` exactly `application/manifest+json`; the body parses as JSON; `name` and `short_name` are `StarControl`; `start_url` and `scope` parsed against the manifest URL are same-origin and inside the site root (`/`), the start URL lies within the scope; `display === 'fullscreen'`; `orientation === 'landscape'`; `background_color === '#1a232d'` and `theme_color === '#1a232d'`; every icon entry carries `type: 'image/png'` and a `purpose` of `any` or `maskable`.
  2. **AC 2 - icons exist with the declared sizes**: for each manifest icon: its `src` resolves same-origin under `/app-icons/`; `page.request.get(src)` answers 200 with `content-type: image/png`; the bytes start with the PNG signature (`89 50 4E 47 0D 0A 1A 0A`) and the IHDR chunk gives width and height equal to the declared `sizes` (`WxH`); the set contains a 192x192 `any`, a 512x512 `any` and a 512x512 `maskable` icon.
  3. **AC 3 - head link and theme colour, deck unchanged** (both viewports, demo 8429): `document.head` has one `link[rel="manifest"]` with `href` `/manifest.webmanifest` and one `meta[name="theme-color"]` with `content` `#1a232d`; the page loads as before (deck-page visible, 21 slots, Settings button), `scrollWidth <= innerWidth` and `scrollHeight <= innerHeight`, the first `/state` snapshot arrives; the body text walk is empty and the only body imagery is the Settings SVG (the existing Story 1 AC 4 checks stay green unchanged).
  4. **AC 5 - own art in the deck look**: `GET /app-icons/LICENSE.md` answers 200 `text/markdown; charset=utf-8`; the icons are loaded into a canvas in the page: each `any` icon (192 and 512) has opaque pixels of the page colour `#1a232d`, the tile `#0e141b` and the three accent colours (`#4db8ff`, `#00e6b0`, `#fac848` within a small per-channel tolerance for anti-aliasing), and transparent corner pixels outside the rounded backdrop; the maskable 512 icon has no pixel with alpha < 255 and every pixel outside the central 80 % circle (radius 204.8 px from the centre) lies on the `#1a232d`..`#26313d` blend range (no tile or accent colour bleed outside the safe zone).
- **`pwa-acceptance.spec.ts`** (Task 04): the AC-named Story 1 tests at both viewports, re-asserting the manifest, icon, head and deck checks end to end.
- **Probes (Chromium 161, Playwright 1.66.1, 2026-12-30)**: a page with the manifest link and the registration guard makes only the `/` request on load (headless Chromium does not fetch the manifest); a route-fulfilled `http://starcontrol.test` page reports `isSecureContext === false` and `navigator.serviceWorker === undefined`; `FileWebAssets` has `.png` -> `image/png` and `.md` -> `text/markdown; charset=utf-8`; `.webmanifest` is not mapped yet (this story adds it).
- **Existing specs**: only the two Story 1 AC 1 assertion removals above. `deck-look-layout.spec.ts` / `deck-look-tile.spec.ts` `readPageStructure` and the Story 1 AC 4 walk are body-only; the same-origin request check in `deck-look-fonts.spec.ts` accepts the new `/manifest.webmanifest`, `/app-icons/*` and `/sw.js` requests (same origin).

## Out of scope and caveats

- **HTTPS was out of this story** (change request 2026-12-30: the sibling [Optional HTTPS serving](../HttpsServing/HttpsServing.architecture.md) story adds an optional HTTPS mode with a configured certificate and key; this story's manifest, head link and icons are unchanged by it; the server does not generate certificates or run a local CA): an automatic install prompt depends on the browser's secure-context rules. On the phone's normal `http://<pc-ip>:8429` the browser's own menu entry is the only install path and it is not guaranteed; over the optional HTTPS address the page is a secure context. A real install and the fullscreen-landscape launch are a manual phone check (headless Chromium has no install UI).
- No offline caching/app-shell/offline page, no push/background sync/periodic sync/share target, no in-app install button or custom install flow, no iOS meta tags or splash screens, no update UI (feature Out of Scope).
- The icons are rasterised on the dev machine's Playwright Chromium; the committed PNGs are the artifact, the script reproduces them (pixel output may differ across Chromium builds).
- The `any` icons keep transparent corners outside the rounded backdrop (standard for `purpose: any`); the maskable icon is full-bleed.

## Decisions and rejected alternatives

- **Static site files through the existing asset pipeline, no server code** (Gemini confirmed): the router already serves any asset below `dist/site` with the MIME map; a generated manifest or a dedicated endpoint would add server and HTTP code for a constant JSON. Rejected: a Node module or handler generating the manifest (duplication, more code for constants).
- **`.webmanifest` with `application/manifest+json`** (Gemini catch: verify the exact MIME map): the AC names "its manifest media type"; `.json` would answer `application/json`. The mapping value is exactly `application/manifest+json` (no charset suffix) and the spec asserts that exact string. Rejected: `manifest.json` served as `application/json`.
- **Own icon: SVG masters + Playwright-Chromium rasterisation into committed PNGs** (Gemini concept and catches): one vector source in the deck look, two masters (any/maskable), committed PNGs so build and tests need no browser rasteriser, the script uses the already-installed dev Chromium (no new dependency, no converter). The rasteriser wrapper pins `margin: 0; padding: 0; overflow: hidden; background: transparent`, `svg { display: block; width: 100%; height: 100% }`, `deviceScaleFactor: 1` and `viewBox="0 0 512 512"` so the 192 render scales rather than crops. Rejected: hand-drawn PNGs with no source (not reproducible), a pure-Node PNG encoder with anti-aliased drawing code, a build-time rasterisation step (browser at build time), reusing CIG icons (nothing fits an app tile; third-party licence).
- **Maskable icon as a second full-bleed master inside the 80 % safe circle** (Gemini concept): launchers crop maskable icons to circles/squircles; a separate master keeps the motif inside the safe radius (outer stroke edge ~198.5 px < 204.8 px) and gives an opaque full-bleed background. Rejected: one master with `purpose: "any maskable"` (the rounded corners would be cropped and the transparent corners show), clipping the rounded master.
- **Head link `/manifest.webmanifest` + `meta name="theme-color" #1a232d`**: the manifest link is the installability hook; the theme colour is the deck page colour so browser chrome matches the page. Rejected: relative `manifest.webmanifest` (differs between `/` and `/index.html`), replacing the `data:,` favicon link with an app icon (the data favicon avoids favicon requests; not in the AC), setting the theme colour from script (a static meta suffices).
- **Superseded Story 1 AC 1 assertions split across Tasks 02/03** (Gemini catch): the manifest-link assertion goes when the link lands (Task 02), the controller assertion when the registration lands (Task 03), so each task leaves the suite green on its own commit.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) on 2026-12-30 (icon concept and design release): answered "Yes — build it this way" for the design and delivered the 2 x 2 icon concept above. Catches taken in: `.png` already mapped (`image/png`), `LICENSE.md` copied to `app-icons/LICENSE.md`, manifest and `sw.js` at the `dist/site` root; the Story 1 AC 1 removals split across Tasks 02/03; the rasteriser wrapper (`margin: 0; padding: 0; overflow: hidden; background: transparent`, `svg { display: block; width: 100%; height: 100% }`, `deviceScaleFactor: 1`, `viewBox="0 0 512 512"`); the maskable stroke clearance (~198.5 px < 204.8 px); `.gitattributes` with `*.svg -text` and `*.png binary`; exact content-type strings in the tests (`application/manifest+json`, `image/png`, `text/markdown; charset=utf-8`); the maskable outside-circle pixel test over the `#1a232d`..`#26313d` blend range; the insecure-origin route helper serving every asset type `deck.js` fetches.

## Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, telemetry, server-logic, config or plugin-contract change. Files: `index.html`, `manifest.webmanifest`, `AppIcons/` (two SVG masters, three PNGs, `LICENSE.md`), `scripts/generate-app-icons.mjs`, `webpack.config.js`, `FileWebAssets.ts`/`.test.ts`, `.gitattributes`, `README.md`, `story-1-acceptance.spec.ts` (one assertion removed in Task 02), `support/deckPage.ts` helpers, `pwa-manifest.spec.ts`, `pwa-acceptance.spec.ts`.
- Caveat: the install prompt and the installed fullscreen-landscape launch cannot be automated or guaranteed on plain HTTP; they stay a manual phone check (the manifest fields, the head link and the icons are the testable contract).
- Caveat: the PNGs are generated with the dev Chromium; regeneration is reproducible in pixels and layout, not byte-identical across browser builds.
- Risk: an accidental request on load (e.g. a browser fetching the manifest) would land in post-open request records of existing tests (`deck-placeholder.spec.ts`, `story-1-acceptance.spec.ts` AC 5) - headless Chromium does not fetch it (probed); the full suite is run after Task 02.
