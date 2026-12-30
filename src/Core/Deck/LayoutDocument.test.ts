import assert from 'node:assert/strict';
import test from 'node:test';
import DeckLayout from './DeckLayout.js';
import type { SlotAssignment } from './DeckState.js';
import { encodeLayoutDocument, parseLayoutDocument } from './LayoutDocument.js';

function slotsOf(...assigned: readonly (string | null)[]): SlotAssignment[] {
  return [...assigned, ...new Array<SlotAssignment>(DeckLayout.slotCount - assigned.length).fill(null)];
}

function slotTextsWith(invalidEntry: unknown, slotIndex: number): string {
  const slots: unknown[] = slotsOf();
  slots[slotIndex] = invalidEntry;
  return JSON.stringify({ slots });
}

const INVALID_ENTRY_MESSAGES: readonly (readonly [unknown, string])[] = [
  ['', ''],
  ['Quantum-Travel', 'Quantum-Travel'],
  ['quantum_travel', 'quantum_travel'],
  [' quantum-travel', ' quantum-travel'],
  [42, '42'],
  [true, 'true'],
  [{}, '{}'],
  [[], '[]'],
];

test('encodes a layout as compact JSON with a slots array', () => {
  const slots = slotsOf('quantum-travel', null, 'gear-toggle');

  assert.equal(
    encodeLayoutDocument(slots),
    '{"slots":["quantum-travel",null,"gear-toggle",null,null,null,null,null,null,null,null,null,null,null,null]}',
  );
});

test('round-trips a layout with nulls and unknown kebab-case ids', () => {
  const slots = slotsOf('quantum-travel', 'not-a-known-type', 'operator-mode-quantum-navigation');

  assert.deepEqual(parseLayoutDocument(encodeLayoutDocument(slots)), slots);
});

test('returns a frozen copy from parse', () => {
  const text = encodeLayoutDocument(slotsOf('gear-toggle'));

  const parsed = parseLayoutDocument(text);
  const again = parseLayoutDocument(text);

  assert.ok(Object.isFrozen(parsed));
  assert.notEqual(parsed, again);
  assert.throws(() => {
    (parsed as SlotAssignment[])[0] = null;
  }, TypeError);
});

test('accepts null entries and an unknown kebab-case id without an allowlist', () => {
  const slots = [...new Array<SlotAssignment>(DeckLayout.slotCount - 1).fill(null), 'future-button-2'];

  assert.deepEqual(parseLayoutDocument(JSON.stringify({ slots })), slots);
});

test('rejects invalid JSON with the parse error as cause', () => {
  for (const text of ['', '{"slots":[', 'not json']) {
    assert.throws(
      () => parseLayoutDocument(text),
      (error: Error) => {
        const cause = (error as Error & { cause?: unknown }).cause;
        return error.message === 'Deck layout is not valid JSON.' && cause instanceof SyntaxError;
      },
      `expected "${text}" to throw`,
    );
  }
});

test('rejects a layout that is not a JSON object', () => {
  for (const text of ['[]', '"slots"', '15', 'null', 'true']) {
    assert.throws(
      () => parseLayoutDocument(text),
      (error: Error) => error.message === 'Deck layout must be a JSON object.',
      `expected "${text}" to throw`,
    );
  }
});

test('rejects a missing or non-array slots field with the same message', () => {
  for (const text of ['{}', '{"slots":null}', '{"slots":"text"}', '{"slots":{}}', '{"slots":15}']) {
    assert.throws(
      () => parseLayoutDocument(text),
      (error: Error) =>
        error.message === 'Deck layout field "slots" must be an array of 15 slots, received 0.',
      `expected "${text}" to throw`,
    );
  }
});

test('rejects a slots array of the wrong length', () => {
  for (const [count, message] of [
    [0, 'received 0'],
    [14, 'received 14'],
    [16, 'received 16'],
  ] as const) {
    const text = JSON.stringify({ slots: new Array<SlotAssignment>(count).fill(null) });

    assert.throws(
      () => parseLayoutDocument(text),
      (error: Error) => error.message === `Deck layout field "slots" must be an array of 15 slots, ${message}.`,
      `expected ${count} entries to throw`,
    );
  }
});

test('rejects invalid slot entries in a document naming the 1-based slot and the value', () => {
  for (const [entry, described] of INVALID_ENTRY_MESSAGES) {
    assert.throws(
      () => parseLayoutDocument(slotTextsWith(entry, 1)),
      (error: Error) =>
        error.message ===
        `Slot 2 in a deck layout must be null or a kebab-case button type id, got "${described}".`,
      `expected ${JSON.stringify(entry)} to throw`,
    );
  }
  assert.throws(
    () => parseLayoutDocument(slotTextsWith('', 0)),
    (error: Error) =>
      error.message === 'Slot 1 in a deck layout must be null or a kebab-case button type id, got "".',
  );
});

test('encode rejects a layout with a wrong slot count', () => {
  for (const count of [0, 14, 16]) {
    const slots = new Array<SlotAssignment>(count).fill(null);

    assert.throws(
      () => encodeLayoutDocument(slots),
      (error: Error) => error.message === `A deck layout requires 15 slots, received ${count}.`,
      `expected ${count} slots to throw`,
    );
  }
});

test('encode rejects the same invalid entries parse rejects', () => {
  for (const [entry, described] of INVALID_ENTRY_MESSAGES) {
    const slots: unknown[] = slotsOf();
    slots[1] = entry;

    assert.throws(
      () => encodeLayoutDocument(slots as SlotAssignment[]),
      (error: Error) =>
        error.message ===
        `Slot 2 in a deck layout must be null or a kebab-case button type id, got "${described}".`,
      `expected ${JSON.stringify(entry)} to throw`,
    );
  }
  const firstSlot: unknown[] = slotsOf();
  firstSlot[0] = 'Quantum-Travel';
  assert.throws(
    () => encodeLayoutDocument(firstSlot as SlotAssignment[]),
    (error: Error) =>
      error.message ===
      'Slot 1 in a deck layout must be null or a kebab-case button type id, got "Quantum-Travel".',
  );
});
