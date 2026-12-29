import DeckLayout from './DeckLayout.js';
import type ButtonTypeId from './ButtonTypeId.js';

export type SlotAssignment = ButtonTypeId | null;

export type DeckStateListener = (state: DeckState) => void;

export type Unsubscribe = () => void;

export default interface DeckState {
  readonly revision: number;
  readonly slots: readonly SlotAssignment[];
}

export function createEmptyDeckState(): DeckState {
  return { revision: 0, slots: createEmptySlots() };
}

function createEmptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(DeckLayout.slotCount).fill(null);
}
