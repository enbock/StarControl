import type StateSocket from './StateSocket.js';

export default interface StateSocketListener {
  opened(socket: StateSocket): void;
  closed(socket: StateSocket): void;
}
