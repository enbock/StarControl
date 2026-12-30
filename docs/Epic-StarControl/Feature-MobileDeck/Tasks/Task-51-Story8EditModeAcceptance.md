# Task 51 — Story 8 edit mode, picker and assignment acceptance tests

## Dependencies

Task 46, Task 47, Task 48, Task 49, Task 50

## Size

L

## Progress

- [ ] Not started

## Goal

Pin the edit mode, picker and assignment acceptance criteria (AC 5-11) at both viewports on the harness and the read-only shared page 8435, and prove the real assignment flow, multi-device update, reload, duplicate types, clearing and offline assignment on the serial editable servers 8437/8438.

## Files to create / change

- `test/functional/story-8-acceptance.spec.ts` (edit mode and picker part added to the Task 50 file)
- `test/functional/story-8-assignment.spec.ts` (new, serial)

## Implementation instructions

### `story-8-acceptance.spec.ts` — edit mode and picker part (inside the existing `VIEWPORTS` loop)

1. **AC 5 harness**: enter edit mode (Settings) -> `data-edit-mode="on"`, `<edit-mode-indicator>` visible with text `EDIT MODE`, `aria-pressed="true"`, Settings accessible name still `Settings`; all 15 slots carry `button[data-slot-edit]` with labels `Assign slot N: <title>` (harness stub titles / `empty`), the content children are `inert`, the grid and slot boxes are unchanged; clicking a button tile sends no `/action` request and no warning; every slot (empty, offline, stub) is tappable and opens the picker.
2. **AC 6 harness**: clicking slot 0's edit button opens `getByRole('dialog', { name: 'Assign slot 1' })` with the registry-derived options (production entries in order, then the harness stubs, then `Empty` last, `Empty` has no `data-button-type`, operator options carry `<picker-icon>` masks); `Close` closes it and edit mode stays.
3. **AC 7 harness**: pick `gear-toggle` with `mockLayoutEndpoint` 200 -> the PUT body has `gear-toggle` at slot 0, the dialog is closed, `data-edit-mode` is still `on`; a snapshot with the new slots shows the GEAR face; picking on another slot uses that slot's index and the latest mirrored slots.
4. **AC 8 harness**: leave edit mode (Settings) -> attribute removed, indicator hidden, `aria-pressed="false"`, edit buttons removed, content no longer `inert`; a click on the tile sends the mocked `/action` again.
5. **Picker fit, contrast and accessibility at this viewport**: the open picker on the harness (or with the production options) stays inside the viewport, the options grid fits without an inner scroll bar, each option is at least 44 px tall with its label not clipped (`Quantum Navigation` fully visible), option text contrast on its background >= 4.5:1; on open the first option is focused, `Escape` closes and focus returns to the edit button; the dialog has an accessible name from its heading.
6. **AC 5, AC 6, AC 8 on 8435 (read-only)**: first snapshot equals `SHARED_LAYOUT`; enter edit mode: the 15 edit buttons read `Assign slot 1: Quantum Travel`, `Assign slot 2: Gear`, `Assign slot 3: Decouple`, slots 4..12 `Assign slot 4: Flight` ... `Assign slot 12: Salvage`, slots 13..15 `Assign slot 13: empty` ...; tap slot 0's edit button -> picker heading `Assign slot 1`; the options are exactly 13: `[data-button-type]` values `[quantum-travel, gear-toggle, decouple-toggle, ...nine operator types in order]` with texts `Quantum Travel`, `Gear`, `Decouple`, `Flight`, `Combat`, `Turret`, `Missile`, `Scanning`, `Mining`, `Quantum Navigation`, `Refuel`, `Salvage`, then `Empty`; the nine operator options carry `<picker-icon>` with their masks and the others none; record `/layout` requests (`page.on('request')`): Close, Escape and a backdrop click close the picker with zero `/layout` requests and edit mode still on; leave edit mode -> indicator hidden, `aria-pressed="false"`, the 15 edit buttons gone, the operator tiles focusable again.
7. **Story 9 skip**: `test.skip('Given the list is open, then H2 Fuel and QT Fuel appear as entries once Story 9 registers their buttons', async () => {})` at file level, naming Story 9; the list test above asserts their absence for now through the exact 13 options.

### `story-8-assignment.spec.ts` (new, serial)

`test.describe.configure({ mode: 'serial' })` at file level (the file mutates two servers); own `pageErrors` auto fixture; default viewport (2700 x 1224) - the layout, fit and focus geometry are pinned at both viewports in the acceptance spec; requests reset both editable servers before each test:

```
beforeEach: PUT <EDIT_DECK_URL>/layout and PUT <OFFLINE_EDIT_DECK_URL>/layout
  with body { slots: [null x 15] }, headers { 'Content-Type': 'application/json' } -> 200 (Playwright request fixture or page.request)
```

1. **AC 7 / AC 10 pick saved through the server**: on 8437 enter edit mode, tap slot 0's edit button, watch `page.waitForResponse('**/layout')`, pick `Gear` -> response 200 with the saved document `{"slots":["gear-toggle",null x 14]}`, dialog closed, edit mode still on; within 1 s slot 0 shows the GEAR face (caption `GEAR`, art present, `data-state` from telemetry e.g. `deployed`); the edit button's label now reads `Assign slot 1: Gear`.
2. **AC 10 every connected device**: open a second page on 8437; on page A assign `Decouple` to slot 0 -> page B (no reload) shows the DECOUPLE tile in slot 0 within 1 s.
3. **AC 10 reload / reconnect**: after an assignment on 8437, `page.reload()` -> the first snapshot carries the saved slots and slot 0 shows the assigned tile again (edit mode is off after reload).
4. **AC 9 same type in several slots**: assign `Decouple` to slot 0 and then to slot 1 (two picks in one edit-mode session) -> both slots show the DECOUPLE tile; the second PUT body carries `decouple-toggle` at 0 and 1.
5. **AC 6 / AC 7 Empty clears**: assign `Gear` to slot 0, then pick `Empty` on slot 0 -> the PUT body has `null` at 0 and slot 0 is an empty placeholder again.
6. **AC 8 buttons active again**: after an assignment, tap Settings (leave edit mode) and tap the GEAR tile -> a real `POST /action` `{"command":"gear-toggle"}` to 8437, 200 accepted, no warning.
7. **AC 11 offline assignment on 8438**: open the offline page, enter edit mode (allowed offline), pick `Quantum Travel` on slot 0 -> PUT 200, slot 0 shows `<deck-offline-banner>` caption `QDRIVE`, word `OFFLINE`; `page.reload()` -> still `QDRIVE OFFLINE`; leave edit mode and confirm the offline slot stays inert on a tap (no `/action`).
8. Teardown: reset both layouts to all `null` (also in `afterAll` so a failed run leaves the files empty for the next run).

## Constraints

- Spec-only task; no production, config or support change beyond what Task 50 already added to `support/deckViewPage.ts`.
- The editable files live under `build/playwright-layouts/`; never write a layout outside them; `story-8-acceptance.spec.ts` must not send any `/layout` request on 8435/8436.
- No comments; no fixed sleeps for state propagation (use `expect.poll`/auto-retrying assertions with a 1000 ms budget).

## Verification

- `npm run typecheck`, `npm run test:functional` green with ten servers; run the serial spec twice in a row (`--repeat-each=2`) to confirm the `beforeEach` reset.
- Mutations: skipping the `saveLayout` call in the picker fails tests 1-5; not calling `store.changeSlots` after the write fails the second-page test; not reading the saved file at startup fails the reload-of-offline/reload checks (and the Node restart test); leaving the edit-mode gate out fails the 8435 "no `/layout` request on close" and Story 4 un-skip.
- No `test.skip` naming Story 8 remains anywhere in `test/functional`.
