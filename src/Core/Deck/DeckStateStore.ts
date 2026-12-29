import DeckLayout from './DeckLayout.js';
import type DeckState from './DeckState.js';
import {
  createEmptyDeckState,
  type DeckStateListener,
  type SlotAssignment,
  type Unsubscribe,
} from './DeckState.js';

interface Subscription {
  readonly listener: DeckStateListener;
}

export default class DeckStateStore {
  private state: DeckState = createEmptyDeckState();
  private readonly subscriptions = new Set<Subscription>();

  readState(): DeckState {
    return this.state;
  }

  changeSlots(slots: readonly SlotAssignment[]): void {
    assertValidSlots(slots);
    const nextState = createState(this.state.revision + 1, slots);
    this.state = nextState;
    notify(this.subscriptions, nextState);
  }

  subscribe(listener: DeckStateListener): Unsubscribe {
    const subscription: Subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }
}

function createState(revision: number, slots: readonly SlotAssignment[]): DeckState {
  return Object.freeze({ revision, slots: Object.freeze([...slots]) });
}

function notify(subscriptions: ReadonlySet<Subscription>, state: DeckState): void {
  const failures = collectListenerFailures(subscriptions, state);
  if (failures.length > 0) {
    throw new AggregateError(failures, `${failures.length} deck state listener(s) failed.`);
  }
}

function collectListenerFailures(subscriptions: ReadonlySet<Subscription>, state: DeckState): unknown[] {
  const failures: unknown[] = [];
  for (const subscription of [...subscriptions]) {
    try {
      subscription.listener(state);
    } catch (error) {
      failures.push(error);
    }
  }
  return failures;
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
