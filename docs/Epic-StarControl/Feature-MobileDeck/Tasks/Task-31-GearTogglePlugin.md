# Task 31 — Gear toggle plugin, production registry, face styles and harness specs

## Dependencies

Task 29, Task 30, Task 33

## Size

M

## Progress

- [ ] Not started

## Goal

Implement the interactive `gear-toggle` button plugin (`GEAR`) on the face primitive and the display rules, add the gear state art styles, register the plugin in the production registry, extend the harness fixtures with the gear snapshot option and the icon route, and verify the plugin deterministically in the harness.

## Files to create / change

- `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts` (new)
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`
- `src/Application/Deck/View/deck.css`
- `test/functional/support/stateSnapshots.ts` (`gear` option)
- `test/functional/support/deckViewPage.ts` (gear constants, harness `/icons/*.svg` route)
- `test/functional/gear-toggle-harness.spec.ts` (new)

## Implementation instructions

### `GearTogglePlugin` (`View/Buttons/GearToggle/GearTogglePlugin.ts`)

- Exports `GEAR_TOGGLE_BUTTON_TYPE = 'gear-toggle'`, `GEAR_TOGGLE_CAPTION = 'GEAR'`.
- Default class implements `ButtonPlugin`: `type = GEAR_TOGGLE_BUTTON_TYPE`, `caption = GEAR_TOGGLE_CAPTION`, `command = 'gear-toggle'`.
- `create(host)` builds everything synchronously and appends only the face root:
  - `const { caption } = this;`
  - `face = createButtonFace({ caption, interactive: true })` - the native `<button type="button">` root (the restated interactive plugin rules: fills the host, no `stopPropagation`/`preventDefault`, never `disabled`/`inert`, no listeners of its own); `host.append(face.root)`.
  - the art DOM, created once: `<gear-art>` (`document.createElement('gear-art')`) with children `<gear-art-glyph>` and `<gear-art-motion>`, both with `aria-hidden="true"`. It is **not** appended in `create`.
  - the placeholder, created once: a `<button-face-value>` element (tag constant from `ButtonFace.ts`) with text `GEAR_NO_DATA_TEXT`.
  - `let lastKey: string | undefined; let showingArt = false;` - `lastKey` starts `undefined` (never `'unavailable'`), so a cold-start `gear: null` still renders the placeholder on the first `update`.
- `update(state)`: `display = describeGear(state.game.vehicle?.gear ?? null)`; `key = gearDisplayKey(display)`; when `key === lastKey` return without touching the DOM; set `lastKey = key`; `face.setState(display.kind === 'state' ? display.state : 'unavailable')`; `face.root.setAttribute('aria-label', gearAccessibleName(caption, display))`; `const wantsArt = display.kind === 'state'; if (wantsArt !== showingArt) { face.content.replaceChildren(wantsArt ? artRoot : noDataValue); showingArt = wantsArt; }`.
- `destroy()`: `face.root.remove()`.
- The button root is never recreated on state or placeholder changes; only `data-state`, `aria-label` and the content children change.
- No timers, no extra `data-*` attributes, no announcement attributes (`aria-live`, `aria-pressed` are absent).

### Production registry

- `createDeckButtonRegistry.ts`: register `new QuantumTravelPlugin()` and `new GearTogglePlugin()`.
- `createDeckButtonRegistry.test.ts`: add a test that `find('gear-toggle')` returns type `gear-toggle`, caption `GEAR`, command `gear-toggle`; the existing quantum-travel, fresh-registry and unknown-type tests stay. No test pins the registry size or a key list.

### `deck.css`

Tokens in `:root`:

```css
--gear-retracted-color: #9fb0c2;
--gear-deployed-color: #00e6b0;
--gear-deploying-color: #fac848;
--gear-retracting-color: #e88c28;
```

State rules on the face root (state-tinted ring and glyph colour; the `unavailable` variant is already defined and stays unchanged):

```css
deck-button > button[data-state="retracted"] { --button-accent: var(--gear-retracted-color); --gear-art-color: var(--gear-retracted-color); }
deck-button > button[data-state="deploying"] { --button-accent: var(--gear-deploying-color); --gear-art-color: var(--gear-deploying-color); }
deck-button > button[data-state="deployed"] { --button-accent: var(--gear-deployed-color); --gear-art-color: var(--gear-deployed-color); }
deck-button > button[data-state="retracting"] { --button-accent: var(--gear-retracting-color); --gear-art-color: var(--gear-retracting-color); }
```

Art elements (every custom tag gets an explicit `display`):

```css
gear-art { position: relative; display: grid; place-items: center; inline-size: 100%; block-size: 100%; min-inline-size: 0; min-block-size: 0; }
gear-art-glyph { display: block; block-size: 100%; max-inline-size: 100%; aspect-ratio: 1; background-color: var(--gear-art-color); mask-position: center; mask-repeat: no-repeat; mask-size: contain; }
gear-art-motion { display: none; position: absolute; inset-block-end: 0; inset-inline-end: 0; inline-size: clamp(0.8rem, 2.2vmin, 1.3rem); aspect-ratio: 1; background-color: var(--gear-art-color); }
```

Per-state glyph and marker:

```css
deck-button > button[data-state="retracted"] gear-art-glyph { mask-image: url("/icons/icon_common_landing_gear.svg"); }
deck-button > button[data-state="deploying"] gear-art-glyph,
deck-button > button[data-state="deployed"] gear-art-glyph { mask-image: url("/icons/icon_common_landing_gear_down.svg"); }
deck-button > button[data-state="retracting"] gear-art-glyph { mask-image: url("/icons/icon_common_landing_gear.svg"); }
deck-button > button[data-state="deploying"] gear-art-motion { display: block; clip-path: polygon(50% 100%, 0 0, 100% 0); }
deck-button > button[data-state="retracting"] gear-art-motion { display: block; clip-path: polygon(50% 0, 0 100%, 100% 100%); }
```

- The absolute `/icons/...` URLs resolve on the production page (site root) and on the harness page (whose stylesheet is at `/__harness__/deck.css` on 8429).
- The marker sits bottom-right, clear of the top-right `<deck-action-warning>` badge.

Focus ring for slot buttons:

```css
deck-button > button:focus-visible { outline-offset: -6px; }
```

The outline band (4..6 px inside the border edge) sits 2 px clear of the 2 px accent ring (0..2 px); the global `:focus-visible` rule and the Settings button's padded outside ring stay unchanged.

### `support/stateSnapshots.ts`

- `OnlineStateSnapshotOptions.gear?: GearDeployment | null`; the default vehicle writes `gear: options.gear === undefined ? 'deployed' : options.gear` (the value the builder already writes, so every existing snapshot stays identical).
- Import `GearDeployment` type-only from `Core/Deck/VehicleGameState.js` next to the existing `QuantumTravelState` import; the module stays pure (no DOM, no Node, no Playwright imports).

### `support/deckViewPage.ts`

- Constants: `GEAR_TOGGLE_TYPE = 'gear-toggle'`, `GEAR_CAPTION = 'GEAR'`, `GEAR_ART_TAG = 'gear-art'`, `GEAR_ART_GLYPH_TAG = 'gear-art-glyph'`, `GEAR_ART_MOTION_TAG = 'gear-art-motion'`.
- `openDeckViewHarness` registers `await page.route('**/icons/*.svg', ...)` **after** the other route registrations (Playwright runs the last registered handler first): resolve `new URL(route.request().url()).pathname`, take the basename, accept only `/^[a-z0-9_]+\.svg$/` under `dist/site/icons/` and fulfil `{ path: 'dist/site/icons/<name>', contentType: 'image/svg+xml' }`; anything else answers 404. A missing icon file makes the route throw (fails the test loudly). This keeps the narrow `--disable-features=LocalNetworkAccessChecksWebSockets` flag: the route-fulfilled harness document is public address space and its CSS mask fetches to `/icons/...` would otherwise be blocked by Local Network Access.

### `gear-toggle-harness.spec.ts`

Own `pageErrors` auto fixture (`recordPageErrors`), `test.use({ launchOptions: { args: BROWSER_ARGS } })`, harness page with slot 0 assigned `gear-toggle` (the other slots stay empty).

1. **Four states** (`retracted`, `deploying`, `deployed`, `retracting`): slot `data-state="button"`; `deck-button > button[type="button"]` root with `data-state` = the state; caption `GEAR`; `<gear-art>` with `<gear-art-glyph>` and `<gear-art-motion>`, both `aria-hidden="true"`; `getComputedStyle(glyph).maskImage` has a pathname ending in `/icons/icon_common_landing_gear.svg` (retracted, retracting) or `/icons/icon_common_landing_gear_down.svg` (deploying, deployed), and `maskRepeat` is `no-repeat`, `maskPosition` `50% 50%` (centre), `maskSize` `contain`; the glyph `backgroundColor` equals the state colour; the button's computed `--button-accent` equals the state colour; the marker is `display: none` for retracted/deployed and `display: block` for deploying (clip-path the down triangle) and retracting (the up triangle); `aria-label` is `GEAR RETRACTED`, `GEAR DEPLOYING`, `GEAR DEPLOYED`, `GEAR RETRACTING`; content holds no `<button-face-value>`.
2. **Unavailable shapes** (`{ gear: null }` and `{ withVehicle: false }`): face root `data-state="unavailable"`, `aria-label="GEAR NO DATA"`, content holds exactly one `<button-face-value>` with text `—` and no `<gear-art>`; the root is still the native `<button type="button">`; computed `--button-accent` equals the slot edge and the value colour equals the muted colour.
3. **DOM skip**: send `deployed`; attach a `MutationObserver` on the slot (`attributes`, `attributeFilter: ['data-state']`, the barrier: `DeckSlotView.showState` writes it on every online snapshot), one on the face root (`attributes`) and one on the content (`childList`, `characterData`, `subtree`); send the same `deployed` snapshot; wait for the slot barrier record, drain microtasks; assert zero records on the face root and on the content. Send `retracting`: records appear on the root and content, `data-state` and `aria-label` are `retracting` / `GEAR RETRACTING`.
4. **Tap accepted**: `mockActionEndpoint(page, () => ({ body: '{"status":"accepted"}' }))`; click the native button -> exactly one request, method `POST`, content type `application/json`, body `{"command":"gear-toggle"}`; after the negative settle no `deck-action-warning`; the face is still `deployed` with `GEAR DEPLOYED`; send a `retracting` snapshot -> the art moves.
5. **Tap refused**: mock a refused answer (`200` with `{"status":"refused","reason":"not-available"}`): click -> `<deck-action-warning>` appears (visible ~1.5 s later) and is gone within 1 s after, art unchanged; the warning keeps `role="status"` and sits in the slot outside the button.
6. **Keyboard and focus persistence**: `page.keyboard.press('Tab')` from the loaded page focuses the gear button (the first focusable control); `Enter` sends one request, `Space` sends one more. Keep an `ElementHandle` to the focused button, then step `deployed -> retracting -> retracted` and `deployed -> gear null -> deployed`: after every snapshot the same DOM node is `document.activeElement` and is connected.
7. **Offline**: an offline snapshot with the same slots -> slot `data-state="offline"`, `<deck-offline-banner>` with caption `GEAR` and word `OFFLINE`, no `deck-button`, no button, slot text `GEAR OFFLINE`; back online with `deployed` -> a fresh `<button>` with the `deployed` art.

## Constraints

- `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `QuantumTravelPlugin.ts` and the harness stub plugins are not modified.
- No `playwright.config.ts`, `support/deckPage.ts` or README change in this task (Task 32).
- No comments; names carry intent; no new dependency.

## Verification

- `npm run typecheck`, `npm test` (registry and display tests), `npm run build` (the site bundle carries `gear-toggle`, `GEAR` and `NO DATA`; `dist/site/icons/` holds the two icons and `LICENSE.md`), `npm run build:harness` green.
- `npm run test:functional` green: the new `gear-toggle-harness.spec.ts` plus all earlier suites (they assign no `gear-toggle` slot, so they are unaffected; the harness icon route changes no existing expectation).
- Mutation checks: `interactive: false` -> the tap, keyboard and `toHaveAttribute('type', 'button')` assertions fail; dropping the `aria-label` write -> the label assertions fail; doing the `replaceChildren` on every state change instead of only on art/placeholder switches -> the DOM-skip test records mutations; swapping the two glyph files in the CSS -> the `maskImage` assertions fail.
