# Task 53 — Review follow-up hygiene: shared spec helpers in `support/deckViewPage.ts`

## Dependencies

Task 51

## Size

M

## Progress

- [ ] Not started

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
