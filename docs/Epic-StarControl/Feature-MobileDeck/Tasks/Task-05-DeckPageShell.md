# Task 5 — Site bundle, deck page shell and landscape layout

## Dependencies

Task 3

## Size

L

## Progress

- [x] Done (2026-12-29)

## Goal

Build the browser bundle and deliver the Story 1 page: `index.html`, `deck.css`, the four custom elements' shell, and the Playwright harness with the layout and structure tests.

## Files to create / change

- `webpack.config.js`
- `package.json` (devDependencies `webpack`, `webpack-cli`, `ts-loader`, `copy-webpack-plugin`, `@playwright/test`; scripts `build:site`, `build`, `test:functional`)
- `src/Application/Deck/View/index.html`
- `src/Application/Deck/View/deck.css`
- `src/Application/Deck/View/DeckPageView.ts`
- `src/Application/Deck/View/DeckGridView.ts`
- `src/Application/Deck/View/DeckSlotView.ts`
- `src/Application/Deck/View/SettingsButtonView.ts`
- `src/CompositionRoot/BrowserMain.ts`
- `playwright.config.ts`
- `test/functional/deck-layout.spec.ts`

## Implementation instructions

### webpack.config.js

- ESM default export, `target: 'web'`, `mode: 'production'`, `devtool: 'source-map'`.
- `entry: './src/CompositionRoot/BrowserMain.ts'`; `output: { path: <repo>/dist/site, filename: 'deck.js', clean: true }`.
- Rule for `\.ts$` with `ts-loader`, `options: { configFile: 'tsconfig.browser.json', compilerOptions: { noEmit: false } }`.
  - `compilerOptions: { noEmit: false }` is required: `tsconfig.browser.json` sets `noEmit: true` so that `npm run typecheck` (`tsc -p tsconfig.browser.json` without `--noEmit`) does not emit JS into `src/`. ts-loader takes the parsed config as is and never clears `noEmit`, so without this override the webpack build fails on the first `.ts` module with `TypeScript emitted no output for ...`.
  - With it, ts-loader type-checks the browser scope against `tsconfig.browser.json` and hands the emitted output to webpack through its own write callback; nothing is written into `src/`.
  - Do not implement this by removing `noEmit` from `tsconfig.browser.json` (that would make `npm run typecheck` emit into `src/`), and do not fall back to `transpileOnly: true` (it would drop type checking from the build).
- `resolve: { extensions: ['.ts', '.js'], extensionAlias: { '.js': ['.ts', '.js'] } }`.
- `copy-webpack-plugin` copies `src/Application/Deck/View/index.html` and `deck.css` unchanged to the output directory.

### package.json scripts

- `"build:site": "webpack"`
- `"build": "npm run build:server && npm run build:site"`
- `"test:functional": "npm run build && playwright test"`
- `src/CompositionRoot/BrowserMain.ts` is the browser entry; Task 7 adds the stream wiring there.

### index.html

- `<!doctype html>`, `<html lang="en">`, charset utf-8, viewport `width=device-width, initial-scale=1, viewport-fit=cover` (zoom stays enabled), `<meta name="color-scheme" content="dark">`, `<title>StarControl</title>`.
- `<link rel="icon" href="data:,">`, `<link rel="stylesheet" href="deck.css">`, `<script type="module" src="deck.js"></script>`.
- Body contains only:

```html
<deck-page role="main">
  <deck-grid role="group" aria-label="Deck slots"></deck-grid>
  <deck-settings-button></deck-settings-button>
</deck-page>
```

- No text, no page indicator, no lock badge elements.

### deck.css

Layout lives only here (no inline styles, no layout in TS). Use logical properties and CSS custom properties for the few repeated values (`:root { color-scheme: dark; --deck-bg: ...; --slot-bg: ...; --slot-empty-opacity: ...; --focus-color: ...; }`).

- `html, body { block-size: 100%; margin: 0; overflow: hidden; overscroll-behavior: none; background: var(--deck-bg); }`
- `body { touch-action: manipulation; user-select: none; -webkit-user-select: none; }`
- `deck-page { display: grid; grid-template-rows: 1fr auto; box-sizing: border-box; inline-size: 100dvw; block-size: 100dvh; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); overflow: hidden; }`
- `deck-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: clamp(4px, 0.7vmin, 12px); min-inline-size: 0; min-block-size: 0; }`
- `deck-slot { display: block; min-inline-size: 0; min-block-size: 0; border-radius: clamp(6px, 1vmin, 14px); }`
- `deck-slot[data-state="empty"] { opacity: var(--slot-empty-opacity); background: var(--slot-bg); box-shadow: inset 0 0 0 1px var(--slot-edge); }` with `--slot-empty-opacity` clearly below 1 (for example `0.4`).
- `deck-settings-button { display: flex; justify-content: flex-end; align-items: center; }`
- `deck-settings-button button { display: grid; place-items: center; min-inline-size: 44px; min-block-size: 44px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--gear-color); cursor: pointer; }`
- `deck-settings-button svg { inline-size: 28px; block-size: 28px; }`
- `:focus-visible { outline: 2px solid var(--focus-color); outline-offset: 2px; }`

### Custom elements

Each file default-exports its class; `BrowserMain` calls `customElements.define`, leaf first: `'deck-slot'`, `'deck-grid'`, `'deck-settings-button'`, `'deck-page'`.

- `DeckSlotView`: `connectedCallback` sets `data-state="empty"` when absent. Nothing else: no child element, no `<button>`, no `tabindex`, no focus.
- `DeckGridView`: `connectedCallback` appends `DeckLayout.slotCount` `deck-slot` elements (created with `document.createElement`, attached through a `DocumentFragment`) in row-major order, each with `data-state="empty"`. It fills only when it has no element children, so a repeated connect does not duplicate slots.
- `SettingsButtonView`: `connectedCallback` (only when empty) creates a native `<button type="button" aria-label="Settings">` containing an inline SVG gear: `createElementNS('http://www.w3.org/2000/svg', ...)` with `viewBox="0 0 24 24"`, `aria-hidden="true"`, `focusable="false"`, and a `path` (gear outline, `fill="currentColor"`). No click behaviour in Story 1 (Story 8).
- `DeckPageView`: `connectedCallback` requires a `deck-grid` and a `deck-settings-button` child; when one is missing it throws an `Error` naming the missing element (fail fast).
- No arrow functions for named functions or methods; use `function` / method syntax.

### BrowserMain.ts

Defines the four elements in the order above. No stream wiring yet (Task 7 extends it).

### Playwright

- `playwright.config.ts`: `testDir: './test/functional'`, `fullyParallel: true`, `reporter: 'list'`, `use: { baseURL: 'http://127.0.0.1:8429', viewport: { width: 2700, height: 1224 }, hasTouch: true, trace: 'retain-on-failure' }`, one project `chromium` (`browserName: 'chromium'`, without spreading a `devices` preset that would reset the viewport), `webServer: { command: 'node build/CompositionRoot/ServerMain.js', url: 'http://127.0.0.1:8429/', env: { STARCONTROL_HOST: '127.0.0.1', STARCONTROL_PORT: '8429', STARCONTROL_SITE_DIR: 'dist/site' }, reuseExistingServer: false, timeout: 30000 }`.
- Note in the task notes that `npx playwright install chromium` must have been run once.
- `test/functional/deck-layout.spec.ts` collects console errors and page errors in a fixture and asserts the list is empty after each test.
  - loads: `goto('/')` answers 200; `deck-page` is visible; title is `StarControl`.
  - two viewports (`describe` blocks with `test.use({ viewport: { width: 2700, height: 1224 } })` and `{ width: 1080, height: 490 }`): no horizontal or vertical scroll (`document.documentElement.scrollWidth <= window.innerWidth`, `scrollHeight <= window.innerHeight`, `scrollX === 0`, `scrollY === 0`); `deck-page` bounding box equals the viewport; every `deck-slot` box lies fully inside the viewport; `deck-grid` ends above the bottom of the settings row.
  - grid: exactly 15 `deck-slot` elements; 5 distinct left edges and 3 distinct top edges; all slot widths equal within 0.5 px and all heights equal within 0.5 px.
  - settings button: `getByRole('button', { name: 'Settings' })` is visible; its box is at least 44 x 44 px, lies in the bottom-right area (centre x above 75 % of the viewport width, centre y above 85 % of the viewport height) and does not intersect any `deck-slot` box.
  - no page indicator and no lock badges: `deck-grid` `innerText` is empty, it contains no `img`, `svg` or `[role="img"]`, and its only element children are the 15 `deck-slot` elements; `deck-page` has exactly two element children.
  - focus: pressing Tab makes `document.activeElement` the Settings button; a second Tab moves focus out of every `deck-slot`; no `deck-slot` has a `tabindex` attribute or a `button` descendant.

## Verification

- `npm run build` emits `dist/site/index.html`, `dist/site/deck.css`, `dist/site/deck.js` (and its map).
- `npm run typecheck` green, including `tsconfig.browser.json`.
- `npm run test:functional` green for the layout spec at both viewports.
- `npm start`, open the logged LAN URL in a desktop browser in a landscape window: 15 dimmed slots, gear bottom right, no scroll bars.

## Implementation Notes

Implemented as designed; no design change. Dependencies added (devDependencies): `webpack@^5.114.5`, `webpack-cli@^8.0.0`, `ts-loader@^10.0.1`, `copy-webpack-plugin@^14.0.0`, `@playwright/test@^1.66.1`; `package-lock.json` updated by `npm install`. `npx playwright install chromium` must have been run once on the machine (Chromium 161.0.8219.4, build 1260, plus the headless shell; ~455 MiB in the Playwright cache); without it `npm run test:functional` fails on a missing browser executable.

- `package.json`: scripts added `"build:site": "webpack"`, `"build": "npm run build:server && npm run build:site"`, `"test:functional": "npm run build && playwright test"`.
- `webpack.config.js`: ESM default export, `target: 'web'`, `mode: 'production'`, `devtool: 'source-map'`, entry `./src/CompositionRoot/BrowserMain.ts`, output `dist/site/deck.js` with `clean: true`; `ts-loader` rule for `\.ts$` with `configFile: 'tsconfig.browser.json'` and `compilerOptions: { noEmit: false }` (nothing is written into `src/`); `resolve.extensions: ['.ts', '.js']` and `extensionAlias: { '.js': ['.ts', '.js'] }`; `copy-webpack-plugin` copies `src/Application/Deck/View/index.html` and `deck.css` to the output.
  - Deviation (tooling default): webpack 5.114 minimizes CSS and HTML assets in production mode by default, which rewrote the copied `deck.css` and `index.html` (whitespace stripped, HTML attributes unquoted). To keep "copies ... unchanged" literally true the config sets `optimization: { minimizeOptions: { css: false, html: false } }`; the copied files are byte-identical to the sources (`Get-FileHash` equal) while `deck.js` stays minimized.
- `index.html`: boilerplate as specified, body only `deck-page[role=main]` > `deck-grid[role=group][aria-label="Deck slots"]` + `deck-settings-button`; no text, no page indicator, no lock badges.
- `deck.css`: layout only, logical properties, custom properties in `:root` (`--deck-bg`, `--slot-bg`, `--slot-edge`, `--slot-empty-opacity: 0.4`, `--gear-color`, `--focus-color`); rules as instructed.
- Views (each default-exports its class and named-exports its tag name; `BrowserMain` and the sibling views import the constants):
  - `DeckSlotView`: `connectedCallback` sets `data-state="empty"` when absent; nothing else.
  - `DeckGridView`: `connectedCallback` returns when it already has element children, otherwise creates `DeckLayout.slotCount` `deck-slot` elements with `data-state="empty"` in a `DocumentFragment` (row-major order) and appends the fragment once.
  - `SettingsButtonView`: `connectedCallback` (only when empty) appends `<button type="button" aria-label="Settings">` with an inline SVG gear (`createElementNS`, `viewBox="0 0 24 24"`, `aria-hidden="true"`, `focusable="false"`, one `path` with `fill="currentColor"`); no click behaviour.
  - `DeckPageView`: `connectedCallback` requires the direct children `deck-grid` and `deck-settings-button` (`:scope > <tag>`) and throws an `Error` naming the missing element otherwise.
- `src/CompositionRoot/BrowserMain.ts`: `defineDeckElements()` defines `deck-slot`, `deck-grid`, `deck-settings-button`, `deck-page` in that order and runs on load; default export is the function; no stream wiring (Task 7).
- `playwright.config.ts`: as specified (`testDir: './test/functional'`, `fullyParallel: true`, `reporter: 'list'`, baseURL `http://127.0.0.1:8429`, viewport 2700 x 1224, `hasTouch: true`, `trace: 'retain-on-failure'`, one `chromium` project with `use: { browserName: 'chromium' }`, `webServer` running `node build/CompositionRoot/ServerMain.js` with `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8429`, `STARCONTROL_SITE_DIR=dist/site`, `reuseExistingServer: false`, 30 s timeout).
- `test/functional/deck-layout.spec.ts`: an `auto` fixture `pageErrors` collects `console` errors (message type `error`) and `pageerror` events and asserts the list is empty in teardown after every test. Two `describe` blocks set the viewports (2700 x 1224 and 1080 x 490) via `test.use`. Per viewport: loads (200, `deck-page` visible, title `StarControl`); fills the viewport without scrolling (`scrollWidth`/`scrollHeight` at most inner size, `scrollX`/`scrollY` 0, `deck-page` box equals the viewport, all 15 slots inside, `deck-grid` bottom at or above the settings row top and the settings row bottom); grid (15 slots, 5 distinct left and 3 distinct top edges within 0.5 px, equal widths and heights within 0.5 px); settings button (role `button`, name `Settings`, visible, at least 44 x 44 px, centre x above 75 % and centre y above 85 % of the viewport, no intersection with any slot box); no page indicator and no lock badges (`deck-grid` `innerText` empty, no `img`/`svg`/`[role="img"]`, its children are only the 15 `deck-slot` elements, `deck-page` has exactly the `deck-grid` and `deck-settings-button` children); focus (first Tab focuses the Settings button, second Tab keeps focus out of every slot, no slot has a `tabindex` attribute or a `button` descendant). 6 tests x 2 viewports = 12.
- Task 3 review follow-up: `README.md` already documents `npm run build`; the script now exists (`build` = `build:server` + `build:site`). README commands re-checked against `package.json`: `npm install`, `npm run build` and `npm start` all exist; no README edit was needed.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, webpack 5.114.5, @playwright/test 1.66.1):

- `npm run typecheck` → exit 0 (server, Core purity gate, browser scope including the new views and `BrowserMain.ts`).
- `npm test` → exit 0; 59 tests, 59 pass, 0 fail (unchanged from Task 4).
- `npm run build` → exit 0; `dist/site/` holds `index.html` (570 B), `deck.css` (1645 B), `deck.js` (2222 B), `deck.js.map` (6448 B); `index.html` and `deck.css` are hash-identical to the sources in `src/Application/Deck/View/`; no `.js` was emitted into `src/`.
- `npm run test:functional` → exit 0; 12 tests, 12 pass (6 per viewport), 2.1 s.
- Fixture negative probe (temporary spec, removed afterwards): a test logging `console.error` and a test throwing asynchronously both failed with the collected `console error: …` / `page error: …` entries; probe removed, `test-results/` cleaned.
- Live check (spawned `node build/CompositionRoot/ServerMain.js` with `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8458`; headless Chromium 2700 x 1224 plus screenshot): `GET /`, `/deck.css`, `/deck.js`, `/deck.js.map` answer 200 with `text/html`, `text/css`, `text/javascript`, `application/octet-stream`; 15 `deck-slot` elements with `data-state="empty"`, computed `opacity: 0.4`, no slot children; Settings button 44 x 44 px at (2656, 1180); `scrollWidth == innerWidth == 2700`, `scrollHeight == innerHeight == 1224` (no scroll bars); screenshot shows the 5 x 3 dimmed grid with the gear bottom right. The real-phone/LAN visual check stays the manual step of Task 8.
- The Playwright config and spec are outside every tsconfig `include` (existing follow-up): an ad-hoc `npx tsc --ignoreConfig --noEmit --strict --verbatimModuleSyntax --noUncheckedIndexedAccess --module nodenext --moduleResolution nodenext --target ES2024 --lib ES2024,DOM,DOM.Iterable --types node --skipLibCheck playwright.config.ts test/functional/deck-layout.spec.ts` exits 0, so the files are type-clean but not covered by `npm run typecheck`.
- `npm audit` → 0 vulnerabilities.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `a927a6d` — new `webpack.config.js`, `playwright.config.ts`, `test/functional/deck-layout.spec.ts`, `src/Application/Deck/View/{index.html,deck.css,DeckPageView.ts,DeckGridView.ts,DeckSlotView.ts,SettingsButtonView.ts}`, `src/CompositionRoot/BrowserMain.ts`; modified `package.json`, `package-lock.json`, `Feature-MobileDeck.md` (Task 5 checkbox only), `.agent/MEMORY.md`; Task 5 document Progress + Implementation Notes.
- Verification (2026-12-29):
  - `npm run typecheck` → exit 0.
  - `npm test` → exit 0, 59 tests, 59 pass, 0 fail.
  - `npm run build` → exit 0; `dist/site/` holds `index.html` (570 B), `deck.css` (1645 B), `deck.js` (2222 B), `deck.js.map` (6448 B); SHA-256 of copied `index.html` and `deck.css` equals the sources in `src/Application/Deck/View/`; no `.js` emitted into `src/`; bundle contains `customElements.define` for `deck-slot`, `deck-grid`, `deck-settings-button`, `deck-page` in that order.
  - `npm run test:functional` → exit 0, 12 tests, 12 pass (6 per viewport, 10 workers, 2.0 s).
  - `npm audit` → 0 vulnerabilities.
  - `npx tsc --ignoreConfig --noEmit --strict --verbatimModuleSyntax --noUncheckedIndexedAccess --module nodenext --moduleResolution nodenext --target ES2024 --lib ES2024,DOM,DOM.Iterable --types node --skipLibCheck playwright.config.ts test/functional/deck-layout.spec.ts` → exit 0.
  - Own probe: `node build/CompositionRoot/ServerMain.js` on `127.0.0.1:8471`/`8472`, Chromium at 2700 x 1224, `Tab` → focus on Settings button, `:focus-visible` matches, outline 2 px / offset 2 px; button box (2656, 1180)–(2700, 1224) is flush with the `deck-page` bottom-right corner; a clipped screenshot of that corner shows the ring drawn on the top and left only (finding 1).
  - Webpack `optimization.minimizeOptions: { css: false, html: false }` exists in webpack 5.114's schema (`OptimizationMinimizeOptions`, 5.110+); the documented deviation from "copies unchanged" is real and justified.

### Architecture
- Compliant. Dependency direction holds: the only cross-layer import is `DeckGridView.ts` → `Core/Deck/DeckLayout.ts` (Application → Core); no Application → Infrastructure import; `Core/` is untouched and the purity gate stays green. `customElements.define` exists only in `src/CompositionRoot/BrowserMain.ts` (composition root), leaf first as designed.
- File placement and DDD naming match the Technical Design: `Application/Deck/View/` holds `index.html`, `deck.css` and the four views; each file default-exports its class, tag-name constants are co-located with their view; no Task classes are involved.
- Web application rules hold: no framework in the bundle (plain TS + DOM only); `index.html` uses unknown semantic tags only (`deck-page[role=main]`, `deck-grid[role=group][aria-label="Deck slots"]`, `deck-settings-button`), no `div`; accessibility basics are present (native `<button type="button" aria-label="Settings">`, SVG `aria-hidden="true"` + `focusable="false"`, 44 x 44 target, `:focus-visible` ring, zoom left enabled); structure (`index.html`) and layout (`deck.css`) are separated, no inline style and no layout in TS; CSS uses logical properties, `dvh`/`dvw`, `minmax()`, `clamp()`, `env()` and `:root` custom properties, no legacy fallback; named functions use `function` declarations/methods and arrows appear only in inline callbacks and Playwright fixture signatures.
- Clean code: no comments, meaningful names, small single-responsibility functions, constants for string literals (`BUTTON_LABEL`, `GEAR_VIEW_BOX`, `SLOT_STATE_ATTRIBUTE`, …), fail-fast `DeckPageView` throw naming the missing element. No architecture violation found.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Accessibility | `src/Application/Deck/View/deck.css` (lines 26–34 `deck-page { overflow: hidden }`, lines 82–85 `:focus-visible`) | The Settings button sits flush with the bottom-right corner of `deck-page` (box (2656, 1180)–(2700, 1224) at 2700 x 1224, measured). The `:focus-visible` outline (2 px at 2 px offset, 4 px outside the border box) is therefore clipped on the right and bottom by `deck-page { overflow: hidden }`; the screenshot shows the ring on the top and left only. Accessibility focus indicators are a MUST per the web application principles. Root cause is the CSS snippet in the Task 5 instructions (no padding on the settings row, `overflow: hidden` on `deck-page`). | CSS-only follow-up: give `deck-settings-button` padding (for example `4px`, or `padding-inline-end`/`padding-block-end` of 4 px) or use an inset ring on the button (`deck-settings-button button:focus-visible { outline-offset: -4px }`) so all four sides of the ring are visible; `html, body` already hide overflow. |
| 2 | Minor | Licensing / attribution | `src/Application/Deck/View/SettingsButtonView.ts` (`GEAR_PATH`, lines 6–14) | The path data is the Google Material Design "settings" icon (Apache-2.0); the repository has no LICENSE/NOTICE file and neither code nor notes record the source. | Record the source and the Apache-2.0 attribution (NOTICE or README section) or replace the glyph with an own or CIG-derived icon before distribution. |
| 3 | Minor | Tooling / verification | `playwright.config.ts`, `test/functional/deck-layout.spec.ts` | Both files are outside every tsconfig `include`, so `npm run typecheck` does not cover them; correctness rests on an ad-hoc `npx tsc --ignoreConfig …` run (exit 0) whose flags can drift from `tsconfig.base.json`. Already recorded as a Task 8 follow-up in `.agent/MEMORY.md`. | Add a `tsconfig.functional.json` (extends `tsconfig.base.json`, `lib` with DOM, `types: ["node"]`, `noEmit: true`) and include it in the `typecheck` script during Task 8, or state explicitly that the harness stays unchecked. |
| 4 | Nit | Tests | `src/Application/Deck/View/DeckPageView.ts` (fail-fast throw), `src/Application/Deck/View/DeckSlotView.ts` (`data-state` default) | Neither branch is exercised: the page markup always has both children, and `DeckGridView` always sets `data-state="empty"` before the slot connects, so `DeckSlotView`'s fallback and `DeckPageView`'s throw never run in any test. | Cover both in a short Playwright `evaluate` probe (a detached `deck-page` without children must throw; a bare `deck-slot` must get `data-state="empty"`), for example in the Task 8 structural spec. |
| 5 | Nit | Documentation | `README.md` | README lists `npm install`, `npm run build`, `npm start`, but neither the test scripts nor the one-time `npx playwright install chromium` prerequisite from the task notes; a fresh checkout running `npm run test:functional` fails without it. | Add a short "Test" section: `npm test`, `npx playwright install chromium`, `npm run test:functional`. |

### Risks
- Real phone and LAN behaviour (dynamic browser chrome, safe-area insets, touch) is not covered by the automated tests, which emulate two landscape viewports; likelihood medium, impact low. Covered by the manual phone check in Task 8.
- A fresh machine without the Chromium download fails `npm run test:functional`; likelihood medium, impact low; reduced by finding 5.
- `reuseExistingServer: false` makes `test:functional` fail when port 8429 is occupied by a stale server; likelihood low, impact low (clear error, rerun after freeing the port).
- The page is served without CSP or `Origin` check; acceptable for the read-only Story 1 LAN scope and already tracked in the Task 4 follow-ups for Story 2.

### Recommended actions
1. Release Task 5 for commit: all verification commands pass and the architecture is compliant; the findings are Minor/Nit only.
2. Fix the clipped focus indicator in `deck.css` (finding 1) — one CSS rule, can go with Task 6 or Task 8.
3. Record the gear glyph origin and Apache-2.0 attribution, or replace the glyph (finding 2).
4. In Task 8, add `tsconfig.functional.json` to `typecheck` (finding 3) and add the fail-fast/default probes (finding 4).
5. Add the README test section (finding 5).

### Open questions
- None blocking. (Product open questions on the gear row and the real-phone check are already tracked in `.agent/MEMORY.md`.)

Reviewer note: no Gemini consultation for this review; no architecture question or unclear severity arose (verification, not design). No code, test, configuration or other document was modified; only this `## Review` section was added.
