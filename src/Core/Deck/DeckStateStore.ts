import DeckLayout from './DeckLayout.js';
import type DeckState from './DeckState.js';
import {
  createEmptyDeckState,
  type DeckStateListener,
  type SlotAssignment,
  type Unsubscribe,
} from './DeckState.js';

export default class DeckStateStore {
  private state: DeckState = createEmptyDeckState();
  private readonly listeners = new Set<DeckStateListener>();

  readState(): DeckState {
    return this.state;
  }

  changeSlots(slots: readonly SlotAssignment[]): void {
    assertValidSlots(slots);
    const nextState = createState(this.state.revision + 1, slots);
    this.state = nextState;
    notify(this.listeners, nextState);
  }

  subscribe(listener: DeckStateListener): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

function createState(revision: number, slots: readonly SlotAssignment[]): DeckState {
  return Object.freeze({ revision, slots: Object.freeze([...slots]) });
}

function notify(listeners: ReadonlySet<DeckStateListener>, state: DeckState): void {
  for (const listener of [...listeners]) {
    listener(state);
  }
}

function assertValidSlots(slots: readonly SlotAssignment[]): void {
  if (slots.length !== DeckLayout.slotCount) {
    throw new Error(`Deck state requires ${DeckLayout.slotCount} slots, received ${slots.length}.`);
  }
  const invalidIndex = slots.findIndex(isInvalidAssignment);
  if (invalidIndex !== -1) {
    throw new Error(`Slot ${invalidIndex} must be null or a non-empty button type id.`);
  }
}

function isInvalidAssignment(assignment: SlotAssignment): boolean {
  return assignment !== null && (typeof assignment !== 'string' || assignment.length === 0);
}
