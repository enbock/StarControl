# Task 55 — Shared layout with the fuel tiles and the Story 9 picker un-skip

## Dependencies

Task 54

## Size

M

## Progress

- [ ] Not started

## Goal

Serve the two fuel buttons on the shared test pair 8435/8436 (the extended `SHARED_LAYOUT`), update the layout-derived literals of the Story 7/8 specs, and replace the last `test.skip` (the Story 9 picker entries) so the picker list test pins the two fuel entries on the production page.

## Files to create / change

- `test/functional/support/deckServers.ts`
- `test/functional/story-8-acceptance.spec.ts`
- `test/functional/story-7-acceptance.spec.ts` (only if the layout change requires an adjustment; expectations stay derived)

## Implementation instructions

### `support/deckServers.ts`

- Import `FUEL_BUTTON_TYPES` from `../../../src/Application/Deck/View/Buttons/Fuel/fuelCatalog.js` and extend the layout:

```ts
export const SHARED_LAYOUT: readonly (string | null)[] = layoutStartingWith(
  'quantum-travel',
  'gear-toggle',
  'decouple-toggle',
  ...OPERATOR_MODE_BUTTON_TYPES,
  ...FUEL_BUTTON_TYPES,
);
```

- That is 14 assigned types (`quantum-travel`, `gear-toggle`, `decouple-toggle`, the nine operator modes, `h2-fuel`, `qt-fuel`) and one empty slot (slot 15). No new server, port, layout file or README change; 8435 (demo) and 8436 (offline) serve it through the existing config.

### `story-8-acceptance.spec.ts`

- `SHARED_EDIT_LABELS`: slots 13 and 14 become `Assign slot 13: H2 Fuel` and `Assign slot 14: QT Fuel`, slot 15 `Assign slot 15: empty`.
- The 8435 edit-mode test: replace the `SHARED_LAYOUT` expectation with `[...PRODUCTION_OPTIONS.map((option) => option.type), null]` and the message "the shared layout assigns the fourteen production buttons in registry order"; delete the transitional `TWELVE_PRODUCTION_TYPES` constant Task 54 introduced outright (Gemini catch - no leftover constant).
- Remove the file-level `test.skip('Given the list is open, then H2 Fuel and QT Fuel appear as entries once Story 9 registers their buttons', ...)`: the picker list test on 8435 (the `SHARED_PICKER_OPTIONS` comparison, now 15 entries including `H2 Fuel` and `QT Fuel` with no icon before `Empty`) covers it. The Story 8 AC 6 row in the feature document is thereby met on the real page.
- Scan both `story-7-acceptance.spec.ts` and `story-8-acceptance.spec.ts` for any remaining hardcoded 12/3 slot-count expectations (`12`, three `null` entries, `toHaveLength(12)`, "twelve") and replace them with layout-derived values or the 14/1 form; the 8435 Tab walk stays unchanged because `h2-fuel` and `qt-fuel` are display-only (`command: null`). Check the 8436 offline test and the operator tests for any literal slot index or count that the layout change breaks; all operator/placeholder lookups already derive from `SHARED_LAYOUT` (`layoutSlotIndex`) and must stay derived.

### `story-7-acceptance.spec.ts`

- No code change is expected: `PLACEHOLDER_SLOT_INDEXES` (now `[14]`), the Tab stops and captions (derived from the registry's interactive plugins, `command !== null`) and the slot indexes (`layoutSlotIndex`) all follow `SHARED_LAYOUT`. Run the spec; adjust only a message that names the old composition (for example the Tab-order message "GEAR, DECOUPLE and the nine operator mode tiles" may mention the fuel tiles are skipped) and only where the layout change makes it necessary - no expectation may be weakened.

## Constraints

- No production code, CSS, server, config, README or new spec-file change; the fuel plugins and picker entries are Task 54.
- The fuel types are display-only (`command: null`): the story-7 keyboard walk must still skip them without importing a list of interactive types.
- No comments; no fixed sleeps.

## Verification

- `npm run typecheck`, `npx playwright test --list` (config loads), `npm run test:functional` green with no skipped test; the suite count grows by the two story-8 edits only.
- Probes: 8435 first `/state` snapshot slots = the 14 ids in registry order + one `null`; 8436 offline first snapshot carries the same slots; `build/playwright-layouts/` still holds no file for 8429-8436 after the run.
- On 8435 after the change: slot 13 (`h2-fuel`) shows a `H2 FUEL` reading or `—`, slot 14 (`qt-fuel`) a `QT FUEL` reading or `—`; the picker lists 15 options ending `H2 Fuel`, `QT Fuel`, `Empty`.
- Mutation checks: removing one fuel type from `SHARED_LAYOUT` fails the story-8 snapshot/label assertions at both viewports; re-adding the `test.skip` shows one skipped test; giving `qt-fuel` a non-null command in the registry fails the story-7 Tab-order test (the walk would expect it).
