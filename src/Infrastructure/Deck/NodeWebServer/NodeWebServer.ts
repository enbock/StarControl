import http from 'node:http';
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http';
import https from 'node:https';
import { X509Certificate } from 'node:crypto';
import type { Duplex } from 'node:stream';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import type WebServer from '../../../Core/Web/WebServer.js';
import NodeStateSocket from './NodeStateSocket.js';
import type { TlsCredentials } from './TlsCredentials.js';
import isAdmittedWebRequest from './WebRequestAdmission.js';
import type { WebRequestAdmissionOptions } from './WebRequestAdmission.js';

export interface NodeWebServerOptions {
  readonly host: string;
  readonly port: number;
  readonly requestHandler: HttpRequestHandler;
  readonly socketListener: StateSocketListener;
  readonly maxStateClients?: number;
  readonly tls?: TlsCredentials;
}

type RequestBodyRead =
  | { readonly kind: 'complete'; readonly body: string }
  | { readonly kind: 'too-large' }
  | { readonly kind: 'aborted' };

const REQUEST_BASE = 'http://localhost';
const STATE_STREAM_PATH = '/state';
const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
const FORBIDDEN_STATUS = 403;
const FORBIDDEN_BODY = 'Forbidden';
const PAYLOAD_TOO_LARGE_STATUS = 413;
const PAYLOAD_TOO_LARGE_BODY = 'Payload Too Large';
const INTERNAL_ERROR_STATUS = 500;
const INTERNAL_ERROR_BODY = 'Internal error';
const MAX_REQUEST_BODY_BYTES = 1024;
const STATE_MAX_PAYLOAD_BYTES = 1024;
const DEFAULT_MAX_STATE_CLIENTS = 8;
const FORBIDDEN_RESPONSE = 'HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n';
const SERVICE_UNAVAILABLE_RESPONSE = 'HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n';

export default class NodeWebServer implements WebServer {
  private readonly options: NodeWebServerOptions;
  private readonly maxStateClients: number;
  private server: http.Server | https.Server | undefined;
  private webSocketServer: WebSocketServer | undefined;

  constructor(options: NodeWebServerOptions) {
    this.options = options;
    this.maxStateClients = options.maxStateClients ?? DEFAULT_MAX_STATE_CLIENTS;
    if (!isPositiveInteger(this.maxStateClients)) {
      throw new Error('maxStateClients must be a positive integer');
    }
  }

  start(): Promise<void> {
    const tls = this.options.tls;
    const admissionOptions = admissionOptionsFor(tls);
    const handleRequest = (request: IncomingMessage, response: ServerResponse): void => {
      this.answer(request, response, admissionOptions);
    };
    const server = tls === undefined
      ? http.createServer(handleRequest)
      : https.createServer({ cert: tls.cert, key: tls.key }, handleRequest);
    const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: STATE_MAX_PAYLOAD_BYTES });
    server.on('upgrade', (request, socket, head) => {
      this.upgrade(webSocketServer, request, socket, head, admissionOptions);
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

  private upgrade(
    webSocketServer: WebSocketServer,
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    admissionOptions: WebRequestAdmissionOptions,
  ): void {
    if (pathnameOf(request.url) !== STATE_STREAM_PATH) {
      socket.destroy();
      return;
    }
    if (!isAdmittedWebRequest(request, admissionOptions)) {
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

  private answer(request: IncomingMessage, response: ServerResponse, admissionOptions: WebRequestAdmissionOptions): void {
    this.respond(request, response, admissionOptions).catch(() => {
      response.destroy();
    });
  }

  private async respond(
    request: IncomingMessage,
    response: ServerResponse,
    admissionOptions: WebRequestAdmissionOptions,
  ): Promise<void> {
    if (!isAdmittedWebRequest(request, admissionOptions)) {
      writeAnswer(response, textAnswer(FORBIDDEN_STATUS, FORBIDDEN_BODY));
      return;
    }
    const requestBody = await readRequestBody(request);
    if (requestBody.kind === 'too-large') {
      writeAnswer(response, payloadTooLargeAnswer(), () => request.destroy());
      return;
    }
    if (requestBody.kind === 'aborted') {
      response.destroy();
      return;
    }
    writeAnswer(response, await this.createAnswer(request, requestBody.body));
  }

  private async createAnswer(request: IncomingMessage, body: string): Promise<HttpResponse> {
    try {
      return await this.options.requestHandler.handle(toHttpRequest(request, body));
    } catch {
      return textAnswer(INTERNAL_ERROR_STATUS, INTERNAL_ERROR_BODY);
    }
  }
}

function admissionOptionsFor(tls: TlsCredentials | undefined): WebRequestAdmissionOptions {
  if (tls === undefined) {
    return { scheme: 'http' };
  }
  const certificate = new X509Certificate(tls.cert);
  return {
    scheme: 'https',
    checkHost: (hostname) => certificate.checkHost(hostname, { subject: 'never' }) !== undefined,
  };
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

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

function readRequestBody(request: IncomingMessage): Promise<RequestBodyRead> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    const settle = (result: RequestBodyRead): void => {
      if (settled) {
        return;
      }
      settled = true;
      request.off('data', handleData);
      request.off('end', handleEnd);
      request.off('error', handleAborted);
      request.off('close', handleAborted);
      resolve(result);
    };
    const handleData = (chunk: Buffer): void => {
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        settle({ kind: 'too-large' });
        return;
      }
      chunks.push(chunk);
    };
    const handleEnd = (): void => {
      settle({ kind: 'complete', body: Buffer.concat(chunks).toString('utf8') });
    };
    const handleAborted = (): void => {
      settle({ kind: 'aborted' });
    };
    request.on('data', handleData);
    request.on('end', handleEnd);
    request.on('error', handleAborted);
    request.on('close', handleAborted);
  });
}

function toHttpRequest(request: IncomingMessage, body: string): HttpRequest {
  return {
    method: request.method ?? '',
    path: new URL(request.url ?? '/', REQUEST_BASE).pathname,
    headers: stringHeaders(request.headers),
    body,
  };
}

function stringHeaders(headers: IncomingHttpHeaders): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      result[name.toLowerCase()] = value;
    }
  }
  return result;
}

function textAnswer(status: number, body: string): HttpResponse {
  return {
    status,
    headers: { 'Content-Type': TEXT_CONTENT_TYPE },
    body,
  };
}

function payloadTooLargeAnswer(): HttpResponse {
  return {
    status: PAYLOAD_TOO_LARGE_STATUS,
    headers: { 'Content-Type': TEXT_CONTENT_TYPE, Connection: 'close' },
    body: PAYLOAD_TOO_LARGE_BODY,
  };
}

function writeAnswer(response: ServerResponse, answer: HttpResponse, afterWrite?: () => void): void {
  response.writeHead(answer.status, { ...answer.headers });
  const body = typeof answer.body === 'string' ? Buffer.from(answer.body, 'utf8') : answer.body;
  response.end(body, afterWrite);
}
