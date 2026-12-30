# Task 11 - QUANTUM NAV. / Quantum Nav. label rename

## Dependencies

Task 08 (v5 measurements) and Task 09 (glass finish) done; can run after Task 10 or in parallel with it (disjoint files: Task 10 owns `ButtonPlugin.ts`, the plugin classes' `offlineArt`, `DeckSlotView.ts`, `deck.css` and `support/deckViewPage.ts`; this task owns the catalog constants and the spec literals below). User change request 2026-12-30 #2: operator mode `quantum-navigation` shows `QUANTUM NAV.` on the tile and `Quantum Nav.` in the picker (was `QUANTUM NAVIGATION` / `Quantum Navigation`); the mode id, the button type / command word `operator-mode-quantum-navigation`, the game action mapping and the icon `quantum_travel.svg` stay unchanged. Story document already updated: `MobileDeck/Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.story.md` AC 1. Design: `MobileDeck/Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.architecture.md` (catalog table + rename note) and the DeckLook measurement docs (`GridAndTileDimensions.architecture.md`, `TileDesignAndTypography.architecture.md`).

## Size

S

## Progress

- [ ] Not started

## Goal

Rename the `quantum-navigation` caption and title at their single source (`operatorModeCatalog.ts`) and update every unit and functional literal that pins the old strings, so the tile caption reads `QUANTUM NAV.`, the picker option reads `Quantum Nav.`, the accessible name reads `QUANTUM NAV. ACTIVE` / `QUANTUM NAV. INACTIVE` and the edit-button label reads `Assign slot 10: Quantum Nav.`, with the mode id, command word, icon and CSS untouched.

## Files to create / change

- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` (row `quantum-navigation`: `'QUANTUM NAV.'`, `'Quantum Nav.'`)
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts` (expected entry)
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.test.ts` (accessible-name literals)
- `test/functional/story-8-acceptance.spec.ts` (title constant, `PRODUCTION_OPTIONS` row, `SHARED_EDIT_LABELS` entry, messages)
- `test/functional/picker-harness.spec.ts` (title constant and messages)
- `test/functional/deck-look-variants.spec.ts` (fit label text)

No other production file changes. Unchanged on purpose: `operatorModeDisplay.ts` (the accessible name derives from `caption`), `OperatorModePlugin.ts` (copies `entry.caption`/`entry.title`/`entry.icon`), `DeckCommands.ts` / `DeckCommands.test.ts` (command mapping), `deck.css` (the mask rule is keyed on `data-button-type="operator-mode-quantum-navigation"`), `Icon` file `quantum_travel.svg` and its CSS rules, the font probe texts (`PROBE_TEXT` in `deck-look-fonts.spec.ts`, `FONT_PROBE_TEXT` in `support/deckViewPage.ts`) - they are probe strings, not the label.

## Implementation instructions

### `operatorModeCatalog.ts`

Line with the `quantum-navigation` row becomes:

```ts
['quantum-navigation', 'QUANTUM NAV.', 'Quantum Nav.', 'quantum_travel.svg'],
```

Everything else in the catalog (mode order, `type: \`operator-mode-${mode}\``, icons) stays.

### Unit tests

- `operatorModeCatalog.test.ts`: the expected entry for `quantum-navigation` becomes `caption: 'QUANTUM NAV.'`, `title: 'Quantum Nav.'` (type, icon and mode id unchanged).
- `operatorModeDisplay.test.ts`: the caption/name literals become `'QUANTUM NAV.'` and `'QUANTUM NAV. INACTIVE'`; the length assertion follows the new caption (`longName.length === 'QUANTUM NAV.'.length + 1 + inactive.word.length`); the test title "joins the caption and the word with a single space" stays.

### Functional specs

- `story-8-acceptance.spec.ts`: rename the constant `QUANTUM_NAVIGATION_TITLE` to `QUANTUM_NAV_TITLE = 'Quantum Nav.'` (or keep the name with the new value - pick one and use it consistently); the `PRODUCTION_OPTIONS` row for `operator-mode-quantum-navigation` gets `title: 'Quantum Nav.'` (icon `'quantum_travel.svg'` unchanged); `SHARED_EDIT_LABELS` entry becomes `'Assign slot 10: Quantum Nav.'`; the error/expectation messages that read `the Quantum Navigation option is missing from the picker.`, `the Quantum Navigation label is inside its button`, `the Quantum Navigation label is inside the viewport` become `Quantum Nav.`.
- `picker-harness.spec.ts`: the option-title constant becomes `'Quantum Nav.'` and the messages `the Quantum Nav. option is present`, `The Quantum Nav. option is missing.`, `the Quantum Nav. label is inside its button`, `the Quantum Nav. label is inside the viewport`.
- `deck-look-variants.spec.ts`: the `expectContentFits` label `'operator QUANTUM NAVIGATION'` becomes `'operator QUANTUM NAV.'` (the caption itself is read from the catalog/DOM, no other literal there).
- All other specs derive the caption/title from `OPERATOR_MODE_ENTRIES` / `createDeckButtonRegistry()` (`story-7`, `deck-look-acceptance`, `operator-mode-harness`, `deck-look-tile`, `story-8-assignment`): no literal edit, they follow the catalog; check the run.

### Expected measurements (record in the Implementation Notes; probe with the real Saira Condensed Bold at the caption size `clamp(0.55rem, 1.2vmin, 1rem)` with 0.08em tracking and at the 16 px picker label)

- Tile caption `QUANTUM NAV.`: 57.44 px at 8.8 px (1080 x 490) and 95.81 px at 14.688 px (2700 x 1224); slack in the v5 content box (98.85 / 252.70 px) 41.41 px / 156.89 px. Before: `QUANTUM NAVIGATION` 84.95 px / 141.72 px (slack 13.90 / 111.00 px).
- Picker label `Quantum Nav.` at 16 px Bold: 80.48 px (was `Quantum Navigation` 116.56 px). The text column of an icon option at 1080 x 490 is 78.8 px (option 115.6 px − padding 2 x 5.6 − icon 20 − gap 5.6), so the label still wraps onto two lines ("Quantum" / "Nav.") by ~1.7 px; the option stays 49.56 px tall and the row height is unchanged, as before. `Quantum Travel` (89.94 px, no icon -> 104.4 px text column) is now the longest picker label and fits one line on an icon-free option. No picker CSS change in this task: the wrap is accepted by the user (2026-12-30, two lines in the picker look fine) and was recorded as a finding (Gemini agreed: changing `picker-icon`/gap shifts every option in the picker without being requested while the 49.56 px row height stays unchanged; even `picker-icon` 1.125rem + gap 0.25rem opens only ~82.4 px, about 1.9 px of slack over 80.48 px, thin against wider fallback fonts; if single-line picker labels become a goal, handle it as its own picker-typography task and check whether the wrap affects the 22-option 8-column harness picker as well as the 15-option shared picker - it does in the 8-column layout at 1080 x 490).
- Accessible names: `QUANTUM NAV. ACTIVE` / `QUANTUM NAV. INACTIVE`; edit button label `Assign slot 10: Quantum Nav.`; picker option text `Quantum Nav.`; the mode id `quantum-navigation`, the command word `operator-mode-quantum-navigation`, the command mapping `v_set_quantum_mode` and the mask file `quantum_travel.svg` are unchanged.

## Constraints

- Catalog constants and test literals only: no change to the mode id, button type, command word, command catalog, icon files or CSS; no new dependency; no comment in the source or tests.
- Do not touch the historical Task documents or the historical Gemini-review phrases that name the old label; the living architecture docs are already updated (`OperatorModesAndEditMode`, `GridAndTileDimensions`, `TileDesignAndTypography`).
- Do not rename the font-probe strings (`PROBE_TEXT` / `FONT_PROBE_TEXT`).
- Update this Task document's `## Progress` / `## Implementation Notes` and the Feature document Task Breakdown checkbox.

## Verification

- `npm run typecheck`; `npm test`; `npm run build`; `npm run build:harness`; `npm run test:functional` - all green, zero skipped (record the counts).
- Sweep: `grep -rnE "QUANTUM NAVIGATION|Quantum Navigation" test/functional src` - only the font-probe strings (if kept), the historical Task documents in `docs/` and `.agent/MEMORY.md` remain; no tile/picker/edit-label literal in the specs or in `operatorModeCatalog.ts` keeps the old strings. The sweep also confirms that `operator-mode-harness.spec.ts`, `deck-look-tile.spec.ts`, `deck-look-layout.spec.ts`, `deck-look-acceptance.spec.ts`, `edit-mode-harness.spec.ts` and `story-8-assignment.spec.ts` contain no old label (they derive it from the catalog/registry) and that `deck-look-offline-art.spec.ts` (Task 10) reads the caption from `OPERATOR_MODE_ENTRIES`.
- Probe / spec evidence in the Implementation Notes: catalog row; the measured caption widths 57.44 / 95.81 px and picker label 80.48 px; the picker wrap (two lines, row height unchanged); accessible name `QUANTUM NAV. INACTIVE` / `QUANTUM NAV. ACTIVE` in `operator-mode-harness.spec.ts`; `Assign slot 10: Quantum Nav.` in the shared edit labels; `Quantum Nav.` option in `picker-harness.spec.ts` and `story-8-acceptance.spec.ts`; the operator tile captions on the shared deck 8435 show `QUANTUM NAV.` (both viewports, harness and real page).
- Mutation check: restoring `QUANTUM NAVIGATION` in the catalog row alone fails `operatorModeCatalog.test.ts`, `operatorModeDisplay.test.ts` and the tile caption/accessible-name checks; restoring `Quantum Navigation` alone fails the picker option list and the `Assign slot 10` label; changing the `type` or `command` field of the row fails `createDeckButtonRegistry.test.ts` / `DeckCommands.test.ts` (proving the id and mapping were not touched).
