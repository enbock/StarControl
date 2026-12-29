# Task 33 — Review follow-up hygiene and small doc fixes

## Dependencies

Task 28

## Size

S

## Progress

- [ ] Not started

## Goal

Close the open review follow-ups that Story 6 must not build on: remove the last vacuous `sentMessages` assertion, correct the Task 28 notes wording, consolidate the shared harness constants and helpers (so the Story 6 specs reuse them), fix the blank-caption test title and make the `STARCONTROL_LAYOUT` shape error 1-based.

## Files to create / change

- `test/functional/story-3-acceptance.spec.ts`
- `test/functional/story-5-acceptance.spec.ts`, `test/functional/quantum-travel-harness.spec.ts`
- `test/functional/deck-view-harness.spec.ts`, `test/functional/deck-offline.spec.ts`
- `test/functional/support/deckViewPage.ts`
- `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.ts`
- `src/Infrastructure/Config/ServerConfig.ts`, `ServerConfig.test.ts`
- `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-28-Story5AcceptanceTests.md` (Implementation Notes wording only)
- `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-26-QdrivePlugin.md` (Implementation Notes wording only)

## Implementation instructions

### Remove the remaining `sentMessages` assertion (`story-3-acceptance.spec.ts`)

- Around lines 187 and 201: delete `const sentBefore = harness.sentMessages.length;` and `expect(harness.sentMessages).toHaveLength(sentBefore);`. The AC 2 test stays anchored by the probe counts (`creates: 1, updates: 1, destroys: 1, clicks: 0`), the empty request list, the unchanged URL and deck marker, and no active element in a slot. The `harness.sentMessages` / `sentMessages` list in `support/deckViewPage.ts` stays (the harness session may still record it).

### Correct the Task 28 Implementation Notes wording

- In `Task-28-Story5AcceptanceTests.md` change only the Implementation Notes sentences that describe the `sentMessages` diff (around line 93 and line 99): the change removed `snapshotsBefore` and the one `sentMessages` length assertion from `story-4-acceptance.spec.ts`; the second length assertion, in `story-3-acceptance.spec.ts`, was removed in Task 33. Do not touch the Review section or the original task instructions.
- The Feature document's Story 5 Gemini bullet is already corrected in the Story 6 design.

### `EMPTY_SLOT_STATE` in the shared support module

- Add `export const EMPTY_SLOT_STATE = 'empty';` to `support/deckViewPage.ts` next to `BUTTON_SLOT_STATE` and `OFFLINE_SLOT_STATE`.
- Remove the four spec-local copies (`story-3-acceptance.spec.ts:31`, `story-5-acceptance.spec.ts:87`, `deck-view-harness.spec.ts:18`, `deck-offline.spec.ts:16`) and import the constant from the support module.

### Selector constants and slot index in browser callbacks

- `story-3-acceptance.spec.ts` (~352, 370, 405-406), `story-5-acceptance.spec.ts` (~542, 548-551) and `quantum-travel-harness.spec.ts` (~242, 272) still pass selector literals (`'data-state'`, `'deck-offline-banner'`, `'button-face-caption'`, `'button-face-value'`, `'deck-slot'`) and a hard-coded `[0]` / `querySelector('deck-slot')` inside `page.evaluate`/`locator.evaluate`. Pass the imported constants (`DATA_STATE_ATTRIBUTE`, `OFFLINE_BANNER_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_VALUE_TAG`, `FIRST_SLOT_INDEX`) as arguments, like the existing `readFaceLayout` does; behaviour and assertions stay identical.

### Shared helper functions (`support/deckViewPage.ts`)

- `export function recordActionRequests(page: Page): { readonly requests: string[] }` - subscribes `page.on('request')` and records `${method} ${pathname}` for requests whose pathname is `/action` (the duplicated recorder in `story-5-acceptance.spec.ts` ~421-426 and ~458-462).
- `export async function expectTabNeverFocusesSlots(page: Page, presses: number): Promise<void>` - focuses the Settings button (`getByRole('button', { name: 'Settings' })`), presses `Tab` `presses` times and asserts no slot holds the active element (the duplicated block at `story-5-acceptance.spec.ts` ~265-270 and ~447-452).
- Replace both duplicated blocks in `story-5-acceptance.spec.ts` with the helpers; the Story 6 acceptance spec uses them too. Keep `SLOT_COUNT`/`VIEWPORTS` where they are.

### Task 26 Implementation Notes parenthetical

- In `Task-26-QdrivePlugin.md` (Implementation Notes, around line 89) the parenthetical says `ButtonFace.test.ts` and `stubProbePlugin.ts` are "the only files beyond the task's file list"; the folded follow-ups also touched `ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts` and `quantumTravelDisplay.test.ts`. Correct the sentence to name all six files. Leave the Review section and the task instructions untouched.

### `ButtonFace.test.ts` blank-caption test

- Around lines 71-81 the test title says "without creating a face" but only asserts the throw. Count `createElement` calls in the fake `document` and assert 0 for the blank-caption call, with the title kept (or retitle to "rejects a blank caption without creating an element" and assert both).

### `ServerConfig` slot number wording

- `parseSlotAssignment` in `ServerConfig.ts`: the error message names the slot 1-based: `` `Slot ${slotIndex + 1} in STARCONTROL_LAYOUT must be a kebab-case button type id, got "${entry}".` ``.
- `ServerConfig.test.ts`: update the expectation from `'Slot 1'` to `'Slot 2'` for the invalid second entry; add or adapt one assertion that the first entry reports `'Slot 1'`.

## Constraints

- No production behaviour change other than the `ServerConfig` message text; no new dependency; no new spec file.
- Test counts stay unchanged (every edited test keeps its assertions except the two removed vacuous lines in `story-3`).
- No comments in code.

## Verification

- `npm run typecheck`, `npm test` (ServerConfig expectations updated), `npm run build`, `npm run build:harness`, `npm run test:functional` green with the same test counts as before (141 passed / 4 skipped).
- `grep sentMessages test/functional/story-3-acceptance.spec.ts test/functional/story-4-acceptance.spec.ts` finds nothing; `grep -c "EMPTY_SLOT_STATE = " test/functional` finds only `support/deckViewPage.ts`.
- `grep "Slot 2" src/Infrastructure/Config/ServerConfig.test.ts` finds the updated expectation; mutation check: reverting the message to 0-based fails the ServerConfig test.
- `git diff --stat docs/` shows `Task-28-Story5AcceptanceTests.md` and `Task-26-QdrivePlugin.md` changed only inside the Implementation Notes.
