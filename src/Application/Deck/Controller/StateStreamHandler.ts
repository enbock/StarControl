import type DeckState from '../../../Core/Deck/DeckState.js';
import type DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type StateSocket from '../../../Core/Web/StateSocket.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import type StateMessageCodec from '../StateMessageCodec/StateMessageCodec.js';

export default class StateStreamHandler implements StateSocketListener {
  private readonly store: DeckStateStore;
  private readonly codec: StateMessageCodec;
  private readonly sockets = new Set<StateSocket>();

  constructor(store: DeckStateStore, codec: StateMessageCodec) {
    this.store = store;
    this.codec = codec;
    store.subscribe((state) => this.broadcast(state));
  }

  opened(socket: StateSocket): void {
    this.sockets.add(socket);
    this.sendSnapshot(socket, this.codec.encode(this.store.readState()));
  }

  closed(socket: StateSocket): void {
    this.sockets.delete(socket);
  }

  private broadcast(state: DeckState): void {
    const text = this.codec.encode(state);
    for (const socket of [...this.sockets]) {
      this.sendSnapshot(socket, text);
    }
  }

  private sendSnapshot(socket: StateSocket, text: string): void {
    try {
      socket.send(text);
    } catch {
      this.dropSocket(socket);
    }
  }

  private dropSocket(socket: StateSocket): void {
    this.sockets.delete(socket);
    try {
      socket.close();
    } catch {
      return;
    }
  }
}
