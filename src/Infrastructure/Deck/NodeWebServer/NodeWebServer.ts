import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import type WebServer from '../../../Core/Web/WebServer.js';
import NodeStateSocket from './NodeStateSocket.js';

export interface NodeWebServerOptions {
  readonly host: string;
  readonly port: number;
  readonly requestHandler: HttpRequestHandler;
  readonly socketListener: StateSocketListener;
}

const REQUEST_BASE = 'http://localhost';
const STATE_STREAM_PATH = '/state';
const INTERNAL_ERROR_STATUS = 500;
const INTERNAL_ERROR_BODY = 'Internal error';

export default class NodeWebServer implements WebServer {
  private readonly options: NodeWebServerOptions;
  private server: http.Server | undefined;
  private webSocketServer: WebSocketServer | undefined;

  constructor(options: NodeWebServerOptions) {
    this.options = options;
  }

  start(): Promise<void> {
    const server = http.createServer((request, response) => {
      this.answer(request, response);
    });
    const webSocketServer = new WebSocketServer({ noServer: true });
    server.on('upgrade', (request, socket, head) => {
      this.upgrade(webSocketServer, request, socket, head);
    });
    this.server = server;
    this.webSocketServer = webSocketServer;
    return new Promise<void>((resolve, reject) => {
      const handleError = (error: Error): void => {
        server.off('listening', handleListening);
        this.server = undefined;
        this.webSocketServer = undefined;
        reject(error);
      };
      const handleListening = (): void => {
        server.off('error', handleError);
        resolve();
      };
      server.once('error', handleError);
      server.once('listening', handleListening);
      server.listen({ host: this.options.host, port: this.options.port });
    });
  }

  readPort(): number {
    const address = this.server?.address();
    if (address === null || address === undefined || typeof address === 'string') {
      throw new Error('NodeWebServer is not listening');
    }
    return address.port;
  }

  async stop(): Promise<void> {
    const server = this.server;
    if (server === undefined) {
      return;
    }
    this.server = undefined;
    stopWebSocketServer(this.webSocketServer);
    this.webSocketServer = undefined;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error === undefined) {
          resolve();
        } else {
          reject(error);
        }
      });
      server.closeAllConnections();
    });
  }

  private upgrade(webSocketServer: WebSocketServer, request: IncomingMessage, socket: Duplex, head: Buffer): void {
    if (pathnameOf(request.url) !== STATE_STREAM_PATH) {
      socket.destroy();
      return;
    }
    webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
      this.attachWebSocket(webSocket);
    });
  }

  private attachWebSocket(webSocket: WebSocket): void {
    const socket = new NodeStateSocket(webSocket);
    webSocket.on('close', () => {
      this.options.socketListener.closed(socket);
    });
    this.options.socketListener.opened(socket);
  }

  private answer(request: IncomingMessage, response: ServerResponse): void {
    this.createAnswer(request)
      .then((answer) => {
        writeAnswer(response, answer);
      })
      .catch(() => {
        response.destroy();
      });
  }

  private async createAnswer(request: IncomingMessage): Promise<HttpResponse> {
    try {
      return await this.options.requestHandler.handle(toHttpRequest(request));
    } catch {
      return internalErrorAnswer();
    }
  }
}

function stopWebSocketServer(webSocketServer: WebSocketServer | undefined): void {
  if (webSocketServer === undefined) {
    return;
  }
  for (const client of webSocketServer.clients) {
    client.terminate();
  }
  webSocketServer.close();
}

function pathnameOf(url: string | undefined): string | undefined {
  try {
    return new URL(url ?? '/', REQUEST_BASE).pathname;
  } catch {
    return undefined;
  }
}

function toHttpRequest(request: IncomingMessage): HttpRequest {
  return {
    method: request.method ?? '',
    path: new URL(request.url ?? '/', REQUEST_BASE).pathname,
  };
}

function internalErrorAnswer(): HttpResponse {
  return {
    status: INTERNAL_ERROR_STATUS,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    body: INTERNAL_ERROR_BODY,
  };
}

function writeAnswer(response: ServerResponse, answer: HttpResponse): void {
  response.writeHead(answer.status, { ...answer.headers });
  response.end(typeof answer.body === 'string' ? Buffer.from(answer.body, 'utf8') : answer.body);
}
