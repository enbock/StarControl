import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import DeckRequestRouter from '../../../Application/Deck/Controller/DeckRequestRouter.js';
import LayoutEndpoint from '../../../Application/Deck/Controller/LayoutEndpoint.js';
import StateStreamHandler from '../../../Application/Deck/Controller/StateStreamHandler.js';
import LayoutService from '../../../Application/Deck/LayoutService/LayoutService.js';
import StateMessageCodec from '../../../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { encodeLayoutDocument, parseLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import FileLayoutStorage from '../FileLayoutStorage/FileLayoutStorage.js';
import FileWebAssets from '../FileWebAssets/FileWebAssets.js';
import NodeWebServer from './NodeWebServer.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const INDEX_HTML = '<!doctype html>';
const LAYOUT_FILE_NAME = 'starcontrol-layout.json';
const JSON_MEDIA_TYPE = 'application/json';
const JSON_HEADERS: Readonly<Record<string, string>> = { 'Content-Type': JSON_MEDIA_TYPE };
const GEAR_TOGGLE = 'gear-toggle';
const QUANTUM_TRAVEL = 'quantum-travel';
const WORST_CASE_TYPE = 'operator-mode-quantum-navigation';
const WORST_CASE_DOCUMENT_BYTES = 746;
const LEGACY_LAYOUT_DOCUMENT =
  '{"slots":["quantum-travel",null,"gear-toggle",null,null,null,"operator-mode-flight",null,null,null,null,null,null,"h2-fuel",null]}';
const LEGACY_LAYOUT_SLOTS: readonly SlotAssignment[] = [
  'quantum-travel',
  null,
  'gear-toggle',
  null,
  null,
  null,
  'operator-mode-flight',
  null,
  null,
  null,
  null,
  null,
  null,
  'h2-fuel',
  null,
];
const OVERSIZED_ID_LENGTH = 65;
const MAX_REQUEST_BODY_BYTES = 1024;
const BROADCAST_SETTLE_MS = 50;

const UNUSED_ACTION_ENDPOINT: HttpRequestHandler = {
  handle: async () => ({ status: 405, headers: { Allow: 'POST' }, body: 'Method not allowed' }),
};

interface LayoutReply {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: string;
}

interface LayoutServer {
  readonly store: DeckStateStore;
  readonly port: number;
  readonly stateUrl: string;
}

interface MessageWaiter {
  readonly count: number;
  readonly resolve: (messages: string[]) => void;
}

class StateClient {
  private readonly socket: WebSocket;
  private readonly messages: string[] = [];
  private readonly waiters: MessageWaiter[] = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener('error', () => undefined);
    socket.addEventListener('message', (event) => {
      this.messages.push(String(event.data));
      this.settleWaiters();
    });
  }

  static async connect(url: string): Promise<StateClient> {
    const socket = new WebSocket(url);
    const client = new StateClient(socket);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error(`Connection to ${url} failed.`)), { once: true });
    });
    return client;
  }

  get receivedCount(): number {
    return this.messages.length;
  }

  close(): void {
    this.socket.close();
  }

  waitForCount(count: number): Promise<string[]> {
    if (this.messages.length >= count) {
      return Promise.resolve(this.messages.slice(0, count));
    }
    return new Promise((resolve) => {
      this.waiters.push({ count, resolve });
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

async function createTempDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'starcontrol-layout-server-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

async function startLayoutServer(t: TestContext, directory: string, layoutFile: string): Promise<LayoutServer> {
  const siteDirectory = path.join(directory, 'site');
  await mkdir(siteDirectory, { recursive: true });
  await writeFile(path.join(siteDirectory, 'index.html'), INDEX_HTML, 'utf8');
  const store = new DeckStateStore();
  const layoutService = new LayoutService(store, new FileLayoutStorage(layoutFile));
  const requestHandler = new DeckRequestRouter(
    new FileWebAssets(siteDirectory),
    UNUSED_ACTION_ENDPOINT,
    new LayoutEndpoint(layoutService),
  );
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler,
    socketListener: new StateStreamHandler(store, new StateMessageCodec()),
  });
  await server.start();
  t.after(() => server.stop());
  const port = server.readPort();
  return {
    store,
    port,
    stateUrl: `ws://${TEST_HOST}:${port}/state`,
  };
}

function slotsOf(...assigned: readonly string[]): SlotAssignment[] {
  return [...assigned, ...new Array<SlotAssignment>(DeckLayout.slotCount - assigned.length).fill(null)];
}

function filledSlots(assignment: string): SlotAssignment[] {
  return new Array<SlotAssignment>(DeckLayout.slotCount).fill(assignment);
}

function exchangeHttp(port: number, options: http.RequestOptions, body?: string): Promise<LayoutReply> {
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

function requestLayout(
  port: number,
  method: string,
  body: string,
  headers: Readonly<Record<string, string>> = {},
): Promise<LayoutReply> {
  return exchangeHttp(
    port,
    {
      method,
      path: '/layout',
      headers: { 'Content-Length': String(Buffer.byteLength(body, 'utf8')), ...headers },
    },
    body,
  );
}

function putLayout(
  port: number,
  body: string,
  headers: Readonly<Record<string, string>> = JSON_HEADERS,
): Promise<LayoutReply> {
  return requestLayout(port, 'PUT', body, headers);
}

function lastMessage(messages: readonly string[]): string {
  const message = messages.at(-1);
  assert.ok(message !== undefined, 'expected the client to have received a message.');
  return message;
}

function assertNoCorsHeaders(headers: http.IncomingHttpHeaders): void {
  for (const name of Object.keys(headers)) {
    assert.ok(!name.toLowerCase().startsWith('access-control-'), `unexpected header ${name}`);
  }
}

async function assertFileMissing(filePath: string): Promise<void> {
  await assert.rejects(
    readFile(filePath, 'utf8'),
    (error: Error) => (error as NodeJS.ErrnoException).code === 'ENOENT',
  );
}

test('PUT /layout saves the layout, applies it to the store and broadcasts it to both state clients', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port, stateUrl } = await startLayoutServer(t, directory, layoutFile);
  const codec = new StateMessageCodec();
  const first = await StateClient.connect(stateUrl);
  const second = await StateClient.connect(stateUrl);
  t.after(() => first.close());
  t.after(() => second.close());
  const initial = codec.decode(lastMessage(await first.waitForCount(1))).state;
  await second.waitForCount(1);
  const layout = slotsOf(GEAR_TOGGLE, QUANTUM_TRAVEL);

  const reply = await putLayout(port, encodeLayoutDocument(layout));

  assert.equal(reply.status, 200);
  assert.equal(reply.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(reply.headers['cache-control'], 'no-store');
  assert.equal(reply.body, encodeLayoutDocument(layout));
  assert.deepEqual(store.readState().slots, layout);
  assert.deepEqual(parseLayoutDocument(await readFile(layoutFile, 'utf8')), layout);
  for (const client of [first, second]) {
    const snapshot = codec.decode(lastMessage(await client.waitForCount(2))).state;
    assert.deepEqual(snapshot.slots, layout);
    assert.ok(snapshot.revision > initial.revision);
  }
});

test('a restart loads the saved layout and ignores the seed while a seed alone is applied without writing a file', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const saved = slotsOf(GEAR_TOGGLE);
  const seed = slotsOf(QUANTUM_TRAVEL);
  const { port } = await startLayoutServer(t, directory, layoutFile);
  assert.equal((await putLayout(port, encodeLayoutDocument(saved))).status, 200);

  const restartedStore = new DeckStateStore();
  const restartedSource = await new LayoutService(restartedStore, new FileLayoutStorage(layoutFile)).start(seed);

  assert.equal(restartedSource, 'saved');
  assert.deepEqual(restartedStore.readState().slots, saved);

  const seedOnlyFile = path.join(directory, 'seed-only-layout.json');
  const seedStore = new DeckStateStore();
  const seedSource = await new LayoutService(seedStore, new FileLayoutStorage(seedOnlyFile)).start(seed);

  assert.equal(seedSource, 'seed');
  assert.deepEqual(seedStore.readState().slots, seed);
  await assertFileMissing(seedOnlyFile);
});

test('a foreign Host, a foreign or https Origin and a request without a local Host are rejected without changing the layout', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port } = await startLayoutServer(t, directory, layoutFile);
  const body = encodeLayoutDocument(slotsOf(GEAR_TOGGLE));

  const foreignHost = await putLayout(port, body, {
    ...JSON_HEADERS,
    Host: `evil.example:${port}`,
  });
  assert.equal(foreignHost.status, 403);

  for (const origin of ['http://evil.example', 'http://127.0.0.1:9999', `https://${TEST_HOST}:${port}`]) {
    const reply = await putLayout(port, body, { ...JSON_HEADERS, Origin: origin });
    assert.equal(reply.status, 403, `origin ${origin}`);
  }

  const withoutHost = await exchangeRaw(
    port,
    `PUT /layout HTTP/1.0\r\nContent-Type: ${JSON_MEDIA_TYPE}\r\nContent-Length: 2\r\n\r\n{}`,
  );
  assert.ok(withoutHost.startsWith('HTTP/1.1 403'), withoutHost);

  assert.deepEqual(store.readState().slots, slotsOf());
  assert.equal(store.readState().revision, 0);
  await assertFileMissing(layoutFile);
});

test('a layout document over 1024 bytes is answered with 413 and leaves the store unchanged', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port } = await startLayoutServer(t, directory, layoutFile);
  const oversizedDocument = encodeLayoutDocument(filledSlots('a'.repeat(OVERSIZED_ID_LENGTH)));

  assert.ok(oversizedDocument.length > MAX_REQUEST_BODY_BYTES);
  const reply = await putLayout(port, oversizedDocument);

  assert.equal(reply.status, 413);
  assert.equal(reply.body, 'Payload Too Large');
  assert.deepEqual(store.readState().slots, slotsOf());
  assert.equal(store.readState().revision, 0);
  await assertFileMissing(layoutFile);
});

test('POST, GET and OPTIONS on the layout path answer 405 with Allow PUT and no CORS headers', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port } = await startLayoutServer(t, directory, layoutFile);

  for (const method of ['POST', 'GET', 'OPTIONS']) {
    const reply = await exchangeHttp(port, { method, path: '/layout' });

    assert.equal(reply.status, 405, method);
    assert.equal(reply.headers.allow, 'PUT');
    assert.equal(reply.headers['content-type'], 'text/plain; charset=utf-8');
    assert.equal(reply.body, 'Method not allowed');
    assertNoCorsHeaders(reply.headers);
  }
  assert.equal(store.readState().revision, 0);
  await assertFileMissing(layoutFile);
});

test('a PUT with a missing or non-JSON content type answers 415 and leaves the store unchanged', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port } = await startLayoutServer(t, directory, layoutFile);
  const body = encodeLayoutDocument(slotsOf(GEAR_TOGGLE));

  const wrongHeaders: ReadonlyArray<Readonly<Record<string, string>>> = [
    {},
    { 'Content-Type': 'text/plain' },
    { 'Content-Type': 'application/x-www-form-urlencoded' },
  ];
  for (const headers of wrongHeaders) {
    const reply = await putLayout(port, body, headers);

    assert.equal(reply.status, 415, JSON.stringify(headers));
    assert.equal(reply.headers['content-type'], 'text/plain; charset=utf-8');
    assert.equal(reply.body, 'Unsupported Media Type');
  }
  assert.deepEqual(store.readState().slots, slotsOf());
  assert.equal(store.readState().revision, 0);
  await assertFileMissing(layoutFile);
});

test('a PUT with an invalid JSON or layout body answers 400 and leaves the store unchanged', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port } = await startLayoutServer(t, directory, layoutFile);
  const bodies = [
    '{not json',
    '',
    '[]',
    '{}',
    JSON.stringify({ slots: [] }),
    JSON.stringify({ slots: slotsOf('Quantum-Travel') }),
    LEGACY_LAYOUT_DOCUMENT,
  ];

  for (const body of bodies) {
    const reply = await putLayout(port, body);

    assert.equal(reply.status, 400, `body ${body}`);
    assert.equal(reply.headers['content-type'], 'text/plain; charset=utf-8');
    assert.equal(reply.body, 'Bad request');
  }
  assert.deepEqual(store.readState().slots, slotsOf());
  assert.equal(store.readState().revision, 0);
  await assertFileMissing(layoutFile);
});

test('a failing layout write answers 500 Internal error without leaking the OS error, leaves the store unchanged and broadcasts nothing', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const blockedPath = path.join(directory, 'blocked');
  await writeFile(blockedPath, 'not a directory', 'utf8');
  const layoutFile = path.join(blockedPath, LAYOUT_FILE_NAME);
  const { store, port, stateUrl } = await startLayoutServer(t, directory, layoutFile);
  const client = await StateClient.connect(stateUrl);
  t.after(() => client.close());
  await client.waitForCount(1);
  const before = store.readState();

  const reply = await putLayout(port, encodeLayoutDocument(slotsOf(GEAR_TOGGLE)));

  assert.equal(reply.status, 500);
  assert.equal(reply.headers['content-type'], 'text/plain; charset=utf-8');
  assert.equal(reply.body, 'Internal error');
  assert.deepEqual(store.readState(), before);
  await delay(BROADCAST_SETTLE_MS);
  assert.equal(client.receivedCount, 1);
});

test('the worst-case layout document with 21 operator mode types is accepted', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  const { store, port } = await startLayoutServer(t, directory, layoutFile);
  const layout = filledSlots(WORST_CASE_TYPE);
  const document = encodeLayoutDocument(layout);

  assert.equal(new TextEncoder().encode(document).length, WORST_CASE_DOCUMENT_BYTES);
  const reply = await putLayout(port, document);

  assert.equal(reply.status, 200);
  assert.equal(reply.body, document);
  assert.deepEqual(store.readState().slots, layout);
  assert.deepEqual(parseLayoutDocument(await readFile(layoutFile, 'utf8')), layout);
});

test('a 15-entry layout file is migrated on startup, rewritten to 21 entries and loaded as saved on the next start', TEST_TIMEOUT, async (t) => {
  const directory = await createTempDirectory(t);
  const layoutFile = path.join(directory, LAYOUT_FILE_NAME);
  await writeFile(layoutFile, LEGACY_LAYOUT_DOCUMENT, 'utf8');
  const expected: SlotAssignment[] = [
    ...LEGACY_LAYOUT_SLOTS,
    ...new Array<SlotAssignment>(DeckLayout.slotCount - LEGACY_LAYOUT_SLOTS.length).fill(null),
  ];
  const store = new DeckStateStore();

  const source = await new LayoutService(store, new FileLayoutStorage(layoutFile)).start(undefined);

  assert.equal(source, 'migrated');
  assert.deepEqual(store.readState().slots, expected);
  assert.equal(store.readState().revision, 1);
  assert.equal(await readFile(layoutFile, 'utf8'), `${encodeLayoutDocument(expected)}\n`);

  const restartedStore = new DeckStateStore();
  const restartedSource = await new LayoutService(
    restartedStore,
    new FileLayoutStorage(layoutFile),
  ).start(slotsOf(QUANTUM_TRAVEL));

  assert.equal(restartedSource, 'saved');
  assert.deepEqual(restartedStore.readState().slots, expected);
});
