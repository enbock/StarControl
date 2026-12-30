import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { WebSocket as WsClient } from 'ws';
import DeckRequestRouter from '../../../Application/Deck/Controller/DeckRequestRouter.js';
import StateStreamHandler from '../../../Application/Deck/Controller/StateStreamHandler.js';
import StateMessageCodec from '../../../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import { createEmptyDeckState, type SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { offlineGameState } from '../../../Core/Deck/GameState.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type StateSocket from '../../../Core/Web/StateSocket.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import FileWebAssets from '../FileWebAssets/FileWebAssets.js';
import NodeWebServer from './NodeWebServer.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const INDEX_HTML = '<!doctype html>';
const SLOT_COUNT = DeckLayout.slotCount;
const STATE_MAX_PAYLOAD_BYTES = 1024;
const FORBIDDEN_STATUS = 403;
const SERVICE_UNAVAILABLE_STATUS = 503;

interface StreamServerOptions {
  readonly maxStateClients?: number;
}

interface StreamServer {
  readonly server: NodeWebServer;
  readonly store: DeckStateStore;
  readonly codec: StateMessageCodec;
  readonly baseUrl: string;
  readonly stateUrl: string;
  waitForClosedSockets(count: number): Promise<void>;
}

interface MessageWaiter {
  readonly count: number;
  readonly resolve: (messages: string[]) => void;
}

class StreamClient {
  private readonly webSocket: WebSocket;
  private readonly messages: string[] = [];
  private readonly waiters: MessageWaiter[] = [];

  private constructor(webSocket: WebSocket) {
    this.webSocket = webSocket;
    webSocket.addEventListener('error', () => undefined);
    webSocket.addEventListener('message', (event) => {
      this.messages.push(String(event.data));
      this.settleWaiters();
    });
  }

  static async connect(url: string): Promise<StreamClient> {
    const webSocket = new WebSocket(url);
    const client = new StreamClient(webSocket);
    await new Promise<void>((resolve, reject) => {
      webSocket.addEventListener('open', () => resolve(), { once: true });
      webSocket.addEventListener('error', () => reject(new Error(`Connection to ${url} failed.`)), { once: true });
    });
    return client;
  }

  get receivedCount(): number {
    return this.messages.length;
  }

  send(data: string | Uint8Array): void {
    this.webSocket.send(data);
  }

  close(): void {
    this.webSocket.close();
  }

  waitForMessages(count: number): Promise<string[]> {
    if (this.messages.length >= count) {
      return Promise.resolve(this.messages.slice(0, count));
    }
    return new Promise((resolve) => {
      this.waiters.push({ count, resolve });
    });
  }

  waitForClose(): Promise<void> {
    if (this.webSocket.readyState === WebSocket.CLOSED) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.webSocket.addEventListener('close', () => resolve(), { once: true });
    });
  }

  private settleWaiters(): void {
    for (const waiter of [...this.waiters]) {
      if (this.messages.length >= waiter.count) {
        this.waiters.splice(this.waiters.indexOf(waiter), 1);
        waiter.resolve(this.messages.slice(0, waiter.count));
      }
    }
  }
}

interface ClosedWaiter {
  readonly count: number;
  readonly resolve: () => void;
}

class ClosedSocketCounter implements StateSocketListener {
  private readonly handler: StateSocketListener;
  private closedCount = 0;
  private readonly waiters: ClosedWaiter[] = [];

  constructor(handler: StateSocketListener) {
    this.handler = handler;
  }

  opened(socket: StateSocket): void {
    this.handler.opened(socket);
  }

  closed(socket: StateSocket): void {
    this.handler.closed(socket);
    this.closedCount += 1;
    settleWaiters(this.waiters, this.closedCount);
  }

  waitForClosed(count: number): Promise<void> {
    if (this.closedCount >= count) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.waiters.push({ count, resolve });
    });
  }
}

function settleWaiters(waiters: ClosedWaiter[], closedCount: number): void {
  for (const waiter of [...waiters]) {
    if (closedCount >= waiter.count) {
      waiters.splice(waiters.indexOf(waiter), 1);
      waiter.resolve();
    }
  }
}

const UNUSED_ACTION_ENDPOINT: HttpRequestHandler = {
  handle: async () => ({ status: 405, headers: { Allow: 'POST' }, body: 'Method not allowed' }),
};

const UNUSED_LAYOUT_ENDPOINT: HttpRequestHandler = {
  handle: async () => ({ status: 405, headers: { Allow: 'PUT' }, body: 'Method not allowed' }),
};

async function startStreamServer(t: TestContext, options: StreamServerOptions = {}): Promise<StreamServer> {
  const siteDirectory = await mkdtemp(join(tmpdir(), 'starcontrol-stream-'));
  await writeFile(join(siteDirectory, 'index.html'), INDEX_HTML, 'utf8');
  const store = new DeckStateStore();
  const codec = new StateMessageCodec();
  const requestHandler = new DeckRequestRouter(
    new FileWebAssets(siteDirectory),
    UNUSED_ACTION_ENDPOINT,
    UNUSED_LAYOUT_ENDPOINT,
  );
  const socketListener = new ClosedSocketCounter(new StateStreamHandler(store, codec));
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler,
    socketListener,
    maxStateClients: options.maxStateClients,
  });
  await server.start();
  t.after(async () => {
    await server.stop();
    await rm(siteDirectory, { recursive: true, force: true });
  });
  const port = server.readPort();
  return {
    server,
    store,
    codec,
    baseUrl: `http://${TEST_HOST}:${port}`,
    stateUrl: `ws://${TEST_HOST}:${port}/state`,
    waitForClosedSockets: (count) => socketListener.waitForClosed(count),
  };
}

function wsClientFor(stateUrl: string, headers?: Record<string, string>): WsClient {
  return headers === undefined ? new WsClient(stateUrl) : new WsClient(stateUrl, { headers });
}

function upgradeStatusCode(stateUrl: string, headers?: Record<string, string>): Promise<number> {
  const client = wsClientFor(stateUrl, headers);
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
      reject(new Error(`Unexpected upgrade acceptance for headers ${JSON.stringify(headers)}.`));
    });
  });
}

async function connectWsClient(stateUrl: string, headers?: Record<string, string>): Promise<{ client: WsClient; firstMessage: Promise<string> }> {
  const client = wsClientFor(stateUrl, headers);
  const firstMessage = new Promise<string>((resolve) => {
    client.once('message', (data) => resolve(data.toString()));
  });
  await new Promise<void>((resolve, reject) => {
    client.once('open', () => resolve());
    client.once('error', reject);
  });
  return { client, firstMessage };
}

function slotsWithFirst(buttonTypeId: string): SlotAssignment[] {
  const slots = new Array<SlotAssignment>(SLOT_COUNT).fill(null);
  slots[0] = buttonTypeId;
  return slots;
}

function lastMessage(messages: readonly string[]): string {
  const message = messages.at(-1);
  assert.ok(message !== undefined, 'expected the client to have received a message.');
  return message;
}

function assertUpgradeFails(url: string): Promise<void> {
  const client = new WebSocket(url);
  return new Promise<void>((resolve, reject) => {
    client.addEventListener('open', () => reject(new Error(`Unexpected WebSocket connection to ${url}.`)), { once: true });
    client.addEventListener('error', () => resolve(), { once: true });
    client.addEventListener('close', () => resolve(), { once: true });
  });
}

test('connecting to the state stream sends the empty state snapshot', TEST_TIMEOUT, async (t) => {
  const { stateUrl, codec } = await startStreamServer(t);
  const client = await StreamClient.connect(stateUrl);
  t.after(() => client.close());

  const messages = await client.waitForMessages(1);

  assert.equal(messages.length, 1);
  assert.deepEqual(codec.decode(lastMessage(messages)), { type: 'state', state: createEmptyDeckState() });
});

test('a change is broadcast to every connected client with the new revision and slots', TEST_TIMEOUT, async (t) => {
  const { stateUrl, store, codec } = await startStreamServer(t);
  const first = await StreamClient.connect(stateUrl);
  const second = await StreamClient.connect(stateUrl);
  t.after(() => first.close());
  t.after(() => second.close());
  await first.waitForMessages(1);
  await second.waitForMessages(1);

  store.changeSlots(slotsWithFirst('gear'));

  const expected = {
    type: 'state',
    state: { revision: 1, slots: slotsWithFirst('gear'), game: offlineGameState() },
  };
  assert.deepEqual(codec.decode(lastMessage(await first.waitForMessages(2))), expected);
  assert.deepEqual(codec.decode(lastMessage(await second.waitForMessages(2))), expected);
});

test('closing one client leaves the other receiving changes and the HTTP server serving', TEST_TIMEOUT, async (t) => {
  const { baseUrl, stateUrl, store, codec } = await startStreamServer(t);
  const leaving = await StreamClient.connect(stateUrl);
  const staying = await StreamClient.connect(stateUrl);
  t.after(() => staying.close());
  await leaving.waitForMessages(1);
  await staying.waitForMessages(1);

  leaving.close();
  await leaving.waitForClose();

  store.changeSlots(slotsWithFirst('gear'));
  assert.equal(codec.decode(lastMessage(await staying.waitForMessages(2))).state.revision, 1);

  store.changeSlots(slotsWithFirst('decouple'));
  assert.deepEqual(codec.decode(lastMessage(await staying.waitForMessages(3))).state, {
    revision: 2,
    slots: slotsWithFirst('decouple'),
    game: offlineGameState(),
  });
  assert.equal(leaving.receivedCount, 1);

  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), INDEX_HTML);
});

test('malformed text and binary frames from a client do not crash the server', TEST_TIMEOUT, async (t) => {
  const { server, stateUrl, store, codec } = await startStreamServer(t);
  const client = await StreamClient.connect(stateUrl);
  t.after(() => client.close());
  await client.waitForMessages(1);

  client.send('{not json');
  client.send(new Uint8Array([1, 2, 3]));

  store.changeSlots(slotsWithFirst('gear'));
  assert.equal(codec.decode(lastMessage(await client.waitForMessages(2))).state.revision, 1);

  await server.stop();
  assert.throws(() => server.readPort(), Error);
});

test('an upgrade request to another path is rejected while the server stays healthy', TEST_TIMEOUT, async (t) => {
  const { baseUrl, stateUrl } = await startStreamServer(t);
  const otherUrl = new URL(stateUrl);
  otherUrl.pathname = '/other';

  await assertUpgradeFails(otherUrl.href);

  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), INDEX_HTML);
});

test('stop closes connected clients', TEST_TIMEOUT, async (t) => {
  const { server, stateUrl } = await startStreamServer(t);
  const client = await StreamClient.connect(stateUrl);
  await client.waitForMessages(1);

  await server.stop();
  await client.waitForClose();

  assert.equal(client.receivedCount, 1);
});

test('a matching Origin connects to the state stream and receives the snapshot', TEST_TIMEOUT, async (t) => {
  const { baseUrl, stateUrl, codec } = await startStreamServer(t);
  const { client, firstMessage } = await connectWsClient(stateUrl, { origin: baseUrl });
  t.after(() => client.terminate());

  assert.deepEqual(codec.decode(await firstMessage), { type: 'state', state: createEmptyDeckState() });
});

test('a matching localhost Host connects to the state stream and receives the snapshot', TEST_TIMEOUT, async (t) => {
  const { baseUrl, stateUrl, codec } = await startStreamServer(t);
  const port = new URL(baseUrl).port;
  const { client, firstMessage } = await connectWsClient(stateUrl, { host: `localhost:${port}` });
  t.after(() => client.terminate());

  assert.deepEqual(codec.decode(await firstMessage), { type: 'state', state: createEmptyDeckState() });
});

test('an upgrade with a foreign Host header is answered with 403', TEST_TIMEOUT, async (t) => {
  const { baseUrl, stateUrl } = await startStreamServer(t);
  const port = new URL(baseUrl).port;

  assert.equal(await upgradeStatusCode(stateUrl, { host: `evil.example:${port}` }), FORBIDDEN_STATUS);
});

test('a mismatched Origin is answered with 403', TEST_TIMEOUT, async (t) => {
  const { stateUrl } = await startStreamServer(t);

  for (const origin of ['http://evil.example', 'http://127.0.0.1:9999', 'null']) {
    assert.equal(await upgradeStatusCode(stateUrl, { origin }), FORBIDDEN_STATUS, `origin ${origin}`);
  }
});

test('an Origin with credentials, a path or a trailing slash is answered with 403', TEST_TIMEOUT, async (t) => {
  const { baseUrl, stateUrl } = await startStreamServer(t);
  const port = new URL(baseUrl).port;

  for (const origin of [`http://user@${TEST_HOST}:${port}`, `${baseUrl}/x`, `${baseUrl}/`]) {
    assert.equal(await upgradeStatusCode(stateUrl, { origin }), FORBIDDEN_STATUS, `origin ${origin}`);
  }
});

test('a client without an Origin header connects to the state stream', TEST_TIMEOUT, async (t) => {
  const { stateUrl, codec } = await startStreamServer(t);
  const { client, firstMessage } = await connectWsClient(stateUrl);
  t.after(() => client.terminate());

  assert.deepEqual(codec.decode(await firstMessage), { type: 'state', state: createEmptyDeckState() });
});

test('a client beyond maxStateClients is answered with 503 and a freed slot admits a new client', TEST_TIMEOUT, async (t) => {
  const { stateUrl, waitForClosedSockets } = await startStreamServer(t, { maxStateClients: 2 });
  const first = await StreamClient.connect(stateUrl);
  const second = await StreamClient.connect(stateUrl);
  t.after(() => first.close());
  t.after(() => second.close());
  await first.waitForMessages(1);
  await second.waitForMessages(1);

  assert.equal(await upgradeStatusCode(stateUrl), SERVICE_UNAVAILABLE_STATUS);

  first.close();
  await first.waitForClose();
  await waitForClosedSockets(1);

  const replacement = await StreamClient.connect(stateUrl);
  t.after(() => replacement.close());
  await replacement.waitForMessages(1);

  assert.equal(replacement.receivedCount, 1);
});

test('an inbound frame larger than 1024 bytes closes that client while the server keeps serving', TEST_TIMEOUT, async (t) => {
  const { stateUrl, store, codec } = await startStreamServer(t);
  const offender = await StreamClient.connect(stateUrl);
  await offender.waitForMessages(1);

  offender.send('x'.repeat(STATE_MAX_PAYLOAD_BYTES + 1));
  await offender.waitForClose();

  const next = await StreamClient.connect(stateUrl);
  t.after(() => next.close());
  await next.waitForMessages(1);
  store.changeSlots(slotsWithFirst('gear'));

  assert.equal(codec.decode(lastMessage(await next.waitForMessages(2))).state.revision, 1);
});
