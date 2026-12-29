import type DeckState from '../../../Core/Deck/DeckState.js';
import type { DeckStateListener, Unsubscribe } from '../../../Core/Deck/DeckState.js';
import type StateMessageCodec from '../StateMessageCodec/StateMessageCodec.js';

interface Subscription {
  readonly listener: DeckStateListener;
}

export default class DeckStateMirror {
  private readonly codec: StateMessageCodec;
  private readonly subscriptions = new Set<Subscription>();
  private state: DeckState | undefined;

  constructor(codec: StateMessageCodec) {
    this.codec = codec;
  }

  receive(text: string): void {
    const state = this.codec.decode(text).state;
    this.state = state;
    notify(this.subscriptions, state);
  }

  readState(): DeckState | undefined {
    return this.state;
  }

  subscribe(listener: DeckStateListener): Unsubscribe {
    const subscription: Subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }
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
