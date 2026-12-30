# Task 55 — Shared layout with the fuel tiles and the Story 9 picker un-skip

## Dependencies

Task 54

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `2f4f6b1` (Task 54), not committed. No production code, CSS, server, config, README, new spec file or new dependency; no comment.

### Files

- `test/functional/support/deckServers.ts`: imports `FUEL_BUTTON_TYPES` from `Application/Deck/View/Buttons/Fuel/fuelCatalog.js` (before the `operatorModeCatalog` import) and appends `...FUEL_BUTTON_TYPES` to `SHARED_LAYOUT` after `...OPERATOR_MODE_BUTTON_TYPES`: 14 assigned (`quantum-travel`, `gear-toggle`, `decouple-toggle`, the nine operator modes, `h2-fuel`, `qt-fuel`) + 1 empty (slot 15). No server, port, layout file or README change; `layoutSlotIndex` still pure.
- `test/functional/story-8-acceptance.spec.ts`: `SHARED_EDIT_LABELS` slots 13/14 -> `Assign slot 13: H2 Fuel` / `Assign slot 14: QT Fuel`, slot 15 stays `Assign slot 15: empty`; the transitional `TWELVE_PRODUCTION_TYPES` constant deleted; the 8435 edit-mode test expects `[...PRODUCTION_OPTIONS.map((option) => option.type), null]` with the message `the shared layout assigns the fourteen production buttons in registry order`; the file-level Story 9 `test.skip` removed (the 8435 picker list test with `SHARED_PICKER_OPTIONS` = 15 entries covers it). `PRODUCTION_OPTIONS` (14), `HARNESS_OPTION_COUNT` 22 and `SHARED_OPTION_COUNT` 15 were already Task 54's.
- `test/functional/story-7-acceptance.spec.ts`: one message only - the Tab-order expectation message now reads `the shared layout assigns GEAR, DECOUPLE and the nine operator mode tiles; the display-only QDRIVE, H2 FUEL and QT FUEL tiles are skipped`. No expectation, derivation or literal changed: `PLACEHOLDER_SLOT_INDEXES` (now `[14]`), `expectedTabStops()` (registry `command !== null`) and `SHARED_TAB_CAPTIONS` (11 interactive captions) follow `SHARED_LAYOUT` and the registry unchanged.

### Scan for hardcoded 12/3 literals

No remaining hardcoded 12-assigned / 3-empty slot count, `toHaveLength(12)` or "twelve" in `test/functional`; `Story 7/8` shared-deck tests derive slots, placeholders and Tab stops from `SHARED_LAYOUT` / `layoutSlotIndex` / the registry. The 8436 offline test and the operator/picker tests use `layoutSlotIndex` and the registry lists.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npx playwright test --list` -> 295 tests in 24 files (296 before minus the removed `test.skip`).
- `npm test` -> exit 0; 438/438.
- `npm run build` / `npm run build:harness` -> exit 0; `dist/site/deck.js` 30453 B, `dist/site/deck.css` 14828 B, `build/harness/deck-view-harness.js` 32849 B (byte sizes unchanged: test-only task).
- `npm run test:functional` -> exit 0; 295 passed, 0 skipped (1.3 min), re-run green after the mutation checks were reverted.
- `build/playwright-layouts/` does not exist after the run (no file written for 8429-8436).
- Temporary probe spec (removed after the run, 3 tests passed):
  - 8435 first `/state` snapshot slots: `["quantum-travel","gear-toggle","decouple-toggle","operator-mode-flight","operator-mode-combat","operator-mode-turret","operator-mode-missile","operator-mode-scanning","operator-mode-mining","operator-mode-quantum-navigation","operator-mode-refuel","operator-mode-salvage","h2-fuel","qt-fuel",null]` (14 ids in registry order + one `null`).
  - 8436 offline first `/state` snapshot: same slots, `connection: "offline"`.
  - 8435 page: slot index 12 (slot 13) caption `H2 FUEL` with a demo reading (`86%`, face text `H2 FUEL 86%EF`) or `—`; slot index 13 (slot 14) caption `QT FUEL` (`74%`); edit mode picker on slot 0 lists 15 options ending `H2 Fuel`, `QT Fuel`, `Empty`.
- Mutation checks (each applied alone, reverted):
  1. `SHARED_LAYOUT` with only one fuel type (`...FUEL_BUTTON_TYPES.slice(0, 1)`) -> 2 failed / 28 passed in `story-8-acceptance.spec.ts`, both viewports fail `the shared layout assigns the fourteen production buttons in registry order` (and the `SHARED_EDIT_LABELS` pin behind it pins the same composition).
  2. Story 9 `test.skip` re-appended -> `--grep "H2 Fuel and QT Fuel appear"` reports `1 skipped`.
  3. `FuelPlugin.command` non-null for `quantum` (`gear-toggle`) -> `story-7-acceptance.spec.ts --grep "Keyboard order"` fails at both viewports (the derived Tab walk expects the now-interactive `QT FUEL` tile).

### Notes

- The task document's `SHARED_EDIT_LABELS` and message wording were followed verbatim; the only addition is the optional Tab-order message clarification on `story-7-acceptance.spec.ts` (the task allows adjusting a message that names the old composition).
- No deviation from the design; nothing escalated.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `2f4f6b1` (Task 54): `test/functional/support/deckServers.ts` (+2), `test/functional/story-8-acceptance.spec.ts` (+7/-14), `test/functional/story-7-acceptance.spec.ts` (1 line, message only), plus the documentation changes `.agent/MEMORY.md`, `Feature-MobileDeck.md` (Task 55 checkbox only) and this Task document (`## Progress` and `## Implementation Notes`). Diff stat on `test/`: 3 files, 7 insertions, 16 deletions. No production, CSS, config, server, README or new spec file touched.
- Verification (run 2026-12-30, Node v24.15.0, Playwright 1.66.1):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 438/438 passed, 0 failed, 0 skipped.
  - `npx playwright test --list` -> 295 tests in 24 files.
  - `npm run build` -> exit 0; `dist/site/deck.js` 30453 B, `dist/site/deck.css` 14828 B. `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B. Bundles byte-identical to Task 54 (test-only change confirmed).
  - `npm run test:functional` -> 295 passed, 0 skipped (1.3 min), including the 8435 edit-mode/picker test at both viewports (slot 13/14 labels, 15 options ending `H2 Fuel`, `QT Fuel`, `Empty`, slots equal `SHARED_LAYOUT` = `[...PRODUCTION_OPTIONS.map(type), null]`) and the 8436 offline test (`slots` = `SHARED_LAYOUT`, `connection: offline`).
  - `rg "test\.skip|fixme|describe\.skip|\.only\(" test/functional` -> no matches; `rg "twelve|TWELVE|toHaveLength\(1?12\)|\b12\b"` -> only `contrast.ts` `SRGB_LINEAR_DIVISOR = 12.92` and the label `Assign slot 12: Salvage`.
  - `build/playwright-layouts/` absent after the run (checked after `test:functional`).
  - Gemini: no consultation needed (no open architecture question or unclear severity; the change is the released Story 9 design executed verbatim). Session URL untouched in `.agent/MEMORY.md`.

### Architecture
Compliant. The change is limited to functional test support and specs: `support/deckServers.ts` imports the two `Application/Deck/View/Buttons` catalogs (`fuelCatalog.js`, `operatorModeCatalog.js`) and the Core `DeckLayout` only, so it stays free of `@playwright/test` and `playwright.config.ts` keeps loading it; `layoutSlotIndex` stays a pure function. No production layer, UseCase/Service contract, Core interface or Task-class ownership is affected; no comment, no fixed sleep, no magic number added (the message and label strings follow the existing literal-pin style, and the counts 14/15/22 are already named constants). `SHARED_LAYOUT` derives the two new slots from `FUEL_BUTTON_TYPES` rather than repeating type ids, and `story-7-acceptance.spec.ts` keeps every expectation derived (`PLACEHOLDER_SLOT_INDEXES` = `[14]`, `expectedTabStops()`/`SHARED_TAB_CAPTIONS` from the registry's `command !== null` plugins, 11 interactive captions, so the display-only QDRIVE/H2/QT tiles are skipped without a type list). The Story 9 design (14 assigned + 1 empty, fuel types last, `TWELVE_PRODUCTION_TYPES` deleted, Story 9 `test.skip` removed, `SHARED_EDIT_LABELS` slots 13/14) is implemented exactly.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation consistency | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` L956, L1023, L1042, L1051 | The Story 8 design/AC text still states the pre-Story-9 delivery state in the present tense ("exactly the 12 production entries plus `Empty` ... a `test.skip` names Story 9 for H2 Fuel and QT Fuel", `SHARED_LAYOUT` "12 assigned, 3 empty", caveat "a `test.skip` names it"). The suite now has no skip and 14+1 / 15 options. The Story 9 design section and Task Breakdown are current, and the Developer is not permitted to edit the Feature document. | Project Owner: annotate the Story 8 AC table row and the Story 8 caveat as superseded by Story 9 (Task 55) so the overview matches the suite. |
| 2 | Nit | Working-tree hygiene | `starcontrol-layout.json` (repo root, gitignored) | A 273-byte layout file exists in the repo root (created 09:39:12 today, before this review; contains 15 assigned slots including `h2-fuel`/`qt-fuel`). It is ignored by git (`.gitignore:6`) and not part of the diff; its timestamp did not change during my `npm run test:functional` run and `build/playwright-layouts/` stayed absent, so the suite does not write it. It looks like a leftover of a manual/probe session during implementation and would be loaded by a local `npm start` from the repo root. | Delete it if it is not a deliberate local session state, so the default layout stays empty for Task 56's manual checks. |
| 3 | Nit | Test coverage tracking | `test/functional` (8435/8436 fuel tiles) | After this task the two fuel tiles on 8435/8436 are present and the picker lists them, but no permanent test yet asserts the rendered `H2 FUEL`/`QT FUEL` tiles on the real page; that is verified only by the Developer's temporary probe (removed). This matches the plan (Task 56 owns `story-9-acceptance.spec.ts`). | Task 56: pin the 8435 fuel tiles (readings/`—`, levels over the demo cycle) and the 8436 `H2 FUEL OFFLINE`/`QT FUEL OFFLINE` banners as planned. |
| 4 | Nit | Verification notes | Task document `## Verification` vs `## Implementation Notes` | The task asked for a `qt-fuel` non-null-command mutation; the Developer mutated `quantum` (`gear-toggle`) instead. Because both fuel entries share one `FuelPlugin` class, that mutation makes both fuel types interactive (a superset of the requested check) and the observed story-7 failure at both viewports is consistent with the code: an interactive `qt-fuel` would enter `INTERACTIVE_CAPTION_BY_TYPE`, so `expectedTabStops()` would expect slot 13 where no `deck-button > button` exists. | None required; recorded for traceability. |

### Risks
- Low: the Story 7/8 layout pins (`SHARED_EDIT_LABELS`, the `SHARED_LAYOUT` equality and the picker list) are literal lists; a later layout change (Task 56 or a new story) fails at both viewports and must update them together - intended pinning, already documented in the design.
- Low: the root `starcontrol-layout.json` (finding 2) could make a local dev run serve an assigned layout; gitignored, no effect on the commit or the suite.

### Recommended actions
- No code change needed before commit. Commit the three test files with the Task 55 documentation and the Feature/Memory updates.
- Project Owner: reconcile the Story 8 Feature-doc sentences with the delivered Story 9 state (finding 1); optionally remove the root `starcontrol-layout.json` (finding 2).
- Developer (Task 56): pin the real-page fuel tiles on 8435/8436 as planned (finding 3).

### Open questions
- None that block the verdict.
