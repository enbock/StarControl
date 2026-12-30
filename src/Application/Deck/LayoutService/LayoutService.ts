import type DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type LayoutStorage from '../../../Core/Deck/LayoutStorage.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';

export type LayoutStartSource = 'saved' | 'seed' | 'unset' | 'migrated';

export default class LayoutService {
  private readonly store: DeckStateStore;
  private readonly storage: LayoutStorage;
  private queue: Promise<void> = Promise.resolve();

  constructor(store: DeckStateStore, storage: LayoutStorage) {
    this.store = store;
    this.storage = storage;
  }

  async start(seed: readonly SlotAssignment[] | undefined): Promise<LayoutStartSource> {
    const saved = await this.storage.read();
    if (saved !== undefined) {
      this.store.changeSlots(saved.slots);
      return saved.migrated ? 'migrated' : 'saved';
    }
    if (seed !== undefined) {
      this.store.changeSlots(seed);
      return 'seed';
    }
    return 'unset';
  }

  save(slots: readonly SlotAssignment[]): Promise<void> {
    const run = this.queue.then(() => this.writeThenApply(slots));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async writeThenApply(slots: readonly SlotAssignment[]): Promise<void> {
    await this.storage.write(slots);
    this.store.changeSlots(slots);
  }
}
