import { WebSocket } from 'ws';
import type StateSocket from '../../../Core/Web/StateSocket.js';

export default class NodeStateSocket implements StateSocket {
  private readonly webSocket: WebSocket;

  constructor(webSocket: WebSocket) {
    this.webSocket = webSocket;
    webSocket.on('error', ignoreSocketError);
    webSocket.on('message', ignoreInboundMessage);
  }

  send(text: string): void {
    if (this.webSocket.readyState === WebSocket.OPEN) {
      this.webSocket.send(text);
    }
  }

  close(): void {
    this.webSocket.terminate();
  }
}

function ignoreSocketError(): void {}

function ignoreInboundMessage(): void {}
