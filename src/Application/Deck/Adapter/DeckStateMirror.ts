import type DeckState from '../../../Core/Deck/DeckState.js';
import type { DeckStateListener, Unsubscribe } from '../../../Core/Deck/DeckState.js';
import type StateStreamConnection from '../../../Core/Web/StateStreamConnection.js';
import type StateMessageCodec from '../StateMessageCodec/StateMessageCodec.js';

interface Subscription {
  readonly listener: DeckStateListener;
}

export default class DeckStateMirror {
  private readonly connection: StateStreamConnection;
  private readonly codec: StateMessageCodec;
  private readonly subscriptions = new Set<Subscription>();
  private state: DeckState | undefined;

  constructor(connection: StateStreamConnection, codec: StateMessageCodec) {
    this.connection = connection;
    this.codec = codec;
  }

  start(): void {
    this.connection.onMessage((text) => this.receive(text));
    this.connection.connect();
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

  private receive(text: string): void {
    const state = this.codec.decode(text).state;
    this.state = state;
    for (const subscription of [...this.subscriptions]) {
      subscription.listener(state);
    }
  }
}
