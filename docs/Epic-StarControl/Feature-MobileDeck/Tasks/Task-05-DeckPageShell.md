# Task 5 — Site bundle, deck page shell and landscape layout

## Dependencies

Task 3

## Size

L

## Progress

- [ ] Not started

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
