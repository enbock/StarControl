import assert from 'node:assert/strict';
import test from 'node:test';
import { isButtonTypeId } from '../../../../../Core/Deck/ButtonTypeId.js';
import type { FuelEntry, FuelKind } from './fuelCatalog.js';
import fuelEntryFor, { FUEL_BUTTON_TYPES, FUEL_ENTRIES } from './fuelCatalog.js';

const FUEL_KINDS: readonly FuelKind[] = ['hydrogen', 'quantum'];

const EXPECTED_ENTRIES: readonly FuelEntry[] = [
  { kind: 'hydrogen', type: 'h2-fuel', caption: 'H2 FUEL', title: 'H2 Fuel' },
  { kind: 'quantum', type: 'qt-fuel', caption: 'QT FUEL', title: 'QT Fuel' },
];

test('lists the two fuel entries in the order hydrogen then quantum', () => {
  assert.deepEqual(
    FUEL_ENTRIES.map((entry) => entry.kind),
    FUEL_KINDS,
  );
  assert.equal(FUEL_ENTRIES.length, 2);
});

test('every fuel entry carries its type id, caption and title', () => {
  assert.deepEqual(FUEL_ENTRIES, EXPECTED_ENTRIES);
});

test('the type ids, captions and titles are pairwise unique', () => {
  for (const values of [
    FUEL_ENTRIES.map((entry) => entry.type),
    FUEL_ENTRIES.map((entry) => entry.caption),
    FUEL_ENTRIES.map((entry) => entry.title),
  ]) {
    assert.equal(new Set(values).size, FUEL_ENTRIES.length, values.join(', '));
  }
});

test('every fuel type id is a kebab-case button type id', () => {
  for (const entry of FUEL_ENTRIES) {
    assert.equal(isButtonTypeId(entry.type), true, entry.kind);
  }
});

test('FUEL_BUTTON_TYPES mirrors the entries in order', () => {
  assert.deepEqual(
    FUEL_BUTTON_TYPES,
    FUEL_ENTRIES.map((entry) => entry.type),
  );
});

test('fuelEntryFor returns the entry of each kind', () => {
  for (const [index, kind] of FUEL_KINDS.entries()) {
    assert.equal(fuelEntryFor(kind), FUEL_ENTRIES[index], kind);
  }
});

test('fuelEntryFor throws for an unknown fuel kind', () => {
  assert.throws(
    () => fuelEntryFor('plasma' as unknown as FuelKind),
    (error: unknown) => error instanceof Error && error.message === 'Unknown fuel kind "plasma".',
  );
});

test('the entries and the list are frozen', () => {
  assert.equal(Object.isFrozen(FUEL_ENTRIES), true);
  assert.equal(Object.isFrozen(FUEL_BUTTON_TYPES), true);
  for (const entry of FUEL_ENTRIES) {
    assert.equal(Object.isFrozen(entry), true, entry.kind);
  }
});

test('the catalog module builds its entries without a document', () => {
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
  assert.deepEqual(fuelEntryFor('quantum'), EXPECTED_ENTRIES[1]);
});
