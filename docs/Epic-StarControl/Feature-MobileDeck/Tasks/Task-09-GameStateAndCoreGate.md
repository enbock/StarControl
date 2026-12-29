# Task 9 — Mirrored game state, codec validation and Core import gate

## Dependencies

Task 8

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Add the `game` section to the mirrored `DeckState` (discriminated-union `GameState`), let `DeckStateStore` apply game states with equality dedup, extend `StateMessageCodec` to the new wire shape, and close the Core purity gap for npm-package imports.

## Files to create / change

- `src/Core/Deck/GameState.ts` (new)
- `src/Core/Deck/ActorGameState.ts` (new)
- `src/Core/Deck/VehicleGameState.ts` (new)
- `src/Core/Deck/DeckState.ts` (change)
- `src/Core/Deck/DeckStateStore.ts` (change)
- `src/Core/Deck/GameState.test.ts` (new), `DeckStateStore.test.ts` (extend)
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts` and `StateMessageCodec.test.ts` (extend)
- `scripts/CheckCoreImports.mjs` (new), `package.json` (`typecheck` runs the script first)
- every test that builds a `DeckState` literal: `StateStreamHandler.test.ts`, `NodeWebServer.stream.test.ts`, `DeckStateMirror.test.ts` (and any other compile error `tsc` reports)

## Implementation instructions

### Core types

- `ActorGameState.ts`: default export interface `ActorGameState { readonly operatorMode: OperatorMode | null }`; named export type `OperatorMode = 'flight' | 'combat' | 'turret' | 'missile' | 'scanning' | 'mining' | 'quantum-navigation' | 'refuel' | 'salvage'`.
- `VehicleGameState.ts`: default export interface `VehicleGameState { gear: GearDeployment | null; ifcsCoupled: boolean | null; hydrogenFuel: number | null; quantumFuel: number | null; quantumTravel: QuantumTravelState | null }`; named exports `GearDeployment = 'retracted' | 'deploying' | 'deployed' | 'retracting'`, `QuantumTravelPhase = 'off' | 'idle' | 'aligning' | 'traveling' | 'cooldown'`, interface `QuantumTravelState { phase: QuantumTravelPhase | null; etaSeconds: number | null; remainingDistanceM: number | null }`.
- `GameState.ts` (default export is the type alias: `export type { GameState as default }` under `verbatimModuleSyntax`):
  - `interface OfflineGameState { readonly connection: 'offline' }`
  - `interface OnlineGameState { readonly connection: 'online'; readonly actor: ActorGameState | null; readonly vehicle: VehicleGameState | null }`
  - `type GameState = OfflineGameState | OnlineGameState`
  - `function offlineGameState(): OfflineGameState` — one frozen shared object.
  - `function onlineGameState(actor: ActorGameState | null, vehicle: VehicleGameState | null): OnlineGameState`.
  - `function sameGameState(a: GameState, b: GameState): boolean` — exhaustive on `connection`; compares `operatorMode`, `gear`, `ifcsCoupled`, `hydrogenFuel`, `quantumFuel`, `phase`, `etaSeconds`, `remainingDistanceM` with `===` (`-0 === 0` is fine; the mapper never produces `NaN`).
- `DeckState.ts`: `DeckState { revision; slots; game: GameState }`; `createEmptyDeckState()` returns `{ revision: 0, slots: frozen 15 nulls, game: offlineGameState() }`.

### DeckStateStore.changeGame

- `changeGame(game: GameState): void`:
  - fail fast: `connection` must be `'online'` or `'offline'`; an `'offline'` state must not own an `actor` or `vehicle` property (`Object.hasOwn`); an `'online'` state must own `actor` and `vehicle`, each `null` or an object. Throw otherwise, state unchanged.
  - `sameGameState(this.state.game, game)` -> return without revision bump, without notification.
  - otherwise store `{ revision: current.revision + 1, slots: current.slots, game: frozenCopy }`; `frozenCopy` freezes copies (outer object, `actor`, `vehicle`, `quantumTravel`) and never freezes or mutates the caller's objects; then notify.
- `changeSlots` keeps its behaviour and carries the current `game` into the next state.

### StateMessageCodec

- `encode`: state carries `game`; `offline` encodes to `{ "connection": "offline" }`; `online` encodes `actor` (`null` or `{ "operatorMode": ... }`) and `vehicle` (`null` or `{ "gear", "ifcsCoupled", "hydrogenFuel", "quantumFuel", "quantumTravel" }` with `quantumTravel` `null` or `{ "phase", "etaSeconds", "remainingDistanceM" }`).
- `decode`: validate strictly and throw an `Error` with a clear message when
  - `game` is missing or not an object; `connection` is neither `'offline'` nor `'online'`;
  - an `offline` game owns `actor` or `vehicle` (`Object.hasOwn`);
  - an `online` game lacks `actor` or `vehicle`, or they are neither `null` nor an object;
  - `operatorMode` is not `null` or one of the nine values; `gear` not `null` or one of the four; `phase` not `null` or one of the five;
  - `ifcsCoupled` is not `null` or a boolean; `hydrogenFuel`, `quantumFuel`, `etaSeconds`, `remainingDistanceM` are not `null` or finite numbers.
  - Decode returns `offlineGameState()` for the offline branch. Extra unknown keys stay ignored (as in Story 1).

### Core import gate

- `scripts/CheckCoreImports.mjs` (plain ESM `.mjs`, run by `node scripts/CheckCoreImports.mjs`): walks `src/Core` recursively for `*.ts` files, skips `*.test.ts`; collects module specifiers from static `import ... from '...'`, `import '...'`, `import type ... from '...'`, `export ... from '...'`, `export type ... from '...'` and dynamic `import('...')`. Every specifier must start with `./` or `../` and its resolved path must stay inside `src/Core`; otherwise print `src/Core/...: <specifier> is not allowed in src/Core` to stderr and exit with code 1. Clean run prints nothing and exits 0.
- `package.json`: `"typecheck": "node scripts/CheckCoreImports.mjs && tsc -p tsconfig.json --noEmit && ..."` (the existing chain unchanged after it).

### Tests

- `GameState.test.ts`: `offlineGameState()` is frozen and compares equal to another offline state; offline vs online is false; online equality/difference on each field including nested `quantumTravel` values; `onlineGameState` shape.
- `DeckStateStore.test.ts` additions: `changeGame(online)` stores the game, `revision + 1`, notifies once; an identical game leaves revision and subscribers untouched; a nested difference (`etaSeconds`) counts as change; `changeGame(offline)` clears actor and vehicle; invalid shapes throw and leave state unchanged (`connection: 'demo'`; `{ connection: 'offline', actor: null }`; `{ connection: 'online' }` without `actor`); the stored state and the caller's game object are independent (mutating the argument after `changeGame` changes nothing stored); `changeSlots` keeps the current `game`.
- `StateMessageCodec.test.ts` additions: encode/decode round trip of a fully populated online state and of the offline state; encoded offline JSON is `{"type":"state","state":{"revision":0,"slots":[...],"game":{"connection":"offline"}}}`; rejects offline with `actor` or `vehicle`; rejects each bad field from the decode list (unknown `operatorMode`, `gear: 'up'`, `phase: 3`, `ifcsCoupled: 1`, `hydrogenFuel: "0.5"`, missing `actor` in an online game, missing `game`).
- Update existing state literals in the test files listed above to the new shape (`game: offlineGameState()`).

## Constraints

- Core compiles under `tsconfig.core.json` (no DOM, no Node types, no npm imports, no imports outside `src/Core`).
- Default export per file; `verbatimModuleSyntax` rules from MEMORY (type alias default via `export type { X as default }`).

## Verification

- `npm run typecheck` green; mutation check: add `import { WebSocketServer } from 'ws'` and a relative import to `../../Application/Deck/StateMessageCodec/StateMessageCodec.js` to two `src/Core` files, confirm `npm run typecheck` fails naming both specifiers, remove them.
- `npm test` green (all updated suites included).

## Implementation Notes

Implemented as specified. No design changes.

- `src/Core/Deck/ActorGameState.ts`, `VehicleGameState.ts`, `GameState.ts` (new): default-exported interfaces (`ActorGameState`, `VehicleGameState`), `OperatorMode` / `GearDeployment` / `QuantumTravelPhase` / `QuantumTravelState` as named types, `OfflineGameState` / `OnlineGameState` as named interfaces, `GameState` as named alias plus `export type { GameState as default }`. `offlineGameState()` returns one module-level frozen object; `onlineGameState(actor, vehicle)` returns the plain online branch; `sameGameState(a, b)` is an exhaustive `switch` on `connection` with an `assertNever` default and compares `operatorMode`, `gear`, `ifcsCoupled`, `hydrogenFuel`, `quantumFuel`, `phase`, `etaSeconds`, `remainingDistanceM` with `===` (presence compared by `===` on the nullable nested objects first).
- `src/Core/Deck/DeckState.ts`: `game: GameState` added; `createEmptyDeckState()` carries `offlineGameState()`.
- `src/Core/Deck/DeckStateStore.ts`: `changeGame(game)` validates the branch shape (`connection` `'online' | 'offline'`; `Object.hasOwn` check that an offline game carries neither `actor` nor `vehicle`; an online game owns `actor` and `vehicle`, each `null` or a non-array object), returns early without revision bump or notification when `sameGameState` holds, otherwise stores `{ revision: current.revision + 1, slots: current.slots, game: frozenCopy }` and notifies. `frozenCopy` rebuilds the game from its known fields (offline returns the shared frozen singleton) and freezes the outer object, `actor`, `vehicle` and `quantumTravel` without touching the caller's objects. `changeSlots` carries the current `game` into the next state.
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts`: `encode` projects the game explicitly (offline -> `{ "connection": "offline" }`; online -> `actor` and `vehicle` with `quantumTravel` nested, `null` for absent parts), keys in the order revision, slots, game. `decode` validates `game` strictly and throws `Error` with a field-naming message for every listed case (missing/non-object `game`, unknown `connection`, offline with own `actor`/`vehicle`, online without `actor`/`vehicle` or with non-object values, unknown `operatorMode`/`gear`/`phase`, non-boolean `ifcsCoupled`, non-finite or non-numeric fuel/ETA/distance values, non-object `quantumTravel`); the offline branch returns `offlineGameState()`, the online branch goes through `onlineGameState`. Extra unknown keys are ignored on every level.
- `scripts/CheckCoreImports.mjs` (new, plain ESM): walks `src/Core` recursively for `*.ts`, skips `*.test.ts`, and collects specifiers from `import ... from`, `import '...'`, `import type ... from`, `export ... from`, `export type ... from` (all multiline-safe via `[^;'"]*?` before `from`) and dynamic `import('...')`. A specifier must start with `./` or `../` and resolve inside `src/Core`; otherwise each violation prints `src/Core/<path>: <specifier> is not allowed in src/Core` to stderr and the script exits 1. Clean run prints nothing, exits 0. `package.json` `typecheck` now starts with `node scripts/CheckCoreImports.mjs &&`, the five `tsc` steps unchanged.
- Tests: `GameState.test.ts` (new, 9 tests), `DeckStateStore.test.ts` (14 -> 22 tests: online change, identical no-op, nested `etaSeconds` change, offline clears data, invalid shapes rejected with state unchanged, frozen copies independent of caller objects, `changeSlots` keeps `game`, `createEmptyDeckState` carries the offline game), `StateMessageCodec.test.ts` (12 -> 29 tests: exact offline JSON, round trips offline / fully populated online / null fields / null actor+vehicle, unknown-key tolerance, every listed decode rejection including missing `game`), and the existing state literals in `StateStreamHandler.test.ts`, `NodeWebServer.stream.test.ts`, `DeckStateMirror.test.ts` updated to the new shape.
- Deviation (minimal, keeps the functional suite green): the first-frame expectation in `test/functional/deck-stream.spec.ts` and the auto `deckStream` fixture teardown in `test/functional/support/deckPage.ts` gained `game: { connection: 'offline' }`. Both are the old fixtures Task 15 reworks and replaces with snapshot-shape helpers; no other functional change was made.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):

- `npm run typecheck` -> exit 0 (gate clean + 5 configs).
- Mutation check: added `import { WebSocketServer } from 'ws';` to `src/Core/Deck/GameState.ts` and `import '../../Application/Deck/StateMessageCodec/StateMessageCodec.js';` to `src/Core/Deck/DeckLayout.ts` -> `npm run typecheck` exited 1 with `src/Core/Deck/DeckLayout.ts: ../../Application/Deck/StateMessageCodec/StateMessageCodec.js is not allowed in src/Core` and `src/Core/Deck/GameState.ts: ws is not allowed in src/Core`; both imports removed -> `npm run typecheck` exit 0 again.
- Specifier-form probe of the gate regexes: `import x from 'a'`, `import { y } from './b.js'`, `import type Z from 'c'`, multiline `import { ... type q ... } from '../d.js'`, `import 'e'`, `export * from 'f'`, `export type { G } from 'g'`, `export { H as I } from './h.js'`, `const m = import('i')`, `import('./j.js')` all matched; `export default class K {}` and `export type L = string;` produced no match.
- `npm test` -> exit 0; 106 tests, 106 pass, 0 fail (was 72; +34).
- `npm run build` -> exit 0 (webpack `deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
- `npm run test:functional` -> exit 0; 36 tests, 36 pass (5.3 s).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `23e020d` — new `src/Core/Deck/GameState.ts`, `ActorGameState.ts`, `VehicleGameState.ts`, `GameState.test.ts`, `scripts/CheckCoreImports.mjs`; changed `src/Core/Deck/DeckState.ts`, `DeckStateStore.ts`, `DeckStateStore.test.ts`, `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts`, `StateMessageCodec.test.ts`, `src/Application/Deck/Controller/StateStreamHandler.test.ts`, `src/Application/Deck/Adapter/DeckStateMirror.test.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts`, `test/functional/deck-stream.spec.ts`, `test/functional/support/deckPage.ts`, `package.json`, docs (`Feature-MobileDeck.md` checkbox, Task 9 notes, `.agent/MEMORY.md`).
- Verification (run 2026-12-29, Node v24.15.0):
  - `npm run typecheck` -> exit 0 (Core import gate clean + all five `tsc` configs).
  - `npm test` -> exit 0; 106 tests, 106 pass, 0 fail (72 before, +34: 9 `GameState`, 8 `DeckStateStore`, 17 `StateMessageCodec`).
  - `npm run build` -> exit 0 (`deck.js` 7.02 KiB, `deck.css` 1.62 KiB, `index.html` 570 B).
  - `npm run test:functional` -> exit 0; 36 passed (5.2 s).
  - `npm audit` -> 0 vulnerabilities.
  - Independent gate probe (copy of `scripts/CheckCoreImports.mjs` and a fixture `src/Core` tree in `%TEMP%\opencode\gate-probe`, repo untouched): a file with `import ... from 'ws'`, `import type ... from 'node:fs'`, a multiline import of `../../Application/Deck/StateMessageCodec/StateMessageCodec.js`, `export * from 'some-pkg'`, `export type { T } from './sub/../../../outside.js'` and `await import('dynamic-pkg')` exited 1 naming all six specifiers; `import './sidebar.js'` stayed clean; the real repo run exits 0.
  - Probe of the gate's remaining gap: a root-level probe file with `import x = require('ws');` compiles with exit 0 under the Core compiler options (`--lib ES2024 --types "" --strict --verbatimModuleSyntax --module nodenext --moduleResolution nodenext`) and the gate reports nothing for it (probe file deleted afterwards).
  - No linter is configured in the project; nothing to run for static style.

### Architecture
Compliant. The new domain types (`GameState`, `OfflineGameState`, `OnlineGameState`, `ActorGameState`, `OperatorMode`, `VehicleGameState`, `GearDeployment`, `QuantumTravelPhase`, `QuantumTravelState`) and the pure functions `offlineGameState`, `onlineGameState`, `sameGameState` live in `src/Core/Deck/` with only Core-internal relative imports; `tsconfig.core.json` and the gate both pass, so Core stays DOM-, Node- and npm-free. `StateMessageCodec` stays in Application and imports only Core types, so the dependency direction is inwards. No interface was added, no wiring changed, no `Task` class exists, and the composition root is untouched. Every new file has a default export of its main element (`ActorGameState`/`VehicleGameState` default interfaces, `GameState` via `export type { GameState as default }` per `verbatimModuleSyntax`); `CheckCoreImports.mjs` is a script, not a module with a public surface. No comments were added anywhere; the code is free of `any`, of magic values in production paths, and the functions are small and single-purpose. Tests are colocated (`GameState.test.ts`, extended `DeckStateStore.test.ts` / `StateMessageCodec.test.ts`) and independent (the shared offline singleton is frozen). No architectural violation found; the findings below are quality and single-source-of-truth debt.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | DRY / single source of truth | `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts:21-35` vs `src/Core/Deck/ActorGameState.ts:1-10`, `src/Core/Deck/VehicleGameState.ts:1-3` | The runtime allow-lists (`operatorModes`, `gearDeployments`, `quantumTravelPhases`) repeat the Core union members by hand in Application. The `readonly OperatorMode[]` annotation catches a removed member at compile time, but a member added to a Core union compiles unchanged here; the browser's `decode` (same list) would then reject the new value at runtime and the page would stall on that frame. Task 10's mapper is where a new telemetry value would first appear. | Define each list once in Core (`const operatorModes = [...] as const; type OperatorMode = typeof operatorModes[number]`) and import it in the codec, or add a type-level test that pins the lists against the unions. |
| 2 | Minor | Core purity gate | `scripts/CheckCoreImports.mjs:7-11` | The gate does not recognize TypeScript `import x = require('...')` (nor `require('...')` / `/// <reference types=...>`). Probed: `import x = require('ws');` compiles under the Core compiler options and the script reports nothing. The task listed exactly the five specifier forms the script covers, so the implementation matches its instructions; the script is nevertheless the only guard against bare package imports in Core (TypeScript resolves `ws` fine there). | Add a pattern for `import ... = require('...')` / `require('...')` (and skip `/// <reference`), or record the limitation next to the pattern list so it is a known boundary. |
| 3 | Minor | DRY / validation drift | `src/Core/Deck/DeckStateStore.ts:93-119` vs `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts:146-171` | The branch/shape rules (connection union, `Object.hasOwn` on offline, own nullable `actor`/`vehicle` on online) are implemented twice with different depth: the store checks only the branch shape, the codec also validates enum values and field types. Task 9 prescribed both checks, but a later shape change (Task 10+) can be applied to one and missed in the other without a compile error. | When the shape is next touched, derive a single Core-level shape check (or have `changeGame` call the same validator) and keep only the wire-type conversions in the codec; at minimum note the shallow/deep split in the Core type or test. |
| 4 | Nit | Tests | `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts:97-102` and `src/Core/Deck/DeckStateStore.test.ts:295-312` | Rejection tests assert only that an `Error` is thrown, not which rule fired; a regression that throws earlier for an unrelated reason (or a wrong field order) would still pass. | Assert a message fragment (for example `match: /"actor"/` or `/operatorMode/`) in `assertRejectsGame` and in the store's invalid-shape loop. |
| 5 | Nit | Test readability | `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts:42-61` | `actorRecord()`/`vehicleRecord()`/`quantumTravelRecord()` each build a whole online game record and cast out one field, so each rejection test rebuilds the full structure to vary one value. | Keep small literal records for actor, vehicle and quantumTravel and spread those in the helpers. |
| 6 | Nit | Style consistency | `src/Core/Deck/GameState.ts:2-3`, `src/Core/Deck/DeckStateStore.ts:10-11`, `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts:2-7` | Default and named type imports from the same module are split across two `import type` lines (`import type ActorGameState ...` then `import type { OperatorMode } ...`), unlike files that combine them (`import { createEmptyDeckState, type SlotAssignment }`). | Combine per module (`import type VehicleGameState, { QuantumTravelState } from './VehicleGameState.js'`) or keep one convention across the touched files. |
| 7 | Nit | Code detail | `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts:260-262` | `isOneOf` widens via `allowed as readonly string[]` to call `.includes`. | Use `allowed.some((entry) => entry === value)` and drop the cast. |
| 8 | Nit | Documentation | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md:157-158` vs `:286`, `:290` | The Story 1 design table still describes `DeckState` as `{ revision; slots }` and `DeckStateStore` without `changeGame`, while the Story 2 design records the delta. The Story 2 section supersedes it, so this is historical wording only. | Optional: mark the two Story 1 table rows as superseded by the Story 2 "Mirrored state" section at the next docs pass (not part of this task). |
| 9 | Nit | Tests | `src/Application/Deck/Controller/StateStreamHandler.test.ts:59-61` | The expected snapshot is built with the production `createEmptyDeckState()` helper, while sibling assertions use literal objects; a change to the helper would silently change the expectation too. | Use a literal `{ revision: 0, slots: emptySlots(), game: offlineGameState() }` like the other tests in the file. |

### Risks
- Gate gap (Minor 2): low likelihood (requires a deliberate `import = require` in Core), high detection cost if it ever happens (an npm import in Core would break the browser bundle or the Core portability promise silently). Reduce by closing the pattern as recommended.
- Enum allow-list drift (Minor 1): likelihood rises in Task 10-12 when the mapper starts emitting values; impact is a runtime decode error on the page for the new value alone. Reduce by moving the lists into Core.
- The two functional first-frame expectations (`test/functional/deck-stream.spec.ts`, `test/functional/support/deckPage.ts`) now pin the exact snapshot including `game`; any further snapshot change before Task 15's fixture rework must touch both files (already listed as Task 15 scope).
- `Feature-MobileDeck.md` Story 1 design table is stale on `DeckState`/`DeckStateStore`; a reader of only the Story 1 section would expect the old shape (the Story 2 section documents the change).

### Recommended actions
- No action required before commit; the task is released.
- Follow-ups to track (all Minor/Nit, none blocking):
  1. Move the `OperatorMode` / `GearDeployment` / `QuantumTravelPhase` runtime lists into Core as `as const` arrays that also define the union types, and import them in `StateMessageCodec` (do this before or with Task 10's mapper).
  2. Extend `scripts/CheckCoreImports.mjs` to cover `import x = require('...')` / `require('...')`, or document the boundary in the gate.
  3. Revisit the duplicated store/codec shape validation when the game shape next changes.
  4. Small test cleanups (findings 4, 5, 9) and the import-line / cast nits (6, 7), when the touched files are edited next.
  5. Optional docs pass: mark the Story 1 `DeckState`/`DeckStateStore` table rows as superseded by the Story 2 design.

### Open questions
- None blocking. TDD order (test before code) cannot be verified from the repository; the suite is complete and green, so this is recorded as unverifiable rather than as a finding.
- No Gemini consultation was needed for this review: no architecture question and no unclear severity arose (the only judgement calls are Minor/Nit findings and an `approved with recommendations` verdict).
