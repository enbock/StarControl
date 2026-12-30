# Task 39 — Decouple toggle plugin, production registry, state styles and harness specs

## Dependencies

Task 36, Task 38

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment added. `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `gearDisplay.ts`, `QuantumTravelPlugin.ts`, `GearTogglePlugin.ts`, the harness stub plugins, `playwright.config.ts`, `support/deckPage.ts`, `README.md` and `View/Icons/` are untouched; no new asset.

### Files

- `src/Application/Deck/View/Buttons/DecoupleToggle/DecoupleTogglePlugin.ts` (new): `DECOUPLE_TOGGLE_BUTTON_TYPE = 'decouple-toggle'`, `DECOUPLE_TOGGLE_CAPTION = 'DECOUPLE'`, default class implementing `ButtonPlugin` with `command = 'decouple-toggle'`. `create(host)` builds `createButtonFace({ caption, interactive: true })`, appends only the face root and starts `lastKey = undefined`; no value DOM in `create`. `update` computes `describeDecouple(state.game.vehicle?.ifcsCoupled ?? null)` and its `decoupleDisplayKey`, returns without touching the DOM on an equal key, otherwise sets `face.setState(display.kind === 'state' ? display.state : 'unavailable')`, `face.root.setAttribute('aria-label', decoupleAccessibleName(caption, display))` and `setFaceValues(face.content, [display.kind === 'state' ? display.word : DECOUPLE_NO_DATA_TEXT])`. `destroy` removes the face root. No listener, timer, extra `data-*` attribute, `aria-pressed` or `aria-live`; the root is never recreated.
- `src/Application/Deck/View/deck.css`: `:root` tokens `--decouple-coupled-color: #00e6b0` and `--decouple-decoupled-color: #fac848` after the gear block; the four scoped state rules (`--button-accent` and `button-face-value` colour for `deck-button > button[data-state="coupled" | "decoupled"]`) after the gear state rules. The caption keeps `--button-caption-color`; `unavailable` keeps the existing edge/muted rule; the focus rule and face layout are unchanged.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`: registers `new DecoupleTogglePlugin()` after `new GearTogglePlugin()`. `createDeckButtonRegistry.test.ts`: one added test (`find('decouple-toggle')` -> type `decouple-toggle`, caption `DECOUPLE`, command `decouple-toggle`); the existing tests stay (3 -> 4 tests; no size pin). The `stub-*` harness plugins stay out of the production registry.
- `test/functional/support/stateSnapshots.ts`: `OnlineStateSnapshotOptions.ifcsCoupled?: boolean | null`; `DEFAULT_IFCS_COUPLED = true`; the default vehicle writes `ifcsCoupled: options.ifcsCoupled === undefined ? DEFAULT_IFCS_COUPLED : options.ifcsCoupled` (same value as before for every existing snapshot); the module stays pure.
- `test/functional/support/deckViewPage.ts`: `DECOUPLE_TOGGLE_TYPE = 'decouple-toggle'`, `DECOUPLE_CAPTION = 'DECOUPLE'`.
- `test/functional/decouple-toggle-harness.spec.ts` (new, 8 tests): own `pageErrors` auto fixture, `BROWSER_ARGS` launch options, slot 0 `decouple-toggle`. (1) coupled/decoupled: slot `button`, native `button[type="button"]` root with the state, one `<button-face-value>` with the word, `aria-label` `DECOUPLE <WORD>`, `--button-accent` `#00e6b0` / `#fac848` trimmed, value colour `rgb(0, 230, 176)` / `rgb(250, 200, 72)`; (2) `{ ifcsCoupled: null }` and `{ withVehicle: false }` -> `unavailable`, `DECOUPLE NO DATA`, one `—`, accent `#2c3947`, value colour `rgb(125, 139, 153)`, native `type="button"`; (3) cold start `{ ifcsCoupled: null }` on a fresh slot renders `—` on the first update; (4) DOM skip with a three-observer probe (slot `data-state` barrier, face root plain `attributes`, content `childList`/`characterData`/`subtree`, `reset()` via `takeRecords()`): identical coupled snapshot -> 0 root + 0 content records, decoupled snapshot -> 2 root records (`data-state`, `aria-label`) and content records > 0 with the word `DECOUPLED`; (5) tap accepted -> one `POST` `application/json` `{"command":"decouple-toggle"}`, no warning after the negative settle, still `coupled` / `COUPLED` / `DECOUPLE COUPLED`, next `decoupled` snapshot moves state, word, colours and label; (6) tap refused -> `<deck-action-warning>` visible after ~1.45 s, `role="status"`, direct child of the slot outside the button, face unchanged, gone within 1 s; (7) `Tab` focuses the decouple button, `Enter` and `Space` send one request each, an `ElementHandle` to the focused button stays `document.activeElement` and connected across `coupled -> decoupled -> unavailable -> coupled`; (8) offline -> slot `offline`, banner `DECOUPLE OFFLINE`, no `deck-button`, no button, slot text `DECOUPLE OFFLINE`; back online with `ifcsCoupled: false` -> fresh native button, `decoupled`, word `DECOUPLED`, label `DECOUPLE DECOUPLED`, accent `#fac848`, value colour `rgb(250, 200, 72)`.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> exit 0; 340 tests / 340 pass / 0 fail (339 + the new registry test).
- `npm run build` -> exit 0 (`dist/site/deck.js` 19195 B carries `decouple-toggle`, `DECOUPLE`, `COUPLED`, `DECOUPLED`, `NO DATA`, no `stub-` or `data-probe`; `dist/site/deck.css` 6970 B carries `--decouple-coupled-color: #00e6b0` and `--decouple-decoupled-color: #fac848`). `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 21554 B).
- `npm run test:functional` -> exit 0; 186 passed / 5 skipped (50.5 s): the 8 new `decouple-toggle-harness` tests plus the unchanged earlier suites (targeted run 8/8 in 7.6 s).
- Mutation checks (one at a time, rebuilt, targeted spec run, restored, rebuilt): (1) `interactive: false` -> 8 failed (no `deck-button > button` root, no tap target); (2) `aria-label` write redirected to `data-label` -> 6 failed / 2 passed (label assertions fail; the refused test compares before/after only and the keyboard test has no label assertion); (3) `if (key === lastKey) return;` removed -> DOM-skip test fails the identical-snapshot root zero-record assertion (`Expected: 0, Received: 2`); (4) coupled token used in both `decoupled` rules -> colour assertions fail (`Expected: "#fac848", Received: "#00e6b0"`). After the restores the spec passed 8/8 and the full suite 186 passed / 5 skipped.

### Deviations and implementation notes

- Unavailable shapes and the cold start are two separate tests (tests 2 and 3, like `gear-toggle-harness.spec.ts`) instead of one block; both stay under the task item 2 contract.
- The DOM-skip probe observes the face root with plain `attributes: true` (no `attributeFilter`), so any root attribute write is caught; the state-change step asserts the exact count 2 (`data-state`, `aria-label`).
- The refused-tap test keeps the local 150 ms response settle plus 1300 ms "still visible" wait against the 2 s warning timer (same margins as the gear spec); the accepted-tap test uses the shared `NEGATIVE_SETTLE_MS` (200 ms) as its negative settle.
- `DEFAULT_IFCS_COUPLED = true` named constant in `stateSnapshots.ts`; `UNAVAILABLE_FACE_STATE` and `ARIA_LABEL_ATTRIBUTE` local constants in the plugin (same pattern as `GearTogglePlugin`).

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: uncommitted change set on `main` (base `0c8557b`, Task 38): `src/Application/Deck/View/Buttons/DecoupleToggle/DecoupleTogglePlugin.ts` (new), `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`, `src/Application/Deck/View/deck.css`, `test/functional/support/stateSnapshots.ts`, `test/functional/support/deckViewPage.ts`, `test/functional/decouple-toggle-harness.spec.ts` (new); doc side-touches `.agent/MEMORY.md`, `Feature-MobileDeck.md` (Task 39 checkbox only) and this Task document (Progress, Implementation Notes).
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
  - `npm test` -> first run: 1 file-level failure in the untouched `build/Infrastructure/Deck/NodeWebServer/NodeStateSocket.test.js` (339 counted, 1 fail, pre-existing ephemeral-port ws flake, file not in the change set); two subsequent full runs -> 340/340 pass, exit 0; `node --test build/Infrastructure/Deck/NodeWebServer/NodeStateSocket.test.js` alone -> 2/2 pass.
  - `npm run build` -> exit 0; `dist/site/deck.js` 19195 B (two builds byte-identical, sha256 `EB35E10B…`) carries `decouple-toggle`, `DECOUPLE`, `COUPLED`, `DECOUPLED`, `NO DATA`, no `stub-`, no `data-probe`; `dist/site/deck.css` 6970 B carries `--decouple-coupled-color: #00e6b0` and `--decouple-decoupled-color: #fac848`. `npm run build:harness` -> exit 0, `build/harness/deck-view-harness.js` 21554 B.
  - `npm run test:functional` -> exit 0, 186 passed / 5 skipped (50.4 s); the 8 new `decouple-toggle-harness` tests pass. Targeted repeat `npx playwright test test/functional/decouple-toggle-harness.spec.ts --repeat-each=2` -> 16 passed (8.9 s).
- Automated suite is non-vacuous on inspection: the DOM-skip probe sits behind the slot `data-state` barrier (`DeckSlotView.showState`), the root observer watches all root attributes (a dropped early return would record 2 root writes plus content writes), and the state-change step pins the exact root write count 2 with content records > 0.

### Architecture

- Compliant. `DecoupleTogglePlugin` lives in `Application/Deck/View/Buttons/DecoupleToggle/` (DDD folder per plugin, file placement and naming parallel to `GearToggle`), implements the Application `ButtonPlugin` seam with `create`/`update`/`destroy`, and imports Core only as a type (`OnlineDeckState`); the Core import gate and the five tsconfigs pass. No Application -> Infrastructure dependency; the production registry is still only constructed in the composition root (`BrowserMain`) and extended with `stub-*` plugins in the harness fixture. Wiring stays at the composition roots.
- Display rules stay pure in `decoupleDisplay.ts`; the plugin holds only the face wiring, the key-skip and the DOM writes. No `Task`-class, no timers, no listeners, no `aria-pressed`/`aria-live`, root never recreated.
- CSS: the two tokens are literal hex in `:root`; all four state rules are scoped to `deck-button > button[data-state="coupled" | "decoupled"]`, so QDRIVE (`button-face` root) and `<deck-offline-banner>` cannot receive the accent or the value colour; the caption keeps `--button-caption-color` and `unavailable` keeps the existing edge/muted rule.
- No comments added, no new dependency, default export on both new production modules, named functions in the spec use the `function` keyword, no framework in the browser code.
- Constraints honoured: `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `gearDisplay.ts`, `QuantumTravelPlugin.ts`, `GearTogglePlugin.ts`, the harness stub plugins, `playwright.config.ts`, `support/deckPage.ts`, README and `View/Icons/` are untouched; no new asset.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Evidence / docs | Task 39 Implementation Notes, "Verification evidence" (`deck.js` byte count) | Notes cite `dist/site/deck.js` 19189 B; the deterministic build from this tree produces 19195 B (two builds, same sha256). `deck.css` 6970 B and `deck-view-harness.js` 21554 B match. | Re-measure or correct the byte count in the notes so the evidence matches the committed tree. |
| 2 | Nit | Tests | `test/functional/decouple-toggle-harness.spec.ts:93-95`, `:295-307` | Refused-tap budget: 150 ms settle + the intermediate asserts/evals + 1300 ms "still visible" wait against the 2000 ms warning timer leaves roughly 0.4-0.5 s slack before the `toBeVisible()` after the wait. Same pattern as `gear-toggle-harness.spec.ts`; 2 repeats x 8 tests green here. | If the spec is touched again, shorten `WARNING_STILL_VISIBLE_MS` (e.g. 1000) or move the still-visible check before the slower face report reads. |

### Risks

- Pre-existing flake in `src/Infrastructure/Deck/NodeWebServer/NodeStateSocket.test.ts` (untouched): one file-level failure on the first full `npm test` of this review, three later runs green. Low likelihood, low impact (red unit gate unrelated to this task); can be tracked separately.
- Manual-only items stay open: physical-phone check of the DECOUPLE tile (fit of `DECOUPLED` at 1080 x 490, green/amber legibility) and the real-game tap plus live `ListTriggerableActions` check for `v_ifcs_vector_decoupling_toggle`. The real-page proof on 8435/8436 and the geometry/contrast assertions belong to Task 40.
- The accepted-tap negative settle uses the shared `NEGATIVE_SETTLE_MS` (200 ms); it only proves "no warning yet" for an accepted answer, which is the intended contract (the endpoint stub never refuses), no risk.

### Recommended actions

- No blocking action. Optional: correct the `deck.js` byte count in the Implementation Notes (finding 1).
- Release Task 39 for commit; continue with Task 40 (Story 7 acceptance tests).

### Open questions

- None.
