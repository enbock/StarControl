# Task 53 — Review follow-up hygiene: shared spec helpers in `support/deckViewPage.ts`

## Dependencies

Task 51

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Move the reading helpers, report types and the mutation-probe set that Stories 6-8 copied into several specs into the shared support modules, so the Story 9 fuel specs import one copy each instead of adding fifth copies. No test behaviour changes.

## Files to create / change

- `test/functional/support/deckViewPage.ts` (helpers and report types added)
- `test/functional/support/deckServers.ts` (`layoutSlotIndex`)
- `test/functional/gear-toggle-harness.spec.ts`
- `test/functional/decouple-toggle-harness.spec.ts`
- `test/functional/operator-mode-harness.spec.ts`
- `test/functional/edit-mode-harness.spec.ts`
- `test/functional/picker-harness.spec.ts`
- `test/functional/story-6-acceptance.spec.ts`
- `test/functional/story-7-acceptance.spec.ts`
- `test/functional/story-8-acceptance.spec.ts`
- `test/functional/story-8-assignment.spec.ts`

## Implementation instructions

This task only moves code: every spec keeps its tests, assertions, messages and expectations. Move the implementations and their report types into support and import them; delete the local copies. Check with a grep that no moved name is still declared as a function/interface in a spec file afterwards.

### `support/deckServers.ts`

- Add `export function layoutSlotIndex(buttonType: string): number`: `SHARED_LAYOUT.indexOf(buttonType)`; throw `The shared deck layout has no ${buttonType} slot.` when the index is `< 0`. Move the identical copies out of `story-7-acceptance.spec.ts` and `story-8-acceptance.spec.ts` (both import it from `./support/deckServers.js`). Keep `deckServers.ts` pure with zero `@playwright/test` imports - `playwright.config.ts` loads it in the config process (Gemini catch).

### `support/deckViewPage.ts` — pure readers and small helpers

- `maskImagePath(maskImage: string): string` (move from `gear-toggle-harness.spec.ts`; identical copies in `operator-mode-harness.spec.ts`, `story-6-acceptance.spec.ts`, `story-8-acceptance.spec.ts` import it).
- `sitsOutsideTheButton(warning: Locator): Promise<boolean>`: `element.closest('button') === null && element.parentElement?.localName === slotTag` with `DECK_SLOT_TAG` (the stricter conjunction). Replace the three harness copies (`gear`, `decouple`, `operator`) and `sitsInSlotOutsideButton` in `story-7-acceptance.spec.ts` (the fourth copy, the Task 40 Nit); verify every call site sits on a warning that is a direct child of its slot (the shell appends `<deck-action-warning>` to the slot).
- `isDirectChildOfSlot(warning: Locator): Promise<boolean>` (move from the three harness specs, use `DECK_SLOT_TAG`).
- `sameFrame(first: Box, second: Box, tolerance: number): boolean` (move from `operator-mode-harness.spec.ts`/`story-8-acceptance.spec.ts`; `edit-mode-harness.spec.ts` keeps passing its `BOX_TOLERANCE_PX` as the third argument and drops its two-argument copy).
- `isFocusedAndConnected(element: ElementHandle): Promise<boolean>` (move from `story-8-acceptance.spec.ts`; the four harness copies import it).
- `interface OutlineReport { style: string; width: string; offset: string }` and `readOutline(root: Locator): Promise<OutlineReport>` (move from `story-8-acceptance.spec.ts`; replace the copies in `story-6-acceptance.spec.ts` and `story-7-acceptance.spec.ts`).
- `recordLayoutRequests(page: Page): { readonly requests: string[] }`: mirrors `recordActionRequests` for `LAYOUT_ROUTE`'s pathname `/layout`, recording `${request.method()} ${pathname}` (move from `story-8-acceptance.spec.ts`; `story-8-assignment.spec.ts` imports it if it has a copy).

### `support/deckViewPage.ts` — picker readers and helpers

- `pickerDialog(page: Page): Locator` -> `page.locator(`${DECK_PICKER_TAG} dialog`)` (three copies).
- `pickerOption(page: Page, buttonType: string): Locator` -> `page.locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${buttonType}"]`)` (two copies).
- `layoutBody(slots: readonly (string | null)[]): string` -> `JSON.stringify({ slots })` (three copies).
- `interface PickerOptionReport` with `tag`, `optionType` (the `data-button-type` attribute), `htmlType` (the `type` attribute), `text`, `iconCount`, `iconMaskPath` (the `new URL(source).pathname` of the computed `mask-image`, `null` when absent) and `iconAriaHidden`; `readPickerOptions(page: Page): Promise<PickerOptionReport[]>` (unify the picker-harness `OptionReport` and the story-8 `PickerOptionReport` on this shape; adapt the assertions in `picker-harness.spec.ts` and `story-8-acceptance.spec.ts` to the field names and keep the expectations; the expectation helper `expectOptionReports`/`toOptionReport` stays where it is and reads the unified fields).
- `interface PickerOptionLayout` (`text`, `box`, scroll sizes) and `interface PickerLayoutReport` (`dialog`, `surface`, dialog and surface scroll/client sizes, `options`); `readPickerLayout(page: Page): Promise<PickerLayoutReport>` (unify the two copies on the story-8 shape; `picker-harness.spec.ts` reads `PickerLayoutReport`).
- `interface SlotChildReport { tag: string; editButton: boolean; inert: boolean }` and `readSlotChildren(slot: Locator): Promise<SlotChildReport[]>`; `interface SlotEditReport { editButtonCount: number; lastChildIsEditButton: boolean; label: string | null; buttonType: string | null; contentCount: number; nonInertContentCount: number }` and `readSlotEditReports(page: Page): Promise<SlotEditReport[]>`; `editButtonIsHitTarget(page: Page, slotIndex: number): Promise<boolean>` (move from `story-8-acceptance.spec.ts`; `edit-mode-harness.spec.ts` imports them and drops its copies).
- `interface OperatorTileSelectors`, `interface OperatorTileReport` and `readOperatorTile(slot: Locator, selectors: OperatorTileSelectors): Promise<OperatorTileReport>` (move from `story-8-acceptance.spec.ts`; the spec keeps its `TILE_SELECTORS` data object and passes it in).

### `support/deckViewPage.ts` — the slot mutation probe

- Move the slot-based snapshot-write probe shared by `gear-toggle-harness.spec.ts`, `decouple-toggle-harness.spec.ts` and `operator-mode-harness.spec.ts`: `interface MutationProbe`, `observeSnapshotWrites(slot: Locator, selectors)` (the three specs' variants are identical apart from the selectors object), `resetProbe(probe)`, `rootWriteCount(probe)`, `contentWriteCount(probe)`, `slotStateWriteCount(probe)`, `rootAttributeNames(probe)` and `drainMicrotasks(page)`. Update the three harness specs to pass their selector objects and import the helpers; keep their local selector data objects.
- Leave `quantum-travel-harness.spec.ts`'s page-based probe untouched (it observes the page instead of a slot) and note it in the Implementation Notes.

## Constraints

- Refactor only: no production code, CSS, config, server, assertion, test name or timeout changes; no new spec file.
- The support modules compile under `tsconfig.functional.json` (DOM + Node types); import `Box` from `./deckPage.js` and `ElementHandle`/`JSHandle`/`Locator`/`Page` types from `@playwright/test` only.
- No comments; names carry intent.
- Do not move spec-specific constants (`BUTTON_TYPE_ATTRIBUTE`-style names already live in `deckViewPage.ts`) or the `pageErrors` auto fixtures (spec-local by design).

## Verification

- `npm run typecheck` exit 0; `npm test` 418/418 unchanged; `npx playwright test --list` lists the same tests; `npm run build` and `npm run build:harness` unchanged (no production file touched); `npm run test:functional` 286 passed / 1 skipped (the Story 9 skip) with the same suite time.
- Grep check: none of the moved helpers is declared as a local `function`/`interface`/`const` in a spec file any more.
- Mutation check: temporarily changing one moved helper's message (for example `maskImagePath`'s error text) is still observed by the spec that exercises it, proving the spec really imports the shared copy.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `d544d91` (Task 52), not committed. Refactor only: no production file, CSS, config, server, spec count, test name, timeout or assertion changed; no new spec file and no new dependency.

### Files

- `test/functional/support/deckServers.ts` (+8 lines): `layoutSlotIndex(buttonType)` next to `SHARED_LAYOUT` (`SHARED_LAYOUT.indexOf`, throws `The shared deck layout has no ${buttonType} slot.` when `< 0`). The module still imports no `@playwright/test` symbol, so `playwright.config.ts` keeps loading it (`npx playwright test --list` resolves the suite).
- `test/functional/support/deckViewPage.ts` (+523 lines): new import types `ElementHandle`, `JSHandle` (Playwright), `Surface` (`./contrast.js`), `Box` (`./deckPage.js`); new module constants `LAYOUT_PATH`, `BUTTON_TAG`, `TYPE_ATTRIBUTE`, `ARIA_LABEL_ATTRIBUTE`, `ARIA_HIDDEN_ATTRIBUTE`. New exports: `recordLayoutRequests`, `maskImagePath`, `sitsOutsideTheButton`, `isDirectChildOfSlot`, `sameFrame`, `isFocusedAndConnected`, `OutlineReport` + `readOutline`, `pickerDialog`, `pickerOption`, `layoutBody`, `PickerOptionReport` + `readPickerOptions`, `PickerOptionLayout` + `PickerLayoutReport` + `readPickerLayout`, `SlotChildReport` + `readSlotChildren`, `SlotEditReport` + `readSlotEditReports`, `editButtonIsHitTarget`, `OperatorTileSelectors` + `OperatorTileReport` + `readOperatorTile(slot, selectors)`, `MutationProbe` + `MutationProbeSelectors` + `observeSnapshotWrites(slot, selectors)`, `resetProbe`, `rootWriteCount`, `contentWriteCount`, `slotStateWriteCount`, `rootAttributeNames`, `drainMicrotasks`.
- `test/functional/gear-toggle-harness.spec.ts`: imports `maskImagePath`, `sitsOutsideTheButton`, `isDirectChildOfSlot`, `sameFrame`, `isFocusedAndConnected`, `observeSnapshotWrites`, `resetProbe`, `rootWriteCount`, `contentWriteCount`, `slotStateWriteCount`, `drainMicrotasks` and `type MutationProbe`; local copies of those, of `MutationProbe` and of `sameSize` deleted; `observeSnapshotWrites(slot, FACE_SELECTORS)`.
- `test/functional/decouple-toggle-harness.spec.ts`: same imports (no `maskImagePath`/`sameFrame` use there), local copies deleted, `observeSnapshotWrites(slot, FACE_SELECTORS)`.
- `test/functional/operator-mode-harness.spec.ts`: same imports plus `rootAttributeNames`, local copies deleted, `observeSnapshotWrites(slot, FACE_SELECTORS)`.
- `test/functional/edit-mode-harness.spec.ts`: imports `editButtonIsHitTarget`, `isFocusedAndConnected`, `readSlotChildren`, `readSlotEditReports`, `sameFrame`; local `sameFrame` (two-argument copy), `readSlotEditReports`, `editButtonIsHitTarget`, `readSlotChildren`, `isFocusedAndConnected` and the `SlotChildReport`/`SlotEditReport` interfaces deleted; the four `sameFrame` call sites pass `BOX_TOLERANCE_PX`.
- `test/functional/picker-harness.spec.ts`: imports `pickerDialog`, `layoutBody`, `readPickerOptions`, `readPickerLayout`, `pickerOption`; local `pickerDialog`, `layoutBody`, `readPickerOptions`, `maskPathOf`, `readPickerLayout` and the `OptionReport`/`OptionLayoutReport`/`PickerLayoutReport` interfaces deleted; the option test compares the unified fields (`tag`, `optionType`, `htmlType`, `text`, `iconCount`, `iconMaskPath`, `iconAriaHidden`) against the same expected values; `gearOption(page)` now delegates to `pickerOption(page, GEAR_TOGGLE_TYPE)`.
- `test/functional/story-6-acceptance.spec.ts`: imports `maskImagePath` and `readOutline`; local copies deleted.
- `test/functional/story-7-acceptance.spec.ts`: imports `layoutSlotIndex` from `./support/deckServers.js`, `readOutline` and `sitsOutsideTheButton` from `./support/deckViewPage.js`; local `layoutSlotIndex`, `readOutline`, `OutlineReport`, `sitsInSlotOutsideButton` deleted; the refused-tap assertion calls `sitsOutsideTheButton(warning)` with the same message.
- `test/functional/story-8-acceptance.spec.ts`: imports `layoutSlotIndex` from `./support/deckServers.js`; imports `readOperatorTile`, `maskImagePath`, `readOutline`, `sameFrame`, `isFocusedAndConnected`, `recordLayoutRequests`, `pickerDialog`, `pickerOption`, `layoutBody`, `readPickerOptions`, `readPickerLayout`, `readSlotEditReports`, `readSlotChildren`, `editButtonIsHitTarget` and `type OperatorTileSelectors`, `type PickerOptionReport`; local copies of those, of the `OperatorTileSelectors`/`OperatorTileReport`/`OutlineReport`/`PickerOptionReport`/`PickerOptionLayout`/`PickerLayoutReport`/`SlotEditReport`/`SlotChildReport` interfaces, of `layoutSlotIndex`, `maskImagePath`, `readOutline`, `sameFrame`, `isFocusedAndConnected`, `pickerDialog`, `pickerOption`, `layoutBody`, `recordLayoutRequests`, `readPickerOptions`, `readPickerLayout`, `readSlotEditReports`, `readSlotChildren`, `editButtonIsHitTarget` and the `LAYOUT_PATH`/`ARIA_HIDDEN_ATTRIBUTE` constants deleted; every `readOperatorTile` call passes the kept `TILE_SELECTORS`; `expectOptionReports` stays local and reads the unified fields unchanged.
- `test/functional/story-8-assignment.spec.ts`: imports `pickerDialog`, `pickerOption`, `layoutBody`; local copies deleted (`emptyOption` stays local).

### Unified shapes and why

- `PickerOptionReport` uses the story-8 shape (the one the task names): `tag`, `optionType` (`data-button-type`), `htmlType` (`type`), `text`, `iconCount`, `iconMaskPath` (pathname of the computed `mask-image`, `null` only when the option has no icon), `iconAriaHidden`. `maskPathOf` fails fast on a computed `mask-image` that is not a `url(...)` (story-8's variant); picker-harness's softer `maskPathOf` and its inline `iconMaskImage` post-processing were dropped, and its expectation was renamed to `optionType`/`htmlType` with the same values (`option.type`, `'button'`).
- `PickerLayoutReport` / `PickerOptionLayout` are the union of both copies so neither spec's test body had to change: `viewport` (read by `picker-harness.spec.ts`) and per-option `color` + `surface` (read by the story-8 contrast check) are both part of the shared report; the story-8 shape is otherwise unchanged. The scroll/client sizes, `dialog`, `surface`, `options` and the label-rect walk match both originals.
- `observeSnapshotWrites(slot, selectors)` takes the small `MutationProbeSelectors` subset (`buttonRootSelector`, `contentTag`, `stateAttribute`); each spec's existing `FACE_SELECTORS` object is passed in unchanged. The observers are unified to the superset of the three variants: content `{ childList, characterData, attributes, subtree }` (gear's) and root `{ attributes: true }` (decouple/operator's, no attribute filter). Counts stay as asserted in the originals: gear writes 2 root attributes and 0 content records for `deployed -> retracting`, decouple writes content records on a state change, operator's `rootAttributeNames` is still `['aria-label', 'data-state']`, and an unchanged snapshot still writes 0 records. The failure message is the shared `The slot has no face root or face content element.` (the three specs' messages differed only in the button name; no test asserts it).
- `sitsOutsideTheButton(warning)` is the strict conjunction (`closest('button') === null && parentElement.localName === 'deck-slot'`). Checked against production: `DeckSlotView.showActionWarning` calls `this.append(createActionWarning())`, so `<deck-action-warning>` is a direct child of the `<deck-slot>` host and outside the face `<button>`; at the three harness call sites the following `isDirectChildOfSlot(warning)` assertion already pinned the direct-child half, so the stricter check replaces the weaker one without losing coverage.
- `readSlotEditReports`/`readSlotChildren`/`editButtonIsHitTarget` are the story-8 and edit-mode versions, which were identical; their selector arguments (`SLOT_EDIT_BUTTON_ATTRIBUTE`, `'aria-label'`, `'type'`, `'button'`) are now passed from the shared module's constants.
- `readPickerOptions` keeps the option query `${PICKER_OPTIONS_TAG} button` and the icon tag `PICKER_ICON_TAG`; `readPickerLayout` keeps the dialog query `${DECK_PICKER_TAG} dialog`, the surface tag and the option query.

### Deviations

- `sameFrame` also replaces `gear-toggle-harness.spec.ts`'s `sameSize(first, second, tolerance)`, which was the same function under another name (the task named only the operator/story-8 copies and edit-mode's two-argument copy). Gear now calls the shared `sameFrame` with `BOX_TOLERANCE_PX`; the call sites, tolerances and messages are unchanged, and gear no longer imports `Box`.
- `awaitProcessedSnapshot(page, probe)` was not in the move list and stays local in the three harness specs (four lines composing the shared `slotStateWriteCount` poll and `drainMicrotasks`). Moving it would leave no local probe helper at all; left as instructed and recorded here.
- `quantum-travel-harness.spec.ts` is untouched as instructed: its page-based `MutationProbe`, `observeSnapshotWrites(page)`, `contentWriteCount`, `slotStateWriteCount` and `drainMicrotasks` remain local (they observe the page, not a slot). The grep check therefore still finds those names in that one spec; every slot-based spec has no local declaration of any moved name.
- Cleanup forced by the moves: imports and constants that became unused were removed (`DECK_SLOT_TAG` in the three probe harness specs, `ElementHandle` in the four harness specs and story-8, `Locator` and `Box` in gear, `type Box` and `PICKER_ICON_TAG`/`PICKER_SURFACE_TAG` in picker-harness, `PICKER_ICON_TAG`/`PICKER_SURFACE_TAG`/`ARIA_HIDDEN_ATTRIBUTE`/`LAYOUT_PATH` in story-8, `BUTTON_TYPE_ATTRIBUTE`/`DECK_PICKER_TAG` in story-8-assignment).

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs, incl. `tsconfig.functional.json`).
- `npm test` -> exit 0; 428/428 (the task text's "418/418" predates Task 52's 10 `fuelDisplay` tests, commit `d544d91`; the count is unchanged by this task - no production or test file under `src/` was touched).
- `npx playwright test --list` -> 287 tests in 23 files (same as the Task 51 baseline).
- `npm run build` -> exit 0; `dist/site/deck.js` 28423 B, `dist/site/deck.css` 12980 B; `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 30819 B - all byte-identical to the Task 52 baseline (no production file touched).
- `npm run test:functional` -> exit 0; 286 passed / 1 skipped (the Story 9 `test.skip` in `story-8-acceptance.spec.ts`), 1.3 min, ten servers, same suite time as the Task 51 baseline.
- Grep check (`function|interface|const <name>` for every moved name over `test/functional/*.spec.ts`): only `quantum-travel-harness.spec.ts` (the untouched page-based probe) and story-8's spec-local `PickerOptionExpectation` remain; none of the moved helpers is declared in a spec any more.
- Mutation check (temporary edits to `deckViewPage.ts`, reverted afterwards; `git diff` confirmed no residue): `maskImagePath` returning `${pathname}.mutated` and `sitsOutsideTheButton` negated -> `npx playwright test gear-toggle-harness operator-mode-harness decouple-toggle-harness story-7-acceptance` 9 failed / 43 passed (gear art/offline-banner tests, operator tiles/cold-start tests, and the refused-tap warning test in decouple, gear, operator and story-7), proving the specs import the shared copies; after reverting the run was 52 passed (20.8 s) and `npm run typecheck` exit 0.
- `readOperatorTile` was not mutated separately: its call sites were checked by the story-8 operator tests passing with the shared reader and the kept `TILE_SELECTORS` object (the same read/assert sequence as before).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree on `d544d91` — `test/functional/support/deckViewPage.ts`, `test/functional/support/deckServers.ts`, the nine specs named in the task, and the documentation updates in `Task-53-ReviewHygiene.md`, `Feature-MobileDeck.md` (Task 53 checkbox) and `.agent/MEMORY.md`; `git diff --name-only` confirms no file under `src/`, no CSS, config or dependency was touched
- Verification: `npm run typecheck` exit 0 (Core import gate + five tsconfigs incl. `tsconfig.functional.json`); `npm test` exit 0, 428/428 (the task's "418/418" baseline predates Task 52's 10 `fuelDisplay` tests; the count is unchanged by this task); `npx playwright test --list` 287 tests in 23 files; `npm run build` exit 0 (`dist/site/deck.js` 28423 B, `dist/site/deck.css` 12980 B); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 30819 B); `npm run test:functional` exit 0, 286 passed / 1 skipped (the Story 9 `test.skip` in `story-8-acceptance.spec.ts`), 1.2 min. Grep over `test/functional/*.spec.ts` for local declarations of every moved name: only `quantum-travel-harness.spec.ts` (the untouched page-based probe) and story-8's `PickerOptionExpectation` remain, so the typecheck resolves each moved name to the shared export. No comments in the changed code (the comment grep only matched glob route strings) and no unused import left in the nine specs.

### Architecture
- Compliant. Test-support refactor only: no file under `src/`, no config and no dependency changed, so layers, dependency direction, the `Core` purity gate and the UseCase/Task rules are untouched. The shared helpers live in the existing `test/functional/support/` modules compiled by `tsconfig.functional.json`; `deckServers.ts` keeps zero `@playwright/test` imports (only `operatorModeCatalog` and `DeckLayout`), so `playwright.config.ts` still loads it and `--list` resolves the suite.
- Moved helpers keep their messages and semantics: `layoutSlotIndex` mirrors `SHARED_LAYOUT.indexOf` with `The shared deck layout has no ${buttonType} slot.`; `maskImagePath`, `readOutline`, `pickerDialog`, `pickerOption`, `layoutBody`, `readOperatorTile`, `editButtonIsHitTarget`, `readSlotChildren`, `readSlotEditReports`, `readPickerLayout` and `readPickerOptions` match the removed spec copies. The picker-harness option expectation still maps `data-button-type` to `option.type` and the HTML `type` attribute to `'button'`, exactly as the old `type`/`buttonType` fields did.
- `sitsOutsideTheButton` is the strict conjunction (`closest('button') === null && parentElement?.localName === DECK_SLOT_TAG`): equal to story-7's old `sitsInSlotOutsideButton` and stronger than the three harness copies. Verified against production: `DeckSlotView.showActionWarning` does `this.append(createActionWarning())`, so `<deck-action-warning>` is a direct child of the `<deck-slot>` host and outside the face `<button>`.
- The unified mutation probe is a superset of the three originals (gear's root `attributeFilter` dropped, decouple/operator content observer gained `attributes: true`); it only collects more records and every original count assertion passes. Documented in the Implementation Notes.
- `PickerLayoutReport`/`PickerOptionLayout` are the documented union of both copies (`viewport`, per-option `color`/`surface`/`labelRects`); no spec assertion changed.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Best practices (DRY) | `test/functional/support/deckViewPage.ts:355-364` | `recordLayoutRequests` repeats `recordActionRequests` (L240-249) line for line apart from the path constant | Extract a private `recordRequestsToPath(page, path)` and have both call it |
| 2 | Nit | Best practices (DRY) | `test/functional/support/deckViewPage.ts:441-447` | `maskPathOf` inside `readPickerOptions` repeats `maskImagePath`'s regex and URL logic with a different pattern (`(.*?)` vs `([^")]+)`) | Pass one shared pattern through the evaluate argument so the Node-side and browser-side helpers cannot drift |
| 3 | Nit | Formatting | `test/functional/story-8-acceptance.spec.ts:1391-1392` | Two trailing blank lines left after removing the helpers | Remove the trailing blank lines |
| 4 | Nit | Tests | `gear-toggle-harness.spec.ts:471`, `decouple-toggle-harness.spec.ts:304`, `operator-mode-harness.spec.ts:450` | `isDirectChildOfSlot(warning)` repeats the direct-child half that `sitsOutsideTheButton(warning)` now asserts one line earlier | Drop the redundant call or keep it deliberately as a second control; harmless as is |

### Risks
- The unified probe drops gear's root `attributeFilter` (`[data-state, aria-label]`): an unrelated attribute write on the face root would now fail the gear probe where it was previously ignored. Likelihood low, impact low (a stricter test that fails loudly); documented in the Implementation Notes.
- `readPickerLayout` now reads per-option `color`/`surface`/label rects for picker-harness tests that do not use them: negligible cost, no flakiness in the run made.
- `maskPathOf` inside `readPickerOptions` throws on a non-`url(...)` computed `mask-image` where picker-harness's old copy returned `null`; fail-fast is the better behaviour and no test hits it, but a future icon without a mask would fail the option-list test with an error instead of a `null` comparison.

### Recommended actions
- No blocking action; the task is released for commit. Optional follow-ups (all findings are Minor/Nit): (1) share the request-recording helper, (2) pass one mask pattern to both mask-path helpers, (3) remove the trailing blank lines in `story-8-acceptance.spec.ts`, (4) reconcile the redundant `isDirectChildOfSlot` assertion.

### Open questions
- None.
