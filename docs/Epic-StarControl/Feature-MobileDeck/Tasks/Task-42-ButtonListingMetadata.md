# Task 42 — Button listing metadata and registry listing

## Dependencies

Task 40

## Size

S

## Progress

- [ ] Not started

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
