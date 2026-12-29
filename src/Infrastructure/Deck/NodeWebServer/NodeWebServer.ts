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
  readonly maxStateClients?: number;
}

const REQUEST_BASE = 'http://localhost';
const STATE_STREAM_PATH = '/state';
const INTERNAL_ERROR_STATUS = 500;
const INTERNAL_ERROR_BODY = 'Internal error';
const STATE_MAX_PAYLOAD_BYTES = 1024;
const DEFAULT_MAX_STATE_CLIENTS = 8;
const ACCEPTED_ORIGIN_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);
const FORBIDDEN_RESPONSE = 'HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n';
const SERVICE_UNAVAILABLE_RESPONSE = 'HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n';

export default class NodeWebServer implements WebServer {
  private readonly options: NodeWebServerOptions;
  private readonly maxStateClients: number;
  private server: http.Server | undefined;
  private webSocketServer: WebSocketServer | undefined;

  constructor(options: NodeWebServerOptions) {
    this.options = options;
    this.maxStateClients = options.maxStateClients ?? DEFAULT_MAX_STATE_CLIENTS;
    if (!isPositiveInteger(this.maxStateClients)) {
      throw new Error('maxStateClients must be a positive integer');
    }
  }

  start(): Promise<void> {
    const server = http.createServer((request, response) => {
      this.answer(request, response);
    });
    const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: STATE_MAX_PAYLOAD_BYTES });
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
    if (!isAcceptedOrigin(request)) {
      socket.end(FORBIDDEN_RESPONSE);
      return;
    }
    if (webSocketServer.clients.size >= this.maxStateClients) {
      socket.end(SERVICE_UNAVAILABLE_RESPONSE);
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

function isAcceptedOrigin(request: IncomingMessage): boolean {
  const origin = request.headers.origin;
  if (origin === undefined) {
    return true;
  }
  if (typeof origin !== 'string') {
    return false;
  }
  const url = parseUrl(origin);
  if (url === undefined || !ACCEPTED_ORIGIN_PROTOCOLS.has(url.protocol)) {
    return false;
  }
  return url.origin === origin && url.host === String(request.headers.host).toLowerCase();
}

function parseUrl(text: string): URL | undefined {
  try {
    return new URL(text);
  } catch {
    return undefined;
  }
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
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
