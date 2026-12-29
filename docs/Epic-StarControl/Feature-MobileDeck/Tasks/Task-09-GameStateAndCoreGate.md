# Task 9 — Mirrored game state, codec validation and Core import gate

## Dependencies

Task 8

## Size

M

## Progress

- [ ] Not started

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
