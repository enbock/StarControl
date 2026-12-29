import assert from 'node:assert/strict';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { WebSocket, WebSocketServer } from 'ws';
import NodeStateSocket from './NodeStateSocket.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const ABNORMAL_CLOSE_CODE = 1006;

interface SocketPair {
  readonly serverSocket: NodeStateSocket;
  readonly webSocket: WebSocket;
  readonly client: WebSocket;
}

async function openSocketPair(t: TestContext): Promise<SocketPair> {
  const webSocketServer = new WebSocketServer({ host: TEST_HOST, port: 0 });
  await new Promise<void>((resolve, reject) => {
    webSocketServer.once('listening', () => resolve());
    webSocketServer.once('error', reject);
  });
  const address = webSocketServer.address();
  if (address === null || typeof address === 'string') {
    throw new Error('WebSocket server has no TCP address.');
  }
  const serverConnection = new Promise<WebSocket>((resolve) => {
    webSocketServer.once('connection', (webSocket) => resolve(webSocket));
  });
  const client = new WebSocket(`ws://${TEST_HOST}:${address.port}`);
  client.on('error', () => undefined);
  await new Promise<void>((resolve, reject) => {
    client.once('open', () => resolve());
    client.once('error', reject);
  });
  const webSocket = await serverConnection;
  t.after(async () => {
    client.terminate();
    webSocket.terminate();
    await new Promise<void>((resolve) => webSocketServer.close(() => resolve()));
  });
  return { serverSocket: new NodeStateSocket(webSocket), webSocket, client };
}

test('send after the connection has closed does not throw and sends nothing', TEST_TIMEOUT, async (t) => {
  const pair = await openSocketPair(t);
  await new Promise<void>((resolve) => {
    pair.client.once('close', () => resolve());
    pair.client.close();
  });
  await waitForClosedServerSocket(pair.webSocket);
  let rawSendCalled = false;
  pair.webSocket.send = () => {
    rawSendCalled = true;
  };

  pair.serverSocket.send('x');

  assert.equal(rawSendCalled, false);
});

test('close terminates the connection', TEST_TIMEOUT, async (t) => {
  const pair = await openSocketPair(t);
  const closeCode = new Promise<number>((resolve) => {
    pair.client.once('close', (code) => resolve(code));
  });

  pair.serverSocket.close();

  assert.equal(await closeCode, ABNORMAL_CLOSE_CODE);
});

function waitForClosedServerSocket(webSocket: WebSocket): Promise<void> {
  if (webSocket.readyState === WebSocket.CLOSED) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    webSocket.once('close', () => resolve());
  });
}
