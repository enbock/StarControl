import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import type WebServer from '../../../Core/Web/WebServer.js';

export interface NodeWebServerOptions {
  readonly host: string;
  readonly port: number;
  readonly requestHandler: HttpRequestHandler;
}

const REQUEST_BASE = 'http://localhost';
const INTERNAL_ERROR_STATUS = 500;
const INTERNAL_ERROR_BODY = 'Internal error';

export default class NodeWebServer implements WebServer {
  private readonly options: NodeWebServerOptions;
  private server: http.Server | undefined;

  constructor(options: NodeWebServerOptions) {
    this.options = options;
  }

  start(): Promise<void> {
    const server = http.createServer((request, response) => {
      this.answer(request, response);
    });
    this.server = server;
    return new Promise<void>((resolve, reject) => {
      const handleError = (error: Error): void => {
        server.off('listening', handleListening);
        this.server = undefined;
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
