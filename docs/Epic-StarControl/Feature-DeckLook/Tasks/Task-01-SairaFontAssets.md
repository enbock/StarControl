# Task 01 — Saira Condensed assets, licence and font loading

## Dependencies

none (MobileDeck Task 56 is complete)

## Size

S

## Progress

- [x] Done (2026-12-30)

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
- `deck.css` at the top: two `@font-face` rules for `font-family: "Saira Condensed"`, `font-style: normal`, `font-weight: 300` / `700`, `font-display: swap`, `src: url("/fonts/SairaCondensed-Light.ttf") format("truetype")` / `.../SairaCondensed-Bold.ttf`, and the same three metric descriptors in both rules: `ascent-override: 82%; descent-override: 18%; line-gap-override: 0%;`; and `html, body { font-family: "Saira Condensed", "Arial Narrow", sans-serif; }`. No other CSS change in this task (sizes, weights per element, line-heights, colours and geometry stay as they are; `button { font: inherit }` on the face/button rules and the dialog inherit the family).
- **Why the metric overrides (design amendment 2026-12-30, Gemini)**: Saira Condensed's own font box (fontBoundingBoxAscent + Descent) is 1.5625 em (measured Chromium 161: 32 px -> 36 + 14 = 50 px; the old serif fallback was 1.125 em). A single-line block whose line-height is below the font box reports a scrollHeight of `(lineHeight + fontBox) / 2`, so the existing compact rules overflow their own boxes (`button-face-value` at `line-height: 1.15`: 43 > 37 at 32 px; `fuel-value` and `fuel-end` at `line-height: 1`: 32 > 26 and 18 > 14 at 25.6 / 14.4 px; the fuel tile content overflows 337 > 334 at 2700 x 1224 and 116 > 114 at 1080 x 490 because `fuel-end` sits on the dial's bottom edge). The override normalises the font content area to 1.0 em, so every current and planned line-height (1 on `fuel-value`, `fuel-end`, `edit-mode-indicator` and the Task 04 band word; 1.1 on caption/value/secondary in Task 02 and the Task 05 distance line; 1.2 on the Task 05 QDRIVE state words and the Task 02 picker chrome; today's 1.15 value) contains the glyph box without touching a single line-height or fit assertion. Both `@font-face` blocks carry the identical descriptors so mixed-weight lines share one baseline geometry; the baseline stays optically centred (the cap/digit midline, `ascent - capHeight / 2` with cap height ~0.69 em, sits ~0.03 em from the box centre). The TTF files stay byte-identical - the descriptors are CSS only. Probe (Chromium 161, real TTFs, built `deck.css`): 82/18 holds `scrollHeight <= clientHeight` at line-heights 1, 1.1 and 1.15 across 8 to 48 px in 0.25 px steps at both weights, with the Task 02 sizes/line-heights at the Task 03 tile size, and at the old geometry; an 88/20 split (1.08 em box) still fails `fuel-end` at `line-height: 1` (15 vs 14 at 14.4 px), so a 1.0 em box is what line-height 1 needs. Mixed-case chrome (picker heading, options, error) gets its own `line-height: 1.2` in Task 02.
- `README.md` `## Assets`: add a paragraph - the deck typeface is Saira Condensed (Light 300 and Bold 700) from `google/fonts` (`ofl/sairacondensed`, commit `c8e951a1...`), used under the SIL Open Font License 1.1; the licence text ships with the site as `/fonts/OFL.txt`.

### Support helpers

- `support/deckPage.ts`: export `awaitFontsReady(page: Page): Promise<void>`: `page.evaluate(async () => { await Promise.all([document.fonts.load('300 16px "Saira Condensed"'), document.fonts.load('700 16px "Saira Condensed"')]); await document.fonts.ready; })`. Call it in `openDeckAt` after the page/grid visibility checks, before returning (so every real-page spec measures with the loaded font; `openDeck` goes through `openDeckAt`).
- `support/deckViewPage.ts`: before `page.goto` in `openDeckViewHarness`, register `page.route('**/fonts/*', ...)` fulfilling from `dist/site/fonts/<name>`; take the name from `new URL(request.url()).pathname` and accept only a bare file name matching `/^[A-Za-z0-9_.-]+\.(ttf|txt)$/` (no path separators; anything else answers 404 with an empty body), so resolution stays strictly inside `dist/site/fonts/`; push the served name into a per-call `servedFonts: string[]` exposed on `DeckViewHarnessSession`. Register the font route next to the icon route (before `goto`, so no request leaves the routed harness page); after `goto` has completed (so `deck.css` and its `@font-face` rules are loaded) call `awaitFontsReady(page)`.

### `deck-look-fonts.spec.ts` (new)

Own `pageErrors` fixture, `VIEWPORTS` loop.

1. **Loaded faces on the real page (8429, `openDeck`)**: `Array.from(document.fonts)` contains `Saira Condensed` entries with weights `'300'` and `'700'`, both `status === 'loaded'`; `getComputedStyle(document.body).fontFamily` starts with `"Saira Condensed"`; a canvas probe with `300 64px "Saira Condensed"` and `700 64px "Saira Condensed"` measures a different width than the same text in `sans-serif` (proves the file really loaded, not the fallback); and the metric override is pinned - a canvas probe with `300 32px "Saira Condensed"` and `700 32px "Saira Condensed"` reports `fontBoundingBoxAscent + fontBoundingBoxDescent` within 30..33 px (1.0 em; without the override it is 50 px), so a later CSS cleanup cannot silently drop the three descriptors and break the six downstream fit assertions.
2. **Served from the site origin**: record all `page.on('request')` URLs - every request has the page's origin (no external font/asset request); the run includes `GET /fonts/SairaCondensed-Light.ttf` and `GET /fonts/SairaCondensed-Bold.ttf` answered `200` with `content-type: font/ttf`; `page.request.get('/fonts/OFL.txt')` answers `200`, `text/plain; charset=utf-8` and contains `SIL Open Font License`.
3. **Harness**: `openDeckViewHarness` -> `expect.poll(() => harness.servedFonts)` contains both TTF names; after the wait both faces are `loaded`.

## Constraints

- No geometry, colour, size-token, line-height or weight-role change in this task (Tasks 02 and 04/05); no new dependency, no converter; no comment. The only `deck.css` changes are the two `@font-face` rules (including their metric-override descriptors) and the `html, body` family.
- The TTFs and `OFL.txt` stay byte-identical; do not edit `index.html`.

## Verification

- `npm run typecheck`; `npm test` (FileWebAssets 2 new rows); `npm run build` (`dist/site/fonts/` holds the three files with the byte sizes above; `dist/site/deck.css` carries the two `@font-face` rules with `ascent-override: 82%`, `descent-override: 18%`, `line-gap-override: 0%`); `npm run build:harness`; `npm run test:functional` all green, 319 tests (the typeface switch changes text metrics: with the metric overrides the Saira font box is 1.0 em and the existing `line-height` rules keep every text inside its box, so the fit specs stay untouched; a failing fit assertion is a defect of the override, not a reason to relax the assertion). The six fit assertions that fail without the override: `story-5-acceptance.spec.ts` AC 1-3 QDRIVE value (`scrollHeight within clientHeight`, 43 > 37 at 2700 x 1224 and 26 > 23 at 1080 x 490), `fuel-harness.spec.ts` and `story-9-acceptance.spec.ts` fuel content (`content has no ... scroll overflow`, 337 > 334 and 116 > 114, from `fuel-end` at `line-height: 1`).
- `git check-attr text src/Application/Deck/View/Fonts/SairaCondensed-Light.ttf` -> `unset`; `git hash-object --no-filters` equals the blob SHAs above.
- Probes: `fetch('/fonts/SairaCondensed-Light.ttf')` 200 `font/ttf`; a page with the built site has `document.fonts.size >= 2`; a canvas `700 32px "Saira Condensed"` / `300 32px "Saira Condensed"` reports `fontBoundingBoxAscent + fontBoundingBoxDescent` 32 px (within 30..33), and a single-line block at `line-height: 1` with that font has `scrollHeight <= clientHeight` at 8.8, 9.92, 14.4, 15.2 and 17.64 px.
- Mutation checks: removing the 300 `@font-face` fails the loaded-faces test (weight 300 missing / probe); removing the harness font route fails the `servedFonts` poll; removing `ascent-override`/`descent-override` fails the font-box probe and the six fit assertions above; an 88/20 split fails `fuel-end` at `line-height: 1` (15 vs 14 at 14.4 px).

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `d23fff1` (DeckLook design and task plan), not committed. The task was amended during implementation (design change, Gemini-released, Contract v2: `@font-face` metric overrides) after six existing fit assertions failed on Saira Condensed's taller font metrics; the amendment is implemented as written and every fit assertion stays untouched.

### Files

- `src/Application/Deck/View/Fonts/SairaCondensed-Light.ttf`, `SairaCondensed-Bold.ttf`, `OFL.txt` (new): fetched from `https://raw.githubusercontent.com/google/fonts/c8e951a191efc1ccf692e3abf74de1bc8a187132/ofl/sairacondensed/<name>`, byte-identical - 95044 B / blob `dccc71121cc2415033017c4b6df5934d0b10fcba`, 96428 B / `af3f6e4d144731a94fa0a34d4ed2e3a52d2e9b75`, 4403 B / `c8129c7dd7ee999c6c30a1e2688c1b316e771444`; `OFL.txt` carries the upstream notice ("Copyright 2016 The Saira Project Authors (omnibus.type@gmail.com), with reserved font name \"Saira\"") and the SIL Open Font License 1.1 text unmodified.
- `.gitattributes`: added `src/Application/Deck/View/Fonts/* -text` below the existing Icons line.
- `webpack.config.js`: site `CopyPlugin` patterns `{ context: path.resolve(viewDirectory, 'Fonts'), from: '*.ttf', to: 'fonts/[name][ext]' }` and `{ from: path.resolve(viewDirectory, 'Fonts/OFL.txt'), to: 'fonts/OFL.txt' }`.
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`: `CONTENT_TYPES` gains `['.txt', 'text/plain; charset=utf-8']` (after `.md`) and `['.ttf', 'font/ttf']` (after `.woff2`); `FileWebAssets.test.ts` adds the files `licence.txt` and `font.ttf` and the two mapping rows inside the existing `serves files with their mapped content types` test.
- `src/Application/Deck/View/deck.css`: the two `@font-face` rules at the top (`font-family: "Saira Condensed"`, `font-style: normal`, `font-weight: 300` / `700`, `ascent-override: 82%`, `descent-override: 18%`, `line-gap-override: 0%`, `font-display: swap`, `src: url("/fonts/SairaCondensed-Light.ttf")` / `.../SairaCondensed-Bold.ttf` `format("truetype")`) and `font-family: "Saira Condensed", "Arial Narrow", sans-serif;` added to the existing `html, body` rule; no other CSS change (sizes, weights, line-heights, colours, geometry untouched).
- `README.md` `## Assets`: paragraph naming Saira Condensed (Light 300 and Bold 700), `google/fonts` `ofl/sairacondensed` commit `c8e951a1`, the SIL Open Font License 1.1, the source directory `src/Application/Deck/View/Fonts/` and the shipped `/fonts/OFL.txt`.
- `test/functional/support/deckPage.ts`: exported `awaitFontsReady(page)` (`document.fonts.load('300 16px "Saira Condensed"')`, `... 700 ...`, then `document.fonts.ready`); `openDeckAt` calls it after the `deck-page` and `deck-slot` count checks, before returning.
- `test/functional/support/deckViewPage.ts`: `DeckViewHarnessSession.servedFonts`; `HARNESS_FONT_ROUTE = '**/fonts/*'` registered in `openDeckViewHarness` next to the icon route before `goto`; `fulfilFontRoute` takes the bare name from `new URL(request.url()).pathname`, accepts only `FONT_FILE_NAME_PATTERN = /^[A-Za-z0-9_.-]+\.(ttf|txt)$/` (anything else `404` with an empty body), fulfils `dist/site/fonts/<name>` with `font/ttf` or `text/plain; charset=utf-8` and pushes the served name; `awaitFontsReady(page)` after the `goto` status check.
- `test/functional/deck-look-fonts.spec.ts` (new, 3 tests per viewport = 6): own `pageErrors` auto fixture, file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, `VIEWPORTS` loop. 1) real page 8429 (`openDeck`): `document.fonts` entries for `Saira Condensed` weights `300` and `700` both `loaded`, body `fontFamily` starts with `"Saira Condensed"`, canvas width probes at `300 64px` / `700 64px` differ from `sans-serif`, and the metric-override pin: `fontBoundingBoxAscent + fontBoundingBoxDescent` at `300 32px` and `700 32px` within 30..33 px (measured 26 + 6 = 32 px; 50 px without the override); 2) every recorded request shares the deck origin, `GET /fonts/SairaCondensed-Light.ttf` and `GET /fonts/SairaCondensed-Bold.ttf` answer `200` `font/ttf`, `page.request.get('/fonts/OFL.txt')` answers `200` `text/plain; charset=utf-8` containing `SIL Open Font License`; 3) harness: `expect.poll(() => harness.servedFonts)` contains both TTF names and both faces are `loaded`.

### Deviations and notes

- Design amendment (2026-12-30, technical architect, Gemini-released, Contract v2): the `@font-face` metric overrides. Without them Saira Condensed's 1.5625 em font box made six existing fit assertions fail (`story-5-acceptance.spec.ts` AC 1-3 QDRIVE value `43 > 37` at 2700 x 1224 and `26 > 23` at 1080 x 490; `fuel-harness.spec.ts` and `story-9-acceptance.spec.ts` fuel content `337 > 334` and `116 > 114`, caused by `fuel-end` at `line-height: 1`); the original assumption ("Saira Condensed is narrower than the fallback, so the fit specs still pass") held only horizontally. `ascent-override: 82%; descent-override: 18%; line-gap-override: 0%` normalises the font content area to 1.0 em, so every existing and planned line-height contains the glyph box; no line-height and no assertion changed. Task 02 carries the picker chrome `line-height: 1.2`, Task 03 the art-square sizing the same amendment required.
- `support/deckViewPage.ts` beyond the task text: `iconFileNameOf` renamed to `fileNameOf` and `MISSING_ICON_STATUS` to `MISSING_FILE_STATUS` (one shared helper and 404 constant for the icon and font routes); the icon route behaviour is unchanged.
- README paragraph names the source directory `src/Application/Deck/View/Fonts/` next to the `/fonts/OFL.txt` ship path and uses the short commit `c8e951a1` as the task text does.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 438/438 (the two new mapping rows live in the existing FileWebAssets test, so the test count stays 438).
- `npm run build` -> exit 0; `dist/site/fonts/` holds `SairaCondensed-Light.ttf` 95044 B, `SairaCondensed-Bold.ttf` 96428 B, `OFL.txt` 4403 B (blob SHAs of the built copies equal the upstream ones); `dist/site/deck.css` 15397 B with both `@font-face` rules and the three descriptors (`ascent-override: 82%`, `descent-override: 18%`, `line-gap-override: 0%` in each); `dist/site/deck.js` 30453 B unchanged.
- `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B unchanged.
- `git check-attr text src/Application/Deck/View/Fonts/SairaCondensed-Light.ttf` (and `OFL.txt`) -> `text: unset`; `git hash-object` (filters on) and `git hash-object --no-filters` both return `dccc71121cc2415033017c4b6df5934d0b10fcba`, `af3f6e4d144731a94fa0a34d4ed2e3a52d2e9b75`, `c8129c7dd7ee999c6c30a1e2688c1b316e771444`.
- `npx playwright test test/functional/deck-look-fonts.spec.ts` -> 6 passed.
- `npm run test:functional` -> exit 0; 319 passed, 0 skipped (1.6 min); the suite was 313 before this task (6 new tests) and the six previously failing fit assertions pass unchanged.
- Probes (Chromium 161, built site, both viewports): `/fonts/SairaCondensed-Light.ttf` and `...Bold.ttf` answer 200 `font/ttf`, `document.fonts.size` 2 (`Saira Condensed` 300 and 700 `loaded`), computed body family `"Saira Condensed", "Arial Narrow", sans-serif`; canvas font box at 32 px: 300 -> 26 + 6 = 32 px, 700 -> 26 + 6 = 32 px (without the overrides 36 + 14 = 50 px); single-line blocks at `line-height: 1` with the override (scrollHeight / clientHeight): 8.8 px -> 9/9, 9.92 px -> 10/10, 14.4 px -> 14/14, 15.2 px -> 15/15, 17.64 px -> 18/18, all fit.
- Mutation checks (each applied alone, site rebuilt, reverted):
  1. 300 `@font-face` block removed: `deck-look-fonts.spec.ts` 6 failed at both viewports (weight 300 missing, `GET /fonts/SairaCondensed-Light.ttf` absent from the responses, harness `servedFonts` without the Light file).
  2. Harness font route line removed: the harness test fails at both viewports (`servedFonts` `[]`; the fonts still load from the real 8429 server, so only the poll catches it), the 4 real-page tests pass.
  3. The three override descriptors removed from both rules: font-box probe fails at both viewports (50 > 33) and the six fit assertions fail with the numbers above (`337 > 334`, `116 > 114`, `43 > 37`, `26 > 23`); 8 failed of the 8 targeted tests.
  4. 88/20 split (`ascent-override: 88%; descent-override: 20%`) probed on a standalone page with the real TTF: the 14.4 px block at `line-height: 1` reports scrollHeight 15 > clientHeight 14 (8.8, 9.92, 15.2 and 17.64 px still fit).

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: uncommitted working tree on `d23fff1` — `src/Application/Deck/View/Fonts/{SairaCondensed-Light.ttf,SairaCondensed-Bold.ttf,OFL.txt}` (new), `.gitattributes`, `webpack.config.js`, `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`, `FileWebAssets.test.ts`, `src/Application/Deck/View/deck.css`, `README.md`, `test/functional/support/deckPage.ts`, `test/functional/support/deckViewPage.ts`, `test/functional/deck-look-fonts.spec.ts` (new); doc state of the Feature Task Breakdown and the Task 01 amendment cross-checked
- Verification: `npm run typecheck` exit 0 (Core import gate + five tsconfigs); `npm test` exit 0, 438/438 pass; `npm run build` exit 0 (`dist/site/fonts/` Light 95044 B, Bold 96428 B, `OFL.txt` 4403 B, `git hash-object --no-filters` on the built copies equals the upstream blobs `dccc7112…` / `af3f6e4d…` / `c8129c7d…`; `dist/site/deck.css` 15397 B with both `@font-face` rules and `ascent-override: 82%`, `descent-override: 18%`, `line-gap-override: 0%` in each; `deck.js` 30453 B unchanged); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 32849 B unchanged); `npm run test:functional` exit 0, 319 passed / 0 skipped (1.4 min); `git check-attr text` on the fonts `text: unset`, `git hash-object` and `--no-filters` both return the three pinned blob SHAs; `npm audit` 0 vulnerabilities

### Architecture
- Compliant. The change stays inside the existing layer rules: CSS/assets in `Application/Deck/View/`, the MIME map in `Infrastructure/Deck/FileWebAssets/` (its interface unchanged), the static copy rules at the build configuration. No `Core` change, no `Application` → `Infrastructure` dependency, no new `Task` class, no new dependency (`package.json`/`package-lock.json` untouched), `index.html` untouched, no comment in any changed or new file, one default export per module maintained (the spec and the support helpers follow the established pattern), constant naming instead of magic literals in the new spec and helpers. The `@font-face` metric descriptors implement the Gemini-released Contract v2 amendment as written in both rules.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Best practices | `test/functional/deck-look-fonts.spec.ts:15-16` | `FONT_CONTENT_TYPE` / `LICENCE_CONTENT_TYPE` restate the MIME literals that `FileWebAssets` owns | None required; the duplication is deliberate (the harness route mirrors production) and the real-page test asserts the production types from the server response |
| 2 | Nit | Security hardening | `test/functional/support/deckViewPage.ts:136` | `FONT_FILE_NAME_PATTERN` also accepts a dotted name such as `..ttf` (harmless: `fileNameOf` strips path separators, so it still resolves inside `dist/site/fonts/` and the file does not exist, so the request fails) | Optional: require an alphanumeric first character (`/^[A-Za-z0-9][A-Za-z0-9_.-]*\.(ttf\|txt)$/`); no path traversal is possible today |

### Risks
- The 82/18 override assumes the 1.5625 em Saira box; if a future font swap changes the real metrics the 1.0 em probe in `deck-look-fonts.spec.ts` will flag it (likelihood low, impact high, already guarded by the pinned probe and the fit specs).
- Cross-engine / DPR rounding at `line-height: 1` (recorded in the contract) is not covered by Chromium 161; the physical-phone manual check stays on the list (likelihood low, impact medium).
- Remaining risk: none technical for this task.

### Recommended actions
- None blocking. Commit as is; the two Nits are optional.

### Open questions
- None.
