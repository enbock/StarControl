# Fullscreen button above the settings button — Architecture

Contract version: v1

## Scope

One new control on the deck page: a round fullscreen button directly above the settings gear in the free right column, switching the document into fullscreen and back, with an enter/exit state that also follows external exits. No automatic fullscreen, no orientation lock or wake lock, no manifest change, no other fullscreen control, nothing hidden in fullscreen (feature Out of Scope). View layer only: one new custom element `deck-fullscreen-button` with a plain controller and environment adapter, CSS for the right column, one `index.html` line, one `BrowserMain` registration, one README licence sentence, the unit tests and functional specs. No Core, Application-service, server, endpoint, manifest, worker or plugin change; `DeckPageView` is not changed.

Delivered by one task (M): `Tasks/01-FullscreenButton.task.md`.

## DOM and placement

- `src/Application/Deck/View/index.html`: three children of `<deck-page role="main">` in this order: `<deck-grid ...>`, `<deck-fullscreen-button></deck-fullscreen-button>`, `<deck-settings-button></deck-settings-button>`. DOM order matches visual top-to-bottom order (fullscreen button above the settings row) and gives the Tab order slots → fullscreen button → settings button; the settings button stays the last focusable control of the page. Before the custom element is defined the empty unknown element has no box (grid row 2 is zero-height), and when the API is unsupported the host is `hidden` (zero box), so the page looks exactly as before (probed: gear, indicator, grid and free-column boxes identical to the baseline).
- The button is a sibling of `deck-settings-button`, not a child: the edit-mode indicator row stays inside `deck-settings-button` (`edit-mode-indicator` + gear, unchanged) and the existing `deck-settings-button button` / `deck-settings-button` selectors keep matching the gear only. `DeckPageView` keeps requiring only `deck-grid` and `deck-settings-button`; a click on the fullscreen button bubbles through `DeckPageView.onClick`, matches neither `deck-settings-button` nor (in edit mode) a `deck-slot`, so it neither toggles edit mode nor opens the picker; the button's own click listener enters fullscreen in normal and edit mode alike. `DeckPageView.setEditMode` does not notify the new element; the button has the same look in both modes.
- `src/CompositionRoot/BrowserMain.ts`: import `FullscreenButtonView, { DECK_FULLSCREEN_BUTTON_TAG_NAME }` and register `customElements.define(DECK_FULLSCREEN_BUTTON_TAG_NAME, FullscreenButtonView)` in `defineDeckElements()` (before `DeckPageView`, after `SettingsButtonView`).
- New folder `src/Application/Deck/View/Fullscreen/`: `FullscreenController.ts` (controller + environment adapter, no `HTMLElement`), `FullscreenButtonView.ts` (custom element `deck-fullscreen-button`), `FullscreenController.test.ts` (node unit tests).
- The deck-view harness (`test/functional/fixtures/deckViewHarness.ts`, `HARNESS_HTML` in `test/functional/support/deckViewPage.ts`) deliberately stays without the element: it is the plugin test bed (its own registry and HTML), the real-page specs cover the fullscreen button, and its Tab-order and geometry assertions stay untouched. `dist/site/deck.css` gains the new rules and the `deck-page` grid rows, which do not change the harness layout without the element (probed `hidden` / absent case).

## CSS contract (`src/Application/Deck/View/deck.css`)

- New token next to `--settings-size`: `--chrome-gap: clamp(6px, 1.6vmin, 20px);` — the vertical gap between the fullscreen button and the gear row, and (reused) the existing horizontal gap inside the settings row (`deck-settings-button { gap: var(--chrome-gap); }`, same computed value as the current `clamp(6px, 1.6vmin, 20px)`).
- `deck-page`: keep `grid-template-columns: auto minmax(0, 1fr)`, add `grid-template-rows: minmax(0, 1fr) auto auto;` and `row-gap: var(--chrome-gap);`.
- `deck-grid`: add `grid-column: 1; grid-row: 1 / -1;` — it still spans the whole inner height (row 1 plus the two auto rows and the gaps), so `align-self: center`, `margin-block` and its box are unchanged.
- `deck-settings-button`: keep every existing property, add `grid-column: 2; grid-row: 3;` and change `gap` to `var(--chrome-gap)` — the gear and the edit-mode indicator keep their exact boxes at the bottom right.
- New rules (after the `deck-settings-button svg` rule, before `:focus-visible`):
  - `deck-fullscreen-button { display: block; grid-column: 2; grid-row: 2; justify-self: end; margin-inline-end: var(--deck-block-margin); }`
  - `deck-fullscreen-button[hidden] { display: none; }` (author `display` would otherwise beat the UA `[hidden]` rule)
  - `deck-fullscreen-button button { display: grid; place-items: center; inline-size: var(--settings-size); block-size: var(--settings-size); min-inline-size: 44px; min-block-size: 44px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--gear-color); cursor: pointer; }`
  - `deck-fullscreen-button svg { inline-size: 52%; block-size: 52%; }`
- Look: plain chrome like the gear — transparent round icon button in `--gear-color`, no glass surface, no background, no new colour. The global `:focus-visible { outline: 2px solid var(--focus-color); outline-offset: 2px; }` gives the same focus ring as the gear. The `@supports (backdrop-filter…)` glass block is not touched.
- Contrast: `--gear-color` `#c7d3e0` on the page background `#1a232d` is 10.45:1 and on the contour line `#26313d` 8.70:1 (the gear's own documented value); the focus ring `#4db8ff` on `#1a232d` is 7.27:1.

Probed boxes (Chromium 161 / Playwright 1.66.1, real `deck.css` + candidate rules, 1080 x 490 and 2700 x 1224; DOM values):

| Element | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| free right column (`deck-settings-button` host box) | x 932.875, 147.125 wide (30vmin 147.0) | x 2332.672, 367.328 wide (30vmin 367.2) |
| gear button (`Settings`) | 44 x 44 at (1012.484, 422.484), right 1056.484, bottom 466.484 | 96 x 96 at (2545.25, 1069.25), right 2641.25, bottom 1165.25 |
| fullscreen button | 44 x 44 at (1012.484, 370.656), right 1056.484, bottom 414.656 | 96 x 96 at (2545.25, 953.672), right 2641.25, bottom 1049.672 |
| fullscreen icon (`svg`, 52 %) | 22.875 x 22.875 at (1023.047, 381.219) | 49.906 x 49.906 at (2568.297, 976.719) |
| chrome gap (fullscreen bottom to gear top) | 7.828 px (1.6vmin 7.84) | 19.578 px (1.6vmin 19.584) |
| right edge vs gear right edge | equal (1056.484) | equal (2641.25) |
| right margin / gear bottom margin | 23.516 px (4.8vmin 23.52) | 58.75 px (4.8vmin 58.752) |
| edit-mode indicator (`EDIT MODE`) | 55.063 x 12 at (949.594, 438.484), slack 16.719 left of the column, 7.828 gap to the gear | 80.75 x 17.594 at (2444.922, 1108.453), slack 112.25, 19.578 gap |
| overlaps (fullscreen vs gear / indicator / settings host / grid / every slot) | 0 | 0 |
| gear, indicator, grid, free-column boxes and scroll sizes | identical to the baseline (also with the host `hidden` or absent) | identical |

Expected box of the fullscreen button for specs: `x = innerWidth - blockMarginPx - settingsSizePx`, `y = innerHeight - blockMarginPx - settingsSizePx (gear) - chromeGapPx - settingsSizePx`, side `settingsSizePx` (44 / 96 px), where `blockMarginPx` 23.52 / 58.752, `settingsSizePx` 44 / 96, `chromeGapPx` 7.84 / 19.584 (computed DOM values differ by < 0.02 px; tolerance 0.5 px).

## Controller and environment (`View/Fullscreen/FullscreenController.ts`)

No `HTMLElement` in this file; pure logic plus a thin `Document` adapter:

```ts
export type FullscreenState = 'enter' | 'exit';

export const FULLSCREEN_STATE_ATTRIBUTE = 'data-fullscreen-state';
export const FULLSCREEN_CHANGE_EVENT = 'fullscreenchange';
export const ENTER_FULLSCREEN_LABEL = 'Enter fullscreen';
export const EXIT_FULLSCREEN_LABEL = 'Exit fullscreen';

export interface FullscreenEnvironment {
  readonly isSupported: boolean;
  isFullscreen(): boolean;
  enter(): Promise<void>;
  exit(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

export interface FullscreenPresenter {
  showState(state: FullscreenState): void;
  hide(): void;
}

export function fullscreenLabel(state: FullscreenState): string;

export default class FullscreenController {
  constructor(environment: FullscreenEnvironment, presenter: FullscreenPresenter);
  start(): void;
  stop(): void;
  toggle(): void;
}

export function createFullscreenEnvironment(document: Document): FullscreenEnvironment;
```

- `createFullscreenEnvironment`: `const root = document.documentElement;`, `isSupported` is `document.fullscreenEnabled === true && root !== null && typeof root.requestFullscreen === 'function' && typeof document.exitFullscreen === 'function'` (the API check covers browsers without the API; `fullscreenEnabled` also hides the button when the browser blocks fullscreen, e.g. in a frame without permission). `isFullscreen()` is `document.fullscreenElement !== null`. `enter()` calls `root.requestFullscreen()` **synchronously** inside `try`/`catch` and returns `Promise.resolve(request)` or, on a synchronous throw, `Promise.reject(error)`; `exit()` does the same with `document.exitFullscreen()` — the synchronous call keeps the click handler's user activation (no microtask deferral), and the try/catch still guarantees a promise so the controller only ever handles promises. The request is always for `document.documentElement` (the whole page). `subscribe(listener)` adds a `fullscreenchange` listener on the document and returns the remover.
- `FullscreenController.start()`: idempotent while started. Unsupported → `presenter.hide()`, nothing subscribed, `toggle()` is a no-op. Supported → subscribes to the environment and immediately publishes `showState(isFullscreen() ? 'exit' : 'enter')` (initial state from `document.fullscreenElement`, so an element that connects while fullscreen shows the exit state).
- `toggle()`: no-op when not started; calls `environment.exit()` when `isFullscreen()` else `environment.enter()`, and swallows any rejection with `.catch(() => undefined)`. The state is only ever updated by `publish()` (initial call and every `fullscreenchange` event): a refused request fires no event, so the button stays in the enter state and nothing is logged; an external exit (Escape, back gesture, system, `document.exitFullscreen()`) fires `fullscreenchange` and resets the state.
- `stop()`: unsubscribes; a later `start()` (reconnect) subscribes and publishes again.
- `fullscreenLabel('enter') === 'Enter fullscreen'`, `('exit') === 'Exit fullscreen'`.

## Element (`View/Fullscreen/FullscreenButtonView.ts`)

```ts
export const DECK_FULLSCREEN_BUTTON_TAG_NAME = 'deck-fullscreen-button';
export default class FullscreenButtonView extends HTMLElement
```

- `connectedCallback()` is reconnect-safe: when the host has no children (`childElementCount === 0`), it appends the button once: `<button type="button" aria-label="Enter fullscreen">` containing `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="<enter path>"></path></svg>`; only when `controller === undefined` does it create the controller with `createFullscreenEnvironment(this.ownerDocument)` and the presenter `{ showState, hide }` and attach the button click listener (`controller.toggle()`); then it calls `controller.start()` on every connect. A second connect therefore never appends a second button or a duplicate click listener, and `stop()` clears the stored unsubscribe before calling it so the next `start()` subscribes cleanly. `disconnectedCallback()` calls `controller.stop()`.
- `showState(state)`: `this.hidden = false`; `this.setAttribute('data-fullscreen-state', state)`; button `aria-label` = `fullscreenLabel(state)`; path `d` = enter icon path for `'enter'`, exit icon path for `'exit'`.
- `hide()`: `this.hidden = true` (host attribute; the `[hidden]` CSS rule removes the box and the button from the focus order). Before the element is defined nothing renders; if JS never defines it, no button appears.
- Icons (Material Design `fullscreen` / `fullscreen_exit`, 24 x 24, `fill="currentColor"`; the README `## Assets` sentence for the Material settings glyph is extended to name the fullscreen enter/exit glyphs under the same Apache-2.0 note):
  - enter: `M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z`
  - exit: `M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z`
- Helper lookups (`button`, `iconPath`) throw named errors when the expected child is missing, like `SettingsButtonView`.

## Accessibility and focus order

- Accessible name states the action and changes with the state: `Enter fullscreen` / `Exit fullscreen` (`aria-label` on the native `<button>`). No `aria-pressed`: the control is a momentary action whose label already names what a tap does; a pressed state would add a redundant "pressed/not pressed" announcement and is usually reserved for toggles whose label stays constant.
- The SVG icon is `aria-hidden="true"` and `focusable="false"` (decorative, hidden from AT); the button has no text content (body text walk stays empty).
- DOM order `deck-grid`, `deck-fullscreen-button`, `deck-settings-button` gives the Tab order: tile buttons (edit mode: 21 edit buttons), fullscreen button, settings button; the settings button remains the last focusable control, so Tab from it leaves the page as before. Focus ring: the global `:focus-visible` outline (`2px solid #4db8ff`, offset `2px`), inside the viewport at both viewports (probed: 3.4 px clear of the right/top edges at least: right edge 1056.484 + 4 = 1060.5 < 1080, top 370.656 - 4 = 366.7 > 0).
- Available in normal and edit mode; entering fullscreen from edit mode leaves edit mode and the open picker state untouched (the click is not a slot tap).

## Test strategy

### Node unit tests (`src/Application/Deck/View/Fullscreen/FullscreenController.test.ts`, `npm test`)

`tsconfig.view-tests.json` include gains `src/Application/Deck/View/Fullscreen/**/*.ts` (`build:view` emits the controller, the element and the test; `node --test "build/**/*.test.js"` runs the test; the test imports the controller only, never the element, so no `HTMLElement` global is needed). Fake environment + fake presenter for the controller; a plain fake document object (cast to `Document`) for `createFullscreenEnvironment`; no global `document` is defined (asserted as in the other view tests). Cases:

1. unsupported environment: `start()` → `hide()` once, no subscription, `toggle()` does nothing, `fullscreenLabel('enter')`/`('exit')` are the two labels.
2. supported, not fullscreen: `start()` publishes `'enter'` and subscribes once; a second `start()` does not subscribe again.
3. toggle from enter: calls `enter()` once, not `exit()`; the state stays `'enter'` until a `fullscreenchange` (the fake sets fullscreen and fires the listener → `'exit'`), label `Exit fullscreen`.
4. toggle from exit: after fullscreen true, `toggle()` calls `exit()`; change to false → `'enter'`, label `Enter fullscreen`.
5. external exit: subscribed listener with fullscreen false → `'enter'` without any `toggle()`.
6. refused request: `enter()` returns a rejected promise → no unhandled rejection, no throw, presenter not called with a new state (stays `'enter'`).
7. `stop()`: unsubscribes (the captured listener is removed, later change events do not reach the presenter), `toggle()` is a no-op; `start()` again re-subscribes and publishes the current state.
8. `createFullscreenEnvironment`: support true only with `fullscreenEnabled === true`, a non-null `documentElement`, a `requestFullscreen` function and an `exitFullscreen` function (each missing/false case → false); `isFullscreen` maps `fullscreenElement` null/object; `enter` invokes `documentElement.requestFullscreen` synchronously in the same call stack and passes through resolve and reject (including a synchronous throw becoming a rejection); `exit` does the same with `exitFullscreen`; `subscribe` registers a `fullscreenchange` listener on the fake document, the listener calls back, and the returned function removes it.

`tsconfig.view-tests.json` already sets `"lib": ["ES2024", "DOM", "DOM.Iterable"]`, so the extended include compiles the element file too (it is never imported by the Node test).

### Playwright spec (`test/functional/fullscreen-button.spec.ts`, new)

Own `test = base.extend<{ pageErrors: string[] }>` with the `recordPageErrors` auto fixture (not the support `test`, because the support fixture's `accessibilitySmoke` expects the supported page and the missing-API page has no fullscreen button). Uses `openDeck`, `openDeckAt`, `VIEWPORTS`, `boxOf`, `boxListOf`, `intersects`, `isInside`, `expectClose`, `viewportMetricsOf`, `SLOT_COUNT` from `support/deckPage.ts` and `settingsSizePx`, `blockMarginPx`, `chromeGapPx` (new) from `support/deckLook.ts`. Probes (Chromium 161 / Playwright 1.66.1, headless, 2026-12-30): `document.fullscreenEnabled === true`; a real `page.click()` gives user activation, `requestFullscreen()` resolves, `fullscreenchange` fires and `document.fullscreenElement === document.documentElement`; clicking again exits and fires the event; `document.exitFullscreen()` from `page.evaluate` exits and fires the event; `page.keyboard.press('Escape')` does **not** exit fullscreen in headless Chromium (no event, element stays) — the external exit is therefore driven with `document.exitFullscreen()` (the same `fullscreenchange` path Escape/back/system use in a real browser; the Escape key remains a manual phone check); overriding `Element.prototype.requestFullscreen` to return a rejected `NotAllowedError` promise causes no page or console error when the click handler swallows it; deleting `requestFullscreen`/`exitFullscreen` and `fullscreenEnabled` makes the feature detection false.

1. **AC 1 — placement and chrome look, both viewports, normal and edit mode**: on the demo 8429 page (inside `for (const viewport of VIEWPORTS)` + `test.use({ viewport })`): `getByRole('button', { name: 'Enter fullscreen' })` count 1 and visible; box `expectClose` to `settingsSizePx` (44 / 96 px) and >= 44; right edge equal to the gear's right edge (`boxOf(getByRole('button', { name: 'Settings' }))`); gap to the gear top `expectClose` to `chromeGapPx` (7.84 / 19.584); box right edge `expectClose` to `innerWidth - blockMarginPx`; CSS `border-radius` `50%`, `background-color` `rgba(0, 0, 0, 0)`, `color` `rgb(199, 211, 224)` (same as the gear); icon `svg` visible, 52 % of the button, `aria-hidden="true"`, `focusable="false"`, inside the button; no intersection of the fullscreen button with the gear, the grid, the settings host or any of the 21 slots; inside the free column (x >= grid right edge - 0.5) and the viewport; text walk empty. Enter edit mode (click `Settings`, indicator `EDIT MODE`): fullscreen button box unchanged, `EDIT MODE` box non-empty and left of the gear, no intersection with the fullscreen button; leave edit mode. Focus: blur, Tab focuses `Enter fullscreen` with computed `outline-style: solid`, `outline-width: 2px`, `outline-color: rgb(77, 184, 255)`, `outline-offset: 2px`, outline inside the viewport; next Tab focuses `Settings`.
2. **AC 2 / AC 3 — enter and exit by tap, both viewports**: click `Enter fullscreen` → `document.fullscreenElement === document.documentElement`, `deck-fullscreen-button` `data-fullscreen-state="exit"`, button accessible name `Exit fullscreen`, icon path `d` equals the exit path; click `Exit fullscreen` → `fullscreenElement === null`, `data-fullscreen-state="enter"`, name `Enter fullscreen`, path equals the enter path; `fullscreenchange` count recorded through an init script or `document.addEventListener` in the page (two events).
3. **AC 4 — external exit, both viewports**: click enter → fullscreen; `page.evaluate(() => document.exitFullscreen())` → state `enter`, name `Enter fullscreen`, no click on the button.
4. **AC 5 — refused request (one viewport)**: `page.addInitScript` replaces `Element.prototype.requestFullscreen` with `() => Promise.reject(new DOMException('Fullscreen request denied', 'NotAllowedError'))`; open the deck; click the button → no page or console error (`pageErrors` `[]`), state stays `enter`, name stays `Enter fullscreen`, `fullscreenElement === null`.
5. **AC 6 — missing API (one viewport)**: `page.addInitScript` deletes `Element.prototype.requestFullscreen` and `Document.prototype.exitFullscreen` and defines `Document.prototype.fullscreenEnabled` as `undefined`; open the deck → `getByRole('button', { name: /fullscreen/i })` count 0, host `deck-fullscreen-button` has the `hidden` attribute and a zero box, no errors; the gear box, grid box, edit-mode indicator and all slot boxes equal the expected geometry (bottom-right gear at 44/96 px, bottom margin `blockMarginPx`, free column `freeColumnWidthPx`); the only focusable control is `Settings` (a local check: one `button` in the page).
6. **AC 7** is covered by test 1 (focus ring, accessible name, decorative icon `aria-hidden`) and by the behaviour in edit mode (test 1 enters edit mode; adding the click in edit mode to test 2 or a short check in test 1 that the button still enters fullscreen while editing and leaves `data-edit-mode="on"` on the page).

### Existing specs and support updates (same task; enumerated)

- `test/functional/support/deckPage.ts`: `expectAccessibilitySmoke` — fullscreen button `getByRole('button', { name: 'Enter fullscreen' })` count 1 with that accessible name; `focusableControlsOf(page)` equals `[{ tag: 'button', inSettingsButton: false }, { tag: 'button', inSettingsButton: true }]`; clear focus + Tab → fullscreen button focused and its focus outline inside the viewport; next Tab → `Settings` focused and its outline inside the viewport; the existing three extra Tabs stay outside slots. Generalize the private `expectSettingsFocusOutlineInsideViewport(locator)` name (behaviour unchanged).
- `test/functional/support/deckLook.ts`: add `CHROME_GAP_VMIN = 1.6`, `CHROME_GAP_MIN_PX = 6`, `CHROME_GAP_MAX_PX = 20` and `export function chromeGapPx(viewportSize: ViewportSize): number` (clamp; 7.84 / 19.584 px).
- `test/functional/story-1-acceptance.spec.ts`: L128 and L162 `deckPageChildTags` → `['deck-grid', 'deck-fullscreen-button', 'deck-settings-button']`; L182 imagery → `[{ tag: 'svg', inSettingsButton: false }, { tag: 'svg', inSettingsButton: true }]`.
- `test/functional/deck-look-layout.spec.ts`: L62 `DECK_PAGE_CHILDREN` → three entries; L63-69 `DECK_CUSTOM_TAGS` → `['deck-fullscreen-button', 'deck-grid', 'deck-page', 'deck-settings-button', 'deck-slot', 'edit-mode-indicator']`; L286 imagery → two entries.
- `test/functional/deck-look-acceptance.spec.ts`: L335 `DECK_PAGE_CHILDREN` → three entries; L336-342 `DECK_CUSTOM_TAGS` → six entries (add `deck-fullscreen-button` first); L1299 imagery → two entries. The Tab assertions at L1644-1664 (Settings stays last: after Settings Tab → `body`, then the 21 edit buttons) and L1723-1754 (blur, Tab 1..3 = GEAR, DECOUPLE, first operator tile: `deck-grid` still first) stay unchanged.
- `test/functional/deck-look-glass.spec.ts`: L978-980 imagery → two entries (message: body imagery is the fullscreen and settings SVGs).
- `test/functional/deck-layout.spec.ts`: L122 `deckPageChildTags` → three entries; L125-129 first-Tab test → first Tab focuses `Enter fullscreen`, second Tab focuses `Settings`, next Tab leaves the slots.
- `test/functional/pwa-acceptance.spec.ts`: L61 `SETTINGS_IMAGERY` → two imagery entries; L62 `FOCUSABLE_SETTINGS_CONTROL` → `[{ tag: 'button', inSettingsButton: false }, { tag: 'button', inSettingsButton: true }]`; L63 children → three entries; assertions at L222, L439-442 follow the constants.
- `test/functional/pwa-service-worker.spec.ts`: L44-45 constants (three children, two imagery entries); L264 focusables → two entries.
- `test/functional/pwa-manifest.spec.ts`: L136 imagery → two entries.
- `test/functional/story-6-acceptance.spec.ts`: L829-844 keyboard order on the GEAR deck: Tab 1 → GEAR tile button, Tab 2 → `Enter fullscreen`, Tab 3 → `Settings`.
- `test/functional/story-7-acceptance.spec.ts`: L875-899 keyboard order on the shared deck: after the slot tabs, Tab → `Enter fullscreen` focused, next Tab → `Settings` focused.
- Unaffected (no edit): the harness specs (`HARNESS_HTML` has no fullscreen element; `edit-mode-harness`, `story-6/7/8` harness tests, `picker-harness`, `fuel-harness`, `operator-mode-harness`, `gear-toggle-harness`, `decouple-toggle-harness`, `deck-look-tile` harness parts); the insecure-origin test in `pwa-service-worker.spec.ts` (route-fulfilled `dist/site` page shows the button, its request log and slot assertions unchanged); `test/functional/pwa-https.spec.ts` (compares two pages of the same build by equality; no literal children/imagery list) — do not edit it (Task 10 in review); `story-8`, `story-9`, `story-4`, `story-5`, `story-3` (only name-scoped button queries and `[data-slot-edit]` counts); `deck-view-harness.spec.ts` error array (no new required child in `DeckPageView`).

## README

`README.md` `## Assets`: extend the Material Design sentence to cover the fullscreen glyphs: "The settings button's glyph and the fullscreen button's enter and exit glyphs are Material Design icons (`settings`, `fullscreen`, `fullscreen_exit`), licensed under the Apache License 2.0 (`LICENSES/Apache-2.0.txt`)."

## Acceptance-criteria coverage

| AC | Where |
| --- | --- |
| 1 — button directly above the settings button, free right column, right-aligned with the gear, same round shape and touch target, no overlap with settings button / indicator / grid at both viewports | Task 01: CSS placement; new spec test 1 (both viewports, normal + edit mode); `deck-look-layout` / `deck-look-acceptance` geometry pins still green (gear/indicator/grid unchanged) |
| 2 — tap enters fullscreen, exit state with icon + accessible name | new spec test 2 (both viewports); controller tests 2-3; unit label/path assertions |
| 3 — tap exits | new spec test 2; controller test 4 |
| 4 — external exit resets the state | new spec test 3 (`document.exitFullscreen()`, the `fullscreenchange` path; headless Escape probe recorded); controller test 5 |
| 5 — refused request, no page error, stays enter | new spec test 4; controller test 6 (rejection swallowed) |
| 6 — no fullscreen API, button not shown, deck as before | new spec test 5 (hidden host, zero box, geometry = expected, only Settings focusable); controller test 1; CSS `[hidden]` rule; probed baseline equality |
| 7 — focus ring, accessible name, decorative icon hidden from AT, same in normal and edit mode | new spec test 1 (focus outline, name, `aria-hidden`/`focusable` SVG, edit mode) ; `expectAccessibilitySmoke` in every real-page support spec |

## Decisions and rejected alternatives

- **New sibling custom element `deck-fullscreen-button` (not a second button inside `deck-settings-button`)**: keeps the edit-mode indicator row intact (`edit-mode-indicator` + gear as today), keeps `deck-settings-button button` selecting the gear only, keeps `DeckPageView` untouched, and gives the element its own lifecycle/listener cleanup. Rejected: putting the button inside `deck-settings-button` (breaks `deck-settings-button button` selectors and the settings semantics; the indicator row and the fullscreen button would share a flex row), wrapping both in a new container element (changes the page-children contract and the `DeckPageView` lookups for no gain).
- **Grid rows `minmax(0, 1fr) auto auto` on `deck-page` with explicit `grid-column/grid-row` placements and one `--chrome-gap`**: right-alignment is the same column edge minus `--deck-block-margin` as the gear, the vertical gap is the settings row's own gap token, and the grid spans all rows so its centring is unchanged; the button is in the free column and never overlaps the grid. Rejected: absolute positioning above the gear (fixed offset from the bottom, brittle against `--settings-size`), a flex wrapper, a duplicated height formula in the button's margin.
- **Button self-contained: controller + environment adapter, element is a thin shell**: the controller and `createFullscreenEnvironment` are plain classes/functions testable in Node with fakes (`HTMLElement` subclasses cannot be imported in Node); the element only builds DOM, wires the click and exposes `showState`/`hide`. Rejected: all logic inside the custom element (no unit tests; `build:view` could not import it in Node), adding a new controller layer outside `Application/Deck/View` (over-engineering for a two-function browser API).
- **State from `document.fullscreenElement` and `fullscreenchange` only; request/exit promises caught and ignored**: a refused request fires no event, so the enter state is kept without extra branching; external exits always fire `fullscreenchange`; the state is never optimistically flipped. Rejected: setting the state right after the promise resolves (diverges from the document during transition; extra race handling), logging errors (AC 5: no error on the page).
- **Dynamic `aria-label` (`Enter fullscreen` / `Exit fullscreen`), no `aria-pressed`**: the label states the action (AC 2) and stays meaningful for AT; a pressed state would be redundant and wrong for a momentary action. Rejected: static label `Fullscreen` + `aria-pressed` (does not "state the action"), icon-only button with title (no accessible name).
- **DOM order `deck-grid`, `deck-fullscreen-button`, `deck-settings-button` (Tab: fullscreen → settings)**: matches visual top-to-bottom reading order; the settings button stays the last focus stop so the existing "Tab leaves the page from Settings" behaviour holds; only the first-Tab expectations and the two keyboard-order lists change. Rejected: DOM order grid → settings → fullscreen with CSS `order`/grid placement (visual order above the gear would not match source order; keyboard would pass the gear before the button above it).
- **Plain chrome like the gear, no glass**: both controls are transparent icon buttons outside the tiles; the glass finish story explicitly excludes the gear button. Rejected: a glass/round token surface (not asked; would introduce a new surface).
- **Icons: Material `fullscreen` / `fullscreen_exit` paths, README attribution extended**: consistent with the Material settings glyph and its Apache-2.0 licence already in the repository; one `d` swap per state. Rejected: own hand-drawn glyphs (no benefit), a mask-image icon asset (new copied asset and request for a 24 x 24 inline path).
- **`hidden` host when unsupported (with `deck-fullscreen-button[hidden] { display: none; }`), feature detection `fullscreenEnabled && requestFullscreen && exitFullscreen`**: the element stays in the DOM in a zero-box state, the deck looks as before (probed equal to baseline), no button focusable; detection also hides the button where the browser blocks fullscreen. Rejected: removing the element from the DOM (loses the upgrade path; a later connect would be needed), rendering the button disabled (AC 6 says not shown).
- **Harness left without the element**: the harness is the plugin test bed; adding the button there would churn its Tab-order and geometry tests for no product coverage; the real-page specs cover the button.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) on 2026-12-30 with the design, the probed boxes and fullscreen behaviour, the test plan and the nine open points; answered "Yes — build it this way" (all points agreed: DOM order before Settings for WCAG 2.4.3, sibling grid rows + `--chrome-gap`, dynamic label without `aria-pressed`, controller/environment split, Material glyphs + README note, hiding on `fullscreenEnabled === false`, one M task, external exit via `document.exitFullscreen()`, live in edit mode). Catches taken in: call `requestFullscreen()`/`exitFullscreen()` synchronously inside `try`/`catch` (returning `Promise.resolve(...)`/`Promise.reject(error)`) instead of deferring into a microtask, to keep the click's user activation reliably; guard `document.documentElement` against null in `isSupported`; make `connectedCallback` reconnect-safe (button/controller/listener created once, `stop()` clears the stored unsubscribe before calling it); inject the missing-API and refused-request overrides with `page.addInitScript` before navigation; in the edit-mode part of the AC 2/3 test also assert zero `/action` and zero `/layout` requests. Verified in the tree: `tsconfig.view-tests.json` already has the DOM lib for the extended include; no `:nth-child(2)`/`children[1]` selector or index targets `deck-settings-button` or the `deck-page` children; the new element stays on one line with no text node; `pwa-https.spec.ts` stays green because both pages serve the same `dist/site` build.

## Feasibility

Verdict: **feasible**.

- No Blocker; no new dependency; no Core, Application-service, server, manifest, worker or plugin change. Files: `View/Fullscreen/FullscreenController.ts` (new), `View/Fullscreen/FullscreenButtonView.ts` (new), `View/Fullscreen/FullscreenController.test.ts` (new), `View/index.html`, `View/deck.css`, `CompositionRoot/BrowserMain.ts`, `tsconfig.view-tests.json`, `README.md`, `test/functional/support/deckPage.ts`, `test/functional/support/deckLook.ts`, `test/functional/fullscreen-button.spec.ts` (new), and the enumerated assertion updates in `story-1`, `deck-look-layout`, `deck-look-acceptance`, `deck-look-glass`, `deck-layout`, `pwa-acceptance`, `pwa-service-worker`, `pwa-manifest`, `story-6`, `story-7`.
- Caveat: headless Chromium supports the Fullscreen API on a real click but does not exit on `Escape`; the external-exit test uses `document.exitFullscreen()` (same event path), so the Escape/back-gesture exit and the actual fullscreen presentation stay a manual phone/desktop check.
- Caveat: the installed PWA already runs in `display: fullscreen`; the button is for the browser view over HTTP/HTTPS (browser chrome hidden by fullscreen) — no manifest change is made.
- Risk: the auto `accessibilitySmoke` fixture in `support/deckPage.ts` runs after every test of six specs and must be updated in the same change; the first-Tab and keyboard-order assertions (`deck-layout`, `story-6`, `story-7`) encode the old single-focusable order and change with the DOM order choice.
- Risk: the new spec's fullscreen enter/exit leaves the page in fullscreen if a test fails midway; closing the Playwright context resets it, and the tests never share a page.
