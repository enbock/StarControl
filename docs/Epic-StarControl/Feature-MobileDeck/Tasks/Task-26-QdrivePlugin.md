# Task 26 — QDRIVE plugin, production registry and harness specs

## Dependencies

Task 24, Task 25

## Size

M

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed).

- `src/Application/Deck/View/Buttons/QuantumTravel/QuantumTravelPlugin.ts` (new): exports `QUANTUM_TRAVEL_BUTTON_TYPE = 'quantum-travel'` and `QUANTUM_TRAVEL_CAPTION = 'QDRIVE'`; default class `QuantumTravelPlugin implements ButtonPlugin` with `type`, `caption`, `command = null` (display only) and no mutable instance state. `create(host)` builds `createButtonFace({ caption: this.caption, interactive: false })`, appends the face root to the host and keeps the last formatted display key in the closure (`undefined` initially, so the first `update` always writes). `update(state)` describes `state.game.vehicle?.quantumTravel ?? null`, derives `quantumTravelDisplayKey(display)` and returns without touching the DOM when the key is unchanged; otherwise `face.setState('unavailable' | <state phase> | 'traveling')` and `setFaceValues(face.content, lines)` with `unavailable` -> `[QUANTUM_TRAVEL_NO_DATA_TEXT]` (`—`), `state` -> `[word]`, `traveling` -> `[eta, distance]` (ETA first). `destroy()` removes the face root. No click listener, no helper `data-*` attribute beyond the face `data-state`, no timers; `create` builds DOM synchronously.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` (new): default `createDeckButtonRegistry(): ButtonPluginRegistry` registers `new QuantumTravelPlugin()` once per call. Stories 6-9 add their plugins in this function (recorded here and in the Feature design; no code comment, per the no-comments rule). No `stub-*`/`stub-exposed-host` fixture is in the production registry.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts` (new, 3 `node:test` tests, no DOM at runtime): `find('quantum-travel')` returns a plugin with `type === 'quantum-travel'`, `caption === 'QDRIVE'`, `command === null`; a fresh registry with a fresh plugin object per call; `find('unknown')` is `undefined`.
- `src/CompositionRoot/BrowserMain.ts`: `startDeck` passes `buttonPlugins: createDeckButtonRegistry()` to `page.useDeckServices` (the now unused `ButtonPluginRegistry` import is removed); nothing else changed.
- `test/functional/fixtures/deckViewHarness.ts`: `createRegistry()` starts from `createDeckButtonRegistry()` and registers the seven `stub-*` plugins on top (ids do not collide).
- `test/functional/support/stateSnapshots.ts`: `OnlineStateSnapshotOptions` gains `quantumTravel?: QuantumTravelState | null` (type-only import from `Core/Deck/VehicleGameState.js`; default `null`, written into the default vehicle) and `withVehicle?: boolean` (default `true`; `false` writes `vehicle: null`). The module stays pure (no DOM, Node or Playwright import).
- `test/functional/quantum-travel-harness.spec.ts` (new, 6 tests): own `pageErrors` auto fixture (`expect(pageErrors).toEqual([])`), file-level `test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecksWebSockets'] } })`, deck-view harness with the mocked `/state` route; slot 0 is `quantum-travel` in every test.
  1. traveling `42` / `8_390_000_000`: slot `data-state="button"`, one `deck-button` holding a direct `button-face`, no `button` element in the slot, caption `QDRIVE`, two `button-face-value` lines `0:42` / `8.39 Gm`, face `data-state="traveling"`.
  2. phases `off`/`idle`/`aligning`/`cooldown`: one `button-face-value` with `OFF`/`IDLE`/`ALIGNING`/`COOLDOWN`, face `data-state` equals the phase key.
  3. five unavailable shapes (`quantumTravel: null`, `withVehicle: false`, null phase, traveling without eta, traveling without distance), each preceded by an `off` snapshot so every case proves a fresh transition: single `—`, face `data-state="unavailable"`.
  4. DOM skip: traveling `42` / `23_500_000` -> `0:42` / `23.50 Mm`; a `MutationObserver` on the face content (`childList`, `characterData`, `subtree`); `etaSeconds: 41.2` (ceil -> `0:42`) after a 200 ms settle plus a `setTimeout(0)` microtask drain -> zero records and values unchanged; `etaSeconds: 42.1` -> values `0:43` / `23.50 Mm` and at least one record; `phase: 'off'` -> face `data-state="off"` and single value `OFF`.
  5. offline snapshot with the same slots -> slot `data-state="offline"`, banner caption `QDRIVE`, the only `button-face-value` is `OFFLINE`, no `deck-button`, the old values absent; back online (traveling `10` / `23_500_000`) -> fresh face `data-state="traveling"` with `0:10` / `23.50 Mm`.
  6. mocked `/action` endpoint (`mockActionEndpoint`), `tap()` and `click()` on the `button-face`: zero requests, no `deck-action-warning`, no `button` in the slot, `document.activeElement` not inside the slot.
- Folded Task 24 / Task 25 review follow-ups (per the Project Owner's instruction; the edit to `ButtonFace.ts` and `quantumTravelDisplay.ts` breaks the task's constraint that both stay untouched, and the six files beyond the task's file list are `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `quantumTravelDisplay.test.ts`, `ButtonFace.test.ts` and `stubProbePlugin.ts`):
  - `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.ts` (new, 5 `node:test` tests): a minimal fake `document`/element installed on `globalThis` for the test and restored afterwards (Node has no DOM; no dependency added): blank/whitespace caption throws the exact message; interactive root is `<button>` with `type === 'button'` vs `<button-face>`; children are caption + `' '` + content; `setState` writes `data-state` on the root; `setFaceValues` writes value elements with `' '` only between lines, replaces on the next call and clears on `[]`.
  - `FACE_TEXT_SEPARATOR` duplication: `ButtonFace.ts` now exports `FACE_TEXT_SEPARATOR`; `DeckSlotView.ts` imports it from `ButtonFace.js` and its local copy is removed, so the white-space node rule has one authoritative home.
  - `test/functional/fixtures/stubProbePlugin.ts`: the two no-op wrapper styles (`justify-self`/`align-self` under the `display: block` `deck-button` host) are dropped; `inline-block` + `fit-content` stay. The guard test and its positive control still pass at both viewports.
  - `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts`: exported `formatEta`/`formatDistance` throw on non-finite input (`Cannot format a non-finite ETA in seconds: <value>.` / `Cannot format a non-finite distance in metres: <value>.`); all three display shapes are frozen (`describeState` and `describeTraveling` return `Object.freeze(...)`, `UNAVAILABLE_DISPLAY` was already frozen).
  - `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.ts`: +3 tests (14 in the file) - a non-traveling phase carrying non-null `etaSeconds`/`remainingDistanceM` still describes as `{ kind: 'state', state, word }` for all four phases; the exported formatters reject `NaN`, `+Infinity` and `-Infinity`; every display shape is frozen.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4):

- `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + the five tsconfigs: `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.view-tests.json`, `tsconfig.functional.json`).
- `npm test` -> exit 0; 324 tests, 324 pass, 0 fail (313 before + 3 `createDeckButtonRegistry` + 5 `ButtonFace` + 3 `quantumTravelDisplay`); `createDeckButtonRegistry.test.js` and `ButtonFace.test.js` run from `build/`.
- `npm run build` -> exit 0; `dist/site/deck.js` 17277 B (15016 B before, now carries the plugin), `deck.css` 4447 B, `index.html` 570 B; `stub-`, `stub-probe`, `stub-display`, `stub-exposed-host`, `stub-fail`, `data-probe` and `deck-view-harness` are absent from `deck.js`; `quantum-travel` and `QDRIVE` are present.
- `npm run build:harness` -> exit 0 (`deck-view-harness.js` 19645 B, `live-state-harness.js` 8805 B).
- `npm run test:functional` -> exit 0; 119 passed / 3 skipped (26.0 s; 113 before + 6 new `quantum-travel-harness` tests); every earlier spec unchanged and green (the 8429/8430 specs still see empty decks).
- Mutation checks (applied, `npm run build:harness`, `npx playwright test quantum-travel-harness.spec.ts`, restored):
  1. `faceLinesOf` always returns `[QUANTUM_TRAVEL_NO_DATA_TEXT]` (always show `—`) -> 5 failed / 1 passed: tests 1, 2, 3, 4 and 5 fail.
  2. display-key skip removed (`lastDisplayKey` still written, no early return) -> only test 4 fails (1 failed / 5 passed; mutation records appear after `etaSeconds: 41.2`).
  3. face created with `interactive: true` -> all 6 tests fail, including the required tests 1 and 6 (no `button-face`, `button` present in the slot).
- Restored tree re-ran green: `npm run typecheck` exit 0, `npm test` 324/324, `npm run test:functional` 119 passed / 3 skipped.
- No comments in the new/changed files; default exports on the new production files (`QuantumTravelPlugin`, `createDeckButtonRegistry`); no `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `HEAD` (`170e343`, Task 27) — modified `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts`, `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts`, `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.test.ts`, `src/Application/Deck/View/DeckSlotView.ts`, `src/CompositionRoot/BrowserMain.ts`, `test/functional/fixtures/deckViewHarness.ts`, `test/functional/fixtures/stubProbePlugin.ts`, `test/functional/support/stateSnapshots.ts`; new `src/Application/Deck/View/Buttons/QuantumTravel/QuantumTravelPlugin.ts`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`, `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.ts`, `test/functional/quantum-travel-harness.spec.ts`; docs `.agent/MEMORY.md`, `Feature-MobileDeck.md` (Task 26 checkbox), `Task-26-QdrivePlugin.md` (Progress + notes).
- Verification (run by reviewer, 2026-12-29):
  - `npm run typecheck` -> exit 0 (Core import gate + all five tsconfigs).
  - `npm test` -> exit 0; 324 tests, 324 pass, 0 fail. The three new/changed suites re-run directly from `build/`: 14 `quantumTravelDisplay` + 5 `ButtonFace` + 3 `createDeckButtonRegistry` = 22/22 pass.
  - `npm run build` -> exit 0; `dist/site/deck.js` 17277 B, `deck.css` 4447 B, `index.html` 570 B; `quantum-travel`, `QDRIVE` and `button-face-value` present in `deck.js`; `stub-`, `stub-probe`, `stub-display`, `stub-exposed-host`, `stub-fail`, `data-probe` and `deck-view-harness` absent.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 19645 B, `live-state-harness.js` 8805 B; the harness bundle carries `quantum-travel`, `QDRIVE` and the `stub-*` fixtures.
  - `npm run test:functional` -> exit 0; 119 passed / 3 skipped (25.6 s).
  - `npx playwright test test/functional/quantum-travel-harness.spec.ts` -> 6/6 passed (3.8 s); `deck-action-harness.spec.ts` -> 15/15 passed, including `ignores a trusted click on the plugin host outside its button` at both viewports after the wrapper-style cleanup in `stubProbePlugin.ts`.
  - Non-vacuity checked by inspection: test 4's positive control (`etaSeconds: 42.1` -> `0:43`) proves the observer is attached to the live content element and that a formatted change writes; tests 1-3 and 5 assert mutually exclusive DOM shapes/values; test 6's mock endpoint is proven to record requests by the existing Story 4 specs.
  - Not verified: real-game QDRIVE values, the physical phone tile, and a live demo-cycle walk on 8431/8432 — all owned by Task 28 or the recorded manual checks, not by this task.

### Architecture
- Compliant. Dependencies point inwards only: `QuantumTravelPlugin` imports a Core type (`OnlineDeckState`) and sibling view modules (`ButtonFace`, `ButtonPlugin`, `quantumTravelDisplay`); no Infrastructure import, no Application-in-Core (Core import gate green, Core untouched by this change).
- `createDeckButtonRegistry` is an Application view factory; its only production caller is the composition root `BrowserMain`, and the only other caller is the test-only harness composition root (`test/functional/fixtures/deckViewHarness.ts`) — wiring stays at composition roots.
- `stateSnapshots.ts` keeps its type-only Core import and stays pure (no DOM, Node or Playwright import).
- File placement, DDD naming and default exports match the task-prescribed paths and the Feature design's Story 5 design (`View/Buttons/QuantumTravel/QuantumTravelPlugin.ts` with its own directory beside `quantumTravelDisplay`, factory beside the seam files, colocated `.test.ts`). No Task classes or new Core interfaces in scope.
- Plugin contract honoured: display-only `createButtonFace({ caption, interactive: false })`, `command === null`, synchronous DOM in `create`, closure-held display key (no shared instance state), `destroy()` removes the face root, no tap listener, no timers, no extra `data-*` attribute.
- Folded Task 24/25 follow-ups stay inside the layers and match the Task 24/25 review items: `FACE_TEXT_SEPARATOR` exported from `ButtonFace.ts` and imported by `DeckSlotView.ts` (local copy gone), non-finite guards and frozen display shapes in `quantumTravelDisplay.ts`, `ButtonFace.test.ts` added, two no-op wrapper styles dropped from `stubProbePlugin.ts`. The edits to `ButtonFace.ts` and `quantumTravelDisplay.ts` (the task's "not modified" constraint) are the Project-Owner-instructed follow-ups and are documented in the Implementation Notes.
- No comments in new/changed code; no secrets, no injection surface (all face text set via `textContent`); no new dependency.
- No architecture question needed a Gemini second opinion for this task (existing session not consulted; no URL change).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `test/functional/quantum-travel-harness.spec.ts:30,136-140,196-201` | The DOM-skip zero-record check and the inert-tap check rely on a fixed 200 ms settle plus a `setTimeout(0)` drain. If the mocked `/state` delivery of the unchanged snapshot were delayed beyond 200 ms under heavy load, the zero-record assertion could pass without the plugin having processed that snapshot (the 42.1 positive control still proves the observer and the write path). | Acceptable as is; if flakiness or false confidence is observed, raise the settle or add a deterministic barrier in the Task 28 harness-helper consolidation. |
| 2 | Minor | Tests / DRY | `test/functional/quantum-travel-harness.spec.ts:13-30,204-269` | Fifth copy of harness constants, `slotAt`/observer helpers and the `pageErrors` auto-fixture wrapper already duplicated in `deck-view-harness`, `deck-action-harness` and `story-3`/`story-4` specs. | Already tracked: Task 28 (Task 23 Minor 2) moves the shared constants and helpers into `support/deckViewPage.ts`; fold this spec in then. |
| 3 | Nit | Tests | `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.ts:71-81` | Test title says "without creating a face" but only asserts the throw; the fake `document` global is a partial DOM imitation restored in `finally`. | Either count `createElement` calls in the fake to prove nothing was created, or retitle to "rejects a blank caption". |
| 4 | Nit | Docs | `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-26-QdrivePlugin.md` Implementation Notes, bullet "Folded Task 24 / Task 25 review follow-ups" | The parenthetical states that `ButtonFace.test.ts` and `stubProbePlugin.ts` are "the only files beyond the task's file list"; `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts` and `quantumTravelDisplay.test.ts` are also beyond it (named in the sub-bullets of the same list). | Correct the parenthetical at the next documentation touch. |

### Risks
- Fixed 200 ms negative settles in the new harness spec (Finding 1) — low likelihood, low impact (the positive controls keep the test meaningful); watch it on the first slow CI run.
- The harness spec inherits the Chromium `--disable-features=LocalNetworkAccessChecksWebSockets` feature switch (recorded open note from Task 16); a Playwright/Chromium upgrade can rename or drop it.
- Production behaviour change surface is small (one registered display-only plugin; 8429/8430 slots stay `null`), confirmed by the unchanged real-page specs.

### Recommended actions
- Release Task 26 for commit as is.
- Carry Findings 1 and 2 into Task 28 (shared harness helpers and the DOM-skip settle), Finding 4 into the next documentation touch; Finding 3 is optional.

### Open questions
- None blocking a verdict.

Summary for the Project Owner: Verdict **approved with recommendations** — the task is released for commit. Findings: 0 Blocker, 0 Major, 2 Minor, 2 Nit. Architecture is compliant: dependency direction, composition-root wiring, DDD placement, plugin contract and the folded follow-ups all hold; build, typecheck, all 324 Node tests and all 119 functional tests (3 skipped) are green and the 6 new harness tests were re-run independently.
