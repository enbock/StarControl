import type { SlotAssignment } from './DeckState.js';

export interface StoredLayout {
  readonly slots: readonly SlotAssignment[];
  readonly migrated: boolean;
}

export default interface LayoutStorage {
  read(): Promise<StoredLayout | undefined>;
  write(slots: readonly SlotAssignment[]): Promise<void>;
}
