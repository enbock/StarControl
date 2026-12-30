# Task 47 — Edit mode shell: settings toggle, slot edit controls and edit styles

## Dependencies

Task 42, Task 43, Task 46

## Size

M

## Progress

- [ ] Not started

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
- `connectedCallback` renders `<edit-mode-indicator>EDIT MODE</edit-mode-indicator>` before the gear button; the button keeps `aria-label="Settings"` and gets `aria-pressed="false"`.
- `setEditMode(editing: boolean)`: sets `aria-pressed` to `"true" | "false"` and sets/removes `data-edit-mode="on"` on the `<deck-settings-button>` element (drives the indicator visibility and the active button style).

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
- Indicator: `edit-mode-indicator { display: block; margin-inline-end: auto; visibility: hidden; color: var(--state-caution-color); font-weight: 700; font-size: clamp(0.75rem, 1.8vmin, 1.1rem); letter-spacing: 0.08em; white-space: nowrap; line-height: 1; }`, shown by `deck-settings-button[data-edit-mode="on"] edit-mode-indicator { visibility: visible; }`, and `deck-settings-button[data-edit-mode="on"] button { background: var(--state-caution-color); color: var(--deck-bg); }`. The hidden indicator keeps its space so the settings row and the 5 x 3 grid keep their box when toggling (pinned at both viewports).
- Explicit `display` on the new custom tag; existing rules untouched.

### `support/deckViewPage.ts`

- Constants: `EDIT_MODE_ATTRIBUTE = 'data-edit-mode'`, `EDIT_MODE_ON_VALUE = 'on'`, `SLOT_EDIT_BUTTON_ATTRIBUTE = 'data-slot-edit'`, `EDIT_MODE_INDICATOR_TAG = 'edit-mode-indicator'`, `EDIT_MODE_TEXT = 'EDIT MODE'`; helper `enterEditMode(page)` (click the Settings button and expect `data-edit-mode="on"`), `leaveEditMode(page)`, `slotEditButton(slot)` (locator `button[data-slot-edit]`).

### `edit-mode-harness.spec.ts`

Own `pageErrors` auto fixture, `test.use({ launchOptions: { args: BROWSER_ARGS } })`; a `VIEWPORTS` loop for the geometry test.

1. **Toggle**: click Settings -> `deck-page[data-edit-mode="on"]`, indicator visible with text `EDIT MODE`, Settings `aria-pressed="true"` and accessible name still `Settings`; click Settings again -> attribute removed, indicator hidden, `aria-pressed="false"`.
2. **Grid unchanged at both viewports**: the grid box (and each slot box) is the same before, during and after edit mode (the indicator reserves its height).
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

## Verification

- `npm run typecheck`, `npm test`, `npm run build` (`deck.js`/`deck.css` carry the edit mode code and rules), `npm run build:harness`, `npm run test:functional` green with the new harness spec and all earlier suites (story-1 page children unchanged; `accessibilitySmoke` still sees exactly one focusable control in normal mode).
- Mutation checks: hiding the indicator with `display: none` (layout shift) fails the grid-box check; removing `inert` fails the Tab-order and inert assertions; removing the `dispatchTap` gate and the inert fails the no-action check; recreating the edit button on every snapshot fails the node-identity and focus assertions.
