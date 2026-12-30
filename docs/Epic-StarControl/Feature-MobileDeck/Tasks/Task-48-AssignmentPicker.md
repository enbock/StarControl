# Task 48 — Assignment picker dialog and save flow

## Dependencies

Task 46, Task 47

## Size

M

## Progress

- [ ] Not started

## Goal

Open a modal assignment list when a slot is tapped in edit mode, build it from the registry listing (icon plus title per plugin, `Empty` last), save the picked type through the layout client, close on success, stay open with an alert on failure, and keep the dialog accessible and within the 1080 x 490 viewport.

## Files to create / change

- `src/Application/Deck/View/DeckPickerView.ts` (new: `<deck-picker>`, `DECK_PICKER_TAG_NAME`)
- `src/Application/Deck/View/DeckPageView.ts` (slot click branch, lazy picker, slot assignment)
- `src/Application/Deck/View/deck.css` (dialog, surface, heading, options, icons, error, close)
- `src/CompositionRoot/BrowserMain.ts` and `test/functional/fixtures/deckViewHarness.ts` (register `deck-picker`)
- `test/functional/support/deckViewPage.ts` (picker constants, `mockLayoutEndpoint`, helpers)
- `test/functional/picker-harness.spec.ts` (new)

## Implementation instructions

### `DeckPageView` wiring

- `showState(state)` stores `this.lastSlots = state.slots` before forwarding to the grid.
- The delegated click listener (Task 47) adds: when `editMode` is on and the target is inside a `deck-slot`, find that slot element and its index among the grid's slot children and open the picker for it. With no snapshot yet (`lastSlots === undefined`) do nothing (no picker, no throw).
- `pickerView()` creates `<deck-picker>` lazily on first use and appends it to the page (so the page's children at load stay `deck-grid` and `deck-settings-button`); it throws a named error when the element is not a `DeckPickerView` (the custom element must be defined in `BrowserMain` and the harness).
- `assignSlot(slotIndex, type)`: builds the new slots from `lastSlots` with `slots[slotIndex] = type` (the type id or `null` for `Empty`) and returns `this.requireServices().layoutClient.saveLayout(newSlots)` (`Promise<LayoutSaveOutcome>`). No optimistic update: the mirrored `/state` snapshot re-renders the slot.

### `DeckPickerView` (`<deck-picker>`)

- `connectedCallback` builds once: `<dialog aria-labelledby="deck-picker-heading">` with `padding: 0` in CSS, containing `<picker-surface>` with `<picker-heading id="deck-picker-heading">`, the options container `<picker-options>` and `<picker-error role="alert" hidden>Could not save layout. Try again.</picker-error>`; the close button `<button type="button" data-picker-close>Close</button>` lives in the surface next to the heading.
- `open({ slotIndex, plugins, onChoose })`: `slotIndex: number`, `plugins: readonly ButtonPlugin[]`, `onChoose: (type: ButtonTypeId | null) => Promise<LayoutSaveOutcome>`. Rebuilds `<picker-options>` from `plugins` in order: one native `<button type="button" data-button-type="<type>">` per plugin, containing a `<picker-icon aria-hidden="true">` when `plugin.icon !== null` and then the `plugin.title` text; then the `Empty` button (`<button type="button" data-picker-empty>`) with the text `Empty`. Sets the heading text `Assign slot ${slotIndex + 1}`, hides the error, enables every option, increments an open token and stores the callback, sets `autofocus` on the first option, and calls `dialog.showModal()`.
- Picking (delegated click on `<picker-options>`): `type = button.hasAttribute('data-picker-empty') ? null : button.getAttribute('data-button-type')`; when no save is running: `token = openToken`, disable all option buttons, `try { outcome = await onChoose(type); } catch { outcome = 'failed'; }`; when `token !== openToken` return (the dialog was closed or reopened while saving); re-enable the options; `'saved'` -> `dialog.close()`; `'failed'` -> show `<picker-error>` and keep the dialog open for a retry.
- Closing: the close button, Escape (native dialog `cancel`/`close`) and a click whose `target === dialog` (the backdrop, because the dialog itself has no padding) close the dialog; the `close` event bumps the open token, hides the error and re-enables the options. Native focus restore returns focus to the edit button (it persists, Task 47).
- No layout writes from the picker itself.

### `BrowserMain.ts`, `deckViewHarness.ts`, `support/deckViewPage.ts`

- Register `customElements.define(DECK_PICKER_TAG_NAME, DeckPickerView)` in both `defineDeckElements()` functions.
- `support/deckViewPage.ts`: constants `LAYOUT_ROUTE = '**/layout'`, `DECK_PICKER_TAG = 'deck-picker'`, `PICKER_SURFACE_TAG = 'picker-surface'`, `PICKER_HEADING_TAG = 'picker-heading'`, `PICKER_OPTIONS_TAG = 'picker-options'`, `PICKER_ICON_TAG = 'picker-icon'`, `PICKER_ERROR_TAG = 'picker-error'`, `PICKER_EMPTY_ATTRIBUTE = 'data-picker-empty'`, `PICKER_CLOSE_ATTRIBUTE = 'data-picker-close'`; `mockLayoutEndpoint(page, answer)` mirroring `mockActionEndpoint` (records `{ method, contentType, body }` for `PUT /layout`, `ActionAnswer`-shaped answer); helper `openPickerForSlot(page, slotIndex)` (click that slot's edit button and expect the dialog).

### `deck.css`

- `dialog { padding: 0; border: 1px solid var(--slot-edge); border-radius: clamp(10px, 1.6vmin, 18px); background: var(--slot-bg); color: var(--button-value-color); inline-size: min(92vw, 70rem); max-block-size: 90dvh; }` and `dialog::backdrop { background: rgb(11 16 22 / 0.72); }`.
- `picker-surface { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: clamp(0.5rem, 1.4vmin, 1rem); padding: clamp(0.75rem, 2vmin, 1.5rem); max-block-size: 90dvh; overflow: auto; }` with `picker-options` and `picker-error` spanning both columns (`grid-column: 1 / -1`).
- `picker-heading { font-weight: 700; font-size: clamp(1rem, 2.6vmin, 1.5rem); }`
- `picker-options { display: grid; grid-template-columns: repeat(auto-fill, minmax(clamp(7rem, 16vmin, 12rem), 1fr)); gap: clamp(0.4rem, 1.1vmin, 0.8rem); }`
- Option button: `display: flex; align-items: center; gap: clamp(0.35rem, 1vmin, 0.6rem); min-block-size: 44px; padding: clamp(0.35rem, 1vmin, 0.6rem); border: 0; border-radius: clamp(6px, 1vmin, 12px); background: var(--deck-bg); box-shadow: inset 0 0 0 1px var(--slot-edge); color: var(--button-value-color); font: inherit; font-weight: 700; text-align: start; appearance: none; cursor: pointer; }` with `:focus-visible { outline-offset: -4px; }` and `:disabled { opacity: 0.55; cursor: default; }`.
- `picker-icon { display: block; flex: none; inline-size: clamp(1.25rem, 3.2vmin, 1.9rem); aspect-ratio: 1; background-color: var(--button-caption-color); mask-position: center; mask-repeat: no-repeat; mask-size: contain; }` (the per-mode mask comes from Task 43's rules keyed on `[data-button-type="operator-mode-..."]`).
- `picker-error { color: var(--state-caution-color); font-weight: 700; }` with `picker-error[hidden] { display: none; }`; the `Close` button shares the option button look without the fixed tile width (`min-block-size: 44px`).
- Explicit `display` for the new custom tags.

### `picker-harness.spec.ts`

Own `pageErrors` fixture, `BROWSER_ARGS`, harness page with slot 0 = `stub-probe`, slot 1 = `stub-other` unless stated.

1. **Open and list**: enter edit mode, click slot 0's edit button -> dialog visible, `getByRole('dialog', { name: 'Assign slot 1' })`, heading text `Assign slot 1`; `<picker-options>` buttons in registry order: the 12 production types (`data-button-type` values quantum-travel, gear-toggle, decouple-toggle, nine operator modes in order; texts `Quantum Travel`, `Gear`, `Decouple`, `Flight` ... `Salvage`), then the seven `stub-*` entries (texts their captions), then `Empty` last; only the nine operator options have a `<picker-icon>` with the expected mask path; options are native `button[type="button"]`.
2. **Pick saves and closes**: `mockLayoutEndpoint` 200 -> click `Gear` (or its `data-button-type="gear-toggle"`) -> one request `PUT`, `application/json`, body `{"slots":["gear-toggle",null x 14]}` (slot 0), dialog closed, `data-edit-mode` still `on`; after a pushed snapshot with the new slots the slot shows the GEAR face.
3. **Empty clears**: slot 0 = `stub-probe`; pick `Empty` -> body `{"slots":[null, ...]}`.
4. **Slot 1**: opening from slot 1's edit button gives heading `Assign slot 2` and the body carries the type at index 1.
5. **Latest slots**: open the picker on slot 0, push a snapshot that changes slot 1 to `stub-display`, then pick `Gear` -> the PUT body keeps slot 1 = `stub-display`.
6. **Failure keeps the dialog open**: `mockLayoutEndpoint` 500 -> click an option -> dialog still visible, `<picker-error>` visible with `role="alert"` and text `Could not save layout. Try again.`, options enabled again; a second pick with a 200 answer closes the dialog and the error is hidden on the next open.
7. **In-flight**: a slow answer (deferred promise) -> after the click every option is disabled and a second click sends no second request; the answer then closes the dialog.
8. **Close paths**: `Close` button, Escape and a backdrop click (`page.mouse.click` on a corner outside the surface) close the dialog without a `/layout` request and keep edit mode on.
9. **Focus**: on open the first option is focused; after closing (pick or Close) focus is on the slot's edit button.
10. **Close during a save**: deferred answer, press Escape while saving -> dialog closed, the answer resolves `'saved'` -> nothing reopens, no error appears, no crash; with `'failed'` no error is shown either.
11. **Fit at both viewports** (`VIEWPORTS` loop): with the 12 production options (real registry order from the harness list including stubs is fine), the dialog and the surface stay inside the viewport at 1080 x 490 without an inner scroll bar (`scrollHeight <= clientHeight`), every option is at least 44 px tall, option labels do not overflow their buttons (`scrollWidth <= clientWidth`, no clipped text) and the `Quantum Navigation` label is fully visible.

## Constraints

- No server, registry, contract, catalog or Playwright-config change; no new dependency; no comments.
- The picker never edits the mirrored state directly; no focus handling beyond the native dialog and `autofocus`.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness`, `npm run test:functional` green with the new spec and all earlier suites (existing specs never open the picker).
- Mutation checks: not disabling options during the save fails the in-flight test; not bumping the token on close fails test 10; closing on `'failed'` fails test 6; putting the padding back on `<dialog>` fails test 8's backdrop click; dropping the `autofocus` fails test 9.
