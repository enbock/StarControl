# Task 39 — Decouple toggle plugin, production registry, state styles and harness specs

## Dependencies

Task 36, Task 38

## Size

M

## Progress

- [ ] Not started

## Goal

Implement the interactive `decouple-toggle` button plugin (`DECOUPLE`) on the face primitive and the display rules, add the coupled/decoupled state styles, register the plugin in the production registry, extend the snapshot builder with `ifcsCoupled`, and verify the plugin deterministically in the harness.

## Files to create / change

- `src/Application/Deck/View/Buttons/DecoupleToggle/DecoupleTogglePlugin.ts` (new)
- `src/Application/Deck/View/deck.css`
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`
- `test/functional/support/stateSnapshots.ts` (`ifcsCoupled` option)
- `test/functional/support/deckViewPage.ts` (`DECOUPLE_TOGGLE_TYPE`, `DECOUPLE_CAPTION`)
- `test/functional/decouple-toggle-harness.spec.ts` (new)

## Implementation instructions

### `DecoupleTogglePlugin` (`View/Buttons/DecoupleToggle/DecoupleTogglePlugin.ts`)

- Exports `DECOUPLE_TOGGLE_BUTTON_TYPE = 'decouple-toggle'`, `DECOUPLE_TOGGLE_CAPTION = 'DECOUPLE'`.
- Default class implements `ButtonPlugin`: `type = DECOUPLE_TOGGLE_BUTTON_TYPE`, `caption = DECOUPLE_TOGGLE_CAPTION`, `command = 'decouple-toggle'`.
- `create(host)` builds the face synchronously and appends only the face root:
  - `const { caption } = this;` `face = createButtonFace({ caption, interactive: true })` (the native `<button type="button">` root; no listeners of its own); `host.append(face.root)`.
  - `let lastKey: string | undefined;` - no value DOM in `create` (the shell calls `update` synchronously right after).
- `update(state)`: `display = describeDecouple(state.game.vehicle?.ifcsCoupled ?? null)`; `key = decoupleDisplayKey(display)`; when `key === lastKey` return without touching the DOM; `lastKey = key`; `face.setState(display.kind === 'state' ? display.state : 'unavailable')` (the state keys `coupled`, `decoupled`, `unavailable`); `face.root.setAttribute('aria-label', decoupleAccessibleName(caption, display))`; `setFaceValues(face.content, [display.kind === 'state' ? display.word : DECOUPLE_NO_DATA_TEXT])`.
- `destroy()`: `face.root.remove()`.
- The button root is never recreated on state changes, so keyboard focus survives every transition. No timers, no extra `data-*` attributes, no `aria-pressed`, no `aria-live`.

### `deck.css`

- Tokens in `:root` (after the gear block):

```css
--decouple-coupled-color: #00e6b0;
--decouple-decoupled-color: #fac848;
```

- State rules (after the gear state rules; scoped, so no bare `button-face-value` rule can leak onto QDRIVE or the offline banner):

```css
deck-button > button[data-state="coupled"] {
  --button-accent: var(--decouple-coupled-color);
}

deck-button > button[data-state="decoupled"] {
  --button-accent: var(--decouple-decoupled-color);
}

deck-button > button[data-state="coupled"] button-face-value {
  color: var(--decouple-coupled-color);
}

deck-button > button[data-state="decoupled"] button-face-value {
  color: var(--decouple-decoupled-color);
}
```

- The caption keeps `--button-caption-color`; `unavailable` keeps the existing `--button-accent: var(--slot-edge)` and `--button-value-color: var(--button-muted-color)`; the inside focus ring and the face layout stay unchanged.

### Production registry

- `createDeckButtonRegistry.ts`: register `new DecoupleTogglePlugin()` after `GearTogglePlugin`.
- `createDeckButtonRegistry.test.ts`: add a test that `find('decouple-toggle')` returns type `decouple-toggle`, caption `DECOUPLE`, command `decouple-toggle`; the existing tests stay; no test pins the registry size.

### `support/stateSnapshots.ts`

- `OnlineStateSnapshotOptions.ifcsCoupled?: boolean | null`; `const DEFAULT_IFCS_COUPLED = true;` the default vehicle writes `ifcsCoupled: options.ifcsCoupled === undefined ? DEFAULT_IFCS_COUPLED : options.ifcsCoupled` (the value the builder already writes, so every existing snapshot stays identical). The module stays pure.

### `support/deckViewPage.ts`

- Constants: `DECOUPLE_TOGGLE_TYPE = 'decouple-toggle'`, `DECOUPLE_CAPTION = 'DECOUPLE'`.

### `decouple-toggle-harness.spec.ts`

Own `pageErrors` auto fixture (`recordPageErrors`), `test.use({ launchOptions: { args: BROWSER_ARGS } })`, harness page with slot 0 assigned `decouple-toggle`.

1. **Two states**: send a snapshot with `ifcsCoupled: true` -> slot `data-state="button"`; `deck-button > button[type="button"]` root with `data-state="coupled"`; caption `DECOUPLE`; one `<button-face-value>` with text `COUPLED`; `aria-label` `DECOUPLE COUPLED`; computed `--button-accent` `#00e6b0` (trimmed) and value colour `rgb(0, 230, 176)`. With `ifcsCoupled: false` -> `data-state="decoupled"`, value `DECOUPLED`, `aria-label` `DECOUPLE DECOUPLED`, accent `#fac848`, colour `rgb(250, 200, 72)`.
2. **Unavailable shapes**: `{ ifcsCoupled: null }` and `{ withVehicle: false }` -> `data-state="unavailable"`, `aria-label` `DECOUPLE NO DATA`, one value `—`, accent `#2c3947` (slot edge, trimmed), value colour `rgb(125, 139, 153)`, root is a native `button[type="button"]`. Cold start: a fresh slot whose first snapshot has `{ ifcsCoupled: null }` renders `—` on the first `update` (no empty content).
3. **DOM skip and write contract**: after `coupled`, attach a `MutationObserver` on the slot (`attributes`, `attributeFilter: ['data-state']` - the barrier: `DeckSlotView.showState` writes it on every online snapshot), one on the face root (`attributes`) and one on the content (`childList`, `characterData`, `subtree`); send the same `coupled` snapshot; wait for the barrier record, drain microtasks; assert zero records on the face root and on the content. Send `decoupled`: records appear on the root (`data-state`, `aria-label`) and on the content, and the value text is `DECOUPLED`. (Unlike the gear test, a state change writes the content; do not claim zero content records for state changes.)
4. **Tap accepted**: `mockActionEndpoint(page, () => ({ body: '{"status":"accepted"}' }))`; click the button -> exactly one request, method `POST`, content type `application/json`, body `{"command":"decouple-toggle"}`; after the negative settle no `deck-action-warning`; the root is still `coupled` with `COUPLED` and `DECOUPLE COUPLED`; send a `decoupled` snapshot -> `data-state`, word, colours and label change.
5. **Tap refused**: mock `200` with `{"status":"refused","reason":"not-available"}`: click -> `<deck-action-warning>` visible (~1.5 s after the response) and gone within 1 s after; the state is unchanged; the warning has `role="status"` and sits in the slot outside the button.
6. **Keyboard and focus persistence**: `page.keyboard.press('Tab')` from the loaded page focuses the decouple button (the first focusable control); `Enter` sends one request, `Space` sends one more. Keep an `ElementHandle` to the focused button, then step `coupled -> decoupled -> unavailable (ifcsCoupled: null) -> coupled`: after every snapshot the same DOM node is `document.activeElement` and is connected.
7. **Offline**: an offline snapshot with the same slots -> slot `data-state="offline"`, `<deck-offline-banner>` with caption `DECOUPLE` and word `OFFLINE`, no `deck-button`, no button, slot text `DECOUPLE OFFLINE`; back online with `ifcsCoupled: false` -> a fresh button with the `decoupled` word.

## Constraints

- `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `gearDisplay.ts`, `QuantumTravelPlugin.ts`, `GearTogglePlugin.ts` and the harness stub plugins are not modified.
- No `playwright.config.ts`, `support/deckPage.ts` or README change (Task 37); no new CIG asset and no `View/Icons/` change.
- No comments; names carry intent; no new dependency.

## Verification

- `npm run typecheck`, `npm test` (registry and display tests), `npm run build` (the site bundle carries `decouple-toggle`, `DECOUPLE`, `COUPLED`, `DECOUPLED`, `NO DATA`; `dist/site/deck.css` carries the two colour tokens), `npm run build:harness` green.
- `npm run test:functional` green: the new `decouple-toggle-harness.spec.ts` plus all earlier suites (they assign no `decouple-toggle` slot, so they are unaffected).
- Mutation checks: `interactive: false` -> the tap, keyboard and `type="button"` assertions fail; dropping the `aria-label` write -> the label assertions fail; dropping the state-key early return -> the DOM-skip test records root and content writes for the identical snapshot; using the coupled token in the `decoupled` rule -> the colour assertions fail.
