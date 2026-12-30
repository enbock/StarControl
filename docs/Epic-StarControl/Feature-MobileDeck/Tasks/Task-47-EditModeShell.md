# Task 47 — Edit mode shell: settings toggle, slot edit controls and edit styles

## Dependencies

Task 42, Task 43, Task 46

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Make the Settings button toggle an edit mode that visibly marks the deck, gives every slot one accessible edit control (button, offline banner, empty or unknown type alike), keeps the plugin buttons and the offline banners inert, blocks every action in edit mode, and survives the 20 Hz snapshot stream and online/offline flips without losing its edit button or focus.

## Files to create / change

- `src/Application/Deck/View/DeckPageView.ts`
- `src/Application/Deck/View/DeckGridView.ts`
- `src/Application/Deck/View/DeckSlotView.ts`
- `src/Application/Deck/View/SettingsButtonView.ts`
- `src/Application/Deck/View/deck.css`
- `test/functional/support/deckViewPage.ts` (edit-mode constants and helpers)
- `test/functional/edit-mode-harness.spec.ts` (new)

## Implementation instructions

### `SettingsButtonView`

- Export `EDIT_MODE_INDICATOR_TAG_NAME = 'edit-mode-indicator'`, `EDIT_MODE_INDICATOR_TEXT = 'EDIT MODE'`, `EDIT_MODE_ATTRIBUTE = 'data-edit-mode'`.
- `connectedCallback` renders an empty `<edit-mode-indicator></edit-mode-indicator>` (created with `document.createElement`, no text node) before the gear button; the button keeps `aria-label="Settings"` and gets `aria-pressed="false"`.
- `setEditMode(editing: boolean)`: sets `aria-pressed` to `"true" | "false"`, sets/removes `data-edit-mode="on"` on the `<deck-settings-button>` element (drives the active button style), writes `EDIT_MODE_INDICATOR_TEXT` into the indicator's `textContent` while editing and clears it with `textContent = ''` when leaving. Normal mode therefore holds no text node anywhere in `<deck-settings-button>` (Story 1 AC 4 walks every text node of `document.body`). The indicator gets no `aria-live`; the Settings button's `aria-pressed` already announces the state.

### `DeckPageView` (the edit mode owner)

- Exports `EDIT_MODE_ATTRIBUTE = 'data-edit-mode'`, `EDIT_MODE_ON_VALUE = 'on'`.
- `useDeckServices(services)` keeps `this.services = services` and still forwards to the grid.
- `connectedCallback`: existing child checks plus one delegated click listener on the page: `const target = event.target instanceof Element ? event.target : undefined; if (target?.closest(DECK_SETTINGS_BUTTON_TAG_NAME)) { this.toggleEditMode(); }` (Task 48 adds the slot branch that opens the picker). Also stores the last mirrored slots for Task 48 (`showState(state)` remembers `state.slots`).
- `toggleEditMode()` / `setEditMode(editing)`: sets/removes `data-edit-mode="on"` on the page; calls `settingsView().setEditMode(editing)` and `gridView().setEditMode(editing)`; the local `editMode` flag mirrors the attribute. `settingsView()` finds the direct `DeckSettingsButtonView` child (same pattern as `gridView()`).
- The Settings button remains the only control in normal mode; entering edit mode does not focus anything by itself (focus stays where the tap was).

### `DeckGridView`

- `setEditMode(editing: boolean)`: `this.slotViews().forEach((slot, slotIndex) => slot.setEditMode(editing, slotIndex));`

### `DeckSlotView`

- Export `SLOT_EDIT_BUTTON_ATTRIBUTE = 'data-slot-edit'`, `SLOT_EDIT_EMPTY_TITLE = 'empty'`, and a label builder (`Assign slot <1-based index>: <title>`).
- New fields: `editMode`, `slotIndex`, `contentTitle` (default `'empty'`), `editButton: HTMLButtonElement | undefined`.
- `setEditMode(editing, slotIndex)`: remembers both; when entering, cancels/removes a visible `<deck-action-warning>` (`removeActionWarning()`) and syncs; when leaving, removes the edit button from the DOM (keeps the node for reuse) and clears `inert` on all remaining children.
- One private content-replacement method (`setContent(nodes: readonly HTMLElement[])`) used by every branch (`clearSlot`, `mountPlugin`, `showOfflineBanner`, the placeholder branch): while editing it removes the old content children with `child.remove()` (never the edit button, so the edit button can keep focus), inserts the new nodes **before** the edit button, sets `inert = true` on every content node and updates the edit button's `aria-label`; when not editing it replaces all children. `showState` sets `contentTitle` to the resolved plugin's `title` (online and offline) or `SLOT_EDIT_EMPTY_TITLE` for a placeholder (unknown type ids resolve to a placeholder, so they read `Assign slot N: empty`) before replacing the content.
- The edit button is a native `<button type="button" data-slot-edit="">` created once per slot on first entry into edit mode, covering the slot, with the label above; `syncEditMode()` keeps it as the last child and `inert` on the other children.
- `dispatchTap` gets a one-line gate at the top: `if (this.editMode) return;` (beside the `isTrusted` and `closest('button')` checks; belt and braces - with the content inert the tap lands on the edit button).

### `deck.css`

- Edit ring: `deck-page[data-edit-mode="on"] deck-slot::after { content: ''; position: absolute; inset: 0; box-sizing: border-box; border: 2px dashed var(--state-caution-color); border-radius: inherit; pointer-events: none; }`
- Edit button: `deck-slot > button[data-slot-edit] { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; padding: 0; border: 0; border-radius: inherit; background: transparent; font: inherit; appearance: none; cursor: pointer; }` and `deck-slot > button[data-slot-edit]:focus-visible { outline-offset: -6px; }`
- Indicator: `edit-mode-indicator { display: block; min-block-size: 1em; margin-inline-end: auto; color: var(--state-caution-color); font-weight: 700; font-size: clamp(0.75rem, 1.8vmin, 1.1rem); letter-spacing: 0.08em; white-space: nowrap; line-height: 1; }` - text styles only (no background, border or padding, so the empty element shows nothing in normal mode; any frame added later is scoped to `deck-settings-button[data-edit-mode="on"] edit-mode-indicator`), no `visibility` toggle. Active button style: `deck-settings-button[data-edit-mode="on"] button { background: var(--state-caution-color); color: var(--deck-bg); }`. The `1em` box (at most 1.1rem) stays below the 44 px gear button minimum and `margin-inline-end: auto` keeps the gear at the right edge with and without the text, so the settings row, the gear box and the 5 x 3 grid keep their box when toggling (pinned at both viewports).
- Explicit `display` on the new custom tag; existing rules untouched.

### `support/deckViewPage.ts`

- Constants: `EDIT_MODE_ATTRIBUTE = 'data-edit-mode'`, `EDIT_MODE_ON_VALUE = 'on'`, `SLOT_EDIT_BUTTON_ATTRIBUTE = 'data-slot-edit'`, `EDIT_MODE_INDICATOR_TAG = 'edit-mode-indicator'`, `EDIT_MODE_TEXT = 'EDIT MODE'`; helper `enterEditMode(page)` (click the Settings button and expect `data-edit-mode="on"`), `leaveEditMode(page)`, `slotEditButton(slot)` (locator `button[data-slot-edit]`).

### `edit-mode-harness.spec.ts`

Own `pageErrors` auto fixture, `test.use({ launchOptions: { args: BROWSER_ARGS } })`; a `VIEWPORTS` loop for the geometry test.

1. **Toggle**: click Settings -> `deck-page[data-edit-mode="on"]`, indicator `textContent` is `EDIT MODE`, Settings `aria-pressed="true"` and accessible name still `Settings`; before the first click and after clicking Settings again -> attribute removed, the indicator element is still present with `textContent` `''` (no text node inside `<deck-settings-button>`), `aria-pressed="false"`.
2. **Grid unchanged at both viewports**: the grid box, each slot box and the gear button box are the same before, during and after edit mode (the `1em` indicator box sits inside the 44 px button row and the gear stays at the right edge).
3. **Edit controls**: in edit mode every one of the 15 slots has exactly one `button[data-slot-edit]` as its last child; with snapshot slots 0 = `stub-probe`, 1 = `stub-other`, 2 = `stub-display`, 3 = an unregistered type id: labels `Assign slot 1: STUB`, `Assign slot 2: OTHER`, `Assign slot 3: DISPLAY`, `Assign slot 4: empty`, `Assign slot 5: empty` ...; every other child of a slot has `inert`; the edit button is the hit target at the tile centre.
4. **Tab order in edit mode**: the focusable controls are exactly the 15 edit buttons in slot order and then the Settings button (no plugin button is focusable).
5. **No action in edit mode**: with a mocked `/action` endpoint, click the centre of a button slot in edit mode -> zero requests after the negative settle, no `<deck-action-warning>`; click the same area after leaving edit mode -> one request (positive control).
6. **Survives snapshots and offline flips**: while editing, send more snapshots (the stub value changes; then the assignment of slot 0 changes to `stub-display`; then an offline snapshot) -> the slot's edit button is the same DOM node, stays connected, its label follows the title (`Assign slot 1: DISPLAY` / offline keeps the plugin title), focus on the edit button is kept across the snapshot, the new content is `inert`, the offline banner appears under the edit button.
7. **Leaving restores**: after leaving edit mode the edit buttons are removed, the content is not inert, plugin buttons are focusable again and a tap sends the action.
8. **Warning cleared on entry**: trigger a refused tap (warning visible), immediately enter edit mode -> the warning is gone and stays gone.
9. **Edit ring**: computed `getComputedStyle(slot, '::after')` has `content` non-`none`, `borderStyle: dashed`, colour `rgb(250, 200, 72)` in edit mode and `content: none` outside.

## Constraints

- The picker and the layout save are Task 48 (the slot-click branch opens nothing yet beyond the toggle handling); no plugin, registry, catalog, server or Playwright-config change.
- No comments; names carry intent; no new dependency.
- If `story-3-acceptance.spec.ts`'s offline tap test (two Settings taps = enter and leave edit mode) changes behaviour, keep its intent and adjust only what the edit toggle makes necessary; record it in the notes.
- `story-1-acceptance.spec.ts` stays byte-identical: its AC 4 walks every text node of `document.body` on the 8429 demo page in normal mode and expects none, so `<edit-mode-indicator>` carries the `EDIT MODE` text only while edit mode is on and is empty in normal mode (no visibility trick, no hidden-text exception in the test helper).

## Verification

- `npm run typecheck`, `npm test`, `npm run build` (`deck.js`/`deck.css` carry the edit mode code and rules), `npm run build:harness`, `npm run test:functional` green with the new harness spec and all earlier suites (story-1 page children unchanged; `accessibilitySmoke` still sees exactly one focusable control in normal mode).
- Mutation checks: writing `EDIT MODE` already in `connectedCallback` (even with a `visibility: hidden` rule) fails `story-1-acceptance.spec.ts` AC 4; leaving the `EDIT MODE` text behind on `setEditMode(false)` fails the toggle check (`textContent` `''`); removing `inert` fails the Tab-order and inert assertions; removing the `dispatchTap` gate and the inert fails the no-action check; recreating the edit button on every snapshot fails the node-identity and focus assertions.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no plugin/registry/catalog/server/Playwright-config change.

### Files

- `src/Application/Deck/View/SettingsButtonView.ts`: exports `EDIT_MODE_INDICATOR_TAG_NAME = 'edit-mode-indicator'`, `EDIT_MODE_INDICATOR_TEXT = 'EDIT MODE'`, `EDIT_MODE_ATTRIBUTE = 'data-edit-mode'`; `connectedCallback` appends an empty `<edit-mode-indicator>` (created with `document.createElement`, no text node) before the gear button, which keeps `aria-label="Settings"` and gets `aria-pressed="false"`; `setEditMode(editing)` sets `aria-pressed`, sets/removes `data-edit-mode="on"` on the host, writes `EDIT MODE` into the indicator's `textContent` while editing and clears it with `textContent = ''` when leaving (no `aria-live`; the indicator query throws when the child is missing).
- `src/Application/Deck/View/DeckPageView.ts`: exports `EDIT_MODE_ATTRIBUTE = 'data-edit-mode'`, `EDIT_MODE_ON_VALUE = 'on'`; one delegated `click` listener in `connectedCallback` toggles edit mode when the target is inside `<deck-settings-button>`; `toggleEditMode()` / private `setEditMode(editing)` mirror the flag into the attribute and call `settingsView().setEditMode(editing)` and `gridView().setEditMode(editing)`; `settingsView()` resolves the direct `SettingsButtonView` child like `gridView()`; `useDeckServices` stores `this.services` and forwards to the grid; `showState` remembers `state.slots` in `lastSlots` for Task 48. Entering edit mode focuses nothing.
- `src/Application/Deck/View/DeckGridView.ts`: `setEditMode(editing)` forwards `slot.setEditMode(editing, slotIndex)`.
- `src/Application/Deck/View/DeckSlotView.ts`: exports `SLOT_EDIT_BUTTON_ATTRIBUTE = 'data-slot-edit'`, `SLOT_EDIT_EMPTY_TITLE = 'empty'` and `slotEditLabel(slotIndex, title)` (`Assign slot <1-based>: <title>`); fields `editMode`, `slotIndex`, `contentTitle` (default `'empty'`), `editButton`; `setEditMode(editing, slotIndex)` remembers both, on entry calls `removeActionWarning()` + `syncEditMode()`, on leave removes the button node from the DOM (kept for reuse) and clears `inert` on the remaining children; one private `setContent(nodes)` replaces all children when not editing and, when editing, removes the content children with `child.remove()`, sets `inert = true` and inserts each node before the edit button, then updates the `aria-label`; `clearSlot`, `mountPlugin` and `showOfflineBanner` go through `setContent`; `showState` sets `contentTitle` from the resolved plugin's `title` (online and offline) or `SLOT_EDIT_EMPTY_TITLE` for a placeholder/unknown id; the native `<button type="button" data-slot-edit="">` is created once on first entry; `syncEditMode()` sets `inert` on content children, writes the label only when it changed and appends the button only when it is not already the last child (so snapshots keep the node and its focus); `dispatchTap` opens with `if (this.editMode) return;` beside the `isTrusted` and `closest('button')` checks.
- `src/Application/Deck/View/deck.css`: appended the edit-mode rules as directed (indicator text-only rule with `min-block-size: 1em` and `margin-inline-end: auto`, no `visibility` toggle; `deck-settings-button[data-edit-mode="on"] button` caution background; `deck-slot > button[data-slot-edit]` transparent full-slot button + `:focus-visible { outline-offset: -6px }`; `deck-page[data-edit-mode="on"] deck-slot::after` dashed caution ring `2px dashed var(--state-caution-color)` with `pointer-events: none`) after the existing focus rules; existing rules untouched.
- `test/functional/support/deckViewPage.ts`: `EDIT_MODE_ATTRIBUTE`, `EDIT_MODE_ON_VALUE`, `SLOT_EDIT_BUTTON_ATTRIBUTE`, `EDIT_MODE_INDICATOR_TAG`, `EDIT_MODE_TEXT`, plus `DECK_PAGE_TAG = 'deck-page'` (extra constant, used by the helpers and the spec), `enterEditMode(page)`, `leaveEditMode(page)` (click the Settings button and assert the page attribute) and `slotEditButton(slot)` (`button[data-slot-edit]`).
- `test/functional/edit-mode-harness.spec.ts` (new, 9 tests): own `pageErrors` auto fixture, `BROWSER_ARGS` launch flag, `VIEWPORTS` loop in the geometry test; toggle (`textContent` `''` / `EDIT MODE`, no text node inside `<deck-settings-button>`, `aria-pressed`, name `Settings`); geometry (grid, settings row, gear button and all 15 slot boxes unchanged before/during/after at both viewports); edit controls (one `button[data-slot-edit]` last child per slot, labels `Assign slot 1: STUB` .. `Assign slot 4: empty` .. `Assign slot 15: empty`, other children inert, hit target at the tile centre); Tab order (from Settings: one stop out of the page, the 15 edit buttons in slot order, then Settings); no action in edit mode (centre click + a refused focus/Enter attempt send nothing) and one POST after leaving; snapshots and offline flip (same node, connected, focused, label `STUB` -> `DISPLAY`, new content inert, banner under the edit button, edit button hit target); leaving restores (buttons removed, `inert` cleared, plugin button reachable with Tab and sends); warning cleared on entry and stays gone; dashed ring `rgb(250, 200, 72)` in edit mode only.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 418 tests / 418 pass.
- `npm run build` -> exit 0; `dist/site/deck.js` 24601 B (carries `data-slot-edit`, `Assign slot`, `EDIT MODE`; no `stub-`/`data-probe` string), `dist/site/deck.css` 10906 B (carries the indicator, edit-button and ring rules).
- `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 26997 B.
- `npm run test:functional` -> exit 0; 229 passed / 6 skipped (57.0 s); `edit-mode-harness.spec.ts` 9/9; `story-1-acceptance.spec.ts` and `story-3-acceptance.spec.ts` untouched and green, `accessibilitySmoke` still sees the single Settings button in normal mode.
- Mutation checks (each applied alone, site/harness rebuilt, targeted specs run, mutation reverted): (1) `EDIT MODE` written in `connectedCallback` -> `story-1-acceptance.spec.ts` AC 4 fails at both viewports (`texts` `[]` vs `["EDIT MODE"]`); (2) text left on `setEditMode(false)` -> `Settings toggles edit mode...` fails (`textContent` `EDIT MODE` after leaving); (3) `node.inert` / `child.inert` removed -> 4 tests fail (inert assertions, Tab order, keyboard focus attempt, snapshot inert); (4) the `dispatchTap` gate removed together with `inert` -> the no-action check fails at `endpoint.count()` (Enter on the now-focusable plugin button sent one POST); (5) the edit button recreated on every `showState` -> the node-identity/focus check fails (`isFocusedAndConnected` false on the old handle).

### Deviations and implementation notes

- The earlier instruction to render `<edit-mode-indicator>EDIT MODE</edit-mode-indicator>` in `connectedCallback` was contradictory with the byte-identical `story-1-acceptance.spec.ts` AC 4 (`documentContent.texts` must be `[]`); the Technical Architect resolved it (Option B, Gemini-released): the element is always present but empty in normal mode and carries the text only while editing. Recorded in the Feature design and `.agent/MEMORY.md`.
- Tab-order test: a `blur()` (or Tab from the Settings button, the last control) makes the next Tab leave the page (`activeElement` = `body`) before Chromium wraps to the first control, so the walk starts at the focused Settings button and expects `body`, 15 edit buttons, Settings; the `getByRole('button')` count was not usable as an extra check because Playwright's role engine also matches inert buttons (18, not 16).
- Test 5 adds a focus + Enter attempt on the plugin button in edit mode so that removing the `dispatchTap` gate together with `inert` is caught by the request counter (a centre click alone always lands on the overlay edit button).
- `story-3-acceptance.spec.ts` needed no change: its two Settings taps now enter and leave edit mode and the rest of the test stays green.
- The `grid box` geometry mutation named in the original verification (`display: none` on the indicator) was replaced by the architect's amendment (text-in-connect mutation); the geometry test pins grid, settings-row, gear-button and slot boxes across the toggle at both viewports.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `d7e782b` — `src/Application/Deck/View/{DeckPageView,DeckGridView,DeckSlotView,SettingsButtonView}.ts`, `src/Application/Deck/View/deck.css`, `test/functional/support/deckViewPage.ts`, new `test/functional/edit-mode-harness.spec.ts`; docs `Feature-MobileDeck.md` (Story 8 AC 5 row, indicator bullet, decision, Task Breakdown), `Task-47-EditModeShell.md`, `.agent/MEMORY.md`. `story-1-acceptance.spec.ts` and `story-3-acceptance.spec.ts` verified untouched (`git status`/`git diff` empty).
- Verification: `npm run typecheck` exit 0 (Core import gate + five tsconfigs); `npm test` exit 0, 418/418; `npm run build` exit 0, `dist/site/deck.js` 24601 B (`data-slot-edit` 1, `Assign slot` 1, `EDIT MODE` 1, `edit-mode-indicator` 1, `data-edit-mode` 4, no `stub-`/`data-probe`), `dist/site/deck.css` 10906 B (`edit-mode-indicator` 1, `data-slot-edit` 2, `data-edit-mode` 2); `npm run build:harness` exit 0, `build/harness/deck-view-harness.js` 26997 B; `npm run test:functional` exit 0, 229 passed / 6 skipped (56.9 s); `npx playwright test edit-mode-harness` 9 passed (6.1 s); `npm audit --omit=dev` 0 vulnerabilities. Ad-hoc Chromium probe on the built harness (temp script, not in the repo): slot children/inert state, edit-button focus and computed outline, empty-slot opacity, and the late-refusal race below. Developer mutation checks 1-5 not re-run (they require editing production code); non-vacuity checked by reading the assertions (test 1 reads `textContent` before/during/after, test 3 pins 15 labels + inert + hit target, test 4 compares the full focus-stop array, test 5 has the one-POST positive control, test 6 uses an element handle for identity + focus) and the probe confirmed the same DOM facts.

### Architecture

- Compliant. Changes stay in `Application/Deck/View/` (view elements) and in functional test support; no import added from `Application` to `Infrastructure`, none from `Core`, no `Core/` or `Infrastructure/` file touched, no composition-root change. `DeckPageView` imports only the `SlotAssignment` type from `Core/Deck/DeckState.js` and the sibling `DeckGridView`/`SettingsButtonView`. No UseCase/Service contract or `Task` class is involved.
- Web application principles: no framework; `edit-mode-indicator` is a descriptive unknown tag with an explicit `display`; the interactive control is a native `<button type="button">` with `aria-label`, content children `inert`; all styling lives in `deck.css`; no comments in changed files; default exports kept on the view classes; `function` keyword for module helpers and normal class methods, arrows only for callbacks.
- DDD placement and naming follow the existing `Application/Deck/View` convention; exports match the Task instruction list (`EDIT_MODE_INDICATOR_TAG_NAME`/`_TEXT`/`EDIT_MODE_ATTRIBUTE`, `EDIT_MODE_ATTRIBUTE`/`EDIT_MODE_ON_VALUE`, `SLOT_EDIT_BUTTON_ATTRIBUTE`, `SLOT_EDIT_EMPTY_TITLE`, `slotEditLabel`).

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Accessibility / visual | `src/Application/Deck/View/deck.css` (existing `deck-slot[data-state="empty"] { opacity: var(--slot-empty-opacity) }` at L80-86 together with the new `deck-page[data-edit-mode="on"] deck-slot::after` L442-450 and `deck-slot > button[data-slot-edit]` L424-440) | In edit mode the empty slots keep the 0.4 placeholder opacity (offline 0.55), so the caution ring and the edit button's focus outline render inside that opacity group. Probe on the built harness: empty slot `getComputedStyle(slot).opacity === "0.4"`; composited contrast against the slot background is 2.83:1 for the ring and 2.35:1 for the `#4db8ff` focus outline (10.25:1 / 7.35:1 at opacity 1; offline 4.21:1 / 3.32:1). Harness test 9 reads only `getComputedStyle(slot, '::after')` on an empty (no-snapshot) slot, which ignores the element opacity, so it does not see this. | Raise the slot opacity in edit mode (for example `deck-page[data-edit-mode="on"] deck-slot[data-state="empty"], deck-page[data-edit-mode="on"] deck-slot[data-state="offline"] { opacity: 1 }`, dimming the placeholder content instead) or paint the ring/button outside the dimmed layer so both clear 3:1; add a rendered-opacity or contrast assertion for the ring on an empty slot (Task 51 or the physical-phone check). |
| 2 | Minor | Correctness / edge case | `src/Application/Deck/View/DeckSlotView.ts` L165-187 (`sendCommand` -> `showActionWarning`) | A refusal response that resolves after edit mode was entered still calls `showActionWarning`, which appends `<deck-action-warning>` to the slot after the edit button. Probe (tap slot 0, enter edit mode while the `/action` answer is pending, then resolve refused): children become `[deck-button, button[data-slot-edit], deck-action-warning]`, `lastElementChild` is not the edit button and a warning is shown in edit mode for ~2 s until the timer removes it; the "edit button is the last child" invariant test 3 pins is broken in that window. | Gate the post-await branch on `!this.editMode` (one condition next to `this.mounted?.instance === instance`), or call `syncEditMode()` after appending the warning so the edit button is re-appended last. |
| 3 | Nit | Robustness | `src/Application/Deck/View/DeckPageView.ts` L16-25 | The delegated click listener is an anonymous arrow added in `connectedCallback` with no removal; a disconnect/reconnect (e.g. the element moved in the DOM) would register a second listener and make one Settings click toggle edit mode twice (net no change). Not reachable on the static page today. | Keep the handler in a field and remove it in `disconnectedCallback`, or guard registration. |
| 4 | Nit | DRY | `SettingsButtonView.ts` L4, L7 and `DeckPageView.ts` L8-9 | `EDIT_MODE_ATTRIBUTE` and the `'on'` value are declared in both view modules (the task requires the export from both, and `SettingsButtonView` importing `DeckPageView` would be circular). | Optional: when Task 48 touches the page, move the two constants to a small shared view module. |

### Risks

- Task 48 hand-off: `DeckPageView.lastSlots` is initialised to `[]` (L14), while the Task 48 instruction guards the slot-click branch on `lastSlots === undefined`. With `[]` that guard never fires and a pick before the first snapshot would build a 0-length layout (`encodeLayoutDocument` throws, `PUT /layout` would answer 400). Likelihood medium (easy to miss), impact low (failed save, picker shows the error) — reduce by initialising `lastSlots` to `undefined` or guarding on `lastSlots.length === 0` in Task 48.
- The Tab-order test relies on Chromium leaving the document to `body` on the wrap-around Tab (it expects a `body` stop first). Deterministic with the pinned Chromium 161 build; a future browser upgrade would require updating the expectation, not the production code. Likelihood low, impact none on the product.
- The edit ring's look on dimmed (empty/offline) slots is only verified by computed style, not rendered pixels (finding 1); the physical-phone visual check of edit mode is already an open manual follow-up in `.agent/MEMORY.md`.

### Recommended actions

1. Record findings 1 and 2 as tracked follow-ups (or fix finding 2 with the one-condition gate now; both are small and local to this task's files).
2. In Task 48, resolve the `lastSlots` initial-value mismatch (`undefined` or `length === 0` guard).
3. Keep the physical-phone check of the edit-mode ring/indicator look on the manual checklist.

### Open questions

- None blocking the verdict.

**Gemini:** no consultation needed — no architecture question arose (all changes are inside `Application/Deck/View` with no new dependency direction) and no finding's severity was unclear (all Minor/Nit). `.agent/MEMORY.md` Gemini session left unchanged.
