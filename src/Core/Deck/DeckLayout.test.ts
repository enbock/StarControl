import assert from 'node:assert/strict';
import test from 'node:test';
import DeckLayout from './DeckLayout.js';

test('defines a 7 by 3 grid of 21 slots', () => {
  assert.equal(DeckLayout.columns, 7);
  assert.equal(DeckLayout.rows, 3);
  assert.equal(DeckLayout.slotCount, 21);
});

test('accepts slot indices inside the grid bounds', () => {
  assert.ok(DeckLayout.isSlotIndex(0));
  assert.ok(DeckLayout.isSlotIndex(20));
});

test('rejects slot indices outside the grid bounds and non-integers', () => {
  assert.ok(!DeckLayout.isSlotIndex(-1));
  assert.ok(!DeckLayout.isSlotIndex(21));
  assert.ok(!DeckLayout.isSlotIndex(1.5));
  assert.ok(!DeckLayout.isSlotIndex(Number.NaN));
});
