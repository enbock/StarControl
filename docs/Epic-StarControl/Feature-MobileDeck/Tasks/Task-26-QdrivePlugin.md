# Task 26 — QDRIVE plugin, production registry and harness specs

## Dependencies

Task 24, Task 25

## Size

M

## Progress

- [ ] Not started

## Goal

Implement the `quantum-travel` button plugin (`QDRIVE`) on the face primitive and display rules, register it in the production registry, extend the harness fixtures and verify the plugin deterministically in the harness.

## Files to create / change

- `src/Application/Deck/View/Buttons/QuantumTravel/QuantumTravelPlugin.ts` (new)
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts` (new)
- `src/CompositionRoot/BrowserMain.ts` (use the production registry)
- `test/functional/fixtures/deckViewHarness.ts` (registry = production registry + stubs)
- `test/functional/support/stateSnapshots.ts` (`quantumTravel`, `withVehicle` options)
- `test/functional/quantum-travel-harness.spec.ts` (new)

## Implementation instructions

### `QuantumTravelPlugin` (`View/Buttons/QuantumTravel/QuantumTravelPlugin.ts`)

- Exports the button type id `QUANTUM_TRAVEL_BUTTON_TYPE = 'quantum-travel'`, the caption `QDRIVE`.
- Default class implements `ButtonPlugin`: `type = 'quantum-travel'`, `caption = 'QDRIVE'`, `command = null` (display only).
- `create(host)`: `createButtonFace({ caption: this.caption, interactive: false })`; append the face root to the host; keep the last formatted display key (from `quantumTravelDisplayKey`) and the instance state empty; return `{ update, destroy }`:
  - `update(state)`: `describeQuantumTravel(state.game.vehicle?.quantumTravel ?? null)`; compute the key; when equal to the last key return without touching the DOM; otherwise `face.setState(display.kind === 'state' ? display.state : display.kind)` (keys `unavailable`, `off`, `idle`, `aligning`, `traveling`, `cooldown`) and `setFaceValues(face.content, lines)` with: `unavailable` -> `[QUANTUM_TRAVEL_NO_DATA_TEXT]`; `state` -> `[word]`; `traveling` -> `[eta, distance]` (ETA first, then distance).
  - `destroy()`: remove the face root.
- No click listener, no `data-*` helper attributes beyond the face `data-state`, no timers; `create(host)` builds DOM synchronously.

### Production registry

- `createDeckButtonRegistry.ts`: default export `function createDeckButtonRegistry(): ButtonPluginRegistry` registering the production plugins (`new QuantumTravelPlugin()`); doc note: Stories 6-9 add their plugin here.
- `createDeckButtonRegistry.test.ts` (view-tests scope, no DOM at runtime): a fresh registry per call; `find('quantum-travel')` returns a plugin with `command === null`, `caption === 'QDRIVE'`, `type === 'quantum-travel'`; `find('unknown')` is undefined.
- `BrowserMain.startDeck`: `page.useDeckServices({ buttonPlugins: createDeckButtonRegistry(), actionClient, scheduler })`. The 8429/8430 pages are unaffected because their slots are all `null` (placeholders).

### Harness fixtures

- `deckViewHarness.ts` `createRegistry()`: start from `createDeckButtonRegistry()` and register the `stub-*` plugins on top (ids do not collide), so harness specs can mount both the real plugin and the stubs.
- `support/stateSnapshots.ts` (`OnlineStateSnapshotOptions`): add `quantumTravel?: QuantumTravelState | null` (default `null`, written into the default vehicle) and `withVehicle?: boolean` (default `true`; `false` sets `vehicle: null`). Type import from `Core/Deck/VehicleGameState.js` only; the module stays pure (no DOM, no Node, no Playwright imports).

### `quantum-travel-harness.spec.ts` (own `pageErrors` fixture, file-level Chromium flag `--disable-features=LocalNetworkAccessChecksWebSockets`, harness page + mocked `/state`)

Slot 0 is assigned `quantum-travel` unless stated otherwise.

1. traveling (`{ phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }`): slot `data-state="button"`; `deck-button` holds a `button-face` (no `button` element inside the slot); `<button-face-caption>` text `QDRIVE`; two `button-face-value` elements with `0:42` and `8.39 Gm`; face root `data-state="traveling"`.
2. phases `off`, `idle`, `aligning`, `cooldown`: one `button-face-value` with `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`; face root `data-state` equals the phase key.
3. unavailable shapes: `quantumTravel: null`; `withVehicle: false`; `{ phase: null, etaSeconds: null, remainingDistanceM: null }`; traveling with `etaSeconds: null` or `remainingDistanceM: null` -> one value line `—` (em dash), face `data-state="unavailable"`.
4. DOM skip: start with a traveling snapshot (`etaSeconds: 42`, distance `23_500_000` -> `0:42` / `23.50 Mm`), attach a `MutationObserver` on the face content (`childList`, `characterData`, `subtree`), send a snapshot with `etaSeconds: 41.2` (ceil -> `0:42`, distance unchanged) -> zero mutation records (drain the microtask queue before counting); send `etaSeconds: 42.1` (ceil -> `0:43`) -> at least one mutation record and the text is `0:43`; send a state snapshot (`phase: 'off'`) -> the face `data-state` becomes `off` and the single value is `OFF`.
5. offline snapshot with the same slots: slot `data-state="offline"`, banner with caption `QDRIVE` and the word `OFFLINE`, no `deck-button`, no value text; back online -> traveling face again with fresh values.
6. tap/click the tile with a mocked `/action` endpoint (`mockActionEndpoint`): zero requests, no `deck-action-warning`; `document.activeElement` is not inside the slot; the slot has no `button` element.

## Constraints

- `quantumTravelDisplay.ts` and `ButtonFace.ts` are not modified (fixes go there only if a real defect appears).
- No `STARCONTROL_LAYOUT`, Playwright server or README change in this task (Task 27).

## Verification

- `npm run typecheck`, `npm test` (new registry test), `npm run build` (the site bundle carries the plugin; no `stub-`/`data-probe` strings in `dist/site/deck.js`), `npm run build:harness` green.
- `npm run test:functional` green: the new `quantum-travel-harness.spec.ts` plus all earlier suites (existing real-page specs see only placeholders on 8429/8430).
- Mutation checks: always show `—` -> tests 1-2 fail; drop the display-key skip -> test 4 fails; make the face interactive -> tests 1, 6 fail.
