# Task 01 - App icon assets

## Dependencies

none (the DeckLook Task 07 change in the working tree touches `deck.css` and the look specs only; this task adds new files plus the copy rule and the assets note)

## Size

S

## Progress

- [ ] Not started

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
