# Task 31 — Gear toggle plugin, production registry, face styles and harness specs

## Dependencies

Task 29, Task 30, Task 33

## Size

M

## Progress

- [x] Done (2026-12-30)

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
3. **DOM skip and content writes**: send `deployed` and await the `deployed` face; attach a probe handle with three `MutationObserver`s: the slot (`attributes`, `attributeFilter: ['data-state']`, the barrier: `DeckSlotView.showState` writes it on every online snapshot), the face root (`attributes`, `attributeFilter: ['data-state', 'aria-label']`, not subtree, so its records are the root writes only) and the content (`childList`, `characterData`, `attributes`, `subtree`). The probe keeps the three observer handles and a `reset()` that calls `takeRecords()` on all three and empties the three record arrays, so every step sees only its own snapshot's writes. Every step below sends, waits for the slot barrier (poll the slot record count above zero on the reset arrays), drains microtasks, then asserts; the steps after the first call `reset()` before sending:
   - same `deployed` snapshot: zero records on the face root and on the content (the state-key skip writes nothing).
   - `retracting`: the face root records appear (the `data-state` and `aria-label` writes), the content records stay zero (a state-to-state change is CSS-only: the same `<gear-art>` stays in `<button-face-content>`, and the glyph, marker, colour and ring follow the root's `data-state`); `data-state` / `aria-label` are `retracting` / `GEAR RETRACTING`.
   - `{ gear: null }`: content records appear for the art -> placeholder swap; the content holds exactly one `<button-face-value>` `—` and no `<gear-art>`.
   - `deployed`: content records appear for the placeholder -> art swap; the content holds one `<gear-art>` with its two children and no `<button-face-value>`.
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
- Mutation checks: `interactive: false` -> the tap, keyboard and `toHaveAttribute('type', 'button')` assertions fail; dropping the `aria-label` write -> the label assertions fail; doing the `replaceChildren` on every state change instead of only on art/placeholder switches -> the content zero-record assertion after `retracting` fails (`replaceChildren` with the same cached `<gear-art>` still queues a childList record); dropping the unchanged-key early return -> the identical-snapshot step fails the face-root zero-record assertion (a same-value `setAttribute` still queues an attribute record); swapping the two glyph files in the CSS -> the `maskImage` assertions fail.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment added. `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `QuantumTravelPlugin.ts`, the harness stub plugins, `playwright.config.ts`, `support/deckPage.ts` and `README.md` are untouched.

### Files

- `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts` (new): `GEAR_TOGGLE_BUTTON_TYPE = 'gear-toggle'`, `GEAR_TOGGLE_CAPTION = 'GEAR'`, default class implementing `ButtonPlugin` with `command = 'gear-toggle'`. `create(host)` builds the interactive `createButtonFace({ caption, interactive: true })`, the `<gear-art>` root with `<gear-art-glyph>` and `<gear-art-motion>` (both `aria-hidden="true"`) and the `<button-face-value>` `—` once, appends only the face root, starts `lastKey = undefined` and `showingArt = false`. `update` skips on an unchanged `gearDisplayKey`, otherwise writes `setState` (state or `unavailable`), `aria-label` via `gearAccessibleName(caption, display)` and swaps `face.content` (`replaceChildren`) only when art <-> placeholder switches. `destroy` removes the face root. No listener, timer, extra `data-*` attribute, `aria-live` or `aria-pressed`.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`: registers `new GearTogglePlugin()` after `new QuantumTravelPlugin()`. `createDeckButtonRegistry.test.ts`: one added test (`find('gear-toggle')` -> type `gear-toggle`, caption `GEAR`, command `gear-toggle`); the quantum-travel, fresh-registry and unknown-type tests stay (3 -> 4 tests; no size or key-list pin). The seven `stub-*` harness plugins stay out of the production registry.
- `src/Application/Deck/View/deck.css`: `:root` tokens `--gear-retracted-color: #9fb0c2`, `--gear-deployed-color: #00e6b0`, `--gear-deploying-color: #fac848`, `--gear-retracting-color: #e88c28`; the four `deck-button > button[data-state="..."]` rules setting `--button-accent` and `--gear-art-color`; `gear-art` / `gear-art-glyph` / `gear-art-motion` base rules (explicit `display`, glyph `mask-position: center`, `mask-repeat: no-repeat`, `mask-size: contain`, marker `display: none` + bottom-right `clamp(0.8rem, 2.2vmin, 1.3rem)` square); the per-state `mask-image` rules (`/icons/icon_common_landing_gear.svg` for retracted/retracting, `/icons/icon_common_landing_gear_down.svg` for deploying/deployed) and the two marker `clip-path` triangles; `deck-button > button:focus-visible { outline-offset: -6px; }` added after the global `:focus-visible` rule.
- `test/functional/support/stateSnapshots.ts`: `OnlineStateSnapshotOptions.gear?: GearDeployment | null`; `DEFAULT_GEAR: GearDeployment = 'deployed'` next to `DEFAULT_HYDROGEN_FUEL`; the vehicle writes `gear: options.gear === undefined ? DEFAULT_GEAR : options.gear` (same value as before for every existing snapshot, `null` is kept as no gear); `GearDeployment` imported type-only next to `QuantumTravelState` (module stays pure).
- `test/functional/support/deckViewPage.ts`: `GEAR_TOGGLE_TYPE`, `GEAR_CAPTION`, `GEAR_ART_TAG`, `GEAR_ART_GLYPH_TAG`, `GEAR_ART_MOTION_TAG`; `openDeckViewHarness` registers `page.route('**/icons/*.svg', ...)` as the last route; the handler takes the request pathname's basename, accepts only `/^[a-z0-9_]+\.svg$/` and fulfils `dist/site/icons/<name>` as `image/svg+xml`, anything else answers 404 (a missing file makes `route.fulfill({ path })` throw).
- `test/functional/gear-toggle-harness.spec.ts` (new, 7 tests): own `pageErrors` auto fixture, `BROWSER_ARGS` launch options, slot 0 `gear-toggle`. (1) the four states: slot `button`, native `<button type="button">` root with the state, caption `GEAR`, `aria-label` `GEAR <WORD>`, `--button-accent` = the state hex, glyph `backgroundColor` = the state colour in `rgb()`, `maskImage` pathname `/icons/<glyph>.svg`, `maskRepeat` `no-repeat`, `maskPosition` `50% 50%`, `maskSize` `contain`, `aria-hidden` on both art parts, marker `display: none` for retracted/deployed and `block` with the down/up triangle points for deploying/retracting, no `<button-face-value>`; (2) `{ gear: null }` and `{ withVehicle: false }` -> `unavailable`, `GEAR NO DATA`, one `—`, no `<gear-art>`, accent `#2c3947`, value colour `#7d8b99`; (3) DOM skip with a three-observer probe (slot `data-state` barrier, face root `data-state`/`aria-label`, content `childList`/`characterData`/`attributes`/`subtree`, `reset()` via `takeRecords()`): identical `deployed` -> 0 root + 0 content records, `retracting` -> root records and 0 content records with `retracting` / `GEAR RETRACTING`, `{ gear: null }` -> content records, one `—`, no `<gear-art>`, `deployed` -> content records, one `<gear-art>` with two children, no `<button-face-value>`; (4) tap accepted -> one `POST` `application/json` `{"command":"gear-toggle"}`, no warning, still `deployed`/`GEAR DEPLOYED`, next `retracting` snapshot moves the art; (5) tap refused -> `<deck-action-warning>` visible after ~1.45 s, `role="status"`, direct child of the slot outside the button, glyph and marker unchanged, gone within 1 s; (6) `Tab` focuses the gear button, `Enter` and `Space` send one request each, an `ElementHandle` to the focused button stays `document.activeElement` and connected across `retracting`, `retracted`, `deployed`, no gear, `deployed`; (7) offline -> slot `offline`, banner `GEAR OFFLINE`, no `deck-button`, no button, slot text `GEAR OFFLINE`; reconnect -> fresh button with the `deployed` down glyph.

### Folded Task 33 review follow-ups (Project Owner instruction)

- Finding 5 (Nit): `DECK_SLOT_TAG = 'deck-slot'` exported from `support/deckViewPage.ts`; used by `slotAt`, `activeElementInSlot`, `anyActiveElementInSlot` and passed into the browser callbacks of `gear-toggle-harness.spec.ts`, `quantum-travel-harness.spec.ts`, `story-5-acceptance.spec.ts`, `deck-offline.spec.ts`, `deck-view-harness.spec.ts`. `'deck-slot'` literals remain only in files this task does not touch (`support/deckPage.ts`, `deck-placeholder.spec.ts`, `deck-layout.spec.ts`, `deck-action-demo.spec.ts`, `story-1-acceptance.spec.ts`, `story-3-acceptance.spec.ts`).
- Finding 3 (Nit): `recordActionRequests` records `${method} ${pathname}` (was the full URL); assertions only compare to `[]`.
- Finding 4 (Nit): the `quantum-travel-harness.spec.ts` helper messages now interpolate the slot index (`The slot at index ${slotIndex} ...`) and take `slotTag`.
- Finding 1 (Minor): local constant copies removed — `OFFLINE_BANNER_TAG` in `deck-offline.spec.ts`; `BROWSER_ARGS`, `BUTTON_SLOT_STATE`, `FIRST_SLOT_INDEX`, `SECOND_SLOT_INDEX` and the duplicated local `slotAt`/`slotsWith` helpers in `deck-view-harness.spec.ts` now come from `support/deckViewPage.ts`.
- Finding 2 (Minor): `readFaceLayout(slot, { face, caption, value })` and `readOfflineBanner(slot, { banner, caption, value })` in `story-5-acceptance.spec.ts` take the tags as arguments like `readQdriveShape`; their error messages name the actual tag instead of "The first slot".

### Architect amendment

The task document's harness item 3 originally said records appear on the root and the content after `retracting`, which conflicts with the plugin rule and the Story 6 design (content swapped only on art <-> placeholder). Delegated to the technical architect: item 3 was rewritten as "DOM skip and content writes" (root records on a state change, zero content records, content records on the two swaps, probe reset between steps) and a Verification mutation check for dropping the state-key skip was added; the Feature design gained one clarification bullet and one decision entry. Implemented as amended.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> exit 0; 332 tests / 332 pass / 0 fail (331 + the new registry test).
- `npm run build` -> exit 0 (`dist/site/deck.js` 18395 B, `deck.css` 6528 B, `dist/site/icons/` holds `icon_common_landing_gear.svg` 772 B, `icon_common_landing_gear_down.svg` 722 B, `LICENSE.md` 3050 B); the bundle carries `gear-toggle` (2), `"GEAR"` (1), `NO DATA` (1), `gear-art` (3) and no `stub-` or `data-probe` string. `npm run build:harness` -> exit 0 (`deck-view-harness.js` 20.3 KiB / 20754 B, `live-state-harness.js` 8.6 KiB).
- `npm run test:functional` -> exit 0; 148 passed / 4 skipped (37.0 s): 141 earlier + the 7 new `gear-toggle-harness` tests.
- Mutation checks (one at a time, rebuilt, targeted spec run, restored, rebuilt): (1) `interactive: false` -> 7 failed (every `deck-button > button` selector missing); (2) `aria-label` write removed -> 6 failed (tests 1, 2, 4, 5, 7 and the label assertions of 3; test 6 has no label assertion); (3) `replaceChildren` on every state change -> test 3 fails at the content zero-record assertion after `retracting` (`Expected: 0, Received: 1`); (4) `if (key === lastKey) return;` removed -> test 3 fails at the identical-snapshot root zero-record assertion (`Expected: 0, Received: 2`); (5) the two glyph files swapped in `deck.css` -> tests 1, 2, 7 fail (mask path, accent/glyph swap) with `Expected: "/icons/icon_common_landing_gear.svg"`, `Received: "/icons/icon_common_landing_gear_down.svg"`. After the restores the spec passed 7/7 and the full suite 148 passed / 4 skipped.
- No `git add`/commit performed.

### Deviations

- `stateSnapshots.ts` names the default `DEFAULT_GEAR = 'deployed'` instead of the literal in the option expression (same behaviour, no magic string).
- The marker triangle is asserted as parsed `polygon(...)` points instead of a CSS string: Chromium computes the literal `polygon(50% 100%, 0 0, 100% 0)` as `polygon(50% 100%, 0px 0px, 100% 0px)`. The glyph mask is asserted by the resolved URL's pathname (`/icons/<file>.svg`).
- `gear-toggle-harness.spec.ts` reads the computed values through two report helpers (`readGearFace`, `observeSnapshotWrites`) with a selector object passed into the browser callbacks instead of repeated `evaluate` calls; the CSS custom property `--button-accent` is read with `getPropertyValue(...).trim()` and compared to the state hex.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `46efe58` (Task 33): new `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts`, new `test/functional/gear-toggle-harness.spec.ts`; modified `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` + `.test.ts`, `src/Application/Deck/View/deck.css`, `test/functional/support/deckViewPage.ts`, `test/functional/support/stateSnapshots.ts`, `test/functional/deck-offline.spec.ts`, `test/functional/deck-view-harness.spec.ts`, `test/functional/quantum-travel-harness.spec.ts`, `test/functional/story-5-acceptance.spec.ts`, and the docs (`Feature-MobileDeck.md`, this Task doc, `.agent/MEMORY.md`). Cross-checked against `gearDisplay.ts`, `ButtonFace.ts`, `ButtonPlugin.ts`, `DeckSlotView.ts`, `QuantumTravelPlugin.ts`, `fixtures/deckViewHarness.ts`, `support/pageErrors.ts`, the Story 6 Technical Design and its released amendment.
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 332/332.
  - `npm run build` -> exit 0 (`dist/site/icons/` holds both SVGs + `LICENSE.md`; `deck.js` carries `"GEAR"` 1, `gear-toggle` 2, `NO DATA` 1, `gear-art` 3, no `stub-`/`data-probe`). `npm run build:harness` -> exit 0 (`deck-view-harness.js` 20.3 KiB).
  - `npm run test:functional` -> exit 0, 148 passed / 4 skipped (37.1 s). Targeted rerun `npx playwright test test/functional/gear-toggle-harness.spec.ts` -> 7/7 passed (6.4 s).
  - Non-vacuity checks without touching production code: (a) in the DOM-skip test the same test proves both observers are live in the positive steps (root records > 0 after `retracting`, content records > 0 on both swaps) and the slot barrier fires on every step, so the zero-record assertions are meaningful; (b) Chromium probe: a 404 answer on a CSS `mask-image` fetch logs `Failed to load resource ... 404` as a console error while `getComputedStyle().maskImage` still returns the URL - so a broken icon route (regex or missing files) fails all 7 tests through the `pageErrors` auto fixture even though the mask assertions alone would pass; (c) probe of `route.fulfill({ path })` with a missing file: the handler rejects with `ENOENT` (unhandled rejection), confirming the documented loud failure. The developer's five mutation results match the implemented code paths.

### Architecture

- Compliant. `GearTogglePlugin` sits in `Application/Deck/View/Buttons/GearToggle/` next to `gearDisplay.ts` (same per-plugin directory pattern as `QuantumTravel`), keeps display logic pure in `gearDisplay.ts`, imports only a type from `Core/Deck/DeckState.js`, and is wired only in `createDeckButtonRegistry()` (the composition root path `BrowserMain` and the harness registry are unchanged). Default export per file, `function` helpers, no comments, no new dependency, no Task classes. No browser framework; unknown semantic tags (`<gear-art>`, `<gear-art-glyph>`, `<gear-art-motion>`) with explicit `display`, structure in the plugin and all layout/styling in `deck.css`, accessible native `<button type="button">` with `aria-label` and `aria-hidden` art parts. No comments, no dead code, no magic numbers (named constants in plugin, CSS, tests).
- Constraints held: `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `QuantumTravelPlugin.ts`, the harness stub plugins, `playwright.config.ts`, `support/deckPage.ts` and `README.md` untouched; the working tree matches the amended Task item 3 and the Feature design amendment.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests / DRY | `test/functional/gear-toggle-harness.spec.ts:96-97` (copies also at `deck-offline.spec.ts:15`, `quantum-travel-harness.spec.ts:32-33`, `story-5-acceptance.spec.ts:107`) | The new spec adds a fourth local `DECK_BUTTON_TAG = 'deck-button'` and a second local `FACE_CONTENT_TAG = 'button-face-content'` while `support/deckViewPage.ts` exports the other face tags (`BUTTON_FACE_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_VALUE_TAG`); the literal consolidation of Task 33 finding 5 stops short of these two tags | Export `DECK_BUTTON_TAG` and `BUTTON_FACE_CONTENT_TAG` from `support/deckViewPage.ts` and reuse them in Task 34's new spec and the four existing copies (deferred follow-up) |
| 2 | Nit | Tests | `test/functional/gear-toggle-harness.spec.ts:301` | In the DOM-skip test the `retracting` step asserts `rootWriteCount > 0`; with the `attributeFilter` of two attributes and unconditional `setAttribute` the count is deterministically 2 (`data-state`, `aria-label`), so the exact count is not pinned | Assert `toBe(2)` (or the two attribute names) so a plugin that rewrites a root attribute twice in one update is caught (follow-up for Task 34) |

### Verification of folded Task 33 items

- Finding 5 (Nit): `DECK_SLOT_TAG` used by `slotAt`, `activeElementInSlot`, `anyActiveElementInSlot` and passed as `slotTag` in the touched specs; remaining `'deck-slot'` literals are only in files this task did not touch (`support/deckPage.ts`, `deck-placeholder.spec.ts`, `deck-layout.spec.ts`, `deck-action-demo.spec.ts`, `story-1-acceptance.spec.ts`, `story-3-acceptance.spec.ts`) - matches the notes.
- Finding 3 (Nit): `recordActionRequests` records `${method} ${pathname}`; its only consumers (`story-5-acceptance.spec.ts:444`, and the offline test) compare against `[]`.
- Finding 4 (Nit): the `quantum-travel-harness.spec.ts` helpers take `slotTag` and interpolate `slotIndex` in their messages.
- Findings 1 and 2 (Minor): local constant/helper copies removed in `deck-offline.spec.ts` and `deck-view-harness.spec.ts` (imports all used); `readFaceLayout`/`readOfflineBanner` in `story-5-acceptance.spec.ts` take tag objects and name the real tag in their errors; `readQdriveShape` now also takes `slotTag`.

### Risks

- The refused-warning test waits `WARNING_STILL_VISIBLE_MS = 1300` after a 150 ms settle against the 2 s warning timer (550 ms margin) and then waits for removal within 1 s - same margins as `deck-action-harness.spec.ts`, but a stalled CI event loop can flip the "still visible" assertion; acceptable, same exposure as the existing Story 4 specs.
- The `**/icons/*.svg` 404 branch and the ENOENT throw are not exercised by a test; both were probed (see Verification) and fail loudly, so this is construction-verified only.
- Suite time: the refused-warning test costs 2.3 s; total functional run 37 s with `workers: 4`. Fine.

### Recommended actions

- No blocking action. Commit the task as released.
- Track findings 1 and 2 as follow-ups (natural home: Task 34, which adds a new spec and already imports the shared support constants).

### Open questions

- None that block a verdict. Not verified in this environment: the physical-phone appearance of the glyph, chevron and inside focus ring, and the real-game gear tap - both already recorded as manual follow-ups in `.agent/MEMORY.md`.

### Follow-up

Two defects in this task's code - the content write that started `showingArt = false` (a cold-start `gear: null` snapshot left `<button-face-content>` empty) and the `gear-art` sizing that collapsed to 0 height inside the content grid - were exposed by Task 34's acceptance spec and are fixed in Task 35 (`Tasks/Task-35-GearToggleDefectFix.md`) with harness regression tests. This document's Progress, Implementation Notes, Review and the Technical Design wording kept here stay as recorded; the Story 6 design in `Feature-MobileDeck.md` carries the corrected content-swap and art-box description.
