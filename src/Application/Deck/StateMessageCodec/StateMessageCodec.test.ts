import assert from 'node:assert/strict';
import test from 'node:test';
import StateMessageCodec from './StateMessageCodec.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import { createEmptyDeckState, type SlotAssignment } from '../../../Core/Deck/DeckState.js';

const codec = new StateMessageCodec();
const slotCount = 15;

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(slotCount).fill(null);
}

function filledSlots(): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = 'gear';
  slots[14] = 'qdrive';
  return slots;
}

function messageWithState(state: unknown): Record<string, unknown> {
  return { type: 'state', state };
}

function stateWith(overrides: Record<string, unknown>): Record<string, unknown> {
  return { revision: 0, slots: emptySlots(), ...overrides };
}

function decodeMessage(message: object): void {
  codec.decode(JSON.stringify(message));
}

test('encode writes the state message shape', () => {
  const text = codec.encode(createEmptyDeckState());
  const expected = JSON.stringify({
    type: 'state',
    state: { revision: 0, slots: emptySlots() },
  });
  assert.equal(text, expected);
});

test('encode and decode round trip an empty deck state', () => {
  const decoded = codec.decode(codec.encode(createEmptyDeckState()));
  assert.deepEqual(decoded, messageWithState({ revision: 0, slots: emptySlots() }));
});

test('encode and decode round trip a filled deck state with a copied slots array', () => {
  const state: DeckState = { revision: 7, slots: filledSlots() };
  const decoded = codec.decode(codec.encode(state));
  assert.equal(decoded.type, 'state');
  assert.equal(decoded.state.revision, 7);
  assert.deepEqual(decoded.state.slots, filledSlots());
  assert.notEqual(decoded.state.slots, state.slots);
});

test('decode rejects text that is not valid JSON', () => {
  assert.throws(() => codec.decode('{not json'), Error);
});

test('decode keeps the parser error as cause of its invalid JSON error', () => {
  assert.throws(
    () => codec.decode('{not json'),
    (error: unknown) =>
      error instanceof Error && error.message === 'State message is not valid JSON.' && error.cause instanceof SyntaxError,
  );
});

test('decode rejects a value that is not an object', () => {
  assert.throws(() => codec.decode('42'), Error);
  assert.throws(() => codec.decode('null'), Error);
  assert.throws(() => codec.decode('[{"type":"state"}]'), Error);
});

test('decode rejects a message whose type is not state', () => {
  assert.throws(() => decodeMessage({ type: 'other', state: stateWith({}) }), Error);
  assert.throws(() => decodeMessage({ state: stateWith({}) }), Error);
});

test('decode rejects a missing or non-object state', () => {
  assert.throws(() => decodeMessage({ type: 'state' }), Error);
  assert.throws(() => decodeMessage(messageWithState('nope')), Error);
  assert.throws(() => decodeMessage(messageWithState(null)), Error);
});

test('decode rejects a revision that is not a non-negative safe integer', () => {
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: -1 }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: 1.5 }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: '1' }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: undefined }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: Number.MAX_SAFE_INTEGER + 1 }))), Error);
});

test('decode rejects slots that are not an array', () => {
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: 'none' }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: null }))), Error);
});

test('decode rejects slots with a length other than 15', () => {
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: new Array(14).fill(null) }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: new Array(16).fill(null) }))), Error);
});

test('decode rejects a slot entry that is neither null nor a non-empty string', () => {
  const withNumber = emptySlots();
  withNumber[3] = 42 as unknown as SlotAssignment;
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: withNumber }))), Error);
  const withEmpty = emptySlots();
  withEmpty[3] = '';
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: withEmpty }))), Error);
});
