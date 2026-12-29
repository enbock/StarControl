# Task 2 — Core deck state, store and state message codec

## Dependencies

Task 1

## Size

M

## Progress

- [ ] Not started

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
