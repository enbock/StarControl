# Task 01 - Fullscreen button above the settings button

Contract version: v1

## Dependencies

- None. Builds on the committed View layer (`src/Application/Deck/View/`: `SettingsButtonView.ts`, `DeckPageView.ts`, `deck.css`, `index.html`, `BrowserMain.ts`), the 21-slot v5 layout (`--free-column-width: 30vmin`, `--settings-size: clamp(44px, 8vmin, 96px)`, `--deck-block-margin: 4.8vmin`, `--gear-color: #c7d3e0`), the functional support (`test/functional/support/deckPage.ts`, `support/deckLook.ts`) and the `Buttons/` view unit-test style (`ButtonFace.test.ts`).
- Reference only (read, do not modify): `docs/StarControl/FullscreenToggle/Stories/FullscreenButton/FullscreenButton.story.md` (7 ACs) and `FullscreenButton.architecture.md` (contract v1: DOM/CSS, controller, probe numbers, test plan, AC coverage).
- `test/functional/pwa-https.spec.ts` (PwaInstall Task 10, under review) must not be edited: it compares two pages of the same build by equality and is unaffected.

## Size

M - one new folder (`View/Fullscreen/`: controller + environment adapter, element, unit tests), CSS column placement, three small wiring edits (`index.html`, `BrowserMain.ts`, `tsconfig.view-tests.json`), one README sentence, one new Playwright spec and enumerated assertion updates in ten existing specs/support files; no Core/Application-service/server change, no dependency.

## Progress

- [x] Done (2026-12-30)

## Goal

Add a round fullscreen button (`deck-fullscreen-button`) directly above the settings gear in the free right column, right-aligned with the gear, same round shape and `--settings-size` / >= 44 px touch target, plain chrome in `--gear-color` with the gear's focus ring, without overlapping the settings button, the edit-mode indicator or the tile grid at both viewports. Tapping it enters fullscreen (`document.documentElement.requestFullscreen()`), changes the state to exit (`Exit fullscreen` label, exit icon, `data-fullscreen-state="exit"`); tapping again exits; an external exit (`fullscreenchange`) resets the enter state; a refused request shows no error and keeps the enter state; without the fullscreen API the host is `hidden` and the deck looks as before. Works in normal and edit mode. The DOM order is `deck-grid`, `deck-fullscreen-button`, `deck-settings-button` (Tab: fullscreen button, then settings).

Out of scope: automatic fullscreen, orientation lock/wake lock, manifest display change, a keyboard shortcut, a fullscreen control elsewhere, hiding page controls in fullscreen, glass on the button, any change to `DeckPageView`, `SettingsButtonView`, the deck-view harness or the picker.

## Files to create / change

- `src/Application/Deck/View/Fullscreen/FullscreenController.ts` (new)
- `src/Application/Deck/View/Fullscreen/FullscreenButtonView.ts` (new)
- `src/Application/Deck/View/Fullscreen/FullscreenController.test.ts` (new)
- `src/Application/Deck/View/index.html` (modify)
- `src/Application/Deck/View/deck.css` (modify)
- `src/CompositionRoot/BrowserMain.ts` (modify)
- `tsconfig.view-tests.json` (modify)
- `README.md` (modify: `## Assets` Material icon sentence)
- `test/functional/support/deckPage.ts` (modify: `expectAccessibilitySmoke` and its private outline helper)
- `test/functional/support/deckLook.ts` (modify: `chromeGapPx`)
- `test/functional/fullscreen-button.spec.ts` (new)
- `test/functional/story-1-acceptance.spec.ts`, `deck-look-layout.spec.ts`, `deck-look-acceptance.spec.ts`, `deck-look-glass.spec.ts`, `deck-layout.spec.ts`, `pwa-acceptance.spec.ts`, `pwa-service-worker.spec.ts`, `pwa-manifest.spec.ts`, `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts` (modify the enumerated assertions only)

## Implementation instructions

### `src/Application/Deck/View/Fullscreen/FullscreenController.ts` (new)

No `HTMLElement`, no global `document`: pure logic plus a thin `Document` adapter. No comment. Exact public surface:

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

Behaviour:

- `fullscreenLabel('enter')` returns `ENTER_FULLSCREEN_LABEL`, `fullscreenLabel('exit')` returns `EXIT_FULLSCREEN_LABEL`.
- `createFullscreenEnvironment(document)`: `const root = document.documentElement;`. `isSupported` is `document.fullscreenEnabled === true && root !== null && typeof root.requestFullscreen === 'function' && typeof document.exitFullscreen === 'function'`. `isFullscreen: () => document.fullscreenElement !== null`. `enter` and `exit` call the API **synchronously** inside `try`/`catch` so the click's user activation is preserved, and still always return a promise:

```ts
const request = (call: () => Promise<void>): Promise<void> => {
  try {
    return Promise.resolve(call());
  } catch (error) {
    return Promise.reject(error);
  }
};
```

  `enter: () => request(() => root.requestFullscreen())`, `exit: () => request(() => document.exitFullscreen())`. Do not defer the call into a microtask (`Promise.resolve().then(...)`). `subscribe(listener)`: create `handleChange = (): void => listener();`, `document.addEventListener(FULLSCREEN_CHANGE_EVENT, handleChange)`, return `() => document.removeEventListener(FULLSCREEN_CHANGE_EVENT, handleChange)`.
- `FullscreenController` holds `environment`, `presenter` and `private unsubscribe: (() => void) | undefined`.
  - `start()`: if `unsubscribe !== undefined` return (idempotent). If `!environment.isSupported` call `presenter.hide()` and return (`unsubscribe` stays undefined, nothing subscribed). Otherwise `unsubscribe = environment.subscribe(() => this.publish())` and `this.publish()`.
  - `stop()`: take `unsubscribe`, set the field to `undefined`, call it when defined.
  - `toggle()`: if `unsubscribe === undefined` return (not started or unsupported). Otherwise `const pending = this.environment.isFullscreen() ? this.environment.exit() : this.environment.enter(); void pending.catch(() => undefined);`. The state is never set here.
  - `publish()` (private): `this.presenter.showState(this.environment.isFullscreen() ? 'exit' : 'enter')`.
- The state changes only through `publish()` (start and every `fullscreenchange`): a refused request fires no event, so the button keeps the enter state; an external exit fires the event and resets it.

### `src/Application/Deck/View/Fullscreen/FullscreenButtonView.ts` (new)

- `import FullscreenController, { ENTER_FULLSCREEN_LABEL, FULLSCREEN_STATE_ATTRIBUTE, createFullscreenEnvironment, fullscreenLabel } from './FullscreenController.js';` and `import type { FullscreenState } from './FullscreenController.js';` (`verbatimModuleSyntax`).
- `export const DECK_FULLSCREEN_BUTTON_TAG_NAME = 'deck-fullscreen-button';`
- Constants (named, no magic numbers/strings): `BUTTON_TAG_NAME = 'button'`, `PATH_TAG_NAME = 'path'`, `ICON_TAG_NAME = 'svg'`, `SVG_NAMESPACE = 'http://www.w3.org/2000/svg'`, `ICON_VIEW_BOX = '0 0 24 24'`, `ENTER_ICON_PATH = 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z'`, `EXIT_ICON_PATH = 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z'`, `LABEL_ATTRIBUTE = 'aria-label'`, `DECORATIVE_ICON_ATTRIBUTE = 'aria-hidden'`, `FOCUSABLE_ATTRIBUTE = 'focusable'`, `HIDDEN_FROM_AT_VALUE = 'true'`, `NOT_FOCUSABLE_VALUE = 'false'`, `FILL_ATTRIBUTE = 'fill'`, `CURRENT_COLOR_VALUE = 'currentColor'`, `PATH_DATA_ATTRIBUTE = 'd'`, `VIEW_BOX_ATTRIBUTE = 'viewBox'`, `BUTTON_TYPE_ATTRIBUTE = 'type'`, `BUTTON_TYPE_VALUE = 'button'`.
- `export default class FullscreenButtonView extends HTMLElement`:
  - `private controller: FullscreenController | undefined;`
  - `connectedCallback(): void`: reconnect-safe - if `this.childElementCount === 0` append `createFullscreenButton()` (a second connect never appends a second button); if `this.controller === undefined` create `new FullscreenController(createFullscreenEnvironment(this.ownerDocument), { showState: (state) => this.showState(state), hide: () => { this.hidden = true; } })` and `this.button().addEventListener('click', this.handleClick)` (one click listener only); then `this.controller.start()` (on every connect, so a reconnect re-subscribes). `stop()` clears `this.unsubscribe` before calling it, so the reconnect's `start()` subscribes cleanly.
  - `disconnectedCallback(): void`: `this.controller?.stop();`.
  - `private readonly handleClick = (): void => { this.controller?.toggle(); };`
  - `private showState(state: FullscreenState): void`: `this.hidden = false; this.setAttribute(FULLSCREEN_STATE_ATTRIBUTE, state); this.button().setAttribute(LABEL_ATTRIBUTE, fullscreenLabel(state)); this.iconPath().setAttribute(PATH_DATA_ATTRIBUTE, state === 'enter' ? ENTER_ICON_PATH : EXIT_ICON_PATH);`
  - `private button(): HTMLButtonElement`: `querySelector(BUTTON_TAG_NAME)`, throw `new Error('<deck-fullscreen-button> requires a <button> child element')` when null.
  - `private iconPath(): SVGPathElement`: `querySelector(PATH_TAG_NAME)`, check `instanceof SVGPathElement`, throw `new Error('<deck-fullscreen-button> requires a <path> icon element')` otherwise.
- Module functions (same pattern as `SettingsButtonView.ts`): `createFullscreenButton()` creates a `<button>` with `type="button"` and `aria-label` `ENTER_FULLSCREEN_LABEL`, appends the icon; `createFullscreenIcon()` creates the SVG with `viewBox="0 0 24 24"`, `aria-hidden="true"`, `focusable="false"`, appends the path; `createFullscreenPath()` creates the `<path>` with `fill="currentColor"` and `d` `ENTER_ICON_PATH`. No comment.

### `src/Application/Deck/View/index.html` (modify)

Insert one line between `</deck-grid>` and `<deck-settings-button></deck-settings-button>`:

```html
      <deck-fullscreen-button></deck-fullscreen-button>
```

Keep the element on one line with no whitespace or text inside it (the body text walk must stay empty). The `deck-page` children are then `deck-grid`, `deck-fullscreen-button`, `deck-settings-button` (in that order); nothing else in the HTML changes. No `:nth-child(2)` or `children[1]` selector or index targets `deck-settings-button` or the `deck-page` children anywhere in the repository (checked), so moving the settings element to child index 2 breaks nothing.

### `src/Application/Deck/View/deck.css` (modify)

Anchor on the quoted existing rules; keep every other declaration unchanged:

1. `:root` (after `--settings-size: clamp(44px, 8vmin, 96px);`, line 38): add `--chrome-gap: clamp(6px, 1.6vmin, 20px);`.
2. `deck-page` (lines 107-116): add `grid-template-rows: minmax(0, 1fr) auto auto;` and `row-gap: var(--chrome-gap);` (keep the two columns and every other property).
3. `deck-grid` (lines 118-130): add `grid-column: 1;` and `grid-row: 1 / -1;`.
4. `deck-settings-button` (lines 546-554): change `gap: clamp(6px, 1.6vmin, 20px);` to `gap: var(--chrome-gap);` and add `grid-column: 2;` and `grid-row: 3;`.
5. After the `deck-settings-button svg` rule (lines 571-574) and before `:focus-visible` (line 576), add:

```css
deck-fullscreen-button {
  display: block;
  grid-column: 2;
  grid-row: 2;
  justify-self: end;
  margin-inline-end: var(--deck-block-margin);
}

deck-fullscreen-button[hidden] {
  display: none;
}

deck-fullscreen-button button {
  display: grid;
  place-items: center;
  inline-size: var(--settings-size);
  block-size: var(--settings-size);
  min-inline-size: 44px;
  min-block-size: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--gear-color);
  cursor: pointer;
}

deck-fullscreen-button svg {
  inline-size: 52%;
  block-size: 52%;
}
```

- No other CSS change: the global `:focus-visible` rule gives the focus ring, the `@supports (backdrop-filter…)` glass block is not touched, the edit-mode indicator rules are not touched. No glass, no new colour.

Expected numbers (probed Chromium 161 / Playwright 1.66.1 at both viewports; record the measured DOM values in Implementation Notes):

| Element | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| free right column (`deck-settings-button` host box) | x 932.875, 147.125 wide | x 2332.672, 367.328 wide |
| gear button | 44 x 44 at (1012.484, 422.484), right 1056.484, bottom 466.484 | 96 x 96 at (2545.25, 1069.25), right 2641.25, bottom 1165.25 |
| fullscreen button | 44 x 44 at (1012.484, 370.656), right 1056.484, bottom 414.656 | 96 x 96 at (2545.25, 953.672), right 2641.25, bottom 1049.672 |
| fullscreen icon (`svg`, 52 %) | 22.875 x 22.875 at (1023.047, 381.219) | 49.906 x 49.906 at (2568.297, 976.719) |
| gap fullscreen bottom to gear top | 7.828 px (1.6vmin 7.84) | 19.578 px (1.6vmin 19.584) |
| right edge vs gear right edge | equal (1056.484) | equal (2641.25) |
| right margin / gear bottom margin | 23.516 px (4.8vmin 23.52) | 58.75 px (4.8vmin 58.752) |
| edit-mode indicator (`EDIT MODE`) | 55.063 x 12 at (949.594, 438.484), slack 16.719, gap to gear 7.828 | 80.75 x 17.594 at (2444.922, 1108.453), slack 112.25, gap to gear 19.578 |
| overlaps fullscreen vs gear / indicator / settings host / grid / slots | 0 | 0 |

- Gear, indicator, grid and free-column boxes and the page scroll sizes are identical to today; with the host `hidden` (or absent, as in the harness) the layout equals the baseline exactly (probed).
- Computed button styles (probed): `border-radius: 50%`, `background-color: rgba(0, 0, 0, 0)`, `color: rgb(199, 211, 224)` (same as the gear); focus-visible outline `2px solid rgb(77, 184, 255)`, offset `2px`. Contrast of `#c7d3e0` on `#1a232d` 10.45:1, on `#26313d` 8.70:1 (the gear's value); focus ring `#4db8ff` on `#1a232d` 7.27:1.

### `src/CompositionRoot/BrowserMain.ts` (modify)

- Import (alphabetical among the View imports, after `DeckSlotView`): `import FullscreenButtonView, { DECK_FULLSCREEN_BUTTON_TAG_NAME } from '../Application/Deck/View/Fullscreen/FullscreenButtonView.js';`.
- In `defineDeckElements()`, after `customElements.define(DECK_SETTINGS_BUTTON_TAG_NAME, SettingsButtonView);`: `customElements.define(DECK_FULLSCREEN_BUTTON_TAG_NAME, FullscreenButtonView);` (before `DECK_PICKER_TAG_NAME` and `DECK_PAGE_TAG_NAME`).
- No other change in `BrowserMain.ts`.

### `tsconfig.view-tests.json` (modify)

Extend `include` to

```json
"include": [
  "src/Application/Deck/View/Buttons/**/*.ts",
  "src/Application/Deck/View/Fullscreen/**/*.ts"
]
```

(`build:view` emits the controller, the element and the test to `build/Application/Deck/View/Fullscreen/`; `node --test "build/**/*.test.js"` picks up the test; `tsconfig.browser.json` already covers `src/Application/**/*.ts` for typecheck and webpack bundles `BrowserMain.ts` from source). The file already sets `"lib": ["ES2024", "DOM", "DOM.Iterable"]`, so the extended include compiles `FullscreenButtonView.ts` too; the Node test never imports it and does not define a global `document`.

### `README.md` (modify)

In `## Assets` (line 64) replace the sentence "The settings button's glyph is the Material Design "settings" icon, licensed under the Apache License 2.0 (`LICENSES/Apache-2.0.txt`)." with: "The settings button's glyph and the fullscreen button's enter and exit glyphs are Material Design icons (`settings`, `fullscreen`, `fullscreen_exit`), licensed under the Apache License 2.0 (`LICENSES/Apache-2.0.txt`)." Nothing else in the README changes.

### `src/Application/Deck/View/Fullscreen/FullscreenController.test.ts` (new)

Node unit test (no DOM global needed; `node:test` + `node:assert/strict`; no comments; no `test.skip`). Two small fakes in the test file: `FakeEnvironment` (`supported`, `fullscreen`, `listeners: Set<() => void>`, `enterCalls`, `exitCalls`, `enterResult: () => Promise<void>`, `exitResult: () => Promise<void>`, `isSupported`, `isFullscreen()`, `enter()`, `exit()`, `subscribe(listener)` adding to the set and returning a remover that deletes and counts removals, `setFullscreen(value)` + `emitChange()` calling each listener) and `FakePresenter` (`states: FullscreenState[]`, `hideCount`, `showState`, `hide`). For `createFullscreenEnvironment` a plain fake document object cast `as unknown as Document`:

```ts
interface FakeDocument {
  fullscreenEnabled: boolean | undefined;
  fullscreenElement: object | null;
  readonly documentElement: { requestFullscreen: () => Promise<void> };
  exitFullscreen: () => Promise<void>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}
```

with a `Map<string, Set<() => void>>` for the listeners (a `dispatch(type)` helper calls them). Tests (exact titles):

1. `hides the button and does nothing when the environment is unsupported` - `start()` on an unsupported fake calls `hide()` once, subscribes nothing, `toggle()` calls neither `enter` nor `exit`; `fullscreenLabel('enter')` is `Enter fullscreen` and `fullscreenLabel('exit')` is `Exit fullscreen`.
2. `shows the enter state and subscribes once when supported and not fullscreen` - `start()` publishes `['enter']` and subscribes once; a second `start()` neither subscribes again nor publishes again.
3. `enters fullscreen on toggle and shows the exit state when the change event reports fullscreen` - `toggle()` calls `enter()` once and not `exit()`, states stay `['enter']`; `setFullscreen(true)` + `emitChange()` publishes `'exit'`.
4. `exits fullscreen on toggle and shows the enter state when the change event reports no fullscreen` - after test 3's state, `toggle()` calls `exit()` once, `setFullscreen(false)` + `emitChange()` publishes `'enter'`.
5. `resets to the enter state when fullscreen ends without a toggle` - with fullscreen true and the presenter on `'exit'`, `setFullscreen(false)` + `emitChange()` publishes `'enter'` with no `toggle()`.
6. `keeps the enter state and does not reject when the request is refused` - `enterResult` returns `Promise.reject(new Error('denied'))`; `toggle()` does not throw; after awaiting two microtasks (`await Promise.resolve(); await Promise.resolve();`) no state was published beyond `['enter']` and there is no unhandled rejection (the test completes).
7. `stops listening on stop and resumes on the next start` - `stop()` removes the subscription, a later `emitChange()` publishes nothing, `toggle()` is a no-op; `start()` subscribes again and publishes the current state (`'exit'` when fullscreen).
8. `detects support only with fullscreenEnabled and both API functions` - `createFullscreenEnvironment` is supported for the complete fake; not supported when `fullscreenEnabled` is `false` or `undefined`, when `documentElement` is `null`, when `documentElement.requestFullscreen` is not a function, or when `exitFullscreen` is not a function.
9. `reads the fullscreen state from fullscreenElement` - `isFullscreen()` is `false` for `fullscreenElement: null` and `true` for an object, before and after changing it.
10. `requests and exits fullscreen through the document API and passes rejections through` - `enter()` invokes `documentElement.requestFullscreen` synchronously within the `enter()` call (the fake records the call before `enter()` returns) and resolves with it; `exit()` does the same with `exitFullscreen`; a rejecting fake rejects the returned promise; a synchronous throw inside `requestFullscreen` (or `exitFullscreen`) becomes a rejected promise.
11. `subscribes and unsubscribes the fullscreenchange listener on the document` - `subscribe(listener)` registers a `fullscreenchange` listener; `dispatch('fullscreenchange')` calls `listener`; the returned unsubscribe removes it (no further call).

### `test/functional/support/deckPage.ts` (modify)

- Add `const FULLSCREEN_BUTTON_NAME = 'Enter fullscreen';` beside `SETTINGS_BUTTON_NAME` (line 177).
- Rename the module-private `expectSettingsFocusOutlineInsideViewport` (lines 712-733) to `expectFocusOutlineInsideViewport` (no behaviour change; its only caller is `expectAccessibilitySmoke`).
- `expectAccessibilitySmoke` (lines 671-693): keep the `main`/`group` checks; add `const fullscreenButton = page.getByRole('button', { name: FULLSCREEN_BUTTON_NAME }); await expect(fullscreenButton).toHaveCount(1); await expect(fullscreenButton).toHaveAccessibleName(FULLSCREEN_BUTTON_NAME);`; the settings checks stay; replace the focusable assertion with `expect(await focusableControlsOf(page)).toEqual([{ tag: 'button', inSettingsButton: false }, { tag: 'button', inSettingsButton: true }]);`; after `clearFocus(page)`: `await page.keyboard.press('Tab'); await expect(fullscreenButton).toBeFocused(); await expectFocusOutlineInsideViewport(fullscreenButton); await page.keyboard.press('Tab'); await expect(settingsButton).toBeFocused(); await expectFocusOutlineInsideViewport(settingsButton);` then keep the `EXTRA_TAB_PRESSES` loop (three more Tabs, focus never inside a slot).
- `readPageStructure`, `focusableControlsOf`, `measureLayout` unchanged.

### `test/functional/support/deckLook.ts` (modify)

- Add near the others: `const CHROME_GAP_VMIN = 1.6; const CHROME_GAP_MIN_PX = 6; const CHROME_GAP_MAX_PX = 20;` and

```ts
export function chromeGapPx(viewportSize: ViewportSize): number {
  return clampPx(CHROME_GAP_MIN_PX, CHROME_GAP_VMIN * vminOf(viewportSize), CHROME_GAP_MAX_PX);
}
```

(7.84 px at 1080 x 490, 19.584 px at 2700 x 1224.)

### `test/functional/fullscreen-button.spec.ts` (new)

Own `const test = base.extend<{ pageErrors: string[] }>({ pageErrors: [async ({ page }, use) => { const errors = recordPageErrors(page); await use(errors); expect(errors).toEqual([]); }, { auto: true }] });` (`base`/`expect` from `@playwright/test`, `recordPageErrors` from `./support/pageErrors.js`) - not the support `test`, because the missing-API page has no fullscreen button and must not run `accessibilitySmoke`. Helpers from `./support/deckPage.js`: `VIEWPORTS`, `SLOT_COUNT`, `openDeck`, `openDeckAt`, `boxOf`, `boxListOf`, `intersects`, `isInside`, `expectClose`, `viewportMetricsOf`, `BOX_TOLERANCE_PX`; from `./support/deckLook.js`: `settingsSizePx`, `blockMarginPx`, `chromeGapPx`, `freeColumnWidthPx`, `gridWidthPx`, `gridTopPx`, `gridHeightPx`; `readPageStructure` for the empty text walk if needed. Constants: `DECK_URL = http://127.0.0.1:8429/` (use `openDeck(page)`), `ENTER_LABEL = 'Enter fullscreen'`, `EXIT_LABEL = 'Exit fullscreen'`, `GEAR_LABEL = 'Settings'`, `ENTER_ICON_PATH`/`EXIT_ICON_PATH` (same literals as the view), `GEAR_COLOR = 'rgb(199, 211, 224)'`, `FOCUS_RING_COLOR = 'rgb(77, 184, 255)'`, `FOCUS_OUTLINE = '2px solid rgb(77, 184, 255)'`, `TRANSPARENT_BACKGROUND = 'rgba(0, 0, 0, 0)'`, `STATE_ATTRIBUTE = 'data-fullscreen-state'`, `HOST_TAG = 'deck-fullscreen-button'`, `GEAR_SIZE_MIN_PX = 44`, `EXTRA_TAB_PRESSES = 3` is not needed here. No comments, no `test.skip`.

`for (const viewport of VIEWPORTS)` with `test.describe(viewport.name, () => { test.use({ viewport: viewport.size }); ... })`; three tests per viewport and two file-level tests (8 total). Each test opens a fresh default `page` (fresh context), so fullscreen never leaks between tests; every test uses a real `page.click()`/locator click for the fullscreen button (headless Chromium needs user activation; probed: click → `requestFullscreen()` resolves, `fullscreenchange` fires, `document.fullscreenElement === document.documentElement`; `page.keyboard.press('Escape')` does NOT exit fullscreen in headless Chromium - the external exit uses `document.exitFullscreen()`).

1. `AC 1: the fullscreen button sits directly above the gear, right-aligned, round and clear of the page controls` (both viewports):
   - `await openDeck(page)`; `const fullscreenButton = page.getByRole('button', { name: ENTER_LABEL }); await expect(fullscreenButton).toHaveCount(1); await expect(fullscreenButton).toBeVisible();`.
   - Boxes: `const fullscreenBox = await boxOf(fullscreenButton); const gearBox = await boxOf(page.getByRole('button', { name: GEAR_LABEL })); const metrics = await viewportMetricsOf(page);`
     - `expectClose(fullscreenBox.width, settingsSizePx(viewport.size), 'fullscreen button width')`, same for height; both `>= GEAR_SIZE_MIN_PX`; equal to the gear's width and height.
     - `expectClose(fullscreenBox.x + fullscreenBox.width, gearBox.x + gearBox.width, 'right edges align')`; `expectClose(fullscreenBox.x + fullscreenBox.width, metrics.innerWidth - blockMarginPx(viewport.size), 'right margin')`; `expectClose(gearBox.y - (fullscreenBox.y + fullscreenBox.height), chromeGapPx(viewport.size), 'gap to the gear')`; `expectClose(fullscreenBox.y + fullscreenBox.height + chromeGapPx(viewport.size), gearBox.y, 'fullscreen bottom plus gap at the gear top')`.
   - Styles: `fullscreenButton.evaluate` returns `{ radius: style.borderTopLeftRadius (or borderRadius), background: style.backgroundColor, color: style.color }` → `50%`, `TRANSPARENT_BACKGROUND`, `GEAR_COLOR`; the gear's computed `color` equals `GEAR_COLOR` too. Icon: `fullscreenButton.locator('svg')` visible, box `expectClose` to 0.52 x button width (`settingsSizePx * 0.52`, tolerance 0.5), `isInside(iconBox, fullscreenBox, BOX_TOLERANCE_PX)`, attributes `aria-hidden="true"` and `focusable="false"`, the `path` `d` equals `ENTER_ICON_PATH`.
   - Clearance: grid box `const gridBox = await boxOf(page.locator('deck-grid'))`; settings host box; `isInside(fullscreenBox, { x: metrics.innerWidth - freeColumnWidthPx(viewport.size), ... } )` or `fullscreenBox.x >= gridBox.x + gridBox.width - BOX_TOLERANCE_PX` (inside the free column); `intersects(fullscreenBox, gearBox) === false`; `intersects(fullscreenBox, settingsHostBox) === false`; `intersects(fullscreenBox, gridBox) === false`; for each of the 21 slot boxes (`boxListOf(page.locator('deck-slot'))`, length `SLOT_COUNT`) `intersects === false`; fullscreen button inside the viewport.
   - Edit mode: click `getByRole('button', { name: GEAR_LABEL })` (enter edit mode); `await expect(page.locator('edit-mode-indicator')).toHaveText('EDIT MODE')`; `const indicatorBox = await boxOf(page.locator('edit-mode-indicator'));` width/height > 0; `indicatorBox.x >= gridBox.x + gridBox.width - BOX_TOLERANCE_PX` (inside the free column); `indicatorBox.x + indicatorBox.width <= gearBox.x + BOX_TOLERANCE_PX` (left of the gear); `intersects(indicatorBox, fullscreenBox) === false`; the fullscreen box is unchanged (`expectClose` x/y/width/height against the normal-mode box); click Settings again to leave edit mode.
   - Focus: blur (`document.activeElement.blur()`), `page.keyboard.press('Tab')` → `expect(fullscreenButton).toBeFocused()`; computed outline style `solid`, width `2px`, colour `FOCUS_RING_COLOR`, offset `2px`; outline reach (width + offset = 4 px) stays inside the viewport on all four sides (`left - 4 >= -0.5`, `top - 4 >= -0.5`, `right + 4 <= innerWidth + 0.5`, `bottom + 4 <= innerHeight + 0.5`); next Tab → `expect(page.getByRole('button', { name: GEAR_LABEL })).toBeFocused()`.
   - `expect((await readPageStructure(page)).texts).toEqual([])`.
2. `AC 2 and AC 3: a tap enters fullscreen with the exit state and a second tap exits` (both viewports):
   - `await openDeck(page)`; install an event counter in the page: `await page.evaluate(() => { (window as unknown as { fullscreenChanges: number }).fullscreenChanges = 0; document.addEventListener('fullscreenchange', () => { (window as unknown as { fullscreenChanges: number }).fullscreenChanges += 1; }); });` (or a typed helper).
   - Click `Enter fullscreen`: `waitForFunction(() => document.fullscreenElement === document.documentElement)` (or click and expect polling); assert `document.fullscreenElement === document.documentElement`; host `data-fullscreen-state="exit"`; `getByRole('button', { name: EXIT_LABEL })` count 1, `Enter fullscreen` count 0; the button `path` `d` equals `EXIT_ICON_PATH`; `fullscreenChanges` is 1.
   - Click `Exit fullscreen`: `document.fullscreenElement === null`; host `data-fullscreen-state="enter"`; button name `Enter fullscreen`; path `d` equals `ENTER_ICON_PATH`; `fullscreenChanges` is 2.
   - Edit mode: record the page's requests (`page.on('request', ...)` paths) before entering edit mode; click `Settings` (`data-edit-mode="on"`), click `Enter fullscreen` → fullscreen entered, `data-fullscreen-state="exit"`, page still `data-edit-mode="on"`, `page.locator('deck-picker dialog')` count 0 (no picker opened); click `Exit fullscreen` → `fullscreenElement === null`, state `enter`; click `Settings` to leave edit mode; assert the recorded request paths contain no `/action` and no `/layout` throughout the edit-mode fullscreen clicks.
3. `AC 4: an external fullscreen exit resets the button to the enter state` (both viewports):
   - `await openDeck(page)`; click `Enter fullscreen`, wait for `fullscreenElement === document.documentElement` and `EXIT_LABEL`; `await page.evaluate(() => document.exitFullscreen())`; wait/expect `document.fullscreenElement === null`, host `data-fullscreen-state="enter"`, button name `Enter fullscreen`, path `ENTER_ICON_PATH`.
4. `AC 5: a refused fullscreen request shows no error and keeps the enter state` (file level):
   - `await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('Fullscreen request denied', 'NotAllowedError')); });` — registered **before** `openDeck`/`page.goto`, so the init script runs before the page scripts and the element connects into the overridden environment;
   - `await openDeck(page)`; click `Enter fullscreen`; `await page.waitForTimeout(200)` (or a `document`-level microtask flush) → `document.fullscreenElement === null`, host `data-fullscreen-state="enter"`, button name `Enter fullscreen`, path `ENTER_ICON_PATH`; the auto `pageErrors` fixture asserts `[]` (no console/page error, no unhandled rejection).
5. `AC 6: without the fullscreen API the button is not shown and the deck is unchanged` (file level):
   - `await page.addInitScript(() => { delete (Element.prototype as { requestFullscreen?: unknown }).requestFullscreen; delete (Document.prototype as { exitFullscreen?: unknown }).exitFullscreen; Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => undefined, configurable: true }); });` — again registered **before** `openDeck`/`page.goto`, so `connectedCallback` sees the unsupported environment from the initial load (not a mutation after mount);
   - `await openDeck(page)`; `await expect(page.getByRole('button', { name: /fullscreen/i })).toHaveCount(0)`; host `deck-fullscreen-button` has attribute `hidden` and a zero-width/zero-height box (`boxOf` width/height 0); `pageErrors` `[]`; deck geometry as with the button absent: gear box size `settingsSizePx`, right edge `innerWidth - blockMarginPx`, bottom edge `innerHeight - blockMarginPx`, centre ratios unchanged; grid box `expectClose` to `gridWidthPx`/`gridHeightPx` at `(leftMarginPx, gridTopPx)` (import `leftMarginPx` too); free column `expectClose` to `freeColumnWidthPx`; the only focusable control is the Settings button (query the same focusable selector as `support/deckPage.ts` and expect one `button` inside `deck-settings-button`).
   - `getByRole('button', { name: GEAR_LABEL })` count 1 and visible; `page.locator('deck-page')` children still `['deck-grid', 'deck-fullscreen-button', 'deck-settings-button']`.

Note on `AC 7`: covered by test 1 (focus ring, accessible name, `aria-hidden`/`focusable` icon) and test 2's edit-mode part; the support specs' `accessibilitySmoke` also runs the Tab order and ring check on every real-page test.

### Existing specs and support updates (exact)

- `test/functional/story-1-acceptance.spec.ts`: L128 `deckPageChildTags` → `['deck-grid', 'deck-fullscreen-button', 'deck-settings-button']`; L162 → the same three; L182 imagery → `[{ tag: 'svg', inSettingsButton: false }, { tag: 'svg', inSettingsButton: true }]`.
- `test/functional/deck-look-layout.spec.ts`: L62 `DECK_PAGE_CHILDREN` → `['deck-grid', 'deck-fullscreen-button', 'deck-settings-button']`; L63-69 `DECK_CUSTOM_TAGS` → `['deck-fullscreen-button', 'deck-grid', 'deck-page', 'deck-settings-button', 'deck-slot', 'edit-mode-indicator']`; L286 imagery → the two-entry array.
- `test/functional/deck-look-acceptance.spec.ts`: L335 `DECK_PAGE_CHILDREN` → three entries; L336-342 `DECK_CUSTOM_TAGS` → the six-entry sorted list (add `'deck-fullscreen-button'` first); L1299 imagery → the two-entry array. Leave L1644-1664 and L1723-1754 unchanged (Settings stays the last focus stop; `deck-grid` stays first in DOM).
- `test/functional/deck-look-glass.spec.ts`: L978-980 imagery → the two-entry array; the message becomes `the body imagery is the fullscreen and settings SVGs`.
- `test/functional/deck-layout.spec.ts`: L122 `deckPageChildTags` → three entries; L125-133 first-Tab test: first Tab focuses `getByRole('button', { name: 'Enter fullscreen' })`, second Tab focuses `Settings`, third Tab is not inside a slot (keep the existing slot-focus check on the next Tab).
- `test/functional/pwa-acceptance.spec.ts`: L61 `SETTINGS_IMAGERY` → `[{ tag: 'svg', inSettingsButton: false }, { tag: 'svg', inSettingsButton: true }]` (rename the constant if you like, e.g. `CHROME_IMAGERY`, and update L222/L441); L62 `FOCUSABLE_SETTINGS_CONTROL` → `[{ tag: 'button', inSettingsButton: false }, { tag: 'button', inSettingsButton: true }]`; L63 `DECK_PAGE_CHILDREN` → three entries.
- `test/functional/pwa-service-worker.spec.ts`: L44 `DECK_PAGE_CHILDREN` → three entries; L45 `SETTINGS_IMAGERY` → two imagery entries; L264 focusables → `[{ tag: 'button', inSettingsButton: false }, { tag: 'button', inSettingsButton: true }]`.
- `test/functional/pwa-manifest.spec.ts`: L136 imagery → the two-entry array.
- `test/functional/story-6-acceptance.spec.ts`: L829-844 keyboard order: after Tab 1 (GEAR tile focused), Tab 2 → `getByRole('button', { name: 'Enter fullscreen' })` focused, Tab 3 → `Settings` focused (rename the test title to `Keyboard order: Tab focuses the GEAR button, the fullscreen button and the Settings button` or keep the existing wording and extend it; record which).
- `test/functional/story-7-acceptance.spec.ts`: L875-899 after the slot tabs: Tab → `Enter fullscreen` focused, next Tab → `Settings` focused (keep the `expectedTabStops` loop; update the test name/description to mention the fullscreen button before Settings).
- Do not edit: `test/functional/pwa-https.spec.ts`, `test/functional/fixtures/*`, `HARNESS_HTML`/`test/functional/support/deckViewPage.ts`, `edit-mode-harness.spec.ts` and the other harness specs, `deck-view-harness.spec.ts`.

## Constraints

- Only the files listed under "Files to create / change" may be touched (plus the Developer's workflow update of this Task document's Progress/Implementation Notes and the Feature document's Task 01 checkbox). Do not modify `DeckPageView.ts`, `SettingsButtonView.ts`, `DeckSlotView.ts`, `DeckGridView.ts`, `DeckPickerView.ts`, the harness fixtures, `manifest.webmanifest`, `sw.js`, `webpack.config.js`, `package.json`, `playwright.config.ts`, the PWA spec `pwa-https.spec.ts`, or any architecture/story document.
- No comments in source or tests; no `test.skip`/`test.only`/`test.fixme`; no new dependency; no new colour token (reuse `--gear-color`, `--focus-color`, `--settings-size`, `--deck-block-margin`, new `--chrome-gap`); no glass on the button; no change to the edit-mode indicator CSS; the `@supports` glass block stays at the end of `deck.css`.
- Icons: the two Material path strings exactly as given; the `<svg>` carries `aria-hidden="true"`, `focusable="false"`, `fill="currentColor"` on the `<path>`; no text content anywhere in the element.
- Accessible name is `aria-label` on the button (`Enter fullscreen` / `Exit fullscreen`), no `aria-pressed`.
- `deck-fullscreen-button[hidden] { display: none; }` is required (author `display` overrides the UA `[hidden]` rule); the host stays in the DOM when unsupported.
- The state is updated only by `fullscreenchange` (and the initial publish); request/exit promises are caught with `.catch(() => undefined)`; no `console.*` in the new modules.
- Four `node:test` case files that assert `Object.hasOwn(globalThis, 'document') === false` must stay green: the controller test must not define a global `document` (the fake document is passed as an argument).
- Temp/probe files (if any) only under the OS temp directory outside the repository and removed afterwards; no repository file outside the owned list.

## Verification

Run from the repository root; record the measured outputs in Implementation Notes.

- `npm run typecheck` (Core import gate + five tsconfigs; `tsconfig.view-tests.json` now includes `Fullscreen/**`; `tsconfig.browser.json` typechecks `FullscreenButtonView.ts`, `FullscreenController.ts`, `BrowserMain.ts` and the fixtures) → exit 0.
- `npm test` (`build:server`, `build:view`, `node --test "build/**/*.test.js"`): all pass, 0 failed, 0 skipped; record the printed `# tests`/`# pass`/`# fail`/`# skipped` (the pre-task total was 471 after PwaInstall Task 08 plus any tests added since; this task adds the 11 controller/environment tests = pre-task total + 11). Targeted: `node --test "build/Application/Deck/View/Fullscreen/FullscreenController.test.js"` → 11 pass.
- `npm run build` and `npm run build:harness` → exit 0; `dist/site/index.html` contains `<deck-fullscreen-button></deck-fullscreen-button>` between `</deck-grid>` and `<deck-settings-button>`; `dist/site/deck.js` contains the element and the two icon paths; `dist/site/deck.css` contains `--chrome-gap`, `grid-template-rows: minmax(0, 1fr) auto auto` and the `deck-fullscreen-button` rules; the harness bundles are unchanged in behaviour (no fullscreen element in the harness).
- `npx playwright test fullscreen-button.spec.ts` → 8 passed (3 tests x 2 viewports + 2 file-level), 0 failed, 0 skipped; `npx playwright test fullscreen-button.spec.ts --repeat-each=2` → 16 passed.
- `npm run test:functional` (full suite, `build` + `build:harness` + Playwright): all passed, 0 failed, 0 skipped; record the measured total (pre-task total + 8) and duration; the updated specs (`story-1-acceptance`, `deck-look-layout`, `deck-look-acceptance`, `deck-look-glass`, `deck-layout`, `pwa-acceptance`, `pwa-service-worker`, `pwa-manifest`, `story-6-acceptance`, `story-7-acceptance`) and the harness specs pass.
- Geometry probe evidence to record (real built site, both viewports, demo 8429 and a no-API page): fullscreen button box 44 x 44 at (1012.484, 370.656) / 96 x 96 at (2545.25, 953.672); gear, indicator, grid and free-column boxes identical to the pre-change values (44 x 44 at (1012.484, 422.484) / 96 x 96 at (2545.25, 1069.25); free column x 932.875 / 2332.672; grid x 39.188 / 97.906, y 58.531 / 145.703, 893.688 x 372.938 / 2234.766 x 932.578); gaps 7.828 / 19.578 px; right edges equal; computed `border-radius` `50%`, `background-color` `rgba(0, 0, 0, 0)`, `color` `rgb(199, 211, 224)`; focus outline `2px solid rgb(77, 184, 255)` offset `2px`; hidden-API layout equals baseline; no scrollbars.
- Fullscreen probe evidence to record: headless Chromium 161 with Playwright 1.66.1: `document.fullscreenEnabled === true`; click enters (`fullscreenElement === document.documentElement`, one `fullscreenchange`), second click exits, `document.exitFullscreen()` exits and fires the event, `page.keyboard.press('Escape')` does not exit in headless (recorded; external exit tested through `document.exitFullscreen()`), a rejected `requestFullscreen` override and the deleted-API override behave as in tests 4 and 5.
- Mutation checks (apply one, run the named tests, revert, rebuild where needed; the tree must be clean and the positive run green afterwards):
  1. Remove `grid-template-rows` and `row-gap` from `deck-page` → the fullscreen button auto-places into the wrong cell (overlaps or misaligns): the AC 1 placement test fails (`right edges align` / clearance / gap).
  2. Set `margin-inline-end: 0` on `deck-fullscreen-button` → the right edge is `blockMarginPx` right of the gear's: AC 1 fails (`right edges align`).
  3. Change `border-radius: 50%` to `0` or the button size to `calc(var(--settings-size) * 0.8)` → AC 1 fails (round shape / size).
  4. Delete `deck-fullscreen-button[hidden] { display: none; }` → the hidden-API host becomes a 44/96 px block in row 2: AC 6 fails on the zero box and the unchanged-geometry checks.
  5. Move `<deck-fullscreen-button>` after `<deck-settings-button>` in `index.html` → the support `expectAccessibilitySmoke` first-Tab assertions (`story-1`, `deck-layout`, `deck-stream`, `deck-reconnect`, `deck-placeholder`, `deck-offline`), `deck-layout` first-Tab and `story-6`/`story-7` keyboard-order tests fail (order is fullscreen → settings).
  6. In `FullscreenController.toggle()`, publish `'exit'` optimistically right after calling `enter()` → AC 5 fails (state/name change although the request was refused).
  7. Drop the `environment.subscribe` call in `start()` (initial publish only) → AC 2/3/4 fail (no exit state after the click, no reset after external exit).
  8. Make `isSupported` ignore `fullscreenEnabled` (always true) → AC 6 fails (button rendered).
  9. In `showState`, keep the label `ENTER_FULLSCREEN_LABEL` for both states → AC 2 fails (no `Exit fullscreen` button).
  10. Set `aria-hidden="false"` on the icon SVG → AC 1 fails (`aria-hidden` attribute check).
- Owned-tree check: `git status --short` shows only the files listed above (plus the workflow edits); no probe or temp files in the repository.

## Implementation Notes

Implemented 2026-12-30 on `035c6c6`, not committed. No dependency needed; the tree was clean before the work. Files created: `src/Application/Deck/View/Fullscreen/FullscreenController.ts`, `src/Application/Deck/View/Fullscreen/FullscreenButtonView.ts`, `src/Application/Deck/View/Fullscreen/FullscreenController.test.ts`, `test/functional/fullscreen-button.spec.ts`. Files changed: `src/Application/Deck/View/index.html`, `src/Application/Deck/View/deck.css`, `src/CompositionRoot/BrowserMain.ts`, `tsconfig.view-tests.json`, `README.md`, `test/functional/support/deckPage.ts`, `test/functional/support/deckLook.ts`, `test/functional/story-1-acceptance.spec.ts`, `deck-look-layout.spec.ts`, `deck-look-acceptance.spec.ts`, `deck-look-glass.spec.ts`, `deck-layout.spec.ts`, `pwa-acceptance.spec.ts`, `pwa-service-worker.spec.ts`, `pwa-manifest.spec.ts`, `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts` (plus the workflow edits of this Task document, the Feature Task 01 checkbox and `.agent/MEMORY.md`). `pwa-https.spec.ts`, the harness fixtures/HTML, `DeckPageView`, `SettingsButtonView`, the other View elements, `playwright.config.ts` and `package.json` are untouched. No comments in source or tests; no `skip`/`only`/`fixme`; no new colour, no glass.

- Controller/environment and element follow the Task instructions verbatim on the public surface: `FullscreenState`, the four constants, `FullscreenEnvironment`, `FullscreenPresenter`, `fullscreenLabel`, default `FullscreenController` (`start`/`stop`/`toggle`, private `publish`, state only from `publish`, `stop()` clears the field before calling it), `createFullscreenEnvironment(document)` (`isSupported = fullscreenEnabled === true && documentElement !== null && typeof requestFullscreen === 'function' && typeof exitFullscreen === 'function'`, synchronous API call inside try/catch wrapped in `Promise.resolve`/`Promise.reject` by the module-private `callSynchronously` helper, `fullscreenchange` subscription returning the remover). `FullscreenButtonView` uses the named constants, `setAttribute('type', 'button')` for the button type, `createController()` (controller + single click listener, created only once) so `connectedCallback` is reconnect-safe (one button, one controller, one listener; `start()` on every connect) and `disconnectedCallback` calls `stop()`.
- CSS check against the source: `--chrome-gap: clamp(6px, 1.6vmin, 20px)` after `--settings-size`; `grid-template-rows: minmax(0, 1fr) auto auto` and `row-gap: var(--chrome-gap)` on `deck-page`; `grid-column: 1; grid-row: 1 / -1` on `deck-grid`; `gap: var(--chrome-gap)`, `grid-column: 2; grid-row: 3` on `deck-settings-button`; the four `deck-fullscreen-button` rules between `deck-settings-button svg` and `:focus-visible`; nothing else changed (`git diff -- src/Application/Deck/View/deck.css` reviewed).
- Deviations and refinements, recorded for the reviewer:
  1. AC 1 focus step runs before the edit-mode clicks and without `blur()`: after two gear clicks `document.activeElement.blur()` does not reset Chromium's sequential focus navigation starting point, so the following Tab continued after the Settings button instead of focusing the fullscreen button (first run failed both viewports at `expect(fullscreenButton).toBeFocused()`). On the untouched page (nothing clicked) Tab focuses `Enter fullscreen` first and the next Tab focuses `Settings`; the edit-mode part follows the focus part. Assertions unchanged otherwise (`outline-style solid`, `2px`, `rgb(77, 184, 255)`, offset `2px`, reach 4 px inside the viewport on all four sides, `readPageStructure(...).texts` empty).
  2. AC 6 zero-box check uses `boxListOf(host)` (`evaluateAll` + `getBoundingClientRect`) instead of `boxOf(host)`: `locator.boundingBox()` returns `null` for a `display: none` element, so `boxOf` would throw; `boxListOf` returns one box with `width: 0`, `height: 0`. The host attribute `hidden` and the box are asserted.
  3. AC 6 "only focusable control is Settings": the support selector `FOCUSABLE_SELECTOR` also matches the hidden fullscreen `<button>` (it exists inside the hidden host), so the spec filters the matched elements to rendered ones (`getClientRects().length > 0`) before mapping `{ tag, inSettingsButton }`; expected `[{ tag: 'button', inSettingsButton: true }]`. The spec additionally clears focus, tabs to Settings and asserts the next Tab lands on `body`.
  4. AC 6 file-level geometry is measured at the Playwright default viewport 2700 x 1224 (`DEFAULT_VIEWPORT` constant, asserted equal to `viewportMetricsOf(page)`): gear `settingsSizePx`, right and bottom edges at `blockMarginPx`, centre ratios `SETTINGS_MIN_CENTRE_X_RATIO`/`Y_RATIO`, grid at `(leftMarginPx, gridTopPx)` with `gridWidthPx`/`gridHeightPx`, free column `freeColumnWidthPx`, page children `['deck-grid', 'deck-fullscreen-button', 'deck-settings-button']`.
  5. Keyboard-order test titles: `story-6-acceptance.spec.ts` → `Keyboard order: Tab focuses the GEAR button, the fullscreen button and the Settings button`; `story-7-acceptance.spec.ts` → `Keyboard order: Tab walks the assigned slots in layout order, then the fullscreen button and the Settings button`; both gain a `FULLSCREEN_BUTTON_NAME = 'Enter fullscreen'` constant. `deck-layout.spec.ts` first-Tab test renamed to `focuses the fullscreen button, then the settings button and no slot` (Tab 1 fullscreen, Tab 2 Settings, Tab 3 outside any slot; existing slot-focus and slot-tabindex checks kept).
  6. `pwa-acceptance.spec.ts`: `SETTINGS_IMAGERY` renamed to `CHROME_IMAGERY` and `FOCUSABLE_SETTINGS_CONTROL` to `FOCUSABLE_CHROME_CONTROLS` (two entries each); `pwa-service-worker.spec.ts`: `SETTINGS_IMAGERY` renamed to `CHROME_IMAGERY` (two entries), focusables inline with two entries; `pwa-acceptance` `DECK_PAGE_CHILDREN` and `pwa-service-worker` `DECK_PAGE_CHILDREN` three entries; `pwa-manifest`, `story-1`, `deck-look-layout`, `deck-look-acceptance` imagery two entries; `deck-look-layout`/`deck-look-acceptance` `DECK_CUSTOM_TAGS` six entries; `deck-look-glass` imagery two entries with the message `the body imagery is the fullscreen and settings SVGs`. `deck-look-acceptance` L1644-1664 and L1723-1754 untouched.
  7. `fullscreen-button.spec.ts` local helpers: `eventCount`, `blurActiveElement`, `pathData`; `FOCUS_OUTLINE` is composed from the width/style/colour constants (`'2px solid rgb(77, 184, 255)'`); `FORBIDDEN_REQUEST_PATHS = ['/action', '/layout']`; `REFUSED_SETTLE_MS = 200`; no `DECK_URL` constant (`openDeck(page)` uses the configured base URL). The AC 2/3 test waits for the event count with `expect.poll` and checks the edit-mode fullscreen clicks open no picker and send no `/action` or `/layout` request.
  8. AC 4 probe note: `document.fullscreenElement` turns `null` when the `exitFullscreen()` promise settles, while the `fullscreenchange` event is dispatched right after; the spec relies on the retrying attribute/role assertions (passed) and the probe recorded `changes: 2`, `data-fullscreen-state="enter"`, label `Enter fullscreen` once the event fired.
- Verification (measured 2026-12-30, Node v24.15.0, TypeScript 7.1.2, Chromium 161 / Playwright 1.66.1):
  - `npm run typecheck`: exit 0 (Core import gate + five tsconfigs, including the extended `tsconfig.view-tests.json`).
  - `npm test`: 500 tests, 500 pass, 0 fail, 0 skipped, exit 0 (pre-task 489 + 11 new); targeted `node --test "build/Application/Deck/View/Fullscreen/FullscreenController.test.js"`: 11 pass, 0 fail; `build/Application/Deck/View/Fullscreen/` holds `FullscreenController.js`, `FullscreenButtonView.js`, `FullscreenController.test.js`.
  - `npm run build` and `npm run build:harness`: exit 0. `dist/site/deck.css` 21673 → 22448 B, `dist/site/deck.js` 31443 → 34164 B, `build/harness/deck-view-harness.js` 33761 B and `build/harness/live-state-harness.js` 8805 B unchanged. `dist/site/index.html` carries `<deck-fullscreen-button></deck-fullscreen-button>` between `</deck-grid>` and `<deck-settings-button>`; `dist/site/deck.css` carries `--chrome-gap: clamp(6px, 1.6vmin, 20px)`, `grid-template-rows: minmax(0, 1fr) auto auto`, `row-gap: var(--chrome-gap)`, `deck-fullscreen-button { … }`, `deck-fullscreen-button[hidden] { display: none; }`, the button and svg rules; `dist/site/deck.js` contains `deck-fullscreen-button`, `Enter fullscreen`, `Exit fullscreen`, `data-fullscreen-state`, `fullscreenchange` and both exact icon paths.
  - `npx playwright test fullscreen-button.spec.ts`: 8 passed (7.3 s), 0 failed, 0 skipped (3 tests x 2 viewports + AC 5 + AC 6); `--repeat-each=2`: 16 passed (9.2 s), 0 failed.
  - `npm run test:functional`: 496 passed, 0 failed, 0 skipped, exit 0 (488 + 8; 2.7 min first run, 3.6 min final run after the mutation checks); the ten updated specs (`story-1-acceptance`, `deck-look-layout`, `deck-look-acceptance`, `deck-look-glass`, `deck-layout`, `pwa-acceptance`, `pwa-service-worker`, `pwa-manifest`, `story-6-acceptance`, `story-7-acceptance`) and all harness specs pass; `pwa-https.spec.ts` untouched and green.
  - Geometry probe (built site served by `ServerMain` on a free port with `STARCONTROL_DEMO=1`, 21 empty slots, fonts awaited, headless Chromium; probe script outside the repository, removed):

    | Element | 1080 x 490 | 2700 x 1224 |
    | --- | --- | --- |
    | fullscreen button (`deck-fullscreen-button button`, host box identical) | 44 x 44 at (1012.484, 370.656), right 1056.484, bottom 414.656 | 96 x 96 at (2545.25, 953.672), right 2641.25, bottom 1049.672 |
    | gear | 44 x 44 at (1012.484, 422.484), right 1056.484, bottom 466.484 | 96 x 96 at (2545.25, 1069.25), right 2641.25, bottom 1165.25 |
    | fullscreen icon | 22.875 x 22.875 at (1023.047, 381.219) | 49.906 x 49.906 at (2568.297, 976.719) |
    | gap fullscreen bottom to gear top | 7.828 px | 19.578 px |
    | right edges vs gear | difference 0 | difference 0 |
    | right margin / gear bottom margin | 23.516 px | 58.75 px |
    | free right column (`deck-settings-button` host) | x 932.875, 147.125 wide | x 2332.672, 367.328 wide |
    | grid | 893.688 x 372.938 at (39.188, 58.531) | 2234.766 x 932.578 at (97.906, 145.703) |
    | edit-mode indicator (`EDIT MODE`) | 55.063 x 12 at (949.594, 438.484), right 1004.656 | 80.75 x 17.594 at (2444.922, 1108.453), right 2525.672 |
    | fullscreen button in edit mode | same box | same box |
    | overlaps fullscreen vs gear / indicator / settings host / grid / slots | false / false / false / false / 0 | false / false / false / false / 0 |
    | page scroll size | 1080 x 490 (no scrollbar) | 2700 x 1224 (no scrollbar) |

    - Computed button styles: `border-top-left-radius: 50%`, `background-color: rgba(0, 0, 0, 0)`, `color: rgb(199, 211, 224)` (equal to the gear `color`); focus outline `solid`, `2px`, `rgb(77, 184, 255)`, offset `2px` (Tab focuses `Enter fullscreen` first).
    - Hidden-API page at 1080 x 490 (`requestFullscreen`/`exitFullscreen` deleted, `fullscreenEnabled` getter `undefined`): host `hidden` with `display: none`, box 0 x 0 at (0, 0); the button child exists but is rendered 0 x 0; gear 44 x 44 at (1012.484, 422.484); settings host x 932.875, 147.125 wide; grid 893.688 x 372.938 at (39.188, 58.531); indicator 0 x 12 with right edge 1004.656. All equal the baseline above, so gear, indicator, grid, free column and the page scroll sizes are identical to the pre-change values (also with the element absent, as in the harness).
  - Fullscreen probe (headless Chromium 161 / Playwright 1.66.1): `document.fullscreenEnabled === true`; click `Enter fullscreen` → `document.fullscreenElement === document.documentElement`, one `fullscreenchange`, `data-fullscreen-state="exit"`, label `Exit fullscreen`, exit path; `Escape` does not exit in headless (still fullscreen, count 1, state `exit`); `document.exitFullscreen()` → `fullscreenElement === null`, count 2, `data-fullscreen-state="enter"`, label `Enter fullscreen`, enter path; a second click pair enters and exits again (count 4, state `enter`); an overridden `requestFullscreen` returning a rejected `DOMException('Fullscreen request denied', 'NotAllowedError')` leaves `fullscreenElement === null`, state `enter`, label `Enter fullscreen`, enter path, zero console/page errors.
  - Mutation checks (each applied to the source, rebuilt (`npm run build:site` / `npm run build:view`), targeted tests run, reverted; after the last revert `npm run build` + `npm run build:harness` reproduced the pre-mutation bundles byte-identical — `dist/site/deck.css` SHA-256 `670D05CB…`, `deck.js` `DA894558…`, `index.html` `CEDF906A…`, `deck-view-harness.js` `16E91A09…`, `live-state-harness.js` `6A0537C0…` — and the full suite was rerun green):
    1. `deck-page` `grid-template-rows` and `row-gap` removed: AC 1 failed at both viewports (`gap to the gear`).
    2. `deck-fullscreen-button { margin-inline-end: 0 }`: AC 1 failed at both viewports (`right edges align`).
    3. `deck-fullscreen-button button { border-radius: 0 }`: AC 1 failed at both viewports (`round shape`).
    4. `deck-fullscreen-button[hidden] { display: none; }` deleted: AC 6 failed (`getByRole('button', { name: /fullscreen/i })` count expected 0).
    5. `<deck-fullscreen-button>` moved after `<deck-settings-button>` in `index.html`: 24 failed in `story-1-acceptance.spec.ts` + `deck-layout.spec.ts` (children lists, focus order and the auto accessibility smoke Tab checks).
    6. `toggle()` publishing `'exit'` optimistically right after `enter()`: AC 5 failed (`toHaveAttribute` on `data-fullscreen-state`), the controller unit file 8/11 (3 failed).
    7. `start()` not subscribing (`unsubscribe = () => undefined`, initial publish only): AC 2/3 and AC 4 failed at both viewports (4 failed, 4 passed), controller unit file failed (`ERR_ASSERTION`, actual 0, expected 1).
    8. `isSupported` always `true`: AC 6 failed (button rendered, count expected 0) and the unit test `detects support only with fullscreenEnabled and both API functions` failed (10/11).
    9. `showState` always writing `ENTER_FULLSCREEN_LABEL`: AC 2/3 failed at both viewports (`Exit fullscreen` button count 0).
    10. `aria-hidden="false"` on the icon SVG: AC 1 failed at both viewports (`toHaveAttribute` `aria-hidden`).
  - Owned-tree check: `git status --short` lists only the files above plus these workflow edits (`.agent/MEMORY.md`, this Task document, the Feature Task 01 checkbox); probe files lived only under `%TEMP%\opencode` and were removed; `git diff --check` exit 0; no `git add`/`git commit` performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree on `035c6c6`: new `src/Application/Deck/View/Fullscreen/FullscreenController.ts`, `FullscreenButtonView.ts`, `FullscreenController.test.ts`, `test/functional/fullscreen-button.spec.ts`; modified `src/Application/Deck/View/index.html`, `src/Application/Deck/View/deck.css`, `src/CompositionRoot/BrowserMain.ts`, `tsconfig.view-tests.json`, `README.md`, `test/functional/support/deckPage.ts`, `test/functional/support/deckLook.ts`, the ten listed specs (`story-1-acceptance`, `deck-look-layout`, `deck-look-acceptance`, `deck-look-glass`, `deck-layout`, `pwa-acceptance`, `pwa-service-worker`, `pwa-manifest`, `story-6-acceptance`, `story-7-acceptance`) and the workflow edits (Task 01 Progress/Notes, Feature Task 01 checkbox, `.agent/MEMORY.md`). `pwa-https.spec.ts`, harness fixtures/HTML, `DeckPageView`, `SettingsButtonView`, the other View elements, `manifest.webmanifest`, `sw.js`, `webpack.config.js`, `package.json` and `playwright.config.ts` are untouched.
- Verification:
  - `npm run typecheck`: exit 0 (Core import gate + five tsconfigs, including the extended `tsconfig.view-tests.json`).
  - `npm test`: 500 tests, 500 pass, 0 fail, 0 skipped, exit 0; targeted `node --test "build/Application/Deck/View/Fullscreen/FullscreenController.test.js"`: 11 pass, 0 fail; `build/Application/Deck/View/Fullscreen/` holds `FullscreenController.js`, `FullscreenButtonView.js`, `FullscreenController.test.js`.
  - `npm run build` and `npm run build:harness`: exit 0; `dist/site/index.html` 729 B carries `<deck-fullscreen-button></deck-fullscreen-button>` between `</deck-grid>` and `<deck-settings-button>`; `dist/site/deck.css` 22448 B carries `--chrome-gap: clamp(6px, 1.6vmin, 20px)`, `grid-template-rows: minmax(0, 1fr) auto auto`, `row-gap: var(--chrome-gap)`, `gap: var(--chrome-gap)` on `deck-settings-button`, and the four `deck-fullscreen-button` rules; `dist/site/deck.js` 34164 B contains `deck-fullscreen-button`, `Enter fullscreen`, `Exit fullscreen`, `data-fullscreen-state`, `fullscreenchange` and both exact Material paths; `build/harness/deck-view-harness.js` 33761 B and `live-state-harness.js` 8805 B unchanged.
  - `npx playwright test fullscreen-button.spec.ts`: 8 passed (11.7 s), exit 0 (3 tests x 2 viewports + AC 5 + AC 6); one earlier invocation exited abnormally at the runner level before running any test (exit -1073740791, leaving its 8429 webserver process); the orphan was stopped and the rerun was clean.
  - `npm run test:functional` run 1: 489 passed, 1 failed, 6 did not run (serial group aborted), exit 1; the failure was `story-8-assignment.spec.ts:114` (`beforeEach` `PUT http://127.0.0.1:8438/layout` -> `connect ECONNREFUSED 127.0.0.1:8438`), a spec untouched by this task. Isolated `npx playwright test story-8-assignment.spec.ts`: 7 passed. Full rerun: 496 passed, 0 failed, 0 skipped, exit 0 (3.3 min).
  - `git diff --check`: exit 0. No comments in the new source/tests; no `test.only`/`skip`/`fixme`; no dependency change; no new colour token and no glass rule on the button; `@supports (backdrop-filter: blur(1px))` is still the last block of `deck.css`.
  - Residue: `build/playwright-layouts` absent; root `starcontrol-layout.json` exists (339 B, mtime 30.12.2026 17:12:16) but predates the design commit (19:33) and the implementation and is the pre-existing gitignored manual-session file noted in MEMORY; no functional-test servers left listening (only the user's `npm start` on 8420); `git status --short` lists exactly the owned files plus the workflow edits.

### Architecture
- Compliant. All production changes sit in the View layer (`Application/Deck/View/Fullscreen/`, `deck.css`, `index.html`) plus the single wiring point in the composition root `BrowserMain.defineDeckElements()` (import alphabetical after `DeckSlotView`, registration after `SettingsButtonView` and before `DECK_PICKER_TAG_NAME`/`DECK_PAGE_TAG_NAME`). No Core, Application-service, Infrastructure, server, manifest, worker or plugin change; no dependency from Core or Application onto Infrastructure; no Task classes involved.
- `FullscreenController.ts` has no `HTMLElement` and no global `document` (the `Document` is passed to `createFullscreenEnvironment`); the `FullscreenEnvironment`/`FullscreenPresenter` interfaces live beside the controller inside the View module exactly as fixed by contract v1 and released by Gemini (a view-local browser adapter injected by the element, not a Core business contract). Public surface matches the task verbatim: `FullscreenState`, the four constants, both interfaces, `fullscreenLabel`, default `FullscreenController` (`start`/`stop`/`toggle`, private `publish`, state written only through `publish()`), `createFullscreenEnvironment` with `isSupported = fullscreenEnabled === true && documentElement !== null && both functions`, `enter`/`exit` calling the browser API synchronously inside `try`/`catch` wrapped by `callSynchronously` (`Promise.resolve`/`Promise.reject`), `fullscreenchange` subscription with remover, `.catch(() => undefined)` in `toggle()`, `stop()` clearing the field before calling it. No `console.*`.
- `FullscreenButtonView.ts` is reconnect-safe (one button via `childElementCount === 0`, one controller and one click listener via `controller === undefined`, `start()` on every connect, `stop()` in `disconnectedCallback`), builds `<button type="button" aria-label="Enter fullscreen">` with the SVG (`aria-hidden="true"`, `focusable="false"`, `fill="currentColor"`), updates the host `hidden`, `data-fullscreen-state`, label and path in `showState`, uses named constants throughout, throws named errors in `button()`/`iconPath()`, has no comment and default-exports the element.
- CSS matches the contract: the new token, the three-row `deck-page` grid with `row-gap: var(--chrome-gap)`, `deck-grid` `grid-column: 1; grid-row: 1 / -1`, `deck-settings-button` `gap: var(--chrome-gap); grid-column: 2; grid-row: 3`, and the four new rules between the `deck-settings-button svg` rule and `:focus-visible`, including `[hidden] { display: none; }`; button look identical to the gear (`--settings-size`, 44 px minimum, 50 % radius, transparent, `--gear-color`), SVG 52 %, focus ring from the global `:focus-visible`. Tests confirm the measured geometry (44/96 px, right-aligned to the gear, gap `chromeGapPx`, clear of gear/indicator/grid/slots, boxes unchanged in edit mode and `[hidden]` zero-box on the missing-API page) and tab order fullscreen -> Settings in every real-page spec.
- HTML keeps the element on one line with no text node; the `deck-page` children are `deck-grid`, `deck-fullscreen-button`, `deck-settings-button`; `DeckPageView.onClick` ignores the sibling element (tests confirm edit mode stays on, no picker opens, no `/action`/`/layout` requests).
- Clean code: meaningful names, small single-responsibility functions, constants for magic values, exception-based fail-fast lookups, F.I.R.S.T. Node tests (11) and independent Playwright tests (8), default exports, no new dependency. No architecture violation found.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests | `src/Application/Deck/View/Fullscreen/FullscreenController.test.ts` | The architecture test strategy (`FullscreenButton.architecture.md` L119) says the Node test asserts that no global `document` is defined "as in the other view tests" (`Object.hasOwn(globalThis, 'document') === false`, present in the four `Buttons` tests: `operatorModeCatalog.test.ts:147`, `fuelDisplay.test.ts:113`, `fuelCatalog.test.ts:71`, `decoupleDisplay.test.ts:56`); the new test omits the assertion (the Task 01 11-test list omits it too). The file does not define a global `document` and the four existing assertions stay green. | Add the one-line assertion to a test body, or align the architecture wording at the next docs touch. |
| 2 | Nit | Maintainability | `src/Application/Deck/View/Fullscreen/FullscreenButtonView.ts:93-115` vs `:52` | The DOM helpers create elements and check `instanceof SVGPathElement` through the global `document`/`SVGPathElement`, while the controller is built from `this.ownerDocument`; if the element were ever constructed or adopted in a non-main document, the nodes and the `instanceof` check would refer to the wrong document. Harmless in the app (one document) and mirrors `SettingsButtonView`. | Thread `this.ownerDocument` into the create helpers (and use its default view for the `instanceof` check) when the element is next touched; not required now. |
| 3 | Nit | Docs/verification | `docs/StarControl/FullscreenToggle/Stories/FullscreenButton/FullscreenButton.architecture.md:140` vs `test/functional/fullscreen-button.spec.ts:376-412` | The architecture test strategy for AC 6 lists the edit-mode indicator and all slot boxes among the geometry checks; the Task 01 contract (L289) and the implemented test check the gear, grid and free-column boxes only. Indicator and slot geometry stay pinned on the normal page by `deck-look-layout`/`deck-look-acceptance`, and the missing-API host is `display: none`. No behaviour risk. | Align the architecture sentence with the Task/spec at the next docs touch, or add the slot-box check on the missing-API page. |

### Risks
- Test-infrastructure flake (not from this change): the first full functional run lost the edit-offline webserver (`ECONNREFUSED 127.0.0.1:8438` in `story-8-assignment.spec.ts` `beforeEach`), aborting that serial file; isolated run 7/7 and full rerun 496/496 passed. Likelihood medium under 4-worker load, impact is CI noise; reduce by investigating webserver startup/readiness for port 8438. The first `npx playwright test` invocation also died at the runner level (exit -1073740791) before any test and left its 8429 server process; rerun was clean, apparently environmental.
- Real-device fullscreen behaviour remains open: headless Chromium enters/exits on a real click but does not exit on Escape, so real Chrome on Android, the installed PWA, browser-chrome hiding and Escape/back/system exit stay a manual check (already recorded in MEMORY and the architecture caveats). Not a defect of this task.
- `deck-page` now places every child by explicit grid row; any later free-column control must take its own row and re-verify the gear/indicator baseline (recorded in MEMORY).

### Recommended actions
- Commit the change as is; no Blocker or Major finding, architecture compliant, build and all suites green on the clean rerun.
- Optional follow-ups (Nits, non-blocking): add the `Object.hasOwn(globalThis, 'document')` assertion to `FullscreenController.test.ts`; align the AC 6 geometry wording in `FullscreenButton.architecture.md` with the spec (or add the slot-box check); use `ownerDocument` in the view's DOM helpers at the next refactor.
- Keep the manual phone/desktop fullscreen check on the follow-up list.

### Open questions
- None blocking the verdict. The manual real-device check (Chrome on Android / installed PWA, Escape/back/system exit) cannot be performed here and remains the documented follow-up.
