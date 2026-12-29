import type ReconnectBackoff from '../../../Core/Time/ReconnectBackoff.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';
import type StateStreamConnection from '../../../Core/Web/StateStreamConnection.js';

type StateStreamMessageListener = (text: string) => void;

interface StateStreamLinkOptions {
  readonly createConnection: () => StateStreamConnection;
  readonly backoff: ReconnectBackoff;
  readonly scheduler: Scheduler;
}

export default class StateStreamLink {
  private readonly createConnection: () => StateStreamConnection;
  private readonly backoff: ReconnectBackoff;
  private readonly scheduler: Scheduler;
  private readonly messageListeners: StateStreamMessageListener[] = [];
  private running = false;
  private attempt = 0;
  private retryToken = 0;
  private connection: StateStreamConnection | undefined;
  private cancelRetry: CancelScheduled | undefined;

  constructor(options: StateStreamLinkOptions) {
    this.createConnection = options.createConnection;
    this.backoff = options.backoff;
    this.scheduler = options.scheduler;
  }

  onMessage(listener: StateStreamMessageListener): void {
    this.messageListeners.push(listener);
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.attempt = 0;
    this.openConnection();
  }

  stop(): void {
    if (!this.running) {
      return;
    }
    this.running = false;
    this.retryToken += 1;
    this.cancelRetry?.();
    this.cancelRetry = undefined;
    const connection = this.connection;
    this.connection = undefined;
    connection?.close();
  }

  private openConnection(): void {
    const connection = this.createConnection();
    this.connection = connection;
    connection.onOpen(() => this.handleOpen(connection));
    connection.onMessage((text) => this.handleMessage(connection, text));
    connection.onClose(() => this.handleClose(connection));
    connection.connect();
  }

  private handleOpen(connection: StateStreamConnection): void {
    if (connection !== this.connection) {
      return;
    }
    this.attempt = 0;
  }

  private handleMessage(connection: StateStreamConnection, text: string): void {
    if (connection !== this.connection) {
      return;
    }
    for (const listener of [...this.messageListeners]) {
      listener(text);
    }
  }

  private handleClose(connection: StateStreamConnection): void {
    if (connection !== this.connection || !this.running) {
      return;
    }
    this.connection = undefined;
    this.scheduleRetry();
  }

  private scheduleRetry(): void {
    const delayMs = this.backoff.delayFor(this.attempt);
    this.attempt += 1;
    const token = ++this.retryToken;
    this.cancelRetry = this.scheduler.schedule(delayMs, () => {
      if (!this.running || token !== this.retryToken) {
        return;
      }
      this.cancelRetry = undefined;
      this.openConnection();
    });
  }
}
