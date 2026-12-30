# Task 01 — Saira Condensed assets, licence and font loading

## Dependencies

none (MobileDeck Task 56 is complete)

## Size

S

## Progress

- [ ] Not started

## Goal

Bring Saira Condensed (Light 300 and Bold 700) into the repository byte-identical with its `OFL.txt` licence, serve it from the site bundle with the right content types, switch the deck's typeface to it, and give every functional spec a deterministic font wait and a harness font route.

## Files to create / change

- `src/Application/Deck/View/Fonts/SairaCondensed-Light.ttf`, `SairaCondensed-Bold.ttf`, `OFL.txt` (new)
- `.gitattributes`
- `webpack.config.js`
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts` and `FileWebAssets.test.ts`
- `src/Application/Deck/View/deck.css` (`@font-face` and the body family only)
- `test/functional/support/deckPage.ts` (`awaitFontsReady`)
- `test/functional/support/deckViewPage.ts` (harness font route, `servedFonts`, font wait)
- `README.md` (`## Assets`)
- `test/functional/deck-look-fonts.spec.ts` (new)

## Implementation instructions

### Font assets (`View/Fonts/`)

- Fetch the three upstream files from `google/fonts` commit `c8e951a191efc1ccf692e3abf74de1bc8a187132`, path `ofl/sairacondensed/` (raw URL `https://raw.githubusercontent.com/google/fonts/c8e951a191efc1ccf692e3abf74de1bc8a187132/ofl/sairacondensed/<name>`), byte-identical (no re-encoding, no resave):

| file | weight | bytes | git blob SHA |
| --- | --- | --- | --- |
| `SairaCondensed-Light.ttf` | 300 | 95044 | `dccc71121cc2415033017c4b6df5934d0b10fcba` |
| `SairaCondensed-Bold.ttf` | 700 | 96428 | `af3f6e4d144731a94fa0a34d4ed2e3a52d2e9b75` |
| `OFL.txt` | - | 4403 | `c8129c7dd7ee999c6c30a1e2688c1b316e771444` |

- `OFL.txt` is the upstream SIL Open Font License 1.1 text ("Copyright 2016 The Saira Project Authors (omnibus.type@gmail.com), with reserved font name Saira"); keep it unmodified.
- `.gitattributes`: add `src/Application/Deck/View/Fonts/* -text` so the working tree bytes match the upstream blobs (check with `git hash-object --no-filters`; with the `-text` rule `git hash-object` returns the same blobs).

### Bundling and serving

- `webpack.config.js` site `CopyPlugin` adds `{ context: path.resolve(viewDirectory, 'Fonts'), from: '*.ttf', to: 'fonts/[name][ext]' }` and `{ from: path.resolve(viewDirectory, 'Fonts/OFL.txt'), to: 'fonts/OFL.txt' }` (use `context` + `from` globs - the Windows backslash glob trap of Task 29).
- `FileWebAssets.ts` `CONTENT_TYPES`: add `['.ttf', 'font/ttf']` and `['.txt', 'text/plain; charset=utf-8']`; `FileWebAssets.test.ts`: add the two mapping rows (`font.ttf`, `licence.txt` files and expected types).
- `deck.css` at the top: two `@font-face` rules for `font-family: "Saira Condensed"`, `font-style: normal`, `font-weight: 300` / `700`, `font-display: swap`, `src: url("/fonts/SairaCondensed-Light.ttf") format("truetype")` / `.../SairaCondensed-Bold.ttf`; and `html, body { font-family: "Saira Condensed", "Arial Narrow", sans-serif; }`. No other CSS change in this task (sizes, weights per element, colours and geometry stay as they are; `button { font: inherit }` on the face/button rules and the dialog inherit the family).
- `README.md` `## Assets`: add a paragraph - the deck typeface is Saira Condensed (Light 300 and Bold 700) from `google/fonts` (`ofl/sairacondensed`, commit `c8e951a1...`), used under the SIL Open Font License 1.1; the licence text ships with the site as `/fonts/OFL.txt`.

### Support helpers

- `support/deckPage.ts`: export `awaitFontsReady(page: Page): Promise<void>`: `page.evaluate(async () => { await Promise.all([document.fonts.load('300 16px "Saira Condensed"'), document.fonts.load('700 16px "Saira Condensed"')]); await document.fonts.ready; })`. Call it in `openDeckAt` after the page/grid visibility checks, before returning (so every real-page spec measures with the loaded font; `openDeck` goes through `openDeckAt`).
- `support/deckViewPage.ts`: before `page.goto` in `openDeckViewHarness`, register `page.route('**/fonts/*', ...)` fulfilling from `dist/site/fonts/<name>`; take the name from `new URL(request.url()).pathname` and accept only a bare file name matching `/^[A-Za-z0-9_.-]+\.(ttf|txt)$/` (no path separators; anything else answers 404 with an empty body), so resolution stays strictly inside `dist/site/fonts/`; push the served name into a per-call `servedFonts: string[]` exposed on `DeckViewHarnessSession`. Register the font route next to the icon route (before `goto`, so no request leaves the routed harness page); after `goto` has completed (so `deck.css` and its `@font-face` rules are loaded) call `awaitFontsReady(page)`.

### `deck-look-fonts.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop.

1. **Loaded faces on the real page (8429, `openDeck`)**: `Array.from(document.fonts)` contains `Saira Condensed` entries with weights `'300'` and `'700'`, both `status === 'loaded'`; `getComputedStyle(document.body).fontFamily` starts with `"Saira Condensed"`; a canvas probe with `300 64px "Saira Condensed"` and `700 64px "Saira Condensed"` measures a different width than the same text in `sans-serif` (proves the file really loaded, not the fallback).
2. **Served from the site origin**: record all `page.on('request')` URLs - every request has the page's origin (no external font/asset request); the run includes `GET /fonts/SairaCondensed-Light.ttf` and `GET /fonts/SairaCondensed-Bold.ttf` answered `200` with `content-type: font/ttf`; `page.request.get('/fonts/OFL.txt')` answers `200`, `text/plain; charset=utf-8` and contains `SIL Open Font License`.
3. **Harness**: `openDeckViewHarness` -> `expect.poll(() => harness.servedFonts)` contains both TTF names; after the wait both faces are `loaded`.

## Constraints

- No geometry, colour, size-token or weight-role change in this task (Tasks 02 and 04/05); no new dependency, no converter; no comment.
- The TTFs and `OFL.txt` stay byte-identical; do not edit `index.html`.

## Verification

- `npm run typecheck`; `npm test` (FileWebAssets 2 new rows); `npm run build` (`dist/site/fonts/` holds the three files with the byte sizes above; `dist/site/deck.css` carries the two `@font-face` rules); `npm run build:harness`; `npm run test:functional` all green (the typeface switch changes text metrics - the fit specs should still pass because Saira Condensed is narrower than the fallback; if one fails, record the measurement in the task notes instead of relaxing the assertion).
- `git check-attr text src/Application/Deck/View/Fonts/SairaCondensed-Light.ttf` -> `unset`; `git hash-object --no-filters` equals the blob SHAs above.
- Probes: `fetch('/fonts/SairaCondensed-Light.ttf')` 200 `font/ttf`; a page with the built site has `document.fonts.size >= 2`.
- Mutation checks: removing the 300 `@font-face` fails the loaded-faces test (weight 300 missing / probe); removing the harness font route fails the `servedFonts` poll.
