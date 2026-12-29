import type StateStreamConnection from '../../../Core/Web/StateStreamConnection.js';

type StateStreamMessageListener = (text: string) => void;
type StateStreamSignalListener = () => void;

const CONNECT_ONCE_ERROR = 'BrowserStateConnection.connect() may only be called once';

export default class BrowserStateConnection implements StateStreamConnection {
  private readonly url: string;
  private readonly openListeners: StateStreamSignalListener[] = [];
  private readonly messageListeners: StateStreamMessageListener[] = [];
  private readonly closeListeners: StateStreamSignalListener[] = [];
  private socket: WebSocket | undefined;
  private quiet = false;
  private closeReported = false;

  constructor(url: string) {
    this.url = url;
  }

  onOpen(listener: StateStreamSignalListener): void {
    this.openListeners.push(listener);
  }

  onMessage(listener: StateStreamMessageListener): void {
    this.messageListeners.push(listener);
  }

  onClose(listener: StateStreamSignalListener): void {
    this.closeListeners.push(listener);
  }

  connect(): void {
    if (this.socket !== undefined) {
      throw new Error(CONNECT_ONCE_ERROR);
    }
    const socket = new WebSocket(this.url);
    this.socket = socket;
    socket.addEventListener('open', () => this.reportOpen());
    socket.addEventListener('message', (event) => {
      if (!this.quiet) {
        deliverTextMessage(event, this.messageListeners);
      }
    });
    socket.addEventListener('close', () => this.reportClose());
  }

  close(): void {
    this.quiet = true;
    this.socket?.close();
  }

  private reportOpen(): void {
    if (this.quiet) {
      return;
    }
    for (const listener of this.openListeners) {
      listener();
    }
  }

  private reportClose(): void {
    if (this.quiet || this.closeReported) {
      return;
    }
    this.closeReported = true;
    for (const listener of this.closeListeners) {
      listener();
    }
  }
}

function deliverTextMessage(
  event: MessageEvent<unknown>,
  listeners: readonly StateStreamMessageListener[],
): void {
  if (typeof event.data !== 'string') {
    return;
  }
  for (const listener of listeners) {
    listener(event.data);
  }
}
