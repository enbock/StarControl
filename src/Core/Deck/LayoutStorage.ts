import type { SlotAssignment } from './DeckState.js';

export default interface LayoutStorage {
  read(): Promise<readonly SlotAssignment[] | undefined>;
  write(slots: readonly SlotAssignment[]): Promise<void>;
}
