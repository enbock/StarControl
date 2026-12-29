import DeckLayout from './DeckLayout.js';
import type ButtonTypeId from './ButtonTypeId.js';
import { offlineGameState, type GameState } from './GameState.js';

export type SlotAssignment = ButtonTypeId | null;

export type DeckStateListener = (state: DeckState) => void;

export type Unsubscribe = () => void;

export default interface DeckState {
  readonly revision: number;
  readonly slots: readonly SlotAssignment[];
  readonly game: GameState;
}

export function createEmptyDeckState(): DeckState {
  return Object.freeze({
    revision: 0,
    slots: Object.freeze(createEmptySlots()),
    game: offlineGameState(),
  });
}

function createEmptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(DeckLayout.slotCount).fill(null);
}
