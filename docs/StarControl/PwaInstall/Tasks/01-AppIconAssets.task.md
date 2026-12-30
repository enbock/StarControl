# Task 01 - App icon assets

## Dependencies

none (the DeckLook Task 07 change in the working tree touches `deck.css` and the look specs only; this task adds new files plus the copy rule and the assets note)

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Draw the own app icon from the Gemini concept as two SVG masters (the `any` and the `maskable` variant), rasterise them reproducibly to the three committed PNGs (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), record the provenance in `AppIcons/LICENSE.md` and ship the icons with the site under `/app-icons/`. No page, manifest or worker change in this task.

## Files to create / change

- `src/Application/Deck/View/AppIcons/icon.svg` (new master), `icon-maskable.svg` (new master)
- `src/Application/Deck/View/AppIcons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (new, committed)
- `src/Application/Deck/View/AppIcons/LICENSE.md` (new)
- `scripts/generate-app-icons.mjs` (new)
- `webpack.config.js` (CopyPlugin: `AppIcons/*.png` and `AppIcons/LICENSE.md`)
- `.gitattributes` (`AppIcons/*.svg -text`, `AppIcons/*.png binary`)
- `README.md` (`## Assets`: app icons paragraph)

## Implementation instructions

### SVG masters (`View/AppIcons/`)

Both masters use `viewBox="0 0 512 512"` (so the 192 px raster scales the whole layout instead of cropping), contain only plain SVG shapes and paths (no text, no `<image>`, no external references) and use the deck palette: `#1a232d` page, `#26313d` contour lines, `#0e141b` tile, `#4db8ff` cyan, `#00e6b0` green, `#fac848` amber.

- `icon.svg` (the `any` master, 512 x 512, transparent canvas outside the rounded backdrop):
  - rounded-square `#1a232d` backdrop, `rx="96"`, covering the full 512 x 512;
  - 3-4 subtle sweeping `#26313d` contour `<path>` strokes (`stroke-width="6"`, `fill="none"`, clipped to the backdrop with a `<clipPath>`);
  - a centred 2 x 2 cluster of square `#0e141b` tiles spanning 336 x 336 px: 156 x 156 px each, 24 px gap, `rx="16"`, at x/y 88..244 and 268..424;
  - each tile carries an inset accent ring (`stroke-width="8"`, state colour) and one plain geometric glyph in the accent colour, bold enough to survive the 192 px raster:
    - top-left, ring `#4db8ff`: a 270-degree open fuel-gauge arc (partial cyan arc over a `#26313d` track);
    - top-right, ring `#00e6b0`: an upward flight chevron;
    - bottom-left, ring `#fac848`: a downward chevron;
    - bottom-right, ring `#4db8ff`: a minimal circle-and-ticks reticle (circle plus four short ticks).
- `icon-maskable.svg` (the maskable master, 512 x 512, full bleed):
  - `#1a232d` background rectangle with `rx="0"` covering all four edges (no transparency), contour paths bleeding to the edges;
  - the 2 x 2 cluster scaled down: 132 x 132 px tiles, 20 px gap, `rx="14"`, rings `stroke-width="7"`, at x/y 114..398, glyphs scaled with the tiles;
  - every non-background pixel inside the central 80 % circle (radius 204.8 px from (256, 256)): the outer tile corner is ~195 px from the centre and an outer ring stroke edge (stroke-width 7 centred on the tile border) reaches ~198.5 px; either keep the stroke centred (still ~6 px inside) or inset the tile rect by 3.5 px so the stroke edge stays at ~195 px. Nothing outside the safe circle may use a tile or accent colour.

### Generator (`scripts/generate-app-icons.mjs`)

- Plain Node ESM script, no new dependency: `import { chromium } from '@playwright/test'` (resolved from the repo's devDependencies when run from the repo root), read the two SVG masters from `src/Application/Deck/View/AppIcons/`, rasterise and write the three PNGs to the same folder.
- Rasterisation: launch Chromium (`chromium.launch()`), create a context with `deviceScaleFactor: 1` and the page content a full-viewport wrapper carrying the master SVG inline: wrapper CSS `margin: 0; padding: 0; overflow: hidden; background: transparent;` and `svg { display: block; width: 100%; height: 100%; }`; `page.setViewportSize({ width: size, height: size })`; for `icon.svg` at 192 -> `icon-192.png` and at 512 -> `icon-512.png` with `page.screenshot({ omitBackground: true })` (transparent corners stay transparent); for `icon-maskable.svg` at 512 -> `icon-maskable-512.png` with `omitBackground: false`. Write the screenshot buffers to the PNG paths; close the browser; exit non-zero on failure.
- Output file names are fixed (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`); the script is idempotent (re-running overwrites them).

### Licence note and copy rules

- `AppIcons/LICENSE.md`: own work of this project, no third-party assets and no third-party licence; names the two SVG masters, the three PNGs, the palette, and the regeneration command (`node scripts/generate-app-icons.mjs` after the README's one-time `npx playwright install chromium`).
- `webpack.config.js` site `CopyPlugin` adds `{ context: path.resolve(viewDirectory, 'AppIcons'), from: '*.png', to: 'app-icons/[name][ext]' }` and `{ from: path.resolve(viewDirectory, 'AppIcons/LICENSE.md'), to: 'app-icons/LICENSE.md' }` (the `Icons/LICENSE.md` precedent; `FileWebAssets` already serves `.png` as `image/png` and `.md` as `text/markdown; charset=utf-8`).
- `.gitattributes`: add `src/Application/Deck/View/AppIcons/*.svg -text` and `src/Application/Deck/View/AppIcons/*.png binary` (`LICENSE.md` stays a normal text file).
- `README.md` `## Assets`: a paragraph - the app icons under `src/Application/Deck/View/AppIcons/` are own work of this project (no third-party assets); the SVG masters and `scripts/generate-app-icons.mjs` regenerate the PNGs; the note is shipped as `/app-icons/LICENSE.md`.

## Constraints

- No page, manifest, service-worker or CSS change in this task (Tasks 02-04); no new dependency; the PNGs are committed (no rasterisation at build or test time).
- No comment in the SVG masters or the script; names carry intent.

## Verification

- Run `node scripts/generate-app-icons.mjs` from the repo root; the three PNGs are written; re-running reproduces the same pixels (same Chromium build).
- PNG inspection: each file starts with the PNG signature and its IHDR gives 192 x 192, 512 x 512, 512 x 512; `icon-192.png` and `icon-512.png` have transparent corner pixels, `icon-maskable-512.png` has no pixel with alpha < 255; the `any` icons contain `#1a232d`, `#0e141b` and the three accent colours; no tile or accent pixel of the maskable icon lies outside the central 80 % circle (a canvas probe in Chromium or an image check in the notes).
- `npm run build`: `dist/site/app-icons/` holds the three PNGs and `LICENSE.md`.
- `npm run typecheck`, `npm test`, `npm run build:harness`, `npm run test:functional` unchanged (no test touched in this task; 413 passed / 0 skipped at the current HEAD).
- Probe on a running server (e.g. 8429): `GET /app-icons/icon-192.png` 200 `image/png`, `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8`.

## Implementation Notes

Implemented 2026-12-30 on top of `95a3029` (docs-only PwaInstall commit), not committed. No design change and no escalation needed; the files follow the Task instructions and the Gemini icon concept.

### Files

- `src/Application/Deck/View/AppIcons/icon.svg` (2311 B): the `any` master, `viewBox="0 0 512 512"`; rounded `#1a232d` backdrop `rx="96"` on a transparent canvas; `<clipPath id="backdrop-clip">` with the same rounded rect; four `#26313d` contour `<path>` strokes (`stroke-width="6"`, `fill="none"`, running from x -40 to 552 so they are clipped only by the backdrop); the four `#0e141b` tiles at (88, 88), (268, 88), (88, 268), (268, 268), 156 x 156, `rx="16"`; four inset rings 14 px inside the tile edge (128 x 128, `rx="12"`, `stroke-width="8"`): `#4db8ff`, `#00e6b0`, `#fac848`, `#4db8ff`; glyphs: top-left a 270-degree fuel arc (radius 44, `stroke-width="16"`, `stroke-linecap="round"`, `#26313d` track from 135 deg to 45 deg, `#4db8ff` partial arc over 180 deg from the bottom-left to the top-right); top-right the `#00e6b0` upward chevron `M 316 186 L 346 152 L 376 186` (`stroke-width="18"`); bottom-left the `#fac848` downward chevron `M 136 326 L 166 360 L 196 326`; bottom-right the `#4db8ff` reticle (circle r 24 `stroke-width="12"` plus four radial ticks from r 30 to r 46, `stroke-width="12"`, round caps). No text, no `<image>`, no external reference, no comment.
- `src/Application/Deck/View/AppIcons/icon-maskable.svg` (2246 B): full-bleed `#1a232d` rect (`rx="0"`, 512 x 512), the same four contour paths unclipped so they bleed to the edges, the 2 x 2 cluster scaled by 132/156: tiles 132 x 132, `rx="14"`, at (114, 114), (266, 114), (114, 266), (266, 266); rings 12 px inside the tile edge (108 x 108, `rx="10"`, `stroke-width="7"`); glyphs scaled with the tiles (fuel arc radius 37.2, `stroke-width="13.5"`; chevrons `stroke-width="15.2"` with the scaled points; reticle circle r 20.31, ticks r 25.38..38.92, `stroke-width="10.15"`). All non-background pixels lie inside 195.9 px of the centre, inside the 204.8 px safe circle.
- `src/Application/Deck/View/AppIcons/icon-192.png` (10457 B, SHA-256 `5BAF12DD488C367E24A650ED85CC992E1C302B74B9668AD33C8768C4F2B8FCED`), `icon-512.png` (27936 B, `BE890D2F93E667DEA0B6CF29C72CE31EC451ECC912BF95E87CBA6657FAEA5D67`), `icon-maskable-512.png` (21341 B, `BB4523EA6FD231C1C350FE001244081A9EE5236FBFEBFD3C059CE6CFF003287B`): rasterised by the generator and committed.
- `src/Application/Deck/View/AppIcons/LICENSE.md` (1033 B): own work of this project, no third-party assets and no third-party licence; names the two SVG masters, the three PNGs, the palette and the regeneration command (`node scripts/generate-app-icons.mjs` after the one-time `npx playwright install chromium`).
- `scripts/generate-app-icons.mjs`: plain Node ESM, `import { chromium } from '@playwright/test'`; one browser, one context with `deviceScaleFactor: 1`, three jobs (`icon.svg` at 192 and 512 with `omitBackground: true`, `icon-maskable.svg` at 512 with `omitBackground: false`); each page sets the viewport to the target size, inlines the master into a fixed full-viewport `#icon-frame` wrapper (`html, body { margin: 0; padding: 0; }`, `#icon-frame { position: fixed; inset: 0; margin: 0; padding: 0; overflow: hidden; background: transparent; }`, `#icon-frame svg { display: block; width: 100%; height: 100%; }`), screenshots and writes the PNG next to the masters; failures print the message to stderr and set a non-zero exit code; no comment.
- `webpack.config.js`: site `CopyPlugin` patterns `{ context: path.resolve(viewDirectory, 'AppIcons'), from: '*.png', to: 'app-icons/[name][ext]' }` and `{ from: path.resolve(viewDirectory, 'AppIcons/LICENSE.md'), to: 'app-icons/LICENSE.md' }` added after the Assets pattern.
- `.gitattributes`: `src/Application/Deck/View/AppIcons/*.svg -text` and `src/Application/Deck/View/AppIcons/*.png binary` (`git check-attr` confirms: `icon.svg`/`icon-maskable.svg` `text: unset`, the PNGs `text: unset` + `binary: set`, `LICENSE.md` unspecified).
- `README.md` `## Assets`: paragraph naming `src/Application/Deck/View/AppIcons/` as own work (no third-party assets), the SVG masters, `scripts/generate-app-icons.mjs` and the shipped `/app-icons/LICENSE.md`.

### Verification

- `node scripts/generate-app-icons.mjs` exit 0; the three PNGs are written; a second run reproduces byte-identical files (SHA-256 equal before and after).
- PNG inspection (throwaway Playwright canvas probe, deleted afterwards; Chromium 161 / Playwright 1.66.1):
  - signature `89504e470d0a1a0a` on all three; IHDR: `icon-192.png` 192 x 192, `icon-512.png` 512 x 512, `icon-maskable-512.png` 512 x 512 (8-bit; the two `any` files RGBA colour type 6, the maskable file RGB colour type 2 because it is fully opaque);
  - `icon-192.png`: all four corner pixels RGBA (0, 0, 0, 0), 1018 fully transparent and 249 semi-transparent edge pixels; opaque pixels of `#1a232d` (20357), `#26313d` (709), `#0e141b` (8648), `#4db8ff` (1308), `#00e6b0` (581), `#fac848` (581);
  - `icon-512.png`: all four corners (0, 0, 0, 0), 7596 transparent and 718 semi-transparent pixels; `#1a232d` (148641), `#26313d` (7308), `#0e141b` (69352), `#4db8ff` (12532), `#00e6b0` (5568), `#fac848` (5570);
  - `icon-maskable-512.png`: 262144 opaque pixels, 0 transparent, 0 semi-transparent, minimum alpha 255, corners `#1a232d`; palette counts `#1a232d` (183304), `#26313d` (7741), `#0e141b` (47725), `#4db8ff` (8357), `#00e6b0` (3700), `#fac848` (3702);
  - maskable safe circle: 0 non-opaque pixels and 0 pixels outside radius 204.8 px from (256, 256) that are not on the `#1a232d`..`#26313d` (per-channel between the two colours, +/- 1) blend range; the furthest non-background pixel (tile corner with anti-aliasing) sits at 195.88 px from the centre, 8.9 px inside the safe radius.
- `npm run typecheck` (Core import gate + five tsconfigs) exit 0; `npm test` 438/438 (0 fail, 0 skipped); `npm run build` exit 0 with `dist/site/app-icons/` holding the three PNGs (byte-identical to the sources) and `LICENSE.md`; `deck.js` 30453 B and `deck.css` 18758 B unchanged; `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 32849 B unchanged); `npm run test:functional` 413 passed / 0 skipped (1.9 min, 31 files).
- Server probe (demo server on 127.0.0.1:8451, built site): `GET /app-icons/icon-192.png` 200 `image/png` 10457 B, `icon-512.png` 200 `image/png` 27936 B, `icon-maskable-512.png` 200 `image/png` 21341 B, `GET /app-icons/LICENSE.md` 200 `text/markdown; charset=utf-8` 1033 B; no `starcontrol-layout.json` written in the repo root.

### Deviations

None. The SVG masters are not copied to `dist/site` (only `*.png` and `LICENSE.md`, as instructed); ring and glyph geometry are centred on the tile centres with the ring inset 14 px (11.85 px scaled to the 12 px maskable inset), which keeps every non-background pixel well inside the maskable safe circle.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: uncommitted change set on `95a3029` — new `src/Application/Deck/View/AppIcons/` (`icon.svg`, `icon-maskable.svg`, three PNGs, `LICENSE.md`), new `scripts/generate-app-icons.mjs`; modified `webpack.config.js`, `.gitattributes`, `README.md`; documentation updates in `PwaInstall.feature.md` (Task 01 checkbox), `.agent/MEMORY.md` (developer notes) and the `## Progress` / `## Implementation Notes` sections of this Task document.
- Verification:
  - `node scripts/generate-app-icons.mjs` from the repo root: exit 0, three PNGs rewritten, SHA-256 identical before and after (`icon-192.png` `5BAF12DD…8FCED`, `icon-512.png` `BE890D2F…A5D67`, `icon-maskable-512.png` `BB4523EA…3287B`), sizes 10457 / 27936 / 21341 B unchanged.
  - Independent PNG decode (own Node decoder, no repo dependency): signatures `89504e470d0a1a0a`; IHDR `192x192` RGBA (colour type 6), `512x512` RGBA (6), `512x512` RGB (2); corners of both `any` PNGs are `(0,0,0,0)`; transparent/semi counts `1018/249` (192) and `7596/718` (512); maskable has `262144` opaque pixels, `0` transparent, `0` semi (smallest alpha 255); exact opaque palette counts for all six colours match the Implementation Notes in every file.
  - Maskable safe circle (own pixel scan of `icon-maskable-512.png`): `0` pixels outside radius `204.8` px from `(256, 256)` fall outside the `#1a232d`..`#26313d` per-channel box (`±1`); the furthest non-background pixel is `195.17` px from the centre by pixel-centre distance (developer's `195.88` px is the pixel corner), `~8.9` px inside the safe radius; all four corners are `#1a232d`.
  - SVG masters: `viewBox="0 0 512 512"`, no `<text>`, `<image>`, `href`/`xlink` or external reference, no comment; `icon.svg` backdrop `rx=96` + `clipPath` + four `#26313d` `stroke-width="6"` contours + 156 px tiles at 88/268 with 24 px gap `rx=16` + inset rings `stroke-width="8"` + the four glyphs; `icon-maskable.svg` full-bleed `rx=0` rect, unclipped contours, 132 px tiles at 114/266 with 20 px gap `rx=14`, rings `stroke-width="7"`, glyph coordinates and stroke widths scaled by 132/156 (arc 37.2 / 13.5, chevrons `stroke-width="15.2"` with scaled points, reticle r 20.31, ticks 25.38..38.92, `stroke-width="10.15"`). Rendered previews of both masters confirm the Gemini concept (rounded dark backdrop with subtle contours, 2 x 2 tile deck, 270° gauge track with partial cyan arc, up/down chevrons, reticle; maskable full-bleed with the cluster inside the safe circle).
  - `git check-attr`: `AppIcons/icon.svg` and `icon-maskable.svg` `text: unset`; `AppIcons/*.png` `binary: set`, `text: unset`, `diff: unset`, `merge: unset`; `LICENSE.md` unspecified. All new text files are LF-only, no BOM, and `git hash-object` equals `git hash-object --no-filters`.
  - `npm run typecheck` (Core import gate + five tsconfigs): exit 0. `npm test`: 438/438 pass, 0 fail, 0 skipped. `npm run build`: exit 0, `dist/site/app-icons/` holds the three PNGs byte-identical to the sources and `LICENSE.md` byte-identical; `dist/site/deck.js` 30453 B and `dist/site/deck.css` 18758 B unchanged. `npm run build:harness`: exit 0, `build/harness/deck-view-harness.js` 32849 B unchanged. `npm run test:functional`: 413 passed, 0 skipped (1.9 min).
  - Server probe (built site, demo server `127.0.0.1:8461`, temp layout file): `GET /app-icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` -> `200 image/png` with 10457 / 27936 / 21341 B; `GET /app-icons/LICENSE.md` -> `200 text/markdown; charset=utf-8` 1033 B; `GET /app-icons/icon.svg` -> `404` (masters not copied, as instructed). No repo-root layout file written by the probe.
  - Cleanup: the preview rasteriser and PNG inspection scripts ran outside the repo; temp directory removed; working tree after review equals the developer's change set.

### Architecture
- Compliant. The change is static assets, a standalone dev script and copy/config/documentation entries; no Core, Infrastructure, server, UseCase, Service or Task-class code is touched, so the dependency rule, `Core` interface ownership, composition-root wiring, `Application/Core/Infrastructure` layering and UseCase `Request`/`Response` contract are unaffected. Asset placement follows the existing `View/Icons`, `View/Assets`, `View/Fonts` convention; the generator lives in `scripts/` beside the existing `CheckCoreImports.mjs` ESM script precedent and is not a build or test dependency (PNGs are committed). No page, manifest, service-worker or CSS change.
- Clean code: no comments in the SVGs or the generator; names carry intent (`iconsDirectory`, `rasterJobs`, `frameDocument`, `rasterise`, `main`); functions are small and single-purpose; the generator keeps one level of abstraction per function, uses exception-based error handling (`try/finally` for page, context and browser disposal; top-level catch writes to stderr and sets `process.exitCode = 1`), closes the browser on success and failure, and keeps the file names and viewport sizes as named data rather than scattered literals. No dead code or duplication.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| — | — | — | — | No findings in any dimension. | None. |

### Risks
- The committed PNGs' invariants (dimensions, palette, transparent corners, maskable safe circle) are verified only by manual probes in this task; there is no automated regression test yet. Likelihood low (the PNGs are static and rarely touched), impact medium (a future replacement could violate the maskable safe circle silently). Mitigation is already planned: the `pwa-manifest.spec.ts` (Task 02) and `pwa-acceptance.spec.ts` (Task 04) checks in the story architecture's test strategy.
- Regeneration is byte-identical on this machine's Chromium 161 (Playwright 1.66.1) but pixel identity across Chromium builds is not promised (already recorded in the architecture and memory); a re-generation on another Chromium build would produce a new binary diff. Likelihood low, impact low (tests check type, dimensions, palette and safe zone, not a hash).
- Physical-phone check of the installed icon and its launcher mask stays manual (already recorded as a PwaInstall follow-up).

### Recommended actions
- None needed before commit. Follow-ups already tracked: keep the icon checks (palette, transparent corners, maskable safe-circle blend range) in Task 02's `pwa-manifest.spec.ts` and Task 04's acceptance spec, and do the physical-phone icon/mask check with the install verification.

### Open questions
- None.
