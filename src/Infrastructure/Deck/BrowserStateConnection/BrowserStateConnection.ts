import type StateStreamConnection from '../../../Core/Web/StateStreamConnection.js';

type StateStreamMessageListener = (text: string) => void;

export default class BrowserStateConnection implements StateStreamConnection {
  private readonly url: string;
  private readonly messageListeners: StateStreamMessageListener[] = [];
  private socket: WebSocket | undefined;

  constructor(url: string) {
    this.url = url;
  }

  onMessage(listener: StateStreamMessageListener): void {
    this.messageListeners.push(listener);
  }

  connect(): void {
    const socket = new WebSocket(this.url);
    this.socket = socket;
    socket.addEventListener('message', (event) => deliverTextMessage(event, this.messageListeners));
  }

  close(): void {
    this.socket?.close();
  }
}

function deliverTextMessage(event: MessageEvent<unknown>, listeners: readonly StateStreamMessageListener[]): void {
  if (typeof event.data !== 'string') {
    return;
  }
  for (const listener of listeners) {
    listener(event.data);
  }
}
