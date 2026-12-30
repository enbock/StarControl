import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcessByStdio } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { IncomingHttpHeaders, IncomingMessage } from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { WebSocket } from 'ws';
import DeckLayout from '../Core/Deck/DeckLayout.js';
import type { SlotAssignment } from '../Core/Deck/DeckState.js';
import { encodeLayoutDocument } from '../Core/Deck/LayoutDocument.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 20_000 };
const LINE_WAIT_TIMEOUT_MS = 10_000;
const EXIT_WAIT_TIMEOUT_MS = 5_000;
const ENV_PREFIX = 'STARCONTROL_';
const INDEX_HTML = '<!doctype html>';
const MANIFEST_TEXT = '{"name":"StarControl"}';
const SERVICE_WORKER_TEXT = "'use strict';\n";
const GEAR_TOGGLE = 'gear-toggle';
const DECK_TEST_HOST = 'deck.test';
const FIXTURE_DIRECTORY = path.resolve(process.cwd(), 'test/fixtures/tls');
const CERT_FILE = path.join(FIXTURE_DIRECTORY, 'cert.pem');
const KEY_FILE = path.join(FIXTURE_DIRECTORY, 'key.pem');
const OTHER_KEY_FILE = path.join(FIXTURE_DIRECTORY, 'other-key.pem');
const CERTIFICATE_TEXT = readFileSync(CERT_FILE, 'utf8');
const EMPTY_SLOTS: readonly SlotAssignment[] = new Array<SlotAssignment>(DeckLayout.slotCount).fill(null);
const EMPTY_LAYOUT_SEED = new Array<string>(DeckLayout.slotCount).fill('').join(',');
const EMPTY_LAYOUT_DOCUMENT = encodeLayoutDocument(EMPTY_SLOTS);

interface ExitStatus {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
}

interface ServerChild {
  readonly child: ChildProcessByStdio<null, Readable, Readable>;
  stdout(): string;
  stderr(): string;
  waitForLine(line: string): Promise<void>;
  waitForExit(): Promise<ExitStatus>;
}

interface TestDomain {
  readonly port: number;
  readonly siteDirectory: string;
  readonly layoutFile: string;
}

interface TestServer extends ServerChild {
  readonly directory: string;
  readonly siteDirectory: string;
  readonly layoutFile: string;
  readonly port: number;
}

type EnvOverrides = Readonly<Record<string, string | undefined>>;

interface RequestOptions {
  readonly port: number;
  readonly method: string;
  readonly path: string;
  readonly headers?: Record<string, string>;
  readonly body?: string;
}

interface SecureRequestOptions extends RequestOptions {
  readonly ca: string;
  readonly servername?: string;
}

interface Reply {
  readonly status: number;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

interface StateSocketOptions {
  readonly ca: string;
  readonly servername?: string;
  readonly headers?: Record<string, string>;
}

interface StateSocket {
  readonly firstMessage: Promise<string>;
}

interface StateSnapshotMessage {
  readonly type: string;
  readonly state: { readonly slots: readonly unknown[] };
}

function freePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, TEST_HOST, () => {
      const address = server.address();
      if (address === null || typeof address === 'string') {
        server.close();
        reject(new Error('The free-port probe did not return a TCP address.'));
        return;
      }
      const port = address.port;
      server.close(() => resolve(port));
    });
  });
}

function childEnvironment(domain: TestDomain, overrides: EnvOverrides): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (!name.toUpperCase().startsWith(ENV_PREFIX) && value !== undefined) {
      env[name] = value;
    }
  }
  const defaults: Record<string, string> = {
    STARCONTROL_HOST: TEST_HOST,
    STARCONTROL_PORT: String(domain.port),
    STARCONTROL_SITE_DIR: domain.siteDirectory,
    STARCONTROL_DEMO: '1',
    STARCONTROL_LAYOUT: EMPTY_LAYOUT_SEED,
    STARCONTROL_LAYOUT_FILE: domain.layoutFile,
    STARCONTROL_TLS_CERT_FILE: CERT_FILE,
    STARCONTROL_TLS_KEY_FILE: KEY_FILE,
  };
  const merged: EnvOverrides = { ...defaults, ...overrides };
  for (const [name, value] of Object.entries(merged)) {
    if (value === undefined) {
      delete env[name];
    } else {
      env[name] = value;
    }
  }
  return env;
}

function startServerChild(env: NodeJS.ProcessEnv): ServerChild {
  const child = spawn(process.execPath, [path.join(import.meta.dirname, 'ServerMain.js')], {
    cwd: process.cwd(),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (child.stdout === null || child.stderr === null) {
    throw new Error('The server child streams are not available.');
  }
  const stdoutStream: Readable = child.stdout;
  const stderrStream: Readable = child.stderr;
  let collectedStdout = '';
  let collectedStderr = '';
  let exitStatus: ExitStatus | undefined;
  const waiters = new Set<() => void>();
  const notifyWaiters = (): void => {
    for (const waiter of [...waiters]) {
      waiter();
    }
  };
  stdoutStream.setEncoding('utf8');
  stderrStream.setEncoding('utf8');
  stdoutStream.on('data', (chunk: string) => {
    collectedStdout += chunk;
    notifyWaiters();
  });
  stderrStream.on('data', (chunk: string) => {
    collectedStderr += chunk;
  });
  const exit = new Promise<ExitStatus>((resolve) => {
    child.once('close', (code, signal) => {
      exitStatus = { code, signal };
      resolve({ code, signal });
      notifyWaiters();
    });
  });
  const lineWaitError = (line: string, status: ExitStatus | undefined): Error => {
    const output = `stdout: ${JSON.stringify(collectedStdout)} stderr: ${JSON.stringify(collectedStderr)}`;
    if (status === undefined) {
      return new Error(`Timed out after ${LINE_WAIT_TIMEOUT_MS} ms waiting for line "${line}". ${output}`);
    }
    return new Error(
      `The server child exited with code ${status.code} and signal ${status.signal} before line "${line}". ${output}`,
    );
  };
  const awaitLine = (line: string): Promise<void> => {
    let waiter: (() => void) | undefined;
    const reached = new Promise<void>((resolve, reject) => {
      waiter = () => {
        if (linesOf(collectedStdout).includes(line)) {
          resolve();
          return;
        }
        if (exitStatus !== undefined) {
          reject(lineWaitError(line, exitStatus));
        }
      };
      waiters.add(waiter);
      waiter();
    });
    const bounded = withTimeout(reached, LINE_WAIT_TIMEOUT_MS, () => lineWaitError(line, undefined).message);
    return bounded.finally(() => {
      if (waiter !== undefined) {
        waiters.delete(waiter);
      }
    });
  };
  return {
    child,
    stdout: () => collectedStdout,
    stderr: () => collectedStderr,
    waitForLine: (line: string) => {
      if (linesOf(collectedStdout).includes(line)) {
        return Promise.resolve();
      }
      if (exitStatus !== undefined) {
        return Promise.reject(lineWaitError(line, exitStatus));
      }
      return awaitLine(line);
    },
    waitForExit: () => exit,
  };
}

async function stopServerChild(server: ServerChild): Promise<void> {
  if (server.child.exitCode === null && server.child.signalCode === null) {
    server.child.kill();
  }
  await withTimeout(server.waitForExit(), EXIT_WAIT_TIMEOUT_MS, 'The server child did not exit after termination.');
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number, message: string | (() => string)): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(typeof message === 'function' ? message() : message));
    }, milliseconds);
    timer.unref();
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function startTestServer(
  t: TestContext,
  overridesFor: (directory: string) => EnvOverrides = () => ({}),
): Promise<TestServer> {
  const directory = await mkdtemp(path.join(tmpdir(), 'starcontrol-servermain-'));
  let childServer: ServerChild | undefined;
  t.after(async () => {
    if (childServer !== undefined) {
      await stopServerChild(childServer);
    }
    await rm(directory, { recursive: true, force: true });
  });
  const siteDirectory = path.join(directory, 'site');
  await mkdir(siteDirectory, { recursive: true });
  await writeFile(path.join(siteDirectory, 'index.html'), INDEX_HTML, 'utf8');
  await writeFile(path.join(siteDirectory, 'manifest.webmanifest'), MANIFEST_TEXT, 'utf8');
  await writeFile(path.join(siteDirectory, 'sw.js'), SERVICE_WORKER_TEXT, 'utf8');
  const port = await freePort();
  const layoutFile = path.join(directory, 'layout.json');
  const env = childEnvironment({ port, siteDirectory, layoutFile }, overridesFor(directory));
  childServer = startServerChild(env);
  return { ...childServer, directory, siteDirectory, layoutFile, port };
}

async function assertLayoutFileMissing(file: string): Promise<void> {
  await assert.rejects(
    readFile(file, 'utf8'),
    (error: Error) => (error as NodeJS.ErrnoException).code === 'ENOENT',
  );
}

function tcpConnectFails(port: number): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const socket = net.connect(port, TEST_HOST);
    socket.once('connect', () => {
      socket.destroy();
      reject(new Error(`Something is listening on ${TEST_HOST}:${port}.`));
    });
    socket.once('error', (error: NodeJS.ErrnoException) => {
      socket.destroy();
      if (error.code === 'ECONNREFUSED') {
        resolve();
        return;
      }
      reject(error);
    });
  });
}

function requestHeaders(options: RequestOptions): Record<string, string> | undefined {
  if (options.body === undefined) {
    return options.headers;
  }
  return { 'content-length': String(Buffer.byteLength(options.body, 'utf8')), ...options.headers };
}

function httpRequest(options: RequestOptions): Promise<Reply> {
  return new Promise<Reply>((resolve, reject) => {
    const request = http.request(
      {
        host: TEST_HOST,
        port: options.port,
        method: options.method,
        path: options.path,
        headers: requestHeaders(options),
      },
      (response) => {
        collectReply(response).then(resolve, reject);
      },
    );
    request.on('error', reject);
    request.end(options.body);
  });
}

function httpsRequest(options: SecureRequestOptions): Promise<Reply> {
  return new Promise<Reply>((resolve, reject) => {
    const request = https.request(
      {
        host: TEST_HOST,
        port: options.port,
        method: options.method,
        path: options.path,
        headers: requestHeaders(options),
        ca: options.ca,
        servername: options.servername,
      },
      (response) => {
        collectReply(response).then(resolve, reject);
      },
    );
    request.on('error', reject);
    request.end(options.body);
  });
}

function collectReply(response: IncomingMessage): Promise<Reply> {
  return new Promise<Reply>((resolve, reject) => {
    const chunks: Buffer[] = [];
    response.on('data', (chunk: Buffer) => chunks.push(chunk));
    response.on('end', () => {
      resolve({
        status: response.statusCode ?? 0,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
    });
    response.on('error', reject);
  });
}

function openStateSocket(t: TestContext, port: number, options: StateSocketOptions): Promise<StateSocket> {
  const client = new WebSocket(`wss://${TEST_HOST}:${port}/state`, options);
  client.on('error', () => undefined);
  const firstMessage = new Promise<string>((resolve) => {
    client.once('message', (data) => resolve(data.toString()));
  });
  t.after(() => client.terminate());
  return new Promise<StateSocket>((resolve, reject) => {
    client.once('open', () => resolve({ firstMessage }));
    client.once('error', reject);
  });
}

function linesOf(text: string): string[] {
  return text.split(/\r?\n/);
}

function stripTrailingNewline(text: string): string {
  return text.replace(/\r?\n$/, '');
}

test('serves HTTPS with the configured certificate and answers the PWA, action, layout and state endpoints', TEST_TIMEOUT, async (t) => {
  const server = await startTestServer(t);
  const localhostLine = `StarControl deck: https://localhost:${server.port}/`;
  await server.waitForLine(localhostLine);

  const deckLines = linesOf(server.stdout()).filter((entry) => entry.startsWith('StarControl deck: '));
  assert.equal(deckLines.filter((entry) => entry === localhostLine).length, 1);
  for (const entry of deckLines) {
    assert.ok(entry.startsWith('StarControl deck: https://'), entry);
  }
  assert.ok(!server.stdout().includes('StarControl deck: http://'));
  assert.ok(!server.stdout().includes(CERT_FILE));
  assert.ok(!server.stdout().includes(KEY_FILE));
  assert.ok(!server.stdout().includes(DECK_TEST_HOST));

  const page = await httpsRequest({ port: server.port, method: 'GET', path: '/', ca: CERTIFICATE_TEXT });
  assert.equal(page.status, 200);
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(page.body, INDEX_HTML);

  const manifest = await httpsRequest({
    port: server.port,
    method: 'GET',
    path: '/manifest.webmanifest',
    ca: CERTIFICATE_TEXT,
  });
  assert.equal(manifest.status, 200);
  assert.equal(manifest.headers['content-type'], 'application/manifest+json');
  assert.equal(manifest.body, MANIFEST_TEXT);

  const worker = await httpsRequest({ port: server.port, method: 'GET', path: '/sw.js', ca: CERTIFICATE_TEXT });
  assert.equal(worker.status, 200);
  assert.equal(worker.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(worker.body, SERVICE_WORKER_TEXT);

  const origin = `https://127.0.0.1:${server.port}`;
  const action = await httpsRequest({
    port: server.port,
    method: 'POST',
    path: '/action',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify({ command: GEAR_TOGGLE }),
    ca: CERTIFICATE_TEXT,
  });
  assert.equal(action.status, 200);
  assert.equal(action.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(action.headers['cache-control'], 'no-store');
  assert.equal(action.body, '{"status":"accepted"}');

  const layoutWrite = await httpsRequest({
    port: server.port,
    method: 'PUT',
    path: '/layout',
    headers: { 'content-type': 'application/json', origin },
    body: EMPTY_LAYOUT_DOCUMENT,
    ca: CERTIFICATE_TEXT,
  });
  assert.equal(layoutWrite.status, 200);
  assert.equal(layoutWrite.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(layoutWrite.headers['cache-control'], 'no-store');
  assert.equal(layoutWrite.body, EMPTY_LAYOUT_DOCUMENT);
  assert.equal(await readFile(server.layoutFile, 'utf8'), `${EMPTY_LAYOUT_DOCUMENT}\n`);

  const layoutRead = await httpsRequest({
    port: server.port,
    method: 'GET',
    path: '/layout',
    headers: { origin },
    ca: CERTIFICATE_TEXT,
  });
  assert.equal(layoutRead.status, 405);
  assert.equal(layoutRead.headers['content-type'], 'text/plain; charset=utf-8');
  assert.equal(layoutRead.headers.allow, 'PUT');
  assert.equal(layoutRead.body, 'Method not allowed');

  const socket = await openStateSocket(t, server.port, { ca: CERTIFICATE_TEXT });
  const snapshot = JSON.parse(await socket.firstMessage) as StateSnapshotMessage;
  assert.equal(snapshot.type, 'state');
  assert.equal(snapshot.state.slots.length, DeckLayout.slotCount);

  const deckRequest = await httpsRequest({
    port: server.port,
    method: 'GET',
    path: '/',
    ca: CERTIFICATE_TEXT,
    servername: DECK_TEST_HOST,
    headers: {
      host: `${DECK_TEST_HOST}:${server.port}`,
      origin: `https://${DECK_TEST_HOST}:${server.port}`,
    },
  });
  assert.equal(deckRequest.status, 200);
  assert.equal(deckRequest.body, INDEX_HTML);
});

test('serves plain HTTP and rejects an https Origin when no TLS variables are set', TEST_TIMEOUT, async (t) => {
  const server = await startTestServer(t, () => ({
    STARCONTROL_TLS_CERT_FILE: undefined,
    STARCONTROL_TLS_KEY_FILE: undefined,
  }));
  const localhostLine = `StarControl deck: http://localhost:${server.port}/`;
  await server.waitForLine(localhostLine);

  const deckLines = linesOf(server.stdout()).filter((entry) => entry.startsWith('StarControl deck: '));
  assert.equal(deckLines.filter((entry) => entry === localhostLine).length, 1);
  for (const entry of deckLines) {
    assert.ok(entry.startsWith('StarControl deck: http://'), entry);
  }
  assert.ok(!server.stdout().includes('StarControl deck: https://'));

  const page = await httpRequest({ port: server.port, method: 'GET', path: '/' });
  assert.equal(page.status, 200);
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(page.body, INDEX_HTML);

  const refused = await httpRequest({
    port: server.port,
    method: 'GET',
    path: '/',
    headers: { origin: `https://127.0.0.1:${server.port}` },
  });
  assert.equal(refused.status, 403);
  assert.equal(refused.headers['content-type'], 'text/plain; charset=utf-8');
  assert.equal(refused.body, 'Forbidden');
});

test('refuses to start and listens on nothing when the certificate file is missing', TEST_TIMEOUT, async (t) => {
  const server = await startTestServer(t, (directory) => ({
    STARCONTROL_TLS_CERT_FILE: path.join(directory, 'missing-cert.pem'),
  }));

  assert.deepEqual(await server.waitForExit(), { code: 1, signal: null });
  const missingCertFile = path.join(server.directory, 'missing-cert.pem');
  assert.equal(
    stripTrailingNewline(server.stderr()),
    `Cannot read TLS certificate file "${missingCertFile}" (STARCONTROL_TLS_CERT_FILE): ENOENT`,
  );
  assert.equal(server.stdout(), '');
  await tcpConnectFails(server.port);
  await assertLayoutFileMissing(server.layoutFile);
});

test('refuses to start and listens on nothing when the certificate and key are not a matching pair', TEST_TIMEOUT, async (t) => {
  const server = await startTestServer(t, () => ({ STARCONTROL_TLS_KEY_FILE: OTHER_KEY_FILE }));

  assert.deepEqual(await server.waitForExit(), { code: 1, signal: null });
  const stderr = stripTrailingNewline(server.stderr());
  assert.ok(
    stderr.startsWith(`TLS certificate "${CERT_FILE}" and key "${OTHER_KEY_FILE}" are not a valid matching pair: `),
    stderr,
  );
  assert.equal(server.stdout(), '');
  await tcpConnectFails(server.port);
  await assertLayoutFileMissing(server.layoutFile);
});

test('refuses to start when only one TLS variable is set', TEST_TIMEOUT, async (t) => {
  const cases: readonly { readonly overrides: EnvOverrides; readonly message: string }[] = [
    {
      overrides: { STARCONTROL_TLS_KEY_FILE: undefined },
      message: 'STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.',
    },
    {
      overrides: { STARCONTROL_TLS_CERT_FILE: undefined },
      message: 'STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.',
    },
  ];
  for (const { overrides, message } of cases) {
    const server = await startTestServer(t, () => overrides);
    assert.deepEqual(await server.waitForExit(), { code: 1, signal: null }, message);
    assert.equal(stripTrailingNewline(server.stderr()), message);
    assert.equal(server.stdout(), '');
    await tcpConnectFails(server.port);
    await assertLayoutFileMissing(server.layoutFile);
  }
});
