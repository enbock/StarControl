import assert from 'node:assert/strict';
import test from 'node:test';
import DeckStateStore from './DeckStateStore.js';
import type DeckState from './DeckState.js';
import { createEmptyDeckState, type SlotAssignment } from './DeckState.js';

const slotCount = 15;

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(slotCount).fill(null);
}

function slotsWithFirst(buttonTypeId: string): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = buttonTypeId;
  return slots;
}

test('createEmptyDeckState returns revision 0 with 15 empty slots', () => {
  const state = createEmptyDeckState();
  assert.equal(state.revision, 0);
  assert.equal(state.slots.length, slotCount);
  assert.ok(state.slots.every((slot) => slot === null));
});

test('a new store starts with the empty deck state', () => {
  const store = new DeckStateStore();
  assert.deepEqual(store.readState(), createEmptyDeckState());
});

test('changeSlots stores a copied frozen state and increments the revision', () => {
  const store = new DeckStateStore();
  const slots = slotsWithFirst('gear');
  store.changeSlots(slots);
  slots[0] = 'decouple';
  const state = store.readState();
  assert.equal(state.revision, 1);
  assert.equal(state.slots[0], 'gear');
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.slots));
});

test('readState returns the new snapshot after a change', () => {
  const store = new DeckStateStore();
  const initial = store.readState();
  store.changeSlots(slotsWithFirst('gear'));
  assert.notEqual(store.readState(), initial);
  assert.equal(store.readState().revision, 1);
});

test('changeSlots notifies each subscriber once with the new state', () => {
  const store = new DeckStateStore();
  const firstNotifications: DeckState[] = [];
  const secondNotifications: DeckState[] = [];
  store.subscribe((state) => firstNotifications.push(state));
  store.subscribe((state) => secondNotifications.push(state));
  store.changeSlots(slotsWithFirst('gear'));
  const newState = store.readState();
  assert.equal(firstNotifications.length, 1);
  assert.equal(secondNotifications.length, 1);
  assert.equal(firstNotifications[0], newState);
  assert.equal(secondNotifications[0], newState);
});

test('changeSlots rejects a slot count other than 15 without changing state', () => {
  const store = new DeckStateStore();
  const initialState = store.readState();
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));
  assert.throws(() => store.changeSlots(new Array<SlotAssignment>(14).fill(null)), Error);
  assert.throws(() => store.changeSlots(new Array<SlotAssignment>(16).fill(null)), Error);
  assert.equal(store.readState(), initialState);
  assert.equal(store.readState().revision, 0);
  assert.equal(notifications.length, 0);
});

test('changeSlots rejects an empty button type id without changing state', () => {
  const store = new DeckStateStore();
  const slots = emptySlots();
  slots[2] = '';
  assert.throws(() => store.changeSlots(slots), Error);
  assert.equal(store.readState().revision, 0);
  assert.ok(store.readState().slots.every((slot) => slot === null));
});

test('changeSlots rejects an entry that is neither null nor a string', () => {
  const store = new DeckStateStore();
  const slots = emptySlots();
  slots[4] = 42 as unknown as SlotAssignment;
  assert.throws(() => store.changeSlots(slots), Error);
  assert.equal(store.readState().revision, 0);
  assert.ok(store.readState().slots.every((slot) => slot === null));
});

test('unsubscribe stops notifications to the removed listener only', () => {
  const store = new DeckStateStore();
  const removedNotifications: DeckState[] = [];
  const remainingNotifications: DeckState[] = [];
  const unsubscribe = store.subscribe((state) => removedNotifications.push(state));
  store.subscribe((state) => remainingNotifications.push(state));
  unsubscribe();
  store.changeSlots(slotsWithFirst('gear'));
  assert.equal(removedNotifications.length, 0);
  assert.equal(remainingNotifications.length, 1);
});

test('a listener that unsubscribes while being notified does not break the other listeners', () => {
  const store = new DeckStateStore();
  const received: string[] = [];
  const unsubscribeSelf = store.subscribe(() => {
    received.push('self-unsubscribing');
    unsubscribeSelf();
  });
  store.subscribe(() => received.push('remaining'));
  store.changeSlots(slotsWithFirst('gear'));
  store.changeSlots(slotsWithFirst('decouple'));
  assert.deepEqual(received, ['self-unsubscribing', 'remaining', 'remaining']);
});
