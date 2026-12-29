# Task 2 — Core deck state, store and state message codec

## Dependencies

Task 1

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Define the central state (`DeckState`), the central storage (`DeckStateStore`) and the wire format that mirrors it to the browser (`StateMessageCodec`).

## Files to create

- `src/Core/Deck/ButtonTypeId.ts`
- `src/Core/Deck/DeckState.ts`
- `src/Core/Deck/DeckStateStore.ts`
- `src/Core/Deck/DeckStateStore.test.ts`
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts`
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts`

## Implementation instructions

### Core/Deck/ButtonTypeId.ts

`type ButtonTypeId = string`, default export. No branded type yet.

### Core/Deck/DeckState.ts

- `type SlotAssignment = ButtonTypeId | null` (named export).
- default export interface `DeckState { readonly revision: number; readonly slots: readonly SlotAssignment[] }`.
- named export `type DeckStateListener = (state: DeckState) => void`.
- named export `type Unsubscribe = () => void`.
- named export `function createEmptyDeckState(): DeckState` — returns `{ revision: 0, slots }` with `DeckLayout.slotCount` entries, all `null`.
- All data objects are read-only types; `slots` index equals the slot position (0..14, row-major).

### Core/Deck/DeckStateStore.ts

Default export class, pure in-memory and synchronous, no I/O, no timers.

- `constructor()` starts with `createEmptyDeckState()`.
- `readState(): DeckState` — the current snapshot.
- `changeSlots(slots: readonly SlotAssignment[]): void`:
  - fail fast: throws when `slots.length !== DeckLayout.slotCount` or any entry is neither `null` nor a non-empty string; the stored state stays unchanged;
  - stores a new frozen `DeckState` with the copied slots and `revision + 1`;
  - notifies every subscriber with the new state.
- `subscribe(listener: DeckStateListener): Unsubscribe` — registers, returns a function that removes the listener. Notifying iterates over a copy so a listener that unsubscribes during notification is safe.

### Application/Deck/StateMessageCodec/StateMessageCodec.ts

Default export class `StateMessageCodec`; named export interface `StateMessage { readonly type: 'state'; readonly state: DeckState }`. No DOM, no Node types (this file compiles in the server tsconfig and is imported by the browser bundle).

- `encode(state: DeckState): string` — `JSON.stringify({ type: 'state', state: { revision: state.revision, slots: [...state.slots] } })`.
- `decode(text: string): StateMessage` — parses and validates strictly; throws an `Error` with a clear message when: the JSON does not parse; the value is not an object; `type !== 'state'`; `state` is not an object; `revision` is not a non-negative safe integer; `slots` is not an array of `DeckLayout.slotCount` entries each `null` or a non-empty string. Returns a new object with a copied `slots` array. Errors are not swallowed here.

### Tests

- `DeckStateStore.test.ts`: initial state has revision 0 and 15 `null` slots; `createEmptyDeckState` has length 15; `changeSlots` stores a copy of the array (mutating the caller's array afterwards does not change the state), increments revision, notifies each subscriber once with the new state; `readState` after a change returns the new snapshot; wrong length (14, 16) and an empty-string entry throw and leave state and revision unchanged; `subscribe` returns working unsubscribe functions; two subscribers both notified; unsubscribing inside a listener while notifying does not break the other listeners.
- `StateMessageCodec.test.ts`: encode produces `{"type":"state","state":{"revision":0,"slots":[null, ...]}}` shape; encode/decode round trip for empty and filled slot arrays; decode rejects invalid JSON, a non-object, `type: 'other'`, missing `state`, negative or fractional `revision`, `slots` of length 14, a slot entry `42` or `""`, and a non-array `slots`.

## Constraints

- Core files must pass `tsc -p tsconfig.core.json` (no DOM, no Node types, no imports outside `src/Core`).
- Default export per file; no comments; small functions with one level of abstraction.
- No comments explaining the JSON shape; the codec tests document it.

## Verification

- `npm run typecheck` green (all three configs).
- `npm test` green; the new tests run from `build/`.

## Implementation Notes

Implemented as designed; no design change. Two type-only export mechanics follow from the existing `verbatimModuleSyntax: true` in `tsconfig.base.json`:

- `ButtonTypeId.ts` uses `export type { ButtonTypeId as default }` instead of `export default ButtonTypeId`; the latter is rejected with TS1284 (`An 'export default' must reference a value ... but 'ButtonTypeId' only refers to a type`). Consumers import it with `import type ButtonTypeId from './ButtonTypeId.js'`.
- `DeckState.ts` keeps `export default interface DeckState`; the interface is imported default-style (`import type DeckState from './DeckState.js'`) while the named exports (`SlotAssignment`, `DeckStateListener`, `Unsubscribe`, `createEmptyDeckState`) stay named.
- `DeckStateStore.ts`: field initializer starts with `createEmptyDeckState()`; `changeSlots` validates length (`DeckLayout.slotCount`) and entries (`null` or non-empty string) before mutating, stores `Object.freeze({ revision, slots: Object.freeze([...slots]) })`, then iterates `[...this.listeners]` so a listener unsubscribing during notification is safe (it is removed for later changes, the other listeners still run). Message for an invalid entry names the slot index.
- `StateMessageCodec.ts`: `decode` validates in order JSON parse (wrapped in a clear `Error`), object record (arrays/null rejected), `type === 'state'`, object `state`, `revision` non-negative safe integer, `slots` array of `DeckLayout.slotCount` entries each `null` or non-empty string; returns a fresh `{ type: 'state', state }` with the mapped slots array. `encode` produces the exact JSON string in key order `type`, `state`, `revision`, `slots`.
- Tests: `DeckStateStore.test.ts` 10 tests, `StateMessageCodec.test.ts` 11 tests; both colocated `node:test` files.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck` → exit 0 (server, Core purity gate, browser).
- `npm test` → exit 0; 24 tests, 24 pass, 0 fail (3 `DeckLayout`, 10 `DeckStateStore`, 11 `StateMessageCodec`), all run from `build/`.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `src/Core/Deck/ButtonTypeId.ts`, `src/Core/Deck/DeckState.ts`, `src/Core/Deck/DeckStateStore.ts`, `src/Core/Deck/DeckStateStore.test.ts`, `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts`, `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts`; docs `Tasks/Task-02-DeckStateAndCodec.md` and `Feature-MobileDeck.md` (Task Breakdown). Working tree against `9219670`; Task 3 files (`Core/Web`, `Application/Deck/Controller`, `Infrastructure/**`, `CompositionRoot/ServerMain.ts`, `README.md`, `package.json` `start` script) inspected only for cross-task breakage.
- Verification: `npm run typecheck` → exit 0 (server, `tsconfig.core.json` purity gate, browser). `npm test` → exit 0; 44 tests, 44 pass, 0 fail (24 from Tasks 1+2: 3 `DeckLayout`, 10 `DeckStateStore`, 11 `StateMessageCodec`; 20 from Task 3). `Select-String` over the six Task 2 files for `//` and `/*` → no matches. Emitted files present under `build/Core/Deck/` and `build/Application/Deck/StateMessageCodec/`.

### Architecture
- Compliant. `Core/Deck` imports only `Core/Deck` (`DeckState.ts`, `DeckStateStore.ts`) and uses no DOM or Node types; `tsconfig.core.json` passes with `types: []`. `StateMessageCodec` sits in `Application/Deck/StateMessageCodec/` and imports only `Core` via relative paths, matching the Feature's "Codec in Application, not Core" decision; it is compiled by both `tsconfig.json` and `tsconfig.browser.json`. No Core → Application/Infrastructure edge, no Application → Infrastructure edge, no wiring in Task 2. Each class/type has its own DDD directory or sits in `Core/Deck` as designed; the only module-level helpers are non-exported free functions used by their single owner, so no `Task`-class ownership rule is touched. All six files carry a default export (`export type { ButtonTypeId as default }` for the type alias is a documented, `verbatimModuleSyntax`-forced form). Tests are colocated `node:test` files in the same directory as their subject, consistent with `DeckLayout.test.ts`.
- Acceptance against the Task document: every listed export name, signature and behaviour is present as specified. One documented equivalence: the store initializes through a field initializer instead of an explicit `constructor()`, which yields the same state and is recorded in the Implementation Notes. The Task document's notes match the code (validation order, freeze behaviour, error-message content, test counts 10 + 11). The Feature's Task Breakdown marks Task 2 done; `.agent/MEMORY.md` still lists it as awaiting review, which is the expected pre-review state.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Robustness / API contract | `src/Core/Deck/DeckStateStore.ts:12,25-30` | `subscribe` stores listeners directly in a `Set` keyed by function reference. Subscribing the same function reference twice registers it once, and calling either returned unsubscribe removes both registrations. Not covered by the task's test list. | Either wrap each subscription in its own entry object so each unsubscribe removes exactly its own registration, or add a test that documents the dedup semantics as intentional. |
| 2 | Minor | Robustness | `src/Core/Deck/DeckStateStore.ts:37-41` | `notify` has no per-listener error isolation. If one listener throws, the remaining listeners are not notified for that change, and the exception propagates out of `changeSlots` after the new state is already stored and `revision` incremented. Untested and unspecified in the Task document; Task 4's `StateStreamHandler` will be the first subscriber whose notification can fail (socket send). | Decide the contract now: either isolate each listener and define where listener errors go, or add a test that pins the propagate-and-stop behaviour and make Task 4's handler guard its own sends so one socket cannot block the others. |
| 3 | Minor | Consistency | `src/Core/Deck/DeckState.ts:15-20` vs `src/Core/Deck/DeckStateStore.ts:33-35` | Initial snapshot is not frozen: `createEmptyDeckState()` returns a plain object, while every state produced by `changeSlots` is frozen. `readState()` therefore returns an unfrozen object before the first change and a frozen one afterwards; the test suite asserts frozenness only for the post-change state. | Freeze in `createEmptyDeckState()` (or freeze once in the store's initialization) so `readState()` always returns a frozen snapshot, and assert it for the initial state too. |
| 4 | Nit | Diagnostics | `src/Application/Deck/StateMessageCodec/StateMessageCodec.ts:30-36` | `parseJson` replaces the `SyntaxError` with a generic message and drops the original error, losing the parser position that helps diagnose a malformed frame in server or browser logs. | Pass the original error as `cause` (`new Error('State message is not valid JSON.', { cause: error })`); `lib` is ES2024. |

### Risks
- Task 4 and Task 7 will build the broadcast and the browser mirror on this store; Findings 1 and 2 are low-likelihood today but become visible there if a view re-subscribes the same handler or a socket listener throws. Cheap to settle now, before Task 4 lands.
- No interaction with Task 3: nothing under Task 3's files imports or duplicates Task 2's modules, and both tasks' tests pass together (44/44). The parallel `package.json` change (`start` script) does not affect Task 2's verification commands.
- Manual phone/LAN verification is not applicable to Task 2; it has no runtime surface.

### Recommended actions
- No blocking action; the task is released for commit.
- Track Findings 1-4 as follow-ups: prefer fixing 1-3 in Task 4's change set, since Task 4 is the first consumer of `DeckStateStore` and can pin the subscriber contract (duplicate subscription, throwing listener) with tests.

### Open questions
- None blocking. (Listener error contract, Finding 2, is the one decision that belongs to Task 4's design if it is not settled here.)
