import type { SlotAssignment } from './DeckState.js';

export type LayoutSaveOutcome = 'saved' | 'failed';

export default interface LayoutClient {
  saveLayout(slots: readonly SlotAssignment[]): Promise<LayoutSaveOutcome>;
}
