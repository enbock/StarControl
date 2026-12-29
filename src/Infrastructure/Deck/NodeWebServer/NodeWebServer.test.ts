import assert from 'node:assert/strict';
import test from 'node:test';
import type { TestContext } from 'node:test';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import NodeWebServer from './NodeWebServer.js';

const TEST_HOST = '127.0.0.1';

class IgnoringSocketListener implements StateSocketListener {
  opened(): void {}

  closed(): void {}
}

async function startServer(t: TestContext, requestHandler: HttpRequestHandler): Promise<{ server: NodeWebServer; baseUrl: string }> {
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler,
    socketListener: new IgnoringSocketListener(),
  });
  await server.start();
  t.after(() => server.stop());
  return { server, baseUrl: `http://${TEST_HOST}:${server.readPort()}` };
}

function answering(handler: (request: HttpRequest) => Promise<HttpResponse>): HttpRequestHandler {
  return { handle: handler };
}

test('passes the method and the pathname without query to the request handler', async (t) => {
  const received: HttpRequest[] = [];
  const { baseUrl } = await startServer(
    t,
    answering(async (request) => {
      received.push(request);
      return { status: 200, headers: {}, body: 'ok' };
    }),
  );

  const response = await fetch(`${baseUrl}/deck.js?version=1`, { method: 'POST' });
  await response.text();

  assert.deepEqual(received, [{ method: 'POST', path: '/deck.js' }]);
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
