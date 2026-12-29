import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import DeckRequestRouter from '../../../Application/Deck/Controller/DeckRequestRouter.js';
import StateStreamHandler from '../../../Application/Deck/Controller/StateStreamHandler.js';
import StateMessageCodec from '../../../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import { createEmptyDeckState, type SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { offlineGameState } from '../../../Core/Deck/GameState.js';
import FileWebAssets from '../FileWebAssets/FileWebAssets.js';
import NodeWebServer from './NodeWebServer.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const INDEX_HTML = '<!doctype html>';
const SLOT_COUNT = 15;

interface StreamServer {
  readonly server: NodeWebServer;
  readonly store: DeckStateStore;
  readonly codec: StateMessageCodec;
  readonly baseUrl: string;
  readonly stateUrl: string;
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

async function startStreamServer(t: TestContext): Promise<StreamServer> {
  const siteDirectory = await mkdtemp(join(tmpdir(), 'starcontrol-stream-'));
  await writeFile(join(siteDirectory, 'index.html'), INDEX_HTML, 'utf8');
  const store = new DeckStateStore();
  const codec = new StateMessageCodec();
  const requestHandler = new DeckRequestRouter(new FileWebAssets(siteDirectory));
  const socketListener = new StateStreamHandler(store, codec);
  const server = new NodeWebServer({ host: TEST_HOST, port: 0, requestHandler, socketListener });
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
  };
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
