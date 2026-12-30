# Task 41 — Operator mode commands, icon assets and operator mode catalog

## Dependencies

Task 40

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Add the nine `operator-mode-*` command words (with their game action names and recorded evidence), bring the nine CIG operator-mode glyphs into the repository byte-identical with provenance, and define the pure operator mode catalog (mode, type id, caption, picker title, icon file) the plugin and the picker are built from.

## Files to create / change

- `src/Core/Actions/DeckCommands.ts` and `DeckCommands.test.ts`
- `src/Application/Deck/View/Icons/` (nine new SVGs) and `src/Application/Deck/View/Icons/LICENSE.md`
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` (new) and `operatorModeCatalog.test.ts` (new)

## Implementation instructions

### Commands (`Core/Actions/DeckCommands.ts`)

- Append the nine entries in `ActorOperatorMode` order (`flight`, `combat`, `turret`, `missile`, `scanning`, `mining`, `quantum-navigation`, `refuel`, `salvage`); the command word equals the operator mode button type id:

| command | game action name | evidence |
| --- | --- | --- |
| `operator-mode-flight` | `v_set_flight_mode` | StarDeck `actions.toml` (triggerable snapshot) and 5.0.205 localisation "Set Flight Operator Mode" |
| `operator-mode-combat` | `v_set_guns_mode` | snapshot + localisation "Set Guns Operator Mode" |
| `operator-mode-turret` | `v_enter_remote_turret_1` | snapshot only, **semantic stretch** (enters remote turret 1, not a set-mode action) |
| `operator-mode-missile` | `v_set_missile_mode` | localisation only ("Set Missile Operator Mode"), **unverified** |
| `operator-mode-scanning` | `v_set_scan_mode` | snapshot + localisation |
| `operator-mode-mining` | `v_set_mining_mode` | snapshot + localisation |
| `operator-mode-quantum-navigation` | `v_set_quantum_mode` | snapshot + localisation |
| `operator-mode-refuel` | `v_set_refuel_mode` | snapshot + localisation |
| `operator-mode-salvage` | `v_set_salvage_mode` | snapshot + localisation |

- `DeckCommands.test.ts`: update the pinned array test to the eleven entries (title names the Story 4 commands and the nine operator mode commands); the uniqueness/non-blank test and the catalog-resolution test keep working over all eleven.

### Icons (`View/Icons/`)

Copy byte-identical from `cig-oss/sc-stardeck-plugin` commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661` (raw URL `https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/<source>`); keep the upstream basenames, CRLF line ends, XML declaration and Illustrator comment, no reformatting:

| source path (under `tools/sc-icons/`) | destination in `View/Icons/` | bytes | git blob SHA |
| --- | --- | --- | --- |
| `5-modes/v_set_flight_mode__icon_common_mode_scm_fly.svg` | `icon_common_mode_scm_fly.svg` | 1340 | `abb7b2dbf21f1c19a7fc35b472114e1a3fa52af3` |
| `5-modes/v_set_guns_mode__icon_common_mode_scm_gun.svg` | `icon_common_mode_scm_gun.svg` | 1846 | `c0f17da6083255aa677fa4adf4c5232c93f2bd1b` |
| `4-seat/v_enter_remote_turret__icon_common_turret.svg` | `icon_common_turret.svg` | 703 | `fa1cf0ddbf667b7e797e7575af1802e925dad2db` |
| `5-modes/missiles_mode__missile_bomb.svg` | `missile_bomb.svg` | 790 | `dc88d65c34a8c2942c8b2bbe4a7560f79d4238e5` |
| `5-modes/v_set_scan_mode__icon_common_mode_sca.svg` | `icon_common_mode_sca.svg` | 1431 | `d6a77b8ace509848a4e7a29b8b1498eaf16e8807` |
| `5-modes/v_set_mining_mode__icon_common_mode_scm_min.svg` | `icon_common_mode_scm_min.svg` | 1147 | `765baaff0d973acc0023946cedf5069031bd82a1` |
| `5-modes/v_set_quantum_mode__quantum_travel.svg` | `quantum_travel.svg` | 1752 | `fa89e9a0b138875e55ba6cf0d26ef3b183c42a1c` |
| `5-modes/v_set_refuel_mode__icon_services_ship2ship_refuel.svg` | `icon_services_ship2ship_refuel.svg` | 2668 | `13f619105c91ac67ff0ffcb0869beaec5eec273f` |
| `5-modes/v_set_salvage_mode__icon_common_mode_scm_sal.svg` | `icon_common_mode_scm_sal.svg` | 1080 | `951e86dd3e0f6210764a83705e56078341e7819c` |

- `.gitattributes` (`src/Application/Deck/View/Icons/*.svg -text`) and the CopyPlugin `Icons/*.svg` glob already cover the new files; no webpack change.
- `LICENSE.md`: change "The two landing-gear icons in this directory" to "The Star Citizen icons in this directory", and add the nine rows to the provenance table (repository, commit `a78d89f3...`, source path, blob SHA, "unmodified copy"). Keep the notice block verbatim and the settings-glyph section unchanged.

### Catalog (`View/Buttons/OperatorMode/operatorModeCatalog.ts`)

- Type-only import `OperatorMode` from `../../../../../Core/Deck/ActorGameState.js`; the module touches no DOM (it is also imported by `operatorModeDisplay.ts` and by `test/functional/support/deckServers.ts`).
- Exports: `export interface OperatorModeEntry { readonly mode: OperatorMode; readonly type: ButtonTypeId; readonly caption: string; readonly title: string; readonly icon: string; }`; `export const OPERATOR_MODE_ENTRIES: readonly OperatorModeEntry[]` (nine frozen entries in the order flight, combat, turret, missile, scanning, mining, quantum-navigation, refuel, salvage); `export const OPERATOR_MODE_BUTTON_TYPES: readonly ButtonTypeId[]` (the nine type ids in the same order); default `operatorModeEntryFor(mode: OperatorMode): OperatorModeEntry`.
- Entries per the table in the feature design: type `operator-mode-<mode>`, caption `FLIGHT`, `COMBAT`, `TURRET`, `MISSILE`, `SCANNING`, `MINING`, `QUANTUM NAVIGATION`, `REFUEL`, `SALVAGE`; title `Flight`, `Combat`, `Turret`, `Missile`, `Scanning`, `Mining`, `Quantum Navigation`, `Refuel`, `Salvage`; icon the destination file names above.
- Tests (`operatorModeCatalog.test.ts`): nine entries in the enum order; every type id equals `operator-mode-<mode>`; captions, titles and icons match the table; type ids, captions, titles and icons are pairwise unique; `operatorModeEntryFor` returns the entry for each mode; `OPERATOR_MODE_BUTTON_TYPES` mirrors the entries.

## Constraints

- No DOM, no CSS, no plugin or registry change in this task (Task 42/43); no new dependency.
- Icons unmodified; no reformatting; no comments in TypeScript.
- `operatorModeCatalog.ts` and its test stay under `src/Application/Deck/View/Buttons/**` (view-tests glob).

## Verification

- `npm run typecheck` (Core import gate + five configs) and `npm test` green (DeckCommands 3 tests, new catalog tests).
- `git check-attr text src/Application/Deck/View/Icons/quantum_travel.svg` -> `unset`; `git hash-object --no-filters` equals the blob SHA for all nine files.
- `npm run build` green; `dist/site/icons/` holds the two gear icons, the nine mode icons (sizes above) and `LICENSE.md`; `npm run test:functional` unchanged.
- Mutation check: swapping `operator-mode-combat` to another action name fails the pinned `DeckCommands.test.ts` array.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no DOM/CSS/plugin/registry change, no comment; `git status` shows only the task files besides the docs. No Gemini consultation needed (the task follows the released Story 8 design without an open question).

### Files

- `src/Core/Actions/DeckCommands.ts`: nine entries appended in `ActorOperatorMode` order with the command word as type id (`operator-mode-flight -> v_set_flight_mode`, `operator-mode-combat -> v_set_guns_mode`, `operator-mode-turret -> v_enter_remote_turret_1`, `operator-mode-missile -> v_set_missile_mode`, `operator-mode-scanning -> v_set_scan_mode`, `operator-mode-mining -> v_set_mining_mode`, `operator-mode-quantum-navigation -> v_set_quantum_mode`, `operator-mode-refuel -> v_set_refuel_mode`, `operator-mode-salvage -> v_set_salvage_mode`); eleven entries in total. The evidence (StarDeck `actions.toml` snapshot, 5.0.205 localisation, turret semantic stretch, missile unverified) stays recorded in the Feature design and the task table; `CommandEntry` carries only command and action name.
- `src/Core/Actions/DeckCommands.test.ts`: pinned array test extended to the eleven entries and retitled "lists the two Story 4 commands and the nine operator mode commands with their game action names"; the catalog-resolution test title now says "every production command" (was "both production commands", stale with eleven); the uniqueness/non-blank test is unchanged and covers all eleven (all eleven action names are distinct).
- `src/Application/Deck/View/Icons/`: nine new SVGs fetched from `raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/<source>` and written as raw bytes (CRLF kept, XML declaration and Illustrator comment untouched):

  | file | bytes | git blob SHA (`git hash-object --no-filters`) |
  | --- | --- | --- |
  | `icon_common_mode_scm_fly.svg` | 1340 | `abb7b2dbf21f1c19a7fc35b472114e1a3fa52af3` |
  | `icon_common_mode_scm_gun.svg` | 1846 | `c0f17da6083255aa677fa4adf4c5232c93f2bd1b` |
  | `icon_common_turret.svg` | 703 | `fa1cf0ddbf667b7e797e7575af1802e925dad2db` |
  | `missile_bomb.svg` | 790 | `dc88d65c34a8c2942c8b2bbe4a7560f79d4238e5` |
  | `icon_common_mode_sca.svg` | 1431 | `d6a77b8ace509848a4e7a29b8b1498eaf16e8807` |
  | `icon_common_mode_scm_min.svg` | 1147 | `765baaff0d973acc0023946cedf5069031bd82a1` |
  | `quantum_travel.svg` | 1752 | `fa89e9a0b138875e55ba6cf0d26ef3b183c42a1c` |
  | `icon_services_ship2ship_refuel.svg` | 2668 | `13f619105c91ac67ff0ffcb0869beaec5eec273f` |
  | `icon_common_mode_scm_sal.svg` | 1080 | `951e86dd3e0f6210764a83705e56078341e7819c` |

- `src/Application/Deck/View/Icons/LICENSE.md` (5231 B): "The two landing-gear icons in this directory" -> "The Star Citizen icons in this directory"; nine provenance rows appended (repository, full commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661`, `tools/sc-icons/<source>` path, blob SHA, "unmodified copy"); the trailing sentence "Both files keep their upstream CRLF line endings..." -> "All files keep..." (eleven icons now, wording sync); notice block and settings-glyph section untouched.
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` (new, pure, no DOM; only type imports `OperatorMode` from `Core/Deck/ActorGameState.js` and `ButtonTypeId` from `Core/Deck/ButtonTypeId.js`): `OperatorModeEntry` interface as specified; one private tuple source list `ENTRY_SOURCES` in `ActorOperatorMode` order (mode, caption, title, icon) from which the frozen entries are built (`type` derived as `operator-mode-<mode>`); exports `OPERATOR_MODE_ENTRIES` (frozen array of nine frozen entries), `OPERATOR_MODE_BUTTON_TYPES` (frozen array of the nine type ids in the same order); default `operatorModeEntryFor(mode)` looks the entry up with `find` and throws `Unknown operator mode "<mode>".` when no entry exists (unreachable for the typed union, fail fast for a runtime value).
- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts` (new, 8 tests): nine entries in `ActorOperatorMode` order (expected modes list pinned); the full nine-entry table (type id, caption, title, icon) deep-equal; every type id equals `operator-mode-<mode>`; type ids, captions, titles and icons each pairwise unique; `operatorModeEntryFor` returns the entry object of each mode (identity); `OPERATOR_MODE_BUTTON_TYPES` equals the entries' type ids in order; the entries and both lists are frozen; the module builds its entries in Node without a `document`.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; the new catalog and test compile under `tsconfig.view-tests.json`, the catalog also under `tsconfig.browser.json`).
- `npm test` -> exit 0; 348/348 pass (340 + 8 new catalog tests; `DeckCommands.test.js` 3/3 with the eleven-entry pinned array).
- `git check-attr text src/Application/Deck/View/Icons/quantum_travel.svg` -> `text: unset`; `git hash-object --no-filters` returned the upstream blob SHA for all nine files (table above) and the byte lengths match (1340, 1846, 703, 790, 1431, 1147, 1752, 2668, 1080).
- `npm run build` -> exit 0; `dist/site/icons/` holds the two gear icons (772/722 B), the nine mode icons (sizes above) and `LICENSE.md` (5231 B); `dist/site/deck.js` 19195 B and `deck.css` 6970 B unchanged (the catalog module is unimported until Task 43), `build/harness/deck-view-harness.js` 21554 B unchanged.
- `npm run test:functional` -> exit 0; 212 passed / 6 skipped (51.0 s), unchanged; eight servers.
- Mutation checks (restored afterwards):
  1. `operator-mode-combat` action name changed to `v_set_flight_mode` -> `DeckCommands.test.js`: the pinned array test fails (`v_set_guns_mode` vs `v_set_flight_mode`) and the uniqueness test fails (`10 !== 11`).
  2. catalog `turret` title changed to `Turrets` -> `operatorModeCatalog.test.js` 7 pass / 1 fail (the table test).

### Deviations and implementation notes

- `LICENSE.md` trailing sentence "Both files keep their upstream CRLF line endings..." became "All files keep..." because the directory now holds eleven icons; the notice block is verbatim and the settings-glyph section is unchanged.
- `DeckCommands.test.ts` catalog-resolution test retitled from "both production commands" to "every production command" (stale wording with eleven entries).
- The catalog keeps its source data in one tuple list so the mode order, captions, titles and icon files are defined once; the array, the type-id list and each entry object are frozen.
- Manual checks stay manual (`.agent/MEMORY.md` `## Follow-ups`): the live `ListTriggerableActions` check for the nine operator mode commands (turret mapping `v_enter_remote_turret_1` is a semantic stretch, `v_set_missile_mode` is localisation-only), the physical-phone checks (edit mode, picker grid, operator captions), the forced-colors limitation for masked glyphs, Story 9 H2 Fuel / QT Fuel entries.
- No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: diff against `01ff270` (uncommitted working tree): `src/Core/Actions/DeckCommands.ts`, `src/Core/Actions/DeckCommands.test.ts`, `src/Application/Deck/View/Icons/LICENSE.md`, the nine new `src/Application/Deck/View/Icons/*.svg`, the new `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts` and `operatorModeCatalog.test.ts`, plus the doc diffs (`Task-41` Progress/Implementation Notes, `Feature-MobileDeck.md` Task 41 checkbox, `.agent/MEMORY.md`). Unchanged and confirmed by `git status`: `.gitattributes`, `webpack.config.js`, `playwright.config.ts`, `package.json`, every other `src/` file, every spec.
- Verification (2026-12-30, this review):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; the catalog compiles under `tsconfig.browser.json` and its test under `tsconfig.view-tests.json`).
  - `npm test` -> exit 0; 348/348 pass (re-run after the mutation checks below). Targeted `node --test build/Core/Actions/DeckCommands.test.js build/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.js` -> 11/11 (3 + 8).
  - `npm run build` -> exit 0; `dist/site/icons/` holds 11 SVGs + `LICENSE.md` (5231 B); every `dist/site/icons/*.svg` is byte-identical to its `src/` counterpart (`git hash-object --no-filters` compared pairwise, 11/11 match); `dist/site/deck.js` 19195 B, `dist/site/deck.css` 6970 B (unchanged, the catalog is unimported until Task 43). `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 21554 B (unchanged).
  - `npm run test:functional` -> exit 0; 212 passed / 6 skipped (57.0 s).
  - Icon byte-identity: `git hash-object --no-filters` returns the recorded blob SHA for all nine files and the byte lengths match (1340, 1846, 703, 790, 1431, 1147, 1752, 2668, 1080); `git check-attr text src/Application/Deck/View/Icons/quantum_travel.svg` -> `text: unset`. Independently cross-checked the upstream tree `cig-oss/sc-stardeck-plugin` at commit `a78d89f3fde474a4255421a9e4e1cbbc2064b661` through the GitHub API: all nine `tools/sc-icons/...` source paths, blob SHAs and sizes match the task table and `Icons/LICENSE.md` rows exactly (e.g. `4-seat/v_enter_remote_turret__icon_common_turret.svg` `fa1cf0dd...` 703 B; `5-modes/v_set_quantum_mode__quantum_travel.svg` `fa89e9a0...` 1752 B). Content scan of the nine SVGs: no `<script>`, event handler, `href`/`xlink:href`, `<foreignObject>` or `<image>`; viewBoxes 32/40/64/130 as the design states; XML declaration and Illustrator comment intact.
  - Mutation checks on the compiled artifacts in `build/` (source untouched, artifacts restored, `npm test` 348/348 afterwards): (1) catalog turret icon -> `MUTATED.svg` -> 7 pass / 1 fail (the pinned table test); (2) `DeckCommands` `v_set_guns_mode` -> `v_set_flight_mode` -> 1 pass / 2 fail (pinned array + uniqueness). Both pinned tests are non-vacuous.
  - Static: no `//` or `/*` comment, no `.only`, in the changed/new TypeScript; default exports present where required; no stale wording left in `DeckCommands.test.ts` (3 tests, titles cover eleven entries).

### Architecture

- Compliant. The Core change is data only (`DeckCommands.ts` appends nine `CommandEntry` literals, imports only sibling Core types; `CheckCoreImports.mjs` passes). The catalog is a pure module in `Application/Deck/View/Buttons/OperatorMode/` beside the other button families, imports only types from `Core/Deck` (`ActorGameState.js`, `ButtonTypeId.js`), touches no DOM, no Node, no `Infrastructure`, and has the required default export (`operatorModeEntryFor`). No Core file references the catalog; dependency direction stays inwards. Icons are static assets in the existing `Application/Deck/View/Icons/` directory (same placement as the Task 29 gear icons); the existing `.gitattributes -text` rule and CopyPlugin glob cover them, so no config change was needed. No Task class, no UseCase/Service contract, no composition-root wiring in scope (registry registration is Task 43). File placement and DDD naming follow the established convention.
- No architecture violation found.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation consistency | `README.md:59` (`## Assets`) | Still reads "The landing-gear icons under `src/Application/Deck/View/Icons/` ... The notice and the provenance of both files ...", while the directory now holds eleven CIG icons and `Icons/LICENSE.md` was reworded to "The Star Citizen icons in this directory". No legal gap (`LICENSE.md` carries the complete notice and all eleven provenance rows and is served as `/icons/LICENSE.md`); the README sentence understates the set. README was not in Task 41's file list, so this is an emergent doc mismatch, not a missed task instruction. | Update the sentence to "The Star Citizen icons ... provenance of each file" in a follow-up (or at commit) and record it in `.agent/MEMORY.md` follow-ups. |
| 2 | Minor | Tests / maintainability | `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts` | The command words `operator-mode-<mode>` are defined twice — as literals in Core `DeckCommands.ts` and derived in the catalog type ids — and no test links the two. Task 43 sets `command = type` from the catalog, so a later rename on one side only would leave a mode button whose tap the server refuses as an unknown command, or a picker entry out of sync, without any unit test failing. | Add a test in `operatorModeCatalog.test.ts` (Application may import Core) asserting every `OPERATOR_MODE_BUTTON_TYPES` entry is a command word in `DECK_COMMANDS`, ideally with its documented action name; fold into Task 43/50 or a hygiene task and record as a follow-up. |
| 3 | Nit | Clean code | `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts:12-24` | `OperatorModeSource = readonly [OperatorMode, string, string, string]`: three adjacent bare strings whose roles (caption, title, icon) are positional and invisible in the row definitions. The pinned table test catches a transposition, so the runtime risk is low. | Keep as is (test-pinned, compact) or use named fields `{ mode, caption, title, icon }` for the source rows so the roles read at the definition. |
| 4 | Nit | Tests | `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.test.ts:138-141` | The "builds its entries without a document" test asserts the Node environment lacks `document`; the module's DOM-free nature is proven by the import and the `operatorModeEntryFor` call succeeding in Node. | Leave as an environment guard or rename to state that it guards a future DOM test environment. |
| 5 | Nit | Tests | `src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.ts:39-41` | The fail-fast `Unknown operator mode "<mode>".` throw is unreachable from the typed union and has no test. | Optional: one test calling `operatorModeEntryFor('bogus' as OperatorMode)` and asserting the message, or keep as the documented unreachable guard. |
| 6 | Nit | Documentation hygiene | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` Task Breakdown | Task 41 is ticked `[x]` before review/commit — same pattern accepted for Tasks 36–40 (Task 40 review, Nit 5); consistent with the "keep the task status synchronized" instruction. | No action; note for consistency. |

### Risks

- Unverified game action names are now production mappings: `v_enter_remote_turret_1` (semantic stretch) and `v_set_missile_mode` (localisation-only). A wrong name surfaces as the Story 4 refusal warning on a real tap. Likelihood moderate until checked against a live game; impact a dead mode button on the physical phone. Reduce by keeping the already recorded manual live `ListTriggerableActions` check for all nine names open in `MEMORY.md` before Story 8 is closed.
- Command-word drift between Core and the catalog (finding 2): likelihood grows with every task that touches the command table; impact a refused tap discovered only at runtime. Mitigate with the cross-check test.
- README wording (finding 1): no legal exposure because the notice and full provenance live in `Icons/LICENSE.md` and are served with the icons; wording only.
- Task 43/48 consume the catalog: a transposed tuple row (finding 3) would be caught by the pinned table test first, so the propagation risk is low; icon file existence is pinned later through `servedIcons` (Tasks 43/50 as designed).

### Recommended actions

- Release for commit as is; no code change required before the commit.
- Fix `README.md:59` wording (at commit or in a follow-up) and record findings 1–6 in `.agent/MEMORY.md` `## Follow-ups`.
- Add the catalog ↔ `DeckCommands` cross-check test in Task 43 or a hygiene task, and keep the live `ListTriggerableActions` check for the nine action names open.

### Open questions

- None blocking. (Not verified here: the live game action names — no game running; the developer's reported 51.0 s functional run time and their catalog freeze/order mutation checks were not reproduced — my run took 57.0 s, and I re-ran two mutations: catalog table and `DeckCommands` array.)
- No Gemini consultation: architecture is compliant and no finding exceeds Minor, so there was no architecture question or unclear severity to escalate.
