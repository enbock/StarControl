# Task 33 — Review follow-up hygiene and small doc fixes

## Dependencies

Task 28

## Size

S

## Progress

- [x] Done (2026-12-29)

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

## Implementation Notes

Implemented 2026-12-29 on the working tree (not committed). No new dependency, no new spec file, no comments added.

### Files

- `test/functional/support/deckViewPage.ts`: adds `EMPTY_SLOT_STATE = 'empty'` next to `BUTTON_SLOT_STATE`/`OFFLINE_SLOT_STATE`, the private `ACTION_PATH = '/action'` and `SETTINGS_BUTTON_NAME = 'Settings'`, `recordActionRequests(page): { readonly requests: string[] }` (subscribes `page.on('request')`, records `${method} ${url}` for pathname `/action`) and `expectTabNeverFocusesSlots(page, presses)` (focuses the Settings button, presses `Tab` `presses` times, asserts no slot holds the active element via `anyActiveElementInSlot`).
- `test/functional/story-3-acceptance.spec.ts`: imports `EMPTY_SLOT_STATE`; the AC 2 test drops `sentBefore` and the `harness.sentMessages` length assertion (probes, empty request list, unchanged URL, deck marker, no active element in a slot stay); `slotStates` receives `DATA_STATE_ATTRIBUTE`; `readBannerReport` receives `{ banner: OFFLINE_BANNER_TAG, value: BUTTON_FACE_VALUE_TAG, caption: BUTTON_FACE_CAPTION_TAG }`.
- `test/functional/story-5-acceptance.spec.ts`: imports `EMPTY_SLOT_STATE`, `recordActionRequests`, `expectTabNeverFocusesSlots`; both Tab-walk blocks and both `/action` recorder blocks replaced by `await expectTabNeverFocusesSlots(page, TAB_PRESSES)` and `recordActionRequests(page)` (`actionEndpoint.requests`); spec-local `EMPTY_SLOT_STATE`, `ACTION_PATH` and `SETTINGS_BUTTON_NAME` removed (the helper owns the button name; `TAB_PRESSES = 15` stays); `readQdriveShape` receives `{ slotIndex: FIRST_SLOT_INDEX, faceTag, stateAttribute, captionTag, valueTag }`.
- `test/functional/quantum-travel-harness.spec.ts`: `observeSnapshotWrites` receives `slotIndex: FIRST_SLOT_INDEX` and uses `document.querySelectorAll('deck-slot')[slotIndex]`; `observeSlotClicks` takes `FIRST_SLOT_INDEX` and the same lookup.
- `test/functional/deck-view-harness.spec.ts`, `test/functional/deck-offline.spec.ts`: local `EMPTY_SLOT_STATE` removed and imported from `support/deckViewPage.js` (other local constants untouched, as in Task 28).
- `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.ts`: the fake `document` records created tag names (`withFakeDocument(run: (createdTags: string[]) => void)`); the blank-caption test is titled `rejects a blank caption without creating an element`, asserts the throw message for `''` and `'   '` and `assert.deepEqual(createdTags, [])`.
- `src/Infrastructure/Config/ServerConfig.ts`: `parseSlotAssignment` names the slot 1-based (`Slot ${slotIndex + 1} in STARCONTROL_LAYOUT must be a kebab-case button type id, got "${entry}".`).
- `src/Infrastructure/Config/ServerConfig.test.ts`: the invalid-id test expects `Slot 2` for the invalid second entry and adds an exact-message assertion for an invalid first entry (`Slot 1 ... got "quantum travel".`); no new `test(...)` entry, so the file keeps 20 tests.
- `docs/.../Task-28-Story5AcceptanceTests.md`: Implementation Notes wording only (line 93: `story-4-acceptance.spec.ts` dropped `snapshotsBefore` and its one `sentMessages` length assertion, the second assertion in `story-3-acceptance.spec.ts` was removed in Task 33; line 99 Task 23 Minor 1 bullet aligned). Review section and task instructions untouched.
- `docs/.../Task-26-QdrivePlugin.md`: Implementation Notes parenthetical names all six files beyond the task's file list (`ButtonFace.ts`, `DeckSlotView.ts`, `quantumTravelDisplay.ts`, `quantumTravelDisplay.test.ts`, `ButtonFace.test.ts`, `stubProbePlugin.ts`). Review section and task instructions untouched.

### Deviation

- `'deck-slot'` stays a literal in the browser callbacks: the task names no support constant for the slot tag (only `DATA_STATE_ATTRIBUTE`, `OFFLINE_BANNER_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_VALUE_TAG`, `FIRST_SLOT_INDEX`), so only the hard-coded `[0]` / `querySelector('deck-slot')` became `querySelectorAll('deck-slot')[slotIndex]` with `FIRST_SLOT_INDEX`. The shared helpers in `support/deckViewPage.ts` use the same literal.

### Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs; `tsconfig.view-tests.json` covers the changed `ButtonFace.test.ts`, `tsconfig.functional.json` the specs and support module).
- `npm test` -> exit 0; 331 tests, 331 pass, 0 fail (`ServerConfig.test.js` 20/20 with the updated expectations).
- `npm run build` -> exit 0 (`dist/site/deck.js` 16.9 KiB, `deck.css` 4.34 KiB, icons copied); `npm run build:harness` -> exit 0 (`deck-view-harness.js` 19.2 KiB, `live-state-harness.js` 8.6 KiB).
- `npm run test:functional` -> exit 0; 141 passed / 4 skipped (35.2 s); test counts unchanged.
- Greps: `sentMessages` in `test/functional/**/*.spec.ts` -> no match (`support/deckViewPage.ts` keeps `sentMessages`); `EMPTY_SLOT_STATE = ` under `test/functional` -> only `support/deckViewPage.ts:41`; `Slot 2`/`Slot 1` expectations in `ServerConfig.test.ts` lines 237/247.
- Mutation checks (applied one at a time, rebuilt, targeted test run, restored): (1) `ServerConfig` message back to `${slotIndex}` + `npm run build:server` -> `node --test build/Infrastructure/Config/ServerConfig.test.js` 19 pass / 1 fail; (2) `createFaceRoot(options.interactive)` moved before the blank-caption check + `npm run build:server`/`build:view` -> `node --test build/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.js` 4 pass / 1 fail. Both restored (`git diff` confirms `ButtonFace.ts` unchanged against HEAD and only `${slotIndex + 1}` in `ServerConfig.ts`).
- `git diff --stat docs/` shows `Task-26-QdrivePlugin.md` (1 line) and `Task-28-Story5AcceptanceTests.md` (2 lines), both inside `## Implementation Notes`.
- No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `HEAD` (`0c286fd`): `test/functional/support/deckViewPage.ts`, `test/functional/story-3-acceptance.spec.ts`, `test/functional/story-5-acceptance.spec.ts`, `test/functional/quantum-travel-harness.spec.ts`, `test/functional/deck-view-harness.spec.ts`, `test/functional/deck-offline.spec.ts`, `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.test.ts`, `src/Infrastructure/Config/ServerConfig.ts`, `src/Infrastructure/Config/ServerConfig.test.ts`, `docs/.../Tasks/Task-26-QdrivePlugin.md`, `docs/.../Tasks/Task-28-Story5AcceptanceTests.md`, `docs/.../Tasks/Task-33-ReviewHygiene.md`, `docs/.../Feature-MobileDeck.md` (Task 33 checkbox), `.agent/MEMORY.md`
- Verification (re-run independently on 2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1): `npm run typecheck` exit 0 (Core import gate + `tsconfig.json`, `core`, `browser`, `view-tests`, `functional`); `npm test` exit 0, 331 tests / 331 pass / 0 fail; `npm run build` exit 0 (`dist/site/deck.js` 16.9 KiB, `deck.css` 4.34 KiB, icons copied); `npm run build:harness` exit 0 (`deck-view-harness.js` 19.2 KiB, `live-state-harness.js` 8.6 KiB); `npm run test:functional` exit 0, 141 passed / 4 skipped (34.5 s) - counts unchanged; `npm audit` 0 vulnerabilities. Greps confirmed: no `sentMessages` in any `*.spec.ts` (only `support/deckViewPage.ts` keeps the session field), `EMPTY_SLOT_STATE = ` declared once (`support/deckViewPage.ts:41`), `Slot 2`/`Slot 1` expectations in `ServerConfig.test.ts:237,247`. `git diff` on `Task-26-QdrivePlugin.md` and `Task-28-Story5AcceptanceTests.md` is confined to `## Implementation Notes` (line 89 and lines 93/99, both sections start at line 72; `## Review` untouched). No comments added, no dependency added, no new spec file.

### Architecture
- Compliant. The only production change is the 1-based slot number in the error message in `src/Infrastructure/Config/ServerConfig.ts:64` (Infrastructure, no new dependency, no layer crossing). `ButtonFace.test.ts` stays colocated with `ButtonFace.ts` under the `tsconfig.view-tests.json` scope. All other changes are test-support/spec code under `test/functional/` and documentation. No Core/Application/Infrastructure dependency direction is touched; no new UseCase/Service/Task class is introduced.
- Deviation accepted: `'deck-slot'` remains a literal inside the browser callbacks (`support/deckViewPage.ts:194,201`, `story-3`, `story-5:517`, `quantum-travel-harness:242,276`) and in `slotAt`; the task defined no constant for the slot tag, and the deviation is documented in the Implementation Notes.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Best practices (DRY) | `test/functional/deck-offline.spec.ts:15`, `test/functional/deck-view-harness.spec.ts:13,22,24,25` | Files edited by this task still keep local copies of constants the support module already exports (`OFFLINE_BANNER_TAG`, `BROWSER_ARGS`, `BUTTON_SLOT_STATE`, `FIRST_SLOT_INDEX`, `SECOND_SLOT_INDEX`), right next to the new `EMPTY_SLOT_STATE` import. Task 33's instruction list did not name them, so this is not an instruction failure; it leaves the consolidation goal (Story 6 should reuse one source) only partly reached. | Fold these copies into `support/deckViewPage.ts` imports in Task 34 or a later hygiene step so the Story 6 specs never see two sources. |
| 2 | Minor | Best practices (DRY/consistency) | `test/functional/story-5-acceptance.spec.ts:558-619` (`readFaceLayout`), `645-665` (`readOfflineBanner`) | Both helpers still hold selector literals (`'button-face'`, `'button-face-caption'`, `'button-face-value'`, `'deck-offline-banner'`) inside `slot.evaluate`, while `readQdriveShape` in the same file now receives them as arguments. Not in the task's line list, but a Story 6 spec copying a helper will see two patterns in one file. | Pass `BUTTON_FACE_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_VALUE_TAG`, `OFFLINE_BANNER_TAG` the same way as `readQdriveShape` in Task 34 or a follow-up. |
| 3 | Nit | Correctness against the task wording | `test/functional/support/deckViewPage.ts:148-156` | The task text describes the recorder as recording `${method} ${pathname}`; the helper records `${method} ${url}`. This matches the replaced inline code and the assertions only compare to `[]`, so nothing breaks; the Implementation Notes name the URL form but the Deviation section does not. | Align the record format to the pathname (or note the URL choice under Deviation) before a Story 6 test asserts on a recorded entry. |
| 4 | Nit | Clean code (diagnostics) | `test/functional/quantum-travel-harness.spec.ts:245,278` | Both helpers now take a `slotIndex` argument but their error messages still say "The first slot ...". Correct today (`FIRST_SLOT_INDEX` is read), misleading once Story 6 passes another index. | Include the index in the message. |
| 5 | Nit | Best practices (no magic strings) | `test/functional/support/deckViewPage.ts:194,201,171`, `story-5:517`, `quantum-travel-harness:242,276` | `'deck-slot'` is now a literal in five places (documented deviation); a `DECK_SLOT_TAG` export would close the last gap of the selector-constant consolidation. | Add `DECK_SLOT_TAG` next to the other tags when the next spec touches these helpers. |

### Risks
- Low: `expectTabNeverFocusesSlots` strengthens the harness AC 4 focus check from slot 0 only (`activeElementInSlot(page, FIRST_SLOT_INDEX)`) to any slot (`anyActiveElementInSlot`). That matches the task text and the real-page variant; a slot that becomes focusable outside slot 0 now fails AC 4 too. No risk, noted so the behaviour change is on record.
- Low: the `ButtonFace.test` blank-caption assertion depends on the fake `document` being the only element factory; if `ButtonFace.ts` ever uses a different DOM API (e.g. `innerHTML`), the assertion could pass while an element is still produced. Mitigated by the mutation check recorded in the Implementation Notes and re-checked in reading (`createFaceRoot` sits after the caption guard in `ButtonFace.ts:23-26`).
- Low: remaining duplicate constants (findings 1, 2) invite Story 6 to copy the stale literals; cost is a future divergence when a tag name changes.

### Recommended actions
- None blocking. Release for commit.
- Track findings 1-5 as follow-ups; findings 1 and 2 are cheap to fold into Task 34 (Story 6 acceptance tests) because it is the next consumer of these helpers.

### Open questions
- None.

No Gemini consultation was needed: no architecture question and no unclear severity arose.
