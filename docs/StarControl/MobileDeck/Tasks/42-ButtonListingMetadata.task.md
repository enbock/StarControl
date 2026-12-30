# Task 42 — Button listing metadata and registry listing

## Dependencies

Task 40

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Give every button plugin its assignment-list metadata (`title`, `icon`) in the contract and let the registry list its plugins in registration order, so the picker can be derived from the production registry without a second hand-written list.

## Files to create / change

- `src/Application/Deck/View/Buttons/ButtonPlugin.ts`
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts` and `ButtonPluginRegistry.test.ts`
- `src/Application/Deck/View/Buttons/SlotContent.test.ts`
- `src/Application/Deck/View/Buttons/QuantumTravel/QuantumTravelPlugin.ts`
- `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts`
- `src/Application/Deck/View/Buttons/DecoupleToggle/DecoupleTogglePlugin.ts`
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`
- `test/functional/fixtures/stubProbePlugin.ts`

## Implementation instructions

### Contract (`ButtonPlugin.ts`)

- Add `readonly title: string;` (the label in the assignment list, e.g. `Quantum Travel`) and `readonly icon: string | null;` (icon file name below `/icons/`, e.g. `icon_common_mode_scm_fly.svg`, or `null` for a text-only entry) next to `caption` and `command`.

### Registry (`ButtonPluginRegistry.ts`)

- `register(plugin)` additionally rejects a blank `title` (`Button plugin type "<type>" needs a non-empty title.`) and a non-null `icon` whose trimmed value is empty (`Button plugin type "<type>" needs a non-empty icon.`); the blank-caption and duplicate-type checks stay.
- Add `plugins(): readonly ButtonPlugin[]` returning the registered plugins in registration order (a new array each call; the registry keeps the references).
- `ButtonPluginRegistry.test.ts`: fakes get `title`/`icon`; new tests for the blank-title and empty-icon rejection (registry stays empty) and for `plugins()` order (and that mutating the returned array does not affect the registry). `SlotContent.test.ts`: fakes get `title`/`icon`.

### Existing plugins

- `QuantumTravelPlugin`: `title = 'Quantum Travel'`, `icon = null` (caption `QDRIVE` and `command = null` unchanged).
- `GearTogglePlugin`: `title = 'Gear'`, `icon = null`.
- `DecoupleTogglePlugin`: `title = 'Decouple'`, `icon = null`.
- `createDeckButtonRegistry.test.ts`: add `title`/`icon` assertions per plugin (`quantum-travel` -> `Quantum Travel`/`null`, `gear-toggle` -> `Gear`/`null`, `decouple-toggle` -> `Decouple`/`null`).

### Harness stubs (`stubProbePlugin.ts`)

- `createStubPlugin(type, caption, command, counters)` and `createExposedHostStubPlugin(...)` set `title = caption`, `icon = null`; `createFailingStubPlugin` sets `title = FAILING_CAPTION`, `icon = null` (the stub signature stays as it is - the title follows the caption).

## Constraints

- No behaviour change on the deck (tiles, taps, face DOM unchanged); no CSS, registry composition, catalog, page or server change.
- No comments; no new dependency.

## Verification

- `npm run typecheck`, `npm test` green (new registry tests; existing plugin/registry/stub tests updated for the required fields), `npm run build` and `npm run build:harness` green, `npm run test:functional` unchanged.
- Mutation checks: dropping the blank-title check fails its registry test; returning the internal map values in insertion-independent order fails the `plugins()` order test.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no CSS/catalog/page/server change; `git status` shows only the nine task files besides the docs. No Gemini consultation needed (the task follows the released Story 8 design without an open question).

### Files

- `src/Application/Deck/View/Buttons/ButtonPlugin.ts`: `title: string` and `icon: string | null` added between `caption` and `command`.
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts`: `register` rejects a blank `title` (`Button plugin type "<type>" needs a non-empty title.`) and a non-null `icon` whose trimmed value is empty (`Button plugin type "<type>" needs a non-empty icon.`); the blank-caption check and the duplicate-type check stay (validation before the duplicate check, so a duplicate with an invalid field reports the field first). New `plugins(): readonly ButtonPlugin[]` returns `[...this.pluginsByType.values()]` - a new array per call, in registration order, holding the registered references. The private map was renamed `plugins` -> `pluginsByType` because the new `plugins()` method and the private field of the same name collide (`TS2300 Duplicate identifier 'plugins'`).
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.test.ts` (8 tests, +4): `fakePlugin(type, fields = {})` with optional `caption`/`title`/`icon` fields (`icon: null` default); new tests for empty/blank title, empty/blank icon (both `''` and `'   '`, exact message, registry stays empty) and for `plugins()` registration order (`zeta`, `alpha` with an icon, `mid` - a non-null icon is accepted) plus a fresh-array-per-call / mutation-isolation test (`listed.push(...)` leaves the registry untouched, two calls return different arrays).
- `src/Application/Deck/View/Buttons/SlotContent.test.ts`: `fakePlugin` carries `title: 'TITLE'`, `icon: null`.
- `src/Application/Deck/View/Buttons/QuantumTravel/QuantumTravelPlugin.ts` (`title = 'Quantum Travel'`, `icon = null`), `GearToggle/GearTogglePlugin.ts` (`title = 'Gear'`, `icon = null`), `DecoupleToggle/DecoupleTogglePlugin.ts` (`title = 'Decouple'`, `icon = null`); captions, commands and behaviour unchanged.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`: each of the three plugin tests asserts `title`/`icon` (`Quantum Travel`/`null`, `Gear`/`null`, `Decouple`/`null`).
- `test/functional/fixtures/stubProbePlugin.ts`: `createFaceStubPlugin` (used by `createStubPlugin` and `createExposedHostStubPlugin`) sets `title: caption`, `icon: null`; `createFailingStubPlugin` sets `title: FAILING_CAPTION`, `icon: null`. Stub signatures unchanged.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 352/352 pass (348 + 4 new registry tests; `ButtonPluginRegistry.test.js` 8/8).
- `npm run build` -> exit 0; `dist/site/deck.js` 19552 B (19195 B before: the three `title` strings, the `icon` fields and `plugins()` are now in the bundle), `dist/site/deck.css` 6970 B unchanged; `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 21948 B (21554 B before: production registry + stub `title`/`icon` fields).
- `npm run test:functional` -> exit 0; 212 passed / 6 skipped (57.5 s), unchanged; eight servers.
- Mutation checks (restored afterwards, `npm test` 352/352 after the restore):
  1. blank-title check removed -> `ButtonPluginRegistry.test.js` 7 pass / 1 fail (`registering an empty or blank title throws naming the type and keeps the registry empty`, "Missing expected exception").
  2. `plugins()` returning the entries sorted by type id -> `ButtonPluginRegistry.test.js` 7 pass / 1 fail (`plugins lists the registered plugins in registration order`: `zeta, alpha, mid` vs sorted `alpha, mid, zeta`).

### Deviations and implementation notes

- Private map renamed `plugins` -> `pluginsByType` (needed for the `plugins()` method; TS2300).
- Title values are inline field initializers as the task states them; no exported title constants were added (the picker reads `plugin.title` at runtime, Task 48).
- No `git add`/commit performed.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: `git diff` of the working tree against `147218e` (`main`, Task 41): `src/Application/Deck/View/Buttons/ButtonPlugin.ts`, `ButtonPluginRegistry.ts`, `ButtonPluginRegistry.test.ts`, `SlotContent.test.ts`, `createDeckButtonRegistry.test.ts`, `QuantumTravel/QuantumTravelPlugin.ts`, `GearToggle/GearTogglePlugin.ts`, `DecoupleToggle/DecoupleTogglePlugin.ts`, `test/functional/fixtures/stubProbePlugin.ts`; doc deltas `MobileDeck.feature.md` (Task 42 checkbox only), `42-ButtonListingMetadata.task.md` (Progress + Implementation Notes), `.agent/MEMORY.md` (status lines). No other file changed.
- Verification: `npm run typecheck` exit 0; `npm test` exit 0, 352/352 pass; `npm run build` exit 0 (`dist/site/deck.js` 19552 B, `dist/site/deck.css` 6970 B); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 21948 B); `npm run test:functional` exit 0, 212 passed / 6 skipped (51.8 s). Independent mutation checks on a temp copy of the compiled `ButtonPluginRegistry.js` (repo sources untouched): blank-title check disabled -> 1 fail (`registering an empty or blank title ...`, missing expected exception); `plugins()` sorted by type -> 1 fail (`plugins lists the registered plugins in registration order`, deepStrictEqual); restored copy 8/8. No Gemini consultation (no architecture question or unclear severity; the task follows the released Story 8 design).

### Architecture
Compliant. The change stays inside `Application/Deck/View/Buttons/`: the contract (`ButtonPlugin`) and the registry gain two readonly data properties and one listing method; no new import, no dependency direction change, no Core/Infrastructure edit, no composition-root edit. `title`/`icon` are plain metadata on the existing plugin contract as the Story 8 design specifies (Feature `## Technical Design - User Story 8`, "Listing metadata on the plugin (`title`, `icon`) and registry `plugins()`"). Each file keeps its default export; tests sit next to the class they test; no Task classes introduced or cross-used; no layer boundary crossed. No comments were added; no new dependency (`package.json` unchanged).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests | `src/Application/Deck/View/Buttons/ButtonPluginRegistry.test.ts:98` | The order test compares with `assert.deepEqual(registry.plugins(), [zeta, alpha, mid])`, which is structural equality; a registry that returned shallow copies of the fakes instead of the registered references would still pass, although the task requires "the registry keeps the references". | Assert per-entry identity as well (for example `listed.forEach((plugin, index) => assert.equal(plugin, [zeta, alpha, mid][index]))`) or keep `deepEqual` and add the identity assertions. |
| 2 | Nit | Tests | `src/Application/Deck/View/Buttons/ButtonPluginRegistry.test.ts:107` | The mutation-isolation test casts the readonly result (`registry.plugins() as ButtonPlugin[]`) to push into it and also asserts array-freshness (`assert.notEqual(registry.plugins(), registry.plugins())`) in the same test, mixing mutation isolation with the fresh-array property. | Acceptable as is; if touched again, move the fresh-array assertion next to the `plugins()` order test and name the cast's intent in the test title (`mutating the returned array leaves the registry untouched`). |

### Risks
- Validation-order change: field validation now runs before the duplicate-type check, so a duplicate registration with an invalid field reports the field error instead of the duplicate error. Documented in the Implementation Notes; no production path registers duplicates (the registry is built once at startup), so the impact is limited to a diagnostic message.
- `plugins()` has no production caller until Task 48; it is exercised only by unit tests in the meantime. Expected per the task breakdown, and both mutation checks prove the tests bind the behaviour.
- `icon` is validated only for a non-empty (trimmed) value when non-null; a value with a path separator or a leading slash would be accepted. The registry is populated from code constants only, and the picker/harness consumers arrive in Tasks 43/48 - no action needed now, low likelihood and low impact.
- Line endings: all edited TypeScript files stay LF like their `HEAD` versions (no mixed endings, diff is limited to the intended lines).

### Recommended actions
- None blocking; the two Nits above can be folded into a later task touching `ButtonPluginRegistry.test.ts` (Tasks 43/47/48 or a hygiene task). The task is released for commit.

### Open questions
- None.
