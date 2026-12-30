# Task 43 — Shared state palette, operator mode display rules, plugin, styles and harness specs

## Dependencies

Task 41, Task 42

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Implement the operator mode button: the shared state palette tokens, the pure operator mode display rules, the `OperatorModePlugin` class registered once per catalog entry, its CSS (per-mode glyph mask, active bar, state colours) and a deterministic harness spec.

## Files to create / change

- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.ts` and `operatorModeDisplay.test.ts` (new)
- `src/Application/Deck/View/Buttons/OperatorMode/OperatorModePlugin.ts` (new)
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`
- `src/Application/Deck/View/deck.css`
- `test/functional/support/deckViewPage.ts` (operator constants)
- `test/functional/operator-mode-harness.spec.ts` (new)

## Implementation instructions

### `operatorModeDisplay.ts` (pure, view-tests glob)

- Exports: `export type OperatorModeDisplay = { readonly kind: 'active'; readonly word: 'ACTIVE' } | { readonly kind: 'inactive'; readonly word: 'INACTIVE' };` default `describeOperatorMode(mode: OperatorMode, operatorMode: OperatorMode | null | undefined): OperatorModeDisplay` (`operatorMode === mode` -> frozen active, otherwise - including `null`/`undefined` - frozen inactive); `operatorModeDisplayKey(display): string` (`active` / `inactive`); `operatorModeAccessibleName(caption: string, display: OperatorModeDisplay): string` -> `FLIGHT ACTIVE` / `FLIGHT INACTIVE`.
- Tests: active only when equal; inactive for other modes, `null` and `undefined`; keys; accessible names for all nine captions are not needed - one caption plus the single-space join; both displays frozen.

### `OperatorModePlugin.ts`

- Default class constructed with an `OperatorModeEntry` from the catalog (`constructor(private readonly entry: OperatorModeEntry)` style is fine): `type = entry.type`, `caption = entry.caption`, `title = entry.title`, `icon = entry.icon`, `command = entry.type`.
- `create(host)`: `face = createButtonFace({ caption, interactive: true })`; `face.root.setAttribute('data-button-type', entry.type)` once (drives the per-mode mask and the picker icon); append to the host the art `<operator-art>` with `aria-hidden="true"` children `<operator-art-glyph>` and `<operator-art-marker>` (created once); `let lastKey: string | undefined;`
- `update(state)`: `display = describeOperatorMode(entry.mode, state.game.actor?.operatorMode ?? null)`; `key = operatorModeDisplayKey(display)`; equal -> return; `lastKey = key`; `face.setState(display.kind)` (`active` | `inactive`); `face.root.setAttribute('aria-label', operatorModeAccessibleName(caption, display))`. No content writes on any transition (the art stays; colours, mask and the marker follow `data-state` in CSS).
- `destroy()`: `face.root.remove()`. No listeners, no timers, never `disabled`/`inert`; the root is never recreated.

### Registry

- `createDeckButtonRegistry()` registers the nine `new OperatorModePlugin(entry)` for `OPERATOR_MODE_ENTRIES` after `DecoupleTogglePlugin`.
- `createDeckButtonRegistry.test.ts`: pin the full registration order (12 types: `quantum-travel`, `gear-toggle`, `decouple-toggle`, then `operator-mode-flight`, `operator-mode-combat`, `operator-mode-turret`, `operator-mode-missile`, `operator-mode-scanning`, `operator-mode-mining`, `operator-mode-quantum-navigation`, `operator-mode-refuel`, `operator-mode-salvage`) via `plugins()`; per operator plugin `command === type`, `caption`, `title`, `icon` from the catalog.

### `deck.css`

- Shared palette in `:root` (rule of three): `--state-nominal-color: #00e6b0; --state-caution-color: #fac848; --state-caution-deep-color: #e88c28; --state-idle-color: #9fb0c2;` and alias the existing tokens (no computed colour changes): `--gear-retracted-color: var(--state-idle-color); --gear-deployed-color: var(--state-nominal-color); --gear-deploying-color: var(--state-caution-color); --gear-retracting-color: var(--state-caution-deep-color); --decouple-coupled-color: var(--state-nominal-color); --decouple-decoupled-color: var(--state-caution-color); --operator-active-color: var(--state-nominal-color); --operator-inactive-color: var(--state-idle-color);`.
- Operator state rules (state keys `active` / `inactive` on the face root):

```css
deck-button > button[data-state="active"] { --button-accent: var(--operator-active-color); --operator-mode-color: var(--operator-active-color); }
deck-button > button[data-state="inactive"] { --button-accent: var(--operator-inactive-color); --operator-mode-color: var(--operator-inactive-color); }
operator-art { position: absolute; inset: 0; display: grid; grid-template-rows: 1fr auto; justify-items: center; align-items: center; row-gap: clamp(2px, 0.6vmin, 6px); }
operator-art-glyph { display: block; block-size: 100%; max-inline-size: 100%; aspect-ratio: 1; background-color: var(--operator-mode-color); mask-position: center; mask-repeat: no-repeat; mask-size: contain; }
operator-art-marker { display: block; inline-size: 40%; block-size: clamp(0.25rem, 0.9vmin, 0.45rem); border-radius: 999px; background-color: var(--operator-mode-color); visibility: hidden; }
deck-button > button[data-state="active"] operator-art-marker { visibility: visible; }
```

- Per-mode mask rules: nine rules, **repeating the attribute selector on both sides of the selector list**, e.g.

```css
[data-button-type="operator-mode-flight"] operator-art-glyph,
[data-button-type="operator-mode-flight"] picker-icon { mask-image: url("/icons/icon_common_mode_scm_fly.svg"); }
```

  (all nine files from the catalog; the `picker-icon` half is used by Task 48's picker, the `operator-art-glyph` half by the tile).
- The `operator-art` box is absolute inside `button-face-content` (already `position: relative`) so the glyph and marker have a definite box (the Task 35 lesson); the reserved marker row keeps the glyph size constant across active/inactive.

### `support/deckViewPage.ts`

- Constants: `OPERATOR_MODE_TYPE_PREFIX = 'operator-mode-'`, `OPERATOR_ART_TAG = 'operator-art'`, `OPERATOR_ART_GLYPH_TAG = 'operator-art-glyph'`, `OPERATOR_ART_MARKER_TAG = 'operator-art-marker'`, `BUTTON_TYPE_ATTRIBUTE = 'data-button-type'`; a helper `operatorModeTypeOf(mode)` if it keeps the spec readable.

### `operator-mode-harness.spec.ts`

Own `pageErrors` auto fixture, `test.use({ launchOptions: { args: BROWSER_ARGS } })`; a `VIEWPORTS` loop for the geometry test.

1. **States**: slot 0 `operator-mode-flight`; snapshot `operatorMode: 'flight'` -> `data-state="active"`, `aria-label` `FLIGHT ACTIVE`, computed `--button-accent` `#00e6b0` (trimmed), glyph `backgroundColor` `rgb(0, 230, 176)`, marker `visibility: visible`; snapshot `operatorMode: 'combat'` and `operatorMode: null` -> `data-state="inactive"`, `FLIGHT INACTIVE`, accent `#9fb0c2`, glyph `rgb(159, 176, 194)`, marker `visibility: hidden`; the button is never `disabled`/`inert` and has no `aria-pressed`.
2. **Nine tiles** (snapshot with slots 0..8 = the nine operator types): each tile has `data-button-type` = its type, caption from the catalog, `getComputedStyle(glyph).maskImage` pathname ending `/icons/<catalog icon>`; the nine captions and mask paths are pairwise distinct; after rendering, `servedIcons` contains all nine icon files (the harness icon route serves them from `dist/site/icons/`).
3. **Fit and geometry at both viewports**: for the nine tiles (at least `operator-mode-quantum-navigation`) the caption is one line inside the face, the glyph is a non-zero square inside the content box, the marker lies inside the slot, and the content has no scroll overflow; the active and inactive states keep the same glyph box (no layout shift).
4. **DOM skip**: after `operatorMode: 'flight'`, observers on the slot (`data-state` barrier), the face root (`attributes`) and the content (`childList`/`characterData`/`subtree`); identical snapshot -> zero records on root and content; `operatorMode: 'combat'` -> records on the root only (`data-state`, `aria-label`), zero content records.
5. **Tap accepted**: mock `/action` 200 accepted; click the flight tile -> one `POST` with body `{"command":"operator-mode-flight"}`; no warning after the settle; the face stays `active` until a `combat` snapshot moves the highlight (flight inactive, combat active when both are assigned in slots 0 and 1).
6. **Tap refused**: refused answer -> warning appears (~1.5 s) and clears, state unchanged.
7. **Keyboard and focus**: `Tab` focuses the first operator button; `Enter` and `Space` each send one request; the same DOM node stays focused across active -> inactive -> active.
8. **Cold start and offline**: a fresh slot whose first snapshot has `operatorMode: null` shows `inactive`; an offline snapshot shows the banner `<CAPTION> OFFLINE` with no button; back online renders a fresh button in the right state.

## Constraints

- `ButtonFace.ts`, `DeckSlotView.ts`, `ButtonPluginRegistry.ts`, the three existing button plugins and the harness stub plugins are not modified (Task 42 already added `title`/`icon`).
- No page, edit-mode, picker or server change; no new dependency.
- No comments; names carry intent.

## Verification

- `npm run typecheck`, `npm test` (display, catalog, registry tests), `npm run build` (`dist/site/deck.js` carries `operator-mode-` types, `deck.css` carries `--state-nominal-color` and the nine mask rules; `dist/site/icons/` holds the eleven icons), `npm run build:harness` green.
- `npm run test:functional` green: the new `operator-mode-harness.spec.ts` plus all earlier suites (GEAR/DECOUPLE computed colours unchanged after the palette aliasing; 8429-8436 assign no operator slots).
- Mutation checks: removing the `deck-button > button[data-state="active"]` rule fails the state colour assertions; keeping the marker `visibility: visible` always fails the inactive marker assertion; swapping two mask files fails the nine-tile mask assertions; dropping the state-key skip fails the DOM-skip test.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment; `ButtonFace.ts`, `DeckSlotView.ts`, `ButtonPluginRegistry.ts`, the three existing button plugins, the harness stub plugins, `operatorModeCatalog.ts`, `support/stateSnapshots.ts`, `playwright.config.ts`, `support/deckPage.ts`, README, `View/Icons/` and `DeckCommands.ts` are untouched. No Gemini consultation needed (the task follows the released Story 8 design without an open question).

### Files

- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.ts` (new, pure): `OperatorModeDisplay` union (`{ kind: 'active', word: 'ACTIVE' } | { kind: 'inactive', word: 'INACTIVE' }`), two module-level frozen display singletons; default `describeOperatorMode(mode, operatorMode)` returns the frozen active display only when `operatorMode === mode` and the frozen inactive display otherwise (including `null`/`undefined`); `operatorModeDisplayKey(display)` returns `display.kind` (`active` / `inactive`); `operatorModeAccessibleName(caption, display)` returns `${caption} ${display.word}`.
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.test.ts` (new, 6 tests): active only for the reported mode itself (all nine); inactive for every other mode pair; inactive for `null` and `undefined`; the two keys; single-space join (`FLIGHT ACTIVE`, `FLIGHT INACTIVE`, `QUANTUM NAVIGATION INACTIVE` with the length check); every returned display frozen.
- `src/Application/Deck/View/Buttons/OperatorMode/OperatorModePlugin.ts` (new): default class implementing `ButtonPlugin`, constructed from an `OperatorModeEntry`; `type = entry.type`, `caption = entry.caption`, `title = entry.title`, `icon = entry.icon`, `command = entry.type`. `create(host)` builds `createButtonFace({ caption, interactive: true })`, sets `data-button-type` = the type once on the face root, appends `<operator-art>` (with `aria-hidden="true"` children `<operator-art-glyph>` and `<operator-art-marker>`) to the face content once, appends the root to the host and starts `lastKey = undefined`. `update(state)` computes `describeOperatorMode(entry.mode, state.game.actor?.operatorMode ?? null)`, returns on an equal key, otherwise writes `face.setState(display.kind)` and `aria-label` = the accessible name and no content. `destroy()` removes the face root. No listeners, no timers, never `disabled`/`inert`, root never recreated.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`: registers the nine `new OperatorModePlugin(entry)` for `OPERATOR_MODE_ENTRIES` after `DecoupleTogglePlugin` (stub plugins stay out). `createDeckButtonRegistry.test.ts`: two added tests - the twelve plugin types in registration order via `plugins()` (three other plugins, then the nine operator modes in catalog order); per catalog entry `find(type)` returns a plugin with `type`, `caption`, `title`, `icon` from the catalog and `command === type`. 5 -> 7 tests in the file.
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts` (folded Task 41 review Minor 2, a file beyond the task list): one added test links the catalog button types to the deck command words - the `operator-mode-*` command words of `DECK_COMMANDS` deep-equal `OPERATOR_MODE_BUTTON_TYPES` (same entries, same order); 8 -> 9 tests.
- `src/Application/Deck/View/deck.css`: `:root` gains the shared palette `--state-nominal-color: #00e6b0`, `--state-caution-color: #fac848`, `--state-caution-deep-color: #e88c28`, `--state-idle-color: #9fb0c2`; the gear and decouple tokens alias them (`--gear-retracted-color` / `--gear-deployed-color` / `--gear-deploying-color` / `--gear-retracting-color` / `--decouple-coupled-color` / `--decouple-decoupled-color`) plus `--operator-active-color` / `--operator-inactive-color`; `deck-button > button[data-state="active" | "inactive"]` set `--button-accent` and `--operator-mode-color`; `operator-art` (absolute, inset 0, grid rows `1fr auto`, centred, row gap), `operator-art-glyph` (height-bound square mask), `operator-art-marker` (40 % rounded bar, `visibility: hidden`; `visible` under `[data-state="active"]`); nine per-mode mask rules with `[data-button-type="operator-mode-<mode>"]` repeated on both selector-list sides (`operator-art-glyph` and `picker-icon`).
- `test/functional/support/deckViewPage.ts`: `OPERATOR_MODE_TYPE_PREFIX`, `OPERATOR_ART_TAG`, `OPERATOR_ART_GLYPH_TAG`, `OPERATOR_ART_MARKER_TAG`, `BUTTON_TYPE_ATTRIBUTE`, and the helper `operatorModeTypeOf(mode)` (`operator-mode-<mode>`); type-only `OperatorMode` import.
- `test/functional/operator-mode-harness.spec.ts` (new, 8 tests): own `pageErrors` auto fixture, `BROWSER_ARGS` launch options, catalog-driven expectations (`operatorModeEntryFor('flight' | 'combat')`, `OPERATOR_MODE_ENTRIES`). (1) states: slot 0 `operator-mode-flight`; `operatorMode: 'flight'` -> slot `button`, native `button[type="button"]` root with `data-state="active"`, `data-button-type`, `aria-label` `FLIGHT ACTIVE`, `--button-accent` `#00e6b0`, art with two `aria-hidden` children, glyph `rgb(0, 230, 176)` visible, marker visible; `operatorMode: 'combat'` and `null` -> `inactive`, `FLIGHT INACTIVE`, accent `#9fb0c2`, glyph `rgb(159, 176, 194)`, marker `visibility: hidden`; never `disabled`/`inert`, no `aria-pressed`. (2) nine tiles: `data-button-type` = type, caption from the catalog, glyph mask pathname `/icons/<catalog icon>`, mask `no-repeat`/`50% 50%`/`contain`, nine captions and nine mask paths pairwise distinct, `servedIcons` polled to the sorted nine icon files. (3) fit/geometry at both viewports (nine tiles, `operatorMode: 'quantum-navigation'`): caption one line inside the face, glyph non-zero square inside the content box, marker inside the slot and clear of the glyph, content scroll metrics within the client box, then `operatorMode: null` and the same glyph frame for all nine (no layout shift). (4) DOM skip: constant slot `data-state` barrier, root `attributes` observer and content `childList`/`characterData`/`subtree` observer; identical snapshot -> 0 root / 0 content records; `operatorMode: 'combat'` -> 2 root records named `aria-label` and `data-state`, 0 content records. (5) tap accepted on flight with combat in slot 1: one `POST` `application/json` `{"command":"operator-mode-flight"}`, no warning after the 200 ms settle, flight stays active until a `combat` snapshot flips the highlight and the accents. (6) tap refused: warning visible after ~1.45 s, `role="status"`, direct child of the slot outside the button, face unchanged, gone within 1 s. (7) `Tab` focuses the first operator button, `Enter` and `Space` send one request each, the same DOM node stays focused and connected across active -> inactive -> active. (8) cold start (`operatorMode: null` first snapshot on a fresh slot) -> `inactive` with the flight glyph; offline -> `FLIGHT OFFLINE` banner, no `deck-button`/button, old root disconnected; back online -> fresh active button with the same glyph mask.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> exit 0; 361 tests / 361 pass (352 + 6 display + 2 registry + 1 catalog cross-check).
- `npm run build` -> exit 0 (`dist/site/deck.js` 21270 B carries the `operator-mode-` prefix, the mode names, the `FLIGHT` captions, `data-button-type`, `operator-art`, no `stub-` or `data-probe`; `dist/site/deck.css` 9966 B carries `--state-nominal-color`, `--state-idle-color`, `--operator-active-color`, the nine mask rules with `picker-icon`; `dist/site/icons/` holds the eleven SVGs and `LICENSE.md`). `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 23666 B).
- `npm run test:functional` -> exit 0; 220 passed / 6 skipped (57.2 s): the 8 new `operator-mode-harness` tests plus the unchanged earlier suites (GEAR/DECOUPLE computed colours unchanged after the palette aliasing; targeted run 8/8 in 7.7 s).
- Mutation checks (one at a time, rebuilt, targeted spec run, restored, rebuilt): (1) the `deck-button > button[data-state="active"]` rule removed -> 3 failed / 5 passed (state colour assertions in tests 1, 5, 8); (2) `operator-art-marker` `visibility: hidden` -> `visible` -> 2 failed / 6 passed (inactive marker assertions in tests 1, 8); (3) the flight and combat mask files swapped -> 2 failed / 6 passed (nine-tile mask assertions in test 2, flight mask in test 8); (4) the state-key early return dropped -> 1 failed / 7 passed (the DOM-skip test on the identical snapshot). After restoring, the targeted spec passed 8/8.

### Deviations and implementation notes

- Folded Task 41 review Minor 2 (`operatorModeCatalog.test.ts` links the catalog types to `DECK_COMMANDS`), a file beyond the task's file list; the Feature doc Task 41 review named `operatorModeCatalog.test.ts`.
- `<operator-art>` is appended to `button-face-content` (the face content element), not to the host, so the `position: absolute; inset: 0` box resolves against the `position: relative` content box as the task's CSS section describes. `operator-art` itself carries no `aria-hidden`; its two children do (as instructed).
- The type ids are built by the catalog as `operator-mode-${mode}`, so the bundle carries the `operator-mode-` prefix and the mode names rather than nine pre-composed strings; the nine full type ids are pinned in `createDeckButtonRegistry.test.ts`, `operatorModeCatalog.test.ts` and the harness `data-button-type` assertions.
- The spec imports the catalog (`operatorModeEntryFor`, `OPERATOR_MODE_ENTRIES`) for captions, icons and types instead of copying them, uses `operatorModeTypeOf` for the flight command body, and defines the catalog-driven helpers locally (`sameFrame`, `maskImagePath`, `readOperatorFace`, `readOperatorFit`, `observeSnapshotWrites`, `requirePart`, `flightAndCombatSnapshot`, `operatorTilesSnapshot`); the shared support module only gained the constants and the `operatorModeTypeOf` helper.
- The geometry test loops `VIEWPORTS` inside one test with `page.setViewportSize` (pattern of `gear-toggle-harness.spec.ts`); item 8 is one test covering cold start -> offline -> reconnect on slot 0.
- The refused-tap test uses the sibling specs' margins (150 ms response settle + 1300 ms still-visible wait against the 2 s warning).
- Manual checks stay recorded in `.agent/MEMORY.md` `## Follow-ups` (live `ListTriggerableActions` for the nine commands, physical-phone check of the operator captions, forced-colors limitation of masked glyphs).
- No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `git diff ae256f8` (Task 42 commit) = modified `.agent/MEMORY.md`, `docs/.../Feature-MobileDeck.md` (Task 43 checkbox), `docs/.../Task-43-OperatorModePlugin.md` (Progress + Implementation Notes), `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` + `.test.ts`, `src/Application/Deck/View/deck.css`, `test/functional/support/deckViewPage.ts`; untracked new files `src/Application/Deck/View/Buttons/OperatorMode/OperatorModePlugin.ts`, `operatorModeDisplay.ts`, `operatorModeDisplay.test.ts`, `test/functional/operator-mode-harness.spec.ts`. Checked against Task 43, the Story 8 Technical Design (`Feature-MobileDeck.md` L944-1055) and the task constraints (`git diff --name-only` confirms `ButtonFace.ts`, `DeckSlotView.ts`, `ButtonPluginRegistry.ts`, the three existing plugins, the stub plugins, `operatorModeCatalog.ts`, `stateSnapshots.ts`, `playwright.config.ts`, `support/deckPage.ts`, `DeckCommands.ts`, `View/Icons/`, README and `package.json` are untouched) and the folded Task 41 review Minor 2 (`operatorModeCatalog.test.ts` links the catalog type ids to the `operator-mode-*` words of `DECK_COMMANDS` via `assert.deepEqual`, both directions and order).
- Verification: `npm run typecheck` exit 0 (Core import gate + the five tsconfigs); `npm test` exit 0, 361 tests / 361 pass; `npm run build` exit 0 (`dist/site/deck.js` 21270 B, `dist/site/deck.css` 9966 B, `dist/site/icons/` 11 SVGs + `LICENSE.md` 5231 B, bundle carries `operator-mode-`, `operator-art`, `data-button-type` and no `stub-`/`data-probe`); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 23666 B); `npm run test:functional` exit 0, 220 passed / 6 skipped (56.9 s, includes the 8 new `operator-mode-harness` tests); `npm audit` 0 vulnerabilities. Independent mutation check re-run by the reviewer on the built artifact only: `dist/site/deck.css` `visibility: hidden` -> `visible` -> `npx playwright test test/functional/operator-mode-harness.spec.ts` 2 failed / 6 passed (states test + cold-start/reconnect test), restored with `npm run build` (`deck.css` back to 9966 B, working tree unchanged apart from the change set). Implementation Notes claims re-measured and correct (test counts 6 / 7 / 9, bundle sizes, 361 unit tests, functional total).

### Architecture
- Compliant. Dependency direction is inward only: `operatorModeDisplay.ts` and `OperatorModePlugin.ts` import only type-only `Core` types (`ActorGameState`, `DeckState`, `ButtonTypeId`, `CommandWord`) plus view-local modules (`ButtonFace`, `operatorModeCatalog`, `operatorModeDisplay`); no Core file changed, the Core import gate passes. No new port/interface was needed: the plugin implements the unchanged `ButtonPlugin` contract (including `title`/`icon` from Task 42) and the simple `command = entry.type` mapping; the nine instances are registered in the existing `createDeckButtonRegistry()` factory next to the other plugins, wiring stays at the composition root (`BrowserMain` untouched). No UseCase/Service `Request`/`Response` contract is involved (no use case added). DDD placement matches the Story 6/7 pattern: `View/Buttons/OperatorMode/` holds catalog, display, plugin and colocated `node:test` file, which is inside the `tsconfig.view-tests.json` glob; both production files keep a default export; no Task-class added. Web-application rules honoured: no framework, custom elements `<operator-art>`/`<operator-art-glyph>`/`<operator-art-marker>`, no comments in any changed file, no inline styles. Clean code: small single-responsibility functions, frozen display singletons, key-based DOM skip, no listeners/timers, no magic numbers beyond named constants in the spec, all colours behind `:root` tokens; the palette extraction aliases the gear/decouple tokens without computed-colour drift (Story 6/7 suites stay green).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / DRY | `test/functional/operator-mode-harness.spec.ts:588-785` vs `gear-toggle-harness.spec.ts:596,647,696-746`, `decouple-toggle-harness.spec.ts:429-515`, `quantum-travel-harness.spec.ts:299`, `story-6-acceptance.spec.ts:926` | The local helpers repeat existing spec code: `maskImagePath` is the third copy, `sitsOutsideTheButton` / `isDirectChildOfSlot` the third copy (already tracked in `.agent/MEMORY.md` follow-ups), `observeSnapshotWrites` / `awaitProcessedSnapshot` / `resetProbe` / `rootWriteCount` / `drainMicrotasks` the fourth copy. Documented as a deliberate deviation so the support module stayed additive, but the drift grows with every story. | Fold the mutation-probe and warning-placement helpers into `test/functional/support/deckViewPage.ts` in a hygiene task (Task 49/50 already touch specs of the shared deck) and delete the copies; no change needed before commit. |
| 2 | Nit | Tests / dead fields | `test/functional/operator-mode-harness.spec.ts:61-62, 623-624` | `OperatorFaceReport.state` and `.accessibleName` are read into the report (and `FACE_SELECTORS.accessibleNameAttribute` exists only for that) but never asserted; the same values are asserted through `toHaveAttribute` on the locator. Same class of finding as the Task 34 `ariaHidden` note. | Drop the two report fields and the selectors entry, or assert them once. |
| 3 | Nit | Tests / redundancy | `test/functional/operator-mode-harness.spec.ts:238-239` | The inactive glyph colour is asserted twice against the same value (`rgbStringOf(INACTIVE_COLOUR)` and the literal `'rgb(159, 176, 194)'`). | Keep one assertion (the literal also pins the palette value; pick one and name it). |
| 4 | Nit | Tests / DRY | `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.test.ts:9-19` | `OPERATOR_MODES` re-declares the nine modes instead of deriving them from `OPERATOR_MODE_ENTRIES` (`OPERATOR_MODE_ENTRIES.map((entry) => entry.mode)`); a changed `OperatorMode` union would not update this list. | Derive the list from the catalog in a later touch. |
| 5 | Nit | Documentation | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md:1123` | The Task 43 checkbox is ticked before review/commit (same accepted pattern as Tasks 36-42). | Tick after commit as a rule; no change needed now. |

### Risks
- `operator-art` resolves against `button-face-content { position: relative }` (Task 35 fix): if that declaration is ever removed, the operator glyph collapses exactly like the Task 31 gear defect. Mitigated: test 3 of the new spec pins a non-zero square glyph inside the content box at both viewports, so a regression fails loudly.
- Caption `QUANTUM NAVIGATION` is the longest tile text; it renders one line inside the face at 2700 x 1224 and 1080 x 490, but a real phone with different browser chrome/font metrics is not covered automatically. Likelihood low, impact cosmetic; the physical-phone check stays manual (tracked in `.agent/MEMORY.md`).
- Masked glyphs are invisible in OS forced-colors mode (accepted limitation, tracked); state remains readable through the accessible name.
- The nine operator mode action names (`v_enter_remote_turret_1` semantic stretch, `v_set_missile_mode` localisation-only) are unverified against the live game; a wrong name surfaces as the Story 4 refusal warning. Manual `ListTriggerableActions` check stays tracked.
- The new spec's local helper copies (Finding 1) raise the cost of the next helper change; contained by tracking the fold as a follow-up.

### Recommended actions
- Release for commit (no Blocker or Major finding; all acceptance items, task instructions and constraints verified).
- Track Finding 1 as a follow-up for a hygiene task (the fold removes four-way duplication of the mutation-probe helpers); Findings 2-4 are optional cleanups in the same pass.
- Do not drop the manual follow-ups already recorded (live `ListTriggerableActions` for the nine operator commands, physical-phone check of the operator captions and tile look, forced-colors limitation).
- No Gemini consultation was needed this round: the implementation follows the Gemini-released Story 8 design without an open architecture question or an unclear severity.

### Open questions
- None blocking the verdict.
