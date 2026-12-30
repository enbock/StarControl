# Task 11 - QUANTUM NAV. / Quantum Nav. label rename

## Dependencies

Task 08 (v5 measurements) and Task 09 (glass finish) done; can run after Task 10 or in parallel with it (disjoint files: Task 10 owns `ButtonPlugin.ts`, the plugin classes' `offlineArt`, `DeckSlotView.ts`, `deck.css` and `support/deckViewPage.ts`; this task owns the catalog constants and the spec literals below). User change request 2026-12-30 #2: operator mode `quantum-navigation` shows `QUANTUM NAV.` on the tile and `Quantum Nav.` in the picker (was `QUANTUM NAVIGATION` / `Quantum Navigation`); the mode id, the button type / command word `operator-mode-quantum-navigation`, the game action mapping and the icon `quantum_travel.svg` stay unchanged. Story document already updated: `MobileDeck/Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.story.md` AC 1. Design: `MobileDeck/Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.architecture.md` (catalog table + rename note) and the DeckLook measurement docs (`GridAndTileDimensions.architecture.md`, `TileDesignAndTypography.architecture.md`).

## Size

S

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 in the working tree (started on `c209985`, the design-commit `a07ecd7` landed during the work; with DeckLook Task 10 in parallel in the same tree, its files untouched), not committed. No design change and no escalation needed; the plan follows the Task instructions and the change-request-#2 design in `OperatorModesAndEditMode.architecture.md` (catalog row, accessible names, edit label, measured widths, the accepted two-line picker wrap).

### Files

- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` - the `quantum-navigation` source row is `['quantum-navigation', 'QUANTUM NAV.', 'Quantum Nav.', 'quantum_travel.svg']`; the derived type (`operator-mode-<mode>`), the mode order, the other eight rows and the icon unchanged; no comment.
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts` - expected entry for `quantum-navigation`: `caption: 'QUANTUM NAV.'`, `title: 'Quantum Nav.'` (mode, type, icon unchanged).
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.test.ts` - `operatorModeAccessibleName('QUANTUM NAV.', inactive)` -> `'QUANTUM NAV. INACTIVE'`, length assertion `'QUANTUM NAV.'.length + 1 + inactive.word.length`; the test title unchanged.
- `test/functional/story-8-acceptance.spec.ts` - `QUANTUM_NAVIGATION_TITLE` -> `QUANTUM_NAV_TITLE = 'Quantum Nav.'` (both uses: the title constant and the `report.options.find` lookup); `PRODUCTION_OPTIONS` row `{ type: 'operator-mode-quantum-navigation', title: 'Quantum Nav.', icon: 'quantum_travel.svg' }`; `SHARED_EDIT_LABELS` `'Assign slot 10: Quantum Nav.'`; messages `The Quantum Nav. option is missing from the picker.`, `the Quantum Nav. label is inside its button`, `the Quantum Nav. label is inside the viewport`.
- `test/functional/picker-harness.spec.ts` - `QUANTUM_NAVIGATION_TITLE` -> `QUANTUM_NAV_TITLE = 'Quantum Nav.'`; messages `the Quantum Nav. option is present`, `The Quantum Nav. option is missing.`, `the Quantum Nav. label is inside its button`, `the Quantum Nav. label is inside the viewport`.
- `test/functional/deck-look-variants.spec.ts` - `expectContentFits(navigationFit, 'operator QUANTUM NAV.')` (the caption itself is read from `operatorModeEntryFor('quantum-navigation')`/DOM).
- Unchanged on purpose: `operatorModeDisplay.ts`, `OperatorModePlugin.ts`, `createDeckButtonRegistry`/plugins, `DeckCommands.ts`/`DeckCommands.test.ts`, `deck.css`, `quantum_travel.svg`, the probe strings `PROBE_TEXT` (`deck-look-fonts.spec.ts`) and `FONT_PROBE_TEXT` (`support/deckViewPage.ts`), `README.md` (no old label there), the historical Task documents and Gemini-review phrases.

### Verification

- `npm run typecheck` (Core import gate + 5 tsconfigs) exit 0.
- `npm test` 448/448 (unchanged count; `operatorModeCatalog.test.ts` and `operatorModeDisplay.test.ts` green).
- `npm run build` + `npm run build:harness` green: `dist/site/deck.js` 30551 B (was 30563 B, -12 for the shorter strings), `dist/site/deck.css` 20344 B unchanged, `build/harness/deck-view-harness.js` 32837 B (was 32849 B), `build/harness/live-state-harness.js` 8805 B unchanged.
- `npm run test:functional` 467 passed / 0 skipped (2.3 min, ten servers 8429-8438) on the clean tree with only this task's six files changed. Final gate on the combined tree after the parallel Task 10 wrote its files: `npm run typecheck` exit 0; `npm test` 451/451 (448 + Task 10's 3 new tests); `npm run build` + `npm run build:harness` green (`dist/site/deck.js` 31443 B, `deck.css` 21368 B, `build/harness/deck-view-harness.js` 33761 B, `live-state-harness.js` 8805 B - all carry Task 10's changes); `npm run test:functional` 485 passed / 0 skipped (467 + Task 10's 18 tests; 2.3 min). One earlier combined-tree attempt hit the parallel `npm test` wiping `build/` (webServer `MODULE_NOT_FOUND`) and was retried after the sibling's run finished.
- Sweep: `QUANTUM NAVIGATION|Quantum Navigation` in `src/` and `test/functional/` now matches only the two font-probe strings (`PROBE_TEXT` in `deck-look-fonts.spec.ts`, `FONT_PROBE_TEXT` in `support/deckViewPage.ts`); no source or spec literal keeps the old caption, title, accessible name or edit label; no `QUANTUM NAVIGATION` in `README.md`. `operator-mode-harness.spec.ts`, `deck-look-tile.spec.ts`, `deck-look-layout.spec.ts`, `deck-look-acceptance.spec.ts`, `edit-mode-harness.spec.ts`, `story-8-assignment.spec.ts` carry no label literal (they derive caption/title from `OPERATOR_MODE_ENTRIES`/`createDeckButtonRegistry()`).

### Probe evidence (harness probe spec, Chromium 161 / Playwright 1.66.1, removed after the probe)

- Tile caption on the harness (slot 6 assigned `operator-mode-quantum-navigation`): text `QUANTUM NAV.`; measured with the computed caption style (Saira Condensed 700, tracking 0.08em): 57.4375 px at 8.8 px (1080 x 490; caption box 98.84375 x 9.671875, content box 98.84375 x 89.171875, slack 41.41 px) and 95.8125 px at 14.688 px (2700 x 1224; caption box 252.703125 x 16.15625, content box 252.703125 x 236.546875, slack 156.89 px) - matches the design's 57.44 / 95.81 px.
- Picker label `Quantum Nav.` at 16 px Bold (no tracking): 80.484375 px single-line width (was 116.56 px). At 1080 x 490 the icon option is 115.609375 x 49.5625 px and the label renders on two lines (label rects 52.0625 x 16 at y 252.8125 and 25.578125 x 16 at y 272, i.e. `Quantum` / `Nav.`) in the 78.8 px text column; the row height is the unchanged 49.56 px two-line height (`Quantum Travel`, 89.9375 px, sits on one line in its 115.59375 x 44 px icon-free option). At 2700 x 1224 the label fits on one line (80.484375 x 16 inside the 204.171875 x 49.578125 px option). No picker CSS change: the two-line wrap is accepted by the user (2026-12-30) and was not touched.
- Real shared deck 8435 (both viewports, separate page without the harness routes, probed on the combined Task 10 + Task 11 tree): slot 10 (index 9) is `data-button-type="operator-mode-quantum-navigation"` with caption `QUANTUM NAV.` and `aria-label` `QUANTUM NAV. INACTIVE`; across the 7.5 s demo sample the label takes both `QUANTUM NAV. INACTIVE` and `QUANTUM NAV. ACTIVE`; the nine operator tile captions include `QUANTUM NAV.`. The probe spec and its scratch files were removed.
- `operator-mode-harness.spec.ts` passes with the catalog-derived captions: the accessible name of the `quantum-navigation` tile is `QUANTUM NAV. ACTIVE` / `QUANTUM NAV. INACTIVE`; `story-8-acceptance.spec.ts` pins `Assign slot 10: Quantum Nav.` (shared edit labels) and the `Quantum Nav.` option in the shared picker; `picker-harness.spec.ts` pins the `Quantum Nav.` option in the 22-option harness picker; `deck-look-variants.spec.ts` pins the `QUANTUM NAV.` caption fit at both viewports.

### Mutation checks (catalog row, temp compile of the four unit test files into a scratch outDir, reverted)

1. Catalog caption `QUANTUM NAV.` -> `QUANTUM NAVIGATION` alone: `operatorModeCatalog.test.ts` 1 failed ("every operator mode entry carries its type id, caption, title and icon"), 26 passed. `operatorModeDisplay.test.ts` does not import the catalog (it pins `'QUANTUM NAV.'` itself), so it stays green on a catalog-only mutation; the old caption would fail the functional tile caption/accessible-name checks through the catalog-derived harness/real-page assertions.
2. Catalog title `Quantum Nav.` -> `Quantum Navigation` alone: `operatorModeCatalog.test.ts` 1 failed; functionally the `picker-harness.spec.ts` `Quantum Nav.` lookup and the `story-8-acceptance.spec.ts` `PRODUCTION_OPTIONS`/`SHARED_EDIT_LABELS` pins would fail (catalog row restored and re-run green).
3. Row mode `quantum-navigation` -> `salvage` (changing the derived `type`/command): 14 failed across `operatorModeCatalog.test.ts`, `createDeckButtonRegistry.test.ts` and `DeckCommands.test.ts` (duplicate mode/type, missing `operator-mode-quantum-navigation` command), 13 passed - the id/command mapping is pinned and was not touched.

### Deviations

- `operatorModeDisplay.test.ts` pins its own `'QUANTUM NAV.'` / `'QUANTUM NAV. INACTIVE'` literals and does not import the catalog, so the Task's "catalog-only restore fails `operatorModeDisplay.test.ts`" does not hold literally: a catalog-only caption restore is caught by `operatorModeCatalog.test.ts` and by the catalog-derived functional caption/accessible-name checks, while reverting the `operatorModeDisplay.test.ts` literals fails that unit test.
- Parallel Task 10 collisions (port 8429/8435 in use, `build/harness/deck-view-harness.js` and server `MODULE_NOT_FOUND`, one crashed probe run whose orphaned `ServerMain` held 8429) interrupted two probe attempts and one functional attempt; each was rebuilt/retried once and the probe and the final gate were rerun in a free window. A leftover orphaned `node build/CompositionRoot/ServerMain.js` (PID from the crashed probe) was stopped before the successful probe run.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: working tree on `c8282b7` (now `3a1a10a`; the Task 11 code and specs are unchanged since 17:12-17:18 and were verified before that docs commit, which only touched docs/MEMORY): `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts`, `operatorModeCatalog.test.ts`, `operatorModeDisplay.test.ts`, label parts of `test/functional/story-8-acceptance.spec.ts`, `test/functional/picker-harness.spec.ts`, `test/functional/deck-look-variants.spec.ts`, this Task doc, `docs/StarControl/DeckLook/DeckLook.feature.md` Task 11 checkbox, `.agent/MEMORY.md` (its Task 11 lines were swept into `3a1a10a`). Checked against the Task document, `OperatorModesAndEditMode.architecture.md` (change request #2), `GridAndTileDimensions.architecture.md`, `TileDesignAndTypography.architecture.md`, `DeckLook.feature.md` and the Story AC.
- Verification:
  - `npm run typecheck` (Core import gate + 5 tsconfigs) exit 0.
  - `npm test` 451/451 passed, 0 failed, 0 skipped (`operatorModeCatalog.test.ts`, `operatorModeDisplay.test.ts` green).
  - `npm run build` exit 0: `dist/site/deck.js` 31443 B (`QUANTUM NAV.` / `Quantum Nav.` present, no old strings), `dist/site/deck.css` 21368 B (untouched by this task).
  - `npm run build:harness` exit 0: `build/harness/deck-view-harness.js` 33761 B, `build/harness/live-state-harness.js` 8805 B.
  - `npm run test:functional` 485 passed, 0 failed, 0 skipped (2.3 min). Two earlier attempts collided with concurrent builds/test runs in the same tree (first `npm test` wiping `build/` -> `ENOENT build/harness/deck-view-harness.js`, then an external `npm run build:server` + `npm test` midway -> `ERR_CONNECTION_REFUSED`); rebuilt and rerun alone on the Task-11-only tree, green.
  - Independent DOM probe on the built server (`node build/CompositionRoot/ServerMain.js`, seed slot 1 = `operator-mode-quantum-navigation`, Chromium, temp script outside the repo, removed): caption `QUANTUM NAV.` with text width 57.4375 px at 8.8 px (1080 x 490, content box 98.84375 px) and 95.8125 px at 14.688 px (2700 x 1224, content box 252.703125 px), tracking 0.08em; `aria-label` takes `QUANTUM NAV. INACTIVE` and `QUANTUM NAV. ACTIVE`; `data-button-type="operator-mode-quantum-navigation"`; picker option text `Quantum Nav.`, single-line width 80.484375 px at 2700 x 1224 and two lines at 1080 x 490 (`Quantum` 52.0625 px / `Nav.` 25.578125 px in a 115.609375 x 49.5625 px option, no picker CSS change); edit button label `Assign slot 1: Quantum Nav.` (format `Assign slot ${slotIndex + 1}: ${title}`, slot 10 = `Assign slot 10: Quantum Nav.` pinned in `story-8-acceptance.spec.ts`).
  - Sweep `QUANTUM NAVIGATION|Quantum Navigation` in `src/`, `test/functional/`, `README.md`, `scripts/`: only the two font-probe strings (`PROBE_TEXT` in `deck-look-fonts.spec.ts`, `FONT_PROBE_TEXT` in `support/deckViewPage.ts`). README has no label mention. Living architecture docs mention the old strings only as change history with the new values alongside.
  - Residue: `build/playwright-layouts` absent before and after my runs; root `starcontrol-layout.json` (339 B, last written 17:12:16, gitignored) is the pre-existing manual-session file recorded in `.agent/MEMORY.md`, not written by the test suite (Playwright uses `build/playwright-layouts/<port>.json`); `git status` shows only the eight Task 11 files; `git diff --check` clean; no `test.only`/`test.skip`/`fixme`, no comments in the changed source/test files.

### Architecture
- Compliant. The rename is confined to the single source of truth in `Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` (View layer) and the test literals; no Core/Infrastructure/Application boundary is touched, no dependency added, no interface changed. `operatorModeDisplay.ts` and `OperatorModePlugin.ts` still derive the accessible name and render caption/title/icon from the catalog entry (`operatorModeAccessibleName(caption, display)`), the derived `type: operator-mode-${mode}` and the `DeckCommands` mapping are unchanged (verified by `operatorModeCatalog.test.ts`, `createDeckButtonRegistry.test.ts`, `DeckCommands.test.ts` and the DOM probe), no `Task` class or file placement changed, default exports kept, no comments added, tests stay beside the code they test and remain F.I.R.S.T.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Docs / commit hygiene | `docs/StarControl/DeckLook/DeckLook.feature.md` | The uncommitted diff contains two checkbox flips: Task 11 (this task) and Task 10 (`- [ ] Task 10` -> `- [x] Task 10`), the latter left over from the parallel Task 10 because commit `5a4bfd7` did not include the Feature doc. The state is factually correct (Task 10 is committed). | Commit as-is (or split the Task 10 line into a docs fix) - no change needed in this task. |
| 2 | Nit | Docs / memory | `.agent/MEMORY.md` Task 11 line (now in `3a1a10a`) | The Task 11 entry says implemented "in the working tree on `a07ecd7` (with Task 10), uncommitted"; after `5a4bfd7`/`c8282b7`/`3a1a10a` the base is `3a1a10a` and Task 10 is committed. The MEMORY.md changes were swept into the change-request-#4 docs commit `3a1a10a`. | Refresh the base/commit note when the Task 11 commit lands; no code impact. |
| 3 | Nit | Tests | `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.test.ts` | Pins its own `'QUANTUM NAV.'` literal instead of importing the catalog (the Task's mutation-check sentence expected the display test to fail on a catalog-only restore); the deviation is recorded in the Implementation Notes and is sound because the test pins the pure join function's contract, while `operatorModeCatalog.test.ts` and the catalog-derived functional specs pin the label. | None required; keep the documented deviation. |

### Risks
- Low: the picker label `Quantum Nav.` stays two lines at 1080 x 490 by ~1.7 px in the 78.8 px text column (accepted by the user 2026-12-30; flagged as its own picker-typography follow-up if single-line labels ever become a goal). A wider fallback font on a real device would wrap the same two lines, not overflow; the option row height is the unchanged two-line 49.56 px.
- Low: the tile caption is now the shorter `QUANTUM NAV.` (57.44 px of the 98.85 px content box), so the fit margin grew from 13.90 px to 41.41 px; no regression risk.
- Low: on the committed tree, a future unrelated run of `npm test`/`npm run build:server` wipes `build/` (and with it `build/harness`), so a concurrent `npx playwright test` fails with `ENOENT`/connection errors - process hygiene only, not a code risk.

### Recommended actions
- Commit the eight Task 11 files (optionally handling the Task 10 checkbox line noted in Nit 1); no code or test changes are needed.

### Open questions
- None blocking the verdict. (The earlier `npm run test:functional` failures on the shared tree were reproduced twice and traced to concurrent external `npm test`/build runs wiping `build/`; the isolated run on the Task-11-only tree is green.)
