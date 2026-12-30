import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { WebSocket as WsClient } from 'ws';
import type { ClientOptions } from 'ws';
import StateStreamHandler from '../../../Application/Deck/Controller/StateStreamHandler.js';
import StateMessageCodec from '../../../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import NodeWebServer from './NodeWebServer.js';
import loadTlsCredentials, { type TlsCredentials } from './TlsCredentials.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const FIXTURE_DIRECTORY = path.resolve(process.cwd(), 'test/fixtures/tls');
const CERT_FILE = path.join(FIXTURE_DIRECTORY, 'cert.pem');
const KEY_FILE = path.join(FIXTURE_DIRECTORY, 'key.pem');
const CERT = readFileSync(CERT_FILE, 'utf8');
const TLS_CREDENTIALS: TlsCredentials = loadTlsCredentials({ certFile: CERT_FILE, keyFile: KEY_FILE });
const PROBE_PATH = '/probe';
const PROBE_BODY = 'probe ok';
const STATE_PATH = '/state';
const OK_STATUS = 200;
const FORBIDDEN_STATUS = 403;
const SLOT_COUNT = DeckLayout.slotCount;
const DECK_HOST = 'deck.test';
const OTHER_HOST = 'other.test';
const EVIL_ORIGIN = 'https://evil.example';
const HANDSHAKE_FAILURE_CODE = 'DEPTH_ZERO_SELF_SIGNED_CERT';

interface TestServer {
  readonly server: NodeWebServer;
  readonly port: number;
  readonly received: HttpRequest[];
}

interface Exchange {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: string;
}

interface WssConnection {
  readonly client: WsClient;
  readonly firstMessage: Promise<string>;
}

interface RawStateMessage {
  readonly type: string;
  readonly state: { readonly slots: readonly unknown[] };
}

function recordingHandler(received: HttpRequest[]): HttpRequestHandler {
  return {
    handle: async (request) => {
      received.push(request);
      return { status: OK_STATUS, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: PROBE_BODY };
    },
  };
}

function onlyReceived(received: readonly HttpRequest[]): HttpRequest {
  assert.equal(received.length, 1);
  const request = received[0];
  assert.ok(request !== undefined);
  return request;
}

async function startServer(t: TestContext, tlsCredentials?: TlsCredentials): Promise<TestServer> {
  const received: HttpRequest[] = [];
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler: recordingHandler(received),
    socketListener: new StateStreamHandler(new DeckStateStore(), new StateMessageCodec()),
    ...(tlsCredentials === undefined ? {} : { tls: tlsCredentials }),
  });
  await server.start();
  t.after(() => server.stop());
  const port = server.readPort();
  return { server, port, received };
}

function httpsRequest(port: number, options: https.RequestOptions, body?: string): Promise<Exchange> {
  return new Promise((resolve, reject) => {
    const request = https.request({ host: TEST_HOST, port, path: PROBE_PATH, ...options }, (response) => {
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

function httpRequest(port: number, options: http.RequestOptions, body?: string): Promise<Exchange> {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: TEST_HOST, port, path: PROBE_PATH, ...options }, (response) => {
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

function wssUrl(port: number): string {
  return `wss://${TEST_HOST}:${port}${STATE_PATH}`;
}

function wssConnect(port: number, options: ClientOptions): Promise<WssConnection> {
  const client = new WsClient(wssUrl(port), options);
  const firstMessage = new Promise<string>((resolve) => {
    client.once('message', (data) => resolve(data.toString()));
  });
  return new Promise<WssConnection>((resolve, reject) => {
    client.once('open', () => resolve({ client, firstMessage }));
    client.once('error', reject);
    client.once('unexpected-response', (_request, response) => {
      response.resume();
      client.terminate();
      reject(new Error(`Unexpected ${response.statusCode} upgrade response.`));
    });
  });
}

function wssUpgradeStatus(port: number, options: ClientOptions): Promise<number> {
  const client = new WsClient(wssUrl(port), options);
  return new Promise<number>((resolve, reject) => {
    client.on('error', () => undefined);
    client.once('unexpected-response', (_request, response) => {
      response.resume();
      const statusCode = response.statusCode ?? 0;
      client.terminate();
      resolve(statusCode);
    });
    client.once('open', () => {
      client.terminate();
      reject(new Error('Unexpected upgrade acceptance.'));
    });
  });
}

function parseStateMessage(text: string): RawStateMessage {
  return JSON.parse(text) as RawStateMessage;
}

test('serves an HTTPS request to the handler when the client trusts the certificate', TEST_TIMEOUT, async (t) => {
  const { port, received } = await startServer(t, TLS_CREDENTIALS);

  const exchange = await httpsRequest(port, { ca: CERT });

  assert.equal(exchange.status, OK_STATUS);
  assert.equal(exchange.body, PROBE_BODY);
  const request = onlyReceived(received);
  assert.equal(request.method, 'GET');
  assert.equal(request.path, PROBE_PATH);
  assert.equal(request.headers.host, `${TEST_HOST}:${port}`);
});

test('fails the TLS handshake for a client that does not trust the certificate', TEST_TIMEOUT, async (t) => {
  const { port, received } = await startServer(t, TLS_CREDENTIALS);

  await assert.rejects(
    httpsRequest(port, {}),
    (error: Error) => (error as NodeJS.ErrnoException).code === HANDSHAKE_FAILURE_CODE,
  );

  assert.deepEqual(received, []);
});

test('rejects a plain HTTP request to the TLS port', TEST_TIMEOUT, async (t) => {
  const { port, received } = await startServer(t, TLS_CREDENTIALS);

  await assert.rejects(httpRequest(port, {}));

  assert.deepEqual(received, []);
});

test('sends the state snapshot over a trusted wss connection', TEST_TIMEOUT, async (t) => {
  const { port } = await startServer(t, TLS_CREDENTIALS);

  const { client, firstMessage } = await wssConnect(port, { ca: CERT });
  t.after(() => client.terminate());

  const message = parseStateMessage(await firstMessage);

  assert.equal(message.type, 'state');
  assert.equal(message.state.slots.length, SLOT_COUNT);
});

test('admits an https origin and refuses http and foreign origins on requests and upgrades', TEST_TIMEOUT, async (t) => {
  const { port, received } = await startServer(t, TLS_CREDENTIALS);
  const authority = `${TEST_HOST}:${port}`;

  const accepted = await httpsRequest(port, { ca: CERT, headers: { Origin: `https://${authority}` } });
  assert.equal(accepted.status, OK_STATUS);
  assert.equal(accepted.body, PROBE_BODY);

  for (const origin of [`http://${authority}`, EVIL_ORIGIN]) {
    const refused = await httpsRequest(port, { ca: CERT, headers: { Origin: origin } });
    assert.equal(refused.status, FORBIDDEN_STATUS, `origin ${origin}`);
  }
  assert.equal(received.length, 1);

  const connected = await wssConnect(port, { ca: CERT, headers: { origin: `https://${authority}` } });
  t.after(() => connected.client.terminate());
  assert.equal(parseStateMessage(await connected.firstMessage).type, 'state');

  for (const origin of [`http://${authority}`, EVIL_ORIGIN]) {
    assert.equal(await wssUpgradeStatus(port, { ca: CERT, headers: { origin } }), FORBIDDEN_STATUS, `origin ${origin}`);
  }
});

test('admits certificate host names and refuses other host names and a trailing dot', TEST_TIMEOUT, async (t) => {
  const { port, received } = await startServer(t, TLS_CREDENTIALS);
  const deckAuthority = `${DECK_HOST}:${port}`;
  const deckOrigin = `https://${deckAuthority}`;

  const accepted = await httpsRequest(port, {
    ca: CERT,
    servername: DECK_HOST,
    headers: { Host: deckAuthority, Origin: deckOrigin },
  });
  assert.equal(accepted.status, OK_STATUS);

  const connected = await wssConnect(port, { ca: CERT, headers: { host: deckAuthority, origin: deckOrigin } });
  t.after(() => connected.client.terminate());
  assert.equal(parseStateMessage(await connected.firstMessage).type, 'state');

  const otherAuthority = `${OTHER_HOST}:${port}`;
  const foreign = await httpsRequest(port, { ca: CERT, servername: '', headers: { Host: otherAuthority } });
  assert.equal(foreign.status, FORBIDDEN_STATUS);
  assert.equal(
    await wssUpgradeStatus(port, { ca: CERT, headers: { host: otherAuthority } }),
    FORBIDDEN_STATUS,
  );

  const trailingDot = await httpsRequest(port, {
    ca: CERT,
    servername: DECK_HOST,
    headers: { Host: `${DECK_HOST}.:${port}` },
  });
  assert.equal(trailingDot.status, FORBIDDEN_STATUS);
  assert.equal(received.length, 1);
});

test('stays plain HTTP and refuses an https origin without tls configured', TEST_TIMEOUT, async (t) => {
  const { port, received } = await startServer(t);

  const accepted = await httpRequest(port, {});
  assert.equal(accepted.status, OK_STATUS);
  assert.equal(accepted.body, PROBE_BODY);

  const refused = await httpRequest(port, { headers: { Origin: `https://${TEST_HOST}:${port}` } });
  assert.equal(refused.status, FORBIDDEN_STATUS);
  assert.equal(received.length, 1);
});

test('stop closes the server after a wss connection', TEST_TIMEOUT, async (t) => {
  const { server, port } = await startServer(t, TLS_CREDENTIALS);

  const { client, firstMessage } = await wssConnect(port, { ca: CERT });
  t.after(() => client.terminate());
  await firstMessage;

  await server.stop();

  await assert.rejects(httpsRequest(port, { ca: CERT }));
  assert.throws(() => server.readPort(), Error);
});
