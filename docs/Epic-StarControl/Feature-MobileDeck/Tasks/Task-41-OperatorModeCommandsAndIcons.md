# Task 41 — Operator mode commands, icon assets and operator mode catalog

## Dependencies

Task 40

## Size

S

## Progress

- [ ] Not started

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
