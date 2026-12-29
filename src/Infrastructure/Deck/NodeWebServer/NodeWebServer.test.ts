import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import test from 'node:test';
import type { TestContext } from 'node:test';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import NodeWebServer from './NodeWebServer.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const MAX_REQUEST_BODY_BYTES = 1024;

class IgnoringSocketListener implements StateSocketListener {
  opened(): void {}

  closed(): void {}
}

interface TestServer {
  readonly server: NodeWebServer;
  readonly port: number;
  readonly baseUrl: string;
}

interface HttpExchange {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: string;
}

async function startServer(t: TestContext, requestHandler: HttpRequestHandler): Promise<TestServer> {
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler,
    socketListener: new IgnoringSocketListener(),
  });
  await server.start();
  t.after(() => server.stop());
  const port = server.readPort();
  return { server, port, baseUrl: `http://${TEST_HOST}:${port}` };
}

function answering(handler: (request: HttpRequest) => Promise<HttpResponse>): HttpRequestHandler {
  return { handle: handler };
}

function recordingHandler(received: HttpRequest[]): HttpRequestHandler {
  return answering(async (request) => {
    received.push(request);
    return { status: 200, headers: {}, body: 'ok' };
  });
}

function onlyReceived(received: readonly HttpRequest[]): HttpRequest {
  assert.equal(received.length, 1);
  const request = received[0];
  assert.ok(request !== undefined);
  return request;
}

function exchangeHttp(port: number, options: http.RequestOptions, body?: string): Promise<HttpExchange> {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: TEST_HOST, port, ...options }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    request.on('error', reject);
    request.end(body);
  });
}

function exchangeRaw(port: number, requestText: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, TEST_HOST, () => {
      socket.write(requestText);
    });
    socket.setEncoding('utf8');
    let responseText = '';
    socket.on('data', (chunk: string) => {
      responseText += chunk;
    });
    socket.on('end', () => resolve(responseText));
    socket.on('error', reject);
  });
}

test('passes the method, the pathname without query, the headers and an empty body to the request handler', async (t) => {
  const received: HttpRequest[] = [];
  const { baseUrl, port } = await startServer(t, recordingHandler(received));

  const response = await fetch(`${baseUrl}/deck.js?version=1`, { method: 'POST' });
  await response.text();

  const request = onlyReceived(received);
  assert.equal(request.method, 'POST');
  assert.equal(request.path, '/deck.js');
  assert.equal(request.body, '');
  assert.equal(request.headers.host, `${TEST_HOST}:${port}`);
  for (const name of Object.keys(request.headers)) {
    assert.equal(name, name.toLowerCase(), `header name ${name}`);
  }
});

test('passes lower-case headers and the body text to the request handler', async (t) => {
  const received: HttpRequest[] = [];
  const { baseUrl } = await startServer(t, recordingHandler(received));
  const bodyText = '{"command":"gear-toggle","note":"grüße"}';

  const response = await fetch(`${baseUrl}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Deck': 'ready' },
    body: bodyText,
  });
  await response.text();

  const request = onlyReceived(received);
  assert.equal(request.method, 'POST');
  assert.equal(request.path, '/action');
  assert.equal(request.body, bodyText);
  assert.equal(request.headers['content-type'], 'application/json');
  assert.equal(request.headers['x-deck'], 'ready');
});

test('delivers a body of exactly the maximum size to the request handler', async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));
  const bodyText = 'a'.repeat(MAX_REQUEST_BODY_BYTES);

  const exchange = await exchangeHttp(
    port,
    {
      method: 'POST',
      path: '/action',
      headers: { 'Content-Type': 'text/plain', 'Content-Length': String(bodyText.length) },
    },
    bodyText,
  );

  assert.equal(exchange.status, 200);
  assert.equal(onlyReceived(received).body, bodyText);
});

test('answers 413 with a closed connection for a body over the cap', TEST_TIMEOUT, async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));
  const bodyText = 'x'.repeat(MAX_REQUEST_BODY_BYTES + 1);

  const responseText = await exchangeRaw(
    port,
    `POST /action HTTP/1.1\r\nHost: ${TEST_HOST}:${port}\r\nContent-Type: text/plain\r\nContent-Length: ${bodyText.length}\r\n\r\n${bodyText}`,
  );

  assert.ok(responseText.startsWith('HTTP/1.1 413'), responseText);
  assert.ok(responseText.toLowerCase().includes('content-type: text/plain; charset=utf-8'), responseText);
  assert.ok(responseText.toLowerCase().includes('connection: close'), responseText);
  assert.ok(responseText.includes('Payload Too Large'), responseText);
  assert.deepEqual(received, []);
});

test('answers 413 to an oversized chunked body without a Content-Length header', TEST_TIMEOUT, async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));
  const chunk = 'x'.repeat(600);
  const chunkFrame = `${chunk.length.toString(16)}\r\n${chunk}\r\n`;

  const responseText = await exchangeRaw(
    port,
    `POST /action HTTP/1.1\r\nHost: ${TEST_HOST}:${port}\r\nContent-Type: text/plain\r\nTransfer-Encoding: chunked\r\n\r\n${chunkFrame}${chunkFrame}0\r\n\r\n`,
  );

  assert.ok(responseText.startsWith('HTTP/1.1 413'), responseText);
  assert.ok(responseText.includes('Payload Too Large'), responseText);
  assert.deepEqual(received, []);
});

test('caps an oversized body of a GET request the same way', async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));
  const bodyText = 'x'.repeat(MAX_REQUEST_BODY_BYTES + 1);

  const exchange = await exchangeHttp(
    port,
    {
      method: 'GET',
      path: '/',
      headers: { 'Content-Type': 'text/plain', 'Content-Length': String(bodyText.length) },
    },
    bodyText,
  );

  assert.equal(exchange.status, 413);
  assert.equal(exchange.headers.connection, 'close');
  assert.equal(exchange.body, 'Payload Too Large');
  assert.deepEqual(received, []);
});

test('answers 403 to a request whose Host header is not a local host', async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));

  const exchange = await exchangeHttp(port, { method: 'GET', path: '/', headers: { Host: `evil.example:${port}` } });

  assert.equal(exchange.status, 403);
  assert.equal(exchange.headers['content-type'], 'text/plain; charset=utf-8');
  assert.equal(exchange.body, 'Forbidden');
  assert.deepEqual(received, []);
});

test('accepts the Host headers localhost, IPv6 loopback and the default address', async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));

  for (const host of [`localhost:${port}`, `[::1]:${port}`, `${TEST_HOST}:${port}`]) {
    const exchange = await exchangeHttp(port, { method: 'GET', path: '/', headers: { Host: host } });
    assert.equal(exchange.status, 200, `host ${host}`);
  }
  assert.equal(received.length, 3);
});

test('answers 403 to a request without a Host header', TEST_TIMEOUT, async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));

  const responseText = await exchangeRaw(port, 'GET / HTTP/1.0\r\n\r\n');

  assert.ok(responseText.startsWith('HTTP/1.1 403'), responseText);
  assert.ok(responseText.includes('Forbidden'), responseText);
  assert.deepEqual(received, []);
});

test('answers 403 to a request with a mismatching Origin', async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));

  for (const origin of ['http://evil.example', `http://${TEST_HOST}:9999`, 'null']) {
    const exchange = await exchangeHttp(port, { method: 'GET', path: '/', headers: { Origin: origin } });
    assert.equal(exchange.status, 403, `origin ${origin}`);
    assert.equal(exchange.headers['content-type'], 'text/plain; charset=utf-8');
    assert.equal(exchange.body, 'Forbidden');
  }
  assert.deepEqual(received, []);
});

test('accepts a request with an Origin matching the Host header', async (t) => {
  const received: HttpRequest[] = [];
  const { port } = await startServer(t, recordingHandler(received));

  const exchange = await exchangeHttp(port, {
    method: 'GET',
    path: '/',
    headers: { Origin: `http://${TEST_HOST}:${port}` },
  });

  assert.equal(exchange.status, 200);
  assert.equal(received.length, 1);
});

test('answers with the status, headers and text body of the handler', async (t) => {
  const { baseUrl } = await startServer(
    t,
    answering(async () => ({
      status: 201,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Deck': 'ready' },
      body: 'deck',
    })),
  );

  const response = await fetch(`${baseUrl}/`);

  assert.equal(response.status, 201);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(response.headers.get('x-deck'), 'ready');
  assert.equal(await response.text(), 'deck');
});

test('answers with the binary body of the handler', async (t) => {
  const { baseUrl } = await startServer(
    t,
    answering(async () => ({
      status: 200,
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array([0, 1, 2, 255]),
    })),
  );

  const response = await fetch(`${baseUrl}/image.png`);

  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), new Uint8Array([0, 1, 2, 255]));
});

test('answers 500 Internal error when the handler throws', async (t) => {
  const { baseUrl } = await startServer(
    t,
    answering(async () => {
      throw new Error('secret detail');
    }),
  );

  const response = await fetch(`${baseUrl}/`);

  assert.equal(response.status, 500);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), 'Internal error');
});

test('throws when the port is read before the server listens', () => {
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler: answering(async () => ({ status: 200, headers: {}, body: '' })),
    socketListener: new IgnoringSocketListener(),
  });

  assert.throws(() => server.readPort(), Error);
});

test('throws when maxStateClients is not a positive integer', () => {
  const requestHandler = answering(async () => ({ status: 200, headers: {}, body: '' }));
  const socketListener = new IgnoringSocketListener();

  for (const maxStateClients of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => new NodeWebServer({ host: TEST_HOST, port: 0, requestHandler, socketListener, maxStateClients }),
      Error,
      `maxStateClients ${maxStateClients}`,
    );
  }
});

test('stop ends the server and is safe to call twice', async (t) => {
  const { server, baseUrl } = await startServer(t, answering(async () => ({ status: 200, headers: {}, body: 'ok' })));

  await server.stop();
  await server.stop();

  assert.throws(() => server.readPort(), Error);
  await assert.rejects(fetch(`${baseUrl}/`));
});
