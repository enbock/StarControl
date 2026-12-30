import assert from 'node:assert/strict';
import test from 'node:test';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type LayoutStorage from '../../../Core/Deck/LayoutStorage.js';
import type { StoredLayout } from '../../../Core/Deck/LayoutStorage.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import LayoutService from './LayoutService.js';
import type { LayoutStartSource } from './LayoutService.js';

function slotsOf(...assigned: readonly (string | null)[]): SlotAssignment[] {
  return [...assigned, ...new Array<SlotAssignment>(DeckLayout.slotCount - assigned.length).fill(null)];
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

class RecordingStorage implements LayoutStorage {
  readonly writes: (readonly SlotAssignment[])[] = [];
  saved: StoredLayout | undefined;
  writeDelayMs = 0;
  failNextWrite = false;
  maxActiveWrites = 0;
  private activeWrites = 0;
  private readonly events: string[];

  constructor(events: string[], saved?: StoredLayout) {
    this.events = events;
    this.saved = saved;
  }

  async read(): Promise<StoredLayout | undefined> {
    this.events.push('read');
    return this.saved;
  }

  async write(slots: readonly SlotAssignment[]): Promise<void> {
    this.activeWrites += 1;
    this.maxActiveWrites = Math.max(this.maxActiveWrites, this.activeWrites);
    this.events.push('write');
    try {
      if (this.writeDelayMs > 0) {
        await delay(this.writeDelayMs);
      }
      if (this.failNextWrite) {
        this.failNextWrite = false;
        throw new Error('disk full');
      }
      this.writes.push(slots);
      this.saved = { slots, migrated: false };
    } finally {
      this.activeWrites -= 1;
    }
  }
}

interface LayoutFixture {
  readonly store: DeckStateStore;
  readonly storage: RecordingStorage;
  readonly service: LayoutService;
  readonly events: string[];
  readonly changedSlots: (readonly SlotAssignment[])[];
}

function createFixture(saved?: StoredLayout): LayoutFixture {
  const events: string[] = [];
  const changedSlots: (readonly SlotAssignment[])[] = [];
  const store = new DeckStateStore();
  store.subscribe((state) => {
    events.push('change');
    changedSlots.push(state.slots);
  });
  const storage = new RecordingStorage(events, saved);
  return { store, storage, service: new LayoutService(store, storage), events, changedSlots };
}

test('applies the saved layout over the seed and never writes', async () => {
  const saved = slotsOf('decouple-toggle', 'gear-toggle');
  const seed = slotsOf('quantum-travel');
  const { store, storage, service } = createFixture({ slots: saved, migrated: false });

  const source: LayoutStartSource = await service.start(seed);

  assert.equal(source, 'saved');
  assert.deepEqual(store.readState().slots, saved);
  assert.equal(store.readState().revision, 1);
  assert.deepEqual(storage.writes, []);
});

test('applies a migrated saved layout over the seed and reports migrated', async () => {
  const saved = slotsOf('decouple-toggle', 'gear-toggle');
  const seed = slotsOf('quantum-travel');
  const { store, storage, service } = createFixture({ slots: saved, migrated: true });

  const source: LayoutStartSource = await service.start(seed);

  assert.equal(source, 'migrated');
  assert.deepEqual(store.readState().slots, saved);
  assert.equal(store.readState().revision, 1);
  assert.deepEqual(storage.writes, []);
});

test('applies the seed without writing when no layout is saved', async () => {
  const seed = slotsOf('quantum-travel');
  const { store, storage, service } = createFixture();

  const source: LayoutStartSource = await service.start(seed);

  assert.equal(source, 'seed');
  assert.deepEqual(store.readState().slots, seed);
  assert.equal(store.readState().revision, 1);
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.saved, undefined);
});

test('leaves the deck unchanged when neither a saved layout nor a seed exists', async () => {
  const { store, storage, service } = createFixture();

  const source: LayoutStartSource = await service.start(undefined);

  assert.equal(source, 'unset');
  assert.deepEqual(store.readState().slots, slotsOf());
  assert.equal(store.readState().revision, 0);
  assert.deepEqual(storage.writes, []);
});

test('writes the layout file before changing the store', async () => {
  const layout = slotsOf('gear-toggle');
  const { store, storage, service, events, changedSlots } = createFixture();

  await service.save(layout);

  assert.deepEqual(events, ['write', 'change']);
  assert.deepEqual(storage.writes, [layout]);
  assert.deepEqual(changedSlots, [layout]);
  assert.deepEqual(store.readState().slots, layout);
  assert.equal(store.readState().revision, 1);
});

test('rejects a failed write without changing the store and keeps the next save working', async () => {
  const failed = slotsOf('gear-toggle');
  const { store, storage, service, events } = createFixture();
  storage.failNextWrite = true;

  await assert.rejects(service.save(failed), { message: 'disk full' });

  assert.deepEqual(events, ['write']);
  assert.deepEqual(store.readState().slots, slotsOf());
  assert.equal(store.readState().revision, 0);
  assert.deepEqual(storage.writes, []);

  const next = slotsOf('decouple-toggle');
  await service.save(next);

  assert.deepEqual(storage.writes, [next]);
  assert.deepEqual(store.readState().slots, next);
  assert.equal(store.readState().revision, 1);
});

test('rejects only its own caller when a queued save fails', async () => {
  const failed = slotsOf('gear-toggle');
  const accepted = slotsOf('decouple-toggle');
  const { store, storage, service } = createFixture();
  storage.failNextWrite = true;

  const firstSave = service.save(failed);
  const secondSave = service.save(accepted);

  await assert.rejects(firstSave, { message: 'disk full' });
  await secondSave;

  assert.deepEqual(storage.writes, [accepted]);
  assert.deepEqual(store.readState().slots, accepted);
  assert.equal(store.readState().revision, 1);
});

test('serialises concurrent saves in call order', async () => {
  const first = slotsOf('quantum-travel');
  const second = slotsOf('gear-toggle');
  const third = slotsOf('decouple-toggle');
  const { store, storage, service, events, changedSlots } = createFixture();
  storage.writeDelayMs = 5;

  await Promise.all([service.save(first), service.save(second), service.save(third)]);

  assert.equal(storage.maxActiveWrites, 1);
  assert.deepEqual(storage.writes, [first, second, third]);
  assert.deepEqual(changedSlots, [first, second, third]);
  assert.deepEqual(events, ['write', 'change', 'write', 'change', 'write', 'change']);
  assert.deepEqual(store.readState().slots, third);
  assert.equal(store.readState().revision, 3);
});
