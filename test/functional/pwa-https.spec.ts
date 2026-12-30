import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { encodeLayoutDocument } from '../../src/Core/Deck/LayoutDocument.js';
import {
  MANIFEST_PATH,
  SLOT_COUNT,
  VIEWPORTS,
  awaitServiceWorkerActive,
  expectSnapshotShape,
  openDeckAt,
  readPageStructure,
  watchStateSocket,
} from './support/deckPage.js';
import { EMPTY_LAYOUT, layoutEntries } from './support/deckServers.js';
import { recordPageErrors } from './support/pageErrors.js';
import { emptySlots } from './support/stateSnapshots.js';

const HTTPS_HOST = 'deck.test';
const HTTP_DECK_URL = 'http://127.0.0.1:8429/';
const SERVER_ENTRY = 'build/CompositionRoot/ServerMain.js';
const SITE_DIRECTORY = 'dist/site';
const TEMP_DIRECTORY_PREFIX = 'starcontrol-https-';
const LAYOUT_FILE_NAME = 'layout.json';
const SERVICE_WORKER_PATH = '/sw.js';
const STATE_SOCKET_PATH = '/state';
const ACTION_PATH = '/action';
const LAYOUT_PATH = '/layout';
const MANIFEST_NAME = 'StarControl';
const MANIFEST_MEDIA_TYPE = 'application/manifest+json';
const SERVICE_WORKER_MEDIA_TYPE = 'text/javascript; charset=utf-8';
const CSS_MEDIA_TYPE = 'text/css; charset=utf-8';
const FONT_MEDIA_TYPE = 'font/ttf';
const PNG_MEDIA_TYPE = 'image/png';
const SVG_MEDIA_TYPE = 'image/svg+xml';
const JSON_REQUEST_MEDIA_TYPE = 'application/json';
const JSON_MEDIA_TYPE = 'application/json; charset=utf-8';
const TEXT_MEDIA_TYPE = 'text/plain; charset=utf-8';
const NO_STORE_CACHE_CONTROL = 'no-store';
const OK_STATUS = 200;
const METHOD_NOT_ALLOWED_STATUS = 405;
const POST_METHOD = 'POST';
const PUT_METHOD = 'PUT';
const ACTIVATED_STATE = 'activated';
const WORKER_ACTIVATION_TIMEOUT_MS = 10000;
const STARTUP_TIMEOUT_MS = 15000;
const ACTION_COMMAND_BODY = '{"command":"gear-toggle"}';
const ACTION_ACCEPTED_BODY = '{"status":"accepted"}';
const CERT_FILE = path.resolve(process.cwd(), 'test/fixtures/tls/cert.pem');
const KEY_FILE = path.resolve(process.cwd(), 'test/fixtures/tls/key.pem');
const PAGE_ASSET_CHECKS = [
  { path: '/deck.css', mediaType: CSS_MEDIA_TYPE, hasBody: false },
  { path: '/deck.js', mediaType: SERVICE_WORKER_MEDIA_TYPE, hasBody: true },
  { path: '/fonts/SairaCondensed-Bold.ttf', mediaType: FONT_MEDIA_TYPE, hasBody: true },
  { path: '/app-icons/icon-192.png', mediaType: PNG_MEDIA_TYPE, hasBody: true },
  { path: '/assets/contour.svg', mediaType: SVG_MEDIA_TYPE, hasBody: true },
] as const;

const FIXTURE_SPKI_SHA256 = createHash('sha256')
  .update(
    new X509Certificate(readFileSync(CERT_FILE, 'utf8')).publicKey.export({
      type: 'spki',
      format: 'der',
    }),
  )
  .digest('base64');

test.use({
  launchOptions: {
    args: [
      `--host-resolver-rules=MAP ${HTTPS_HOST} 127.0.0.1`,
      `--ignore-certificate-errors-spki-list=${FIXTURE_SPKI_SHA256}`,
    ],
  },
});

interface PageFetchResult {
  readonly status: number;
  readonly headers: {
    readonly contentType: string | null;
    readonly cacheControl: string | null;
    readonly allow: string | null;
  };
  readonly body: string;
}

interface PageRequestInit {
  readonly method?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
}

function fetchInPage(
  page: Page,
  requestPath: string,
  init?: PageRequestInit,
): Promise<PageFetchResult> {
  const requestInit: PageRequestInit = init ?? {};
  return page.evaluate(
    async ({ requestPath, requestInit }) => {
      const response = await fetch(requestPath, requestInit);
      return {
        status: response.status,
        headers: {
          contentType: response.headers.get('content-type'),
          cacheControl: response.headers.get('cache-control'),
          allow: response.headers.get('allow'),
        },
        body: await response.text(),
      };
    },
    { requestPath, requestInit },
  );
}

async function waitForActivatedWorker(page: Page): Promise<void> {
  await awaitServiceWorkerActive(page);
  await expect
    .poll(
      () => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state ?? null),
      { timeout: WORKER_ACTIVATION_TIMEOUT_MS },
    )
    .toBe(ACTIVATED_STATE);
}

interface RunningHttpsServer {
  readonly baseUrl: string;
  stop(): Promise<void>;
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (address === null || typeof address === 'string') {
        probe.close(() => reject(new Error('The free-port probe has no TCP address.')));
        return;
      }
      const { port } = address;
      probe.close((error) => {
        if (error === undefined) {
          resolve(port);
          return;
        }
        reject(error);
      });
    });
  });
}

function serverEnvironment(port: number, layoutFile: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('STARCONTROL_')) {
      delete env[key];
    }
  }
  return {
    ...env,
    STARCONTROL_HOST: '127.0.0.1',
    STARCONTROL_PORT: String(port),
    STARCONTROL_SITE_DIR: SITE_DIRECTORY,
    STARCONTROL_DEMO: '1',
    STARCONTROL_LAYOUT: layoutEntries(EMPTY_LAYOUT),
    STARCONTROL_LAYOUT_FILE: layoutFile,
    STARCONTROL_TLS_CERT_FILE: CERT_FILE,
    STARCONTROL_TLS_KEY_FILE: KEY_FILE,
  };
}

function startupLine(port: number): string {
  return `StarControl deck: https://localhost:${port}/`;
}

function whenExited(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const finish = () => {
      child.off('exit', finish);
      child.off('error', finish);
      resolve();
    };
    child.once('exit', finish);
    child.once('error', finish);
  });
}

function waitForStartupLine(
  child: ChildProcess,
  expectedLine: string,
  timeoutMs: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let pending = '';
    let settled = false;
    const details = () => `stdout:\n${stdout}\nstderr:\n${stderr}`;
    const finish = (error?: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      child.off('close', onClose);
      child.off('error', onError);
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    };
    const onStdout = (chunk: string) => {
      stdout += chunk;
      if (settled) {
        return;
      }
      pending += chunk;
      if (pending.split(/\r?\n/).includes(expectedLine)) {
        finish();
      }
    };
    const onStderr = (chunk: string) => {
      stderr += chunk;
    };
    const onClose = (code: number | null, signal: NodeJS.Signals | null) => {
      finish(
        new Error(
          `The HTTPS server exited before printing "${expectedLine}" (code ${String(code)}, signal ${String(signal)}).\n${details()}`,
        ),
      );
    };
    const onError = (error: Error) => {
      finish(new Error(`The HTTPS server could not start: ${error.message}.\n${details()}`));
    };
    const timer = setTimeout(() => {
      finish(
        new Error(
          `The HTTPS server did not print "${expectedLine}" within ${timeoutMs} ms.\n${details()}`,
        ),
      );
    }, timeoutMs);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', onStdout);
    child.stderr?.on('data', onStderr);
    child.once('close', onClose);
    child.once('error', onError);
    if (child.exitCode !== null || child.signalCode !== null) {
      finish(new Error(`The HTTPS server exited before printing "${expectedLine}".\n${details()}`));
    }
  });
}

async function startHttpsServer(): Promise<RunningHttpsServer> {
  const port = await findFreePort();
  const tempDirectory = await mkdtemp(path.join(tmpdir(), TEMP_DIRECTORY_PREFIX));
  const layoutFile = path.join(tempDirectory, LAYOUT_FILE_NAME);
  let child: ChildProcess | undefined;
  let exited: Promise<void> | undefined;
  const stop = async () => {
    try {
      if (child === undefined) {
        return;
      }
      if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
        child.kill();
      }
      await exited;
    } finally {
      await rm(tempDirectory, { recursive: true, force: true });
    }
  };
  try {
    child = spawn(process.execPath, [SERVER_ENTRY], {
      cwd: process.cwd(),
      env: serverEnvironment(port, layoutFile),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    exited = whenExited(child);
    await waitForStartupLine(child, startupLine(port), STARTUP_TIMEOUT_MS);
    return {
      baseUrl: `https://${HTTPS_HOST}:${port}/`,
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}

let runningServer: RunningHttpsServer | undefined;

function currentServer(): RunningHttpsServer {
  if (runningServer === undefined) {
    throw new Error('The HTTPS test server is not running.');
  }
  return runningServer;
}

test.beforeAll(async () => {
  runningServer = await startHttpsServer();
});

test.afterAll(async () => {
  await runningServer?.stop();
});

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test('AC 4: the HTTPS page is a secure context, registers the service worker and keeps the manifest, head and visible page', async ({
      browser,
    }) => {
      const { baseUrl } = currentServer();
      const httpsContext = await browser.newContext({ viewport: viewport.size });
      try {
        const page = await httpsContext.newPage();
        const errors = recordPageErrors(page);
        const { socket, firstSnapshot } = watchStateSocket(page);
        await openDeckAt(page, baseUrl);
        await waitForActivatedWorker(page);

        const connected = await socket;
        const connectedUrl = new URL(connected.url());
        expect(connectedUrl.protocol).toBe('wss:');
        expect(connectedUrl.pathname).toBe(STATE_SOCKET_PATH);
        expect(connectedUrl.host).toBe(new URL(baseUrl).host);
        const snapshot = await firstSnapshot;
        expectSnapshotShape(snapshot);

        const pageContext = await page.evaluate(async () => ({
          protocol: location.protocol,
          origin: location.origin,
          isSecureContext: window.isSecureContext,
          hasServiceWorker: 'serviceWorker' in navigator,
          controller: navigator.serviceWorker.controller?.scriptURL ?? null,
          caches: await caches.keys(),
        }));
        expect(pageContext).toEqual({
          protocol: 'https:',
          origin: new URL(baseUrl).origin,
          isSecureContext: true,
          hasServiceWorker: true,
          controller: new URL(SERVICE_WORKER_PATH, baseUrl).href,
          caches: [],
        });

        const manifestHrefs = await page.evaluate(() =>
          Array.from(document.head.querySelectorAll('link[rel="manifest"]'), (link) =>
            link.getAttribute('href'),
          ),
        );
        expect(manifestHrefs).toEqual([MANIFEST_PATH]);

        const manifestResponse = await fetchInPage(page, MANIFEST_PATH);
        expect(manifestResponse.status).toBe(OK_STATUS);
        expect(manifestResponse.headers.contentType).toBe(MANIFEST_MEDIA_TYPE);
        expect((JSON.parse(manifestResponse.body) as { name: string }).name).toBe(MANIFEST_NAME);

        const workerResponse = await fetchInPage(page, SERVICE_WORKER_PATH);
        expect(workerResponse.status).toBe(OK_STATUS);
        expect(workerResponse.headers.contentType).toBe(SERVICE_WORKER_MEDIA_TYPE);
        expect(workerResponse.body.trim().length).toBeGreaterThan(0);

        for (const assetCheck of PAGE_ASSET_CHECKS) {
          const assetResponse = await fetchInPage(page, assetCheck.path);
          expect(assetResponse.status, assetCheck.path).toBe(OK_STATUS);
          expect(assetResponse.headers.contentType, assetCheck.path).toBe(assetCheck.mediaType);
          if (assetCheck.hasBody) {
            expect(assetResponse.body.trim().length, assetCheck.path).toBeGreaterThan(0);
          }
        }

        const httpsHead = await page.evaluate(() => document.head.innerHTML);
        const httpsStructure = await readPageStructure(page);

        const httpContext = await browser.newContext({ viewport: viewport.size });
        try {
          const httpPage = await httpContext.newPage();
          const httpErrors = recordPageErrors(httpPage);
          await openDeckAt(httpPage, HTTP_DECK_URL);
          expect(httpsHead).toBe(await httpPage.evaluate(() => document.head.innerHTML));
          expect(httpsStructure).toEqual(await readPageStructure(httpPage));
          expect(httpsStructure.gridChildren).toHaveLength(SLOT_COUNT);
          expect(httpErrors).toEqual([]);
        } finally {
          await httpContext.close();
        }

        expect(errors).toEqual([]);
      } finally {
        await httpsContext.close();
      }
    });
  });
}

test('AC 1: /action and /layout behave over HTTPS as over HTTP', async ({ browser }) => {
  const [viewport] = VIEWPORTS;
  if (viewport === undefined) {
    throw new Error('The HTTPS endpoint test needs a viewport.');
  }
  const { baseUrl } = currentServer();
  const context = await browser.newContext({ viewport: viewport.size });
  try {
    const page = await context.newPage();
    const errors = recordPageErrors(page);
    await openDeckAt(page, baseUrl);

    const actionResponse = await fetchInPage(page, ACTION_PATH, {
      method: POST_METHOD,
      headers: { 'Content-Type': JSON_REQUEST_MEDIA_TYPE },
      body: ACTION_COMMAND_BODY,
    });
    expect(actionResponse.status).toBe(OK_STATUS);
    expect(actionResponse.headers.contentType).toBe(JSON_MEDIA_TYPE);
    expect(actionResponse.headers.cacheControl).toBe(NO_STORE_CACHE_CONTROL);
    expect(actionResponse.body).toBe(ACTION_ACCEPTED_BODY);

    const getLayoutResponse = await fetchInPage(page, LAYOUT_PATH);
    expect(getLayoutResponse.status).toBe(METHOD_NOT_ALLOWED_STATUS);
    expect(getLayoutResponse.headers.contentType).toBe(TEXT_MEDIA_TYPE);
    expect(getLayoutResponse.headers.allow).toBe(PUT_METHOD);

    const layoutDocument = encodeLayoutDocument(emptySlots());
    const putLayoutResponse = await fetchInPage(page, LAYOUT_PATH, {
      method: PUT_METHOD,
      headers: { 'Content-Type': JSON_REQUEST_MEDIA_TYPE },
      body: layoutDocument,
    });
    expect(putLayoutResponse.status).toBe(OK_STATUS);
    expect(putLayoutResponse.headers.contentType).toBe(JSON_MEDIA_TYPE);
    expect(putLayoutResponse.headers.cacheControl).toBe(NO_STORE_CACHE_CONTROL);
    expect(putLayoutResponse.body).toBe(layoutDocument);

    expect(await page.evaluate(() => caches.keys())).toEqual([]);
    expect(errors).toEqual([
      'console error: Failed to load resource: the server responded with a status of 405 (Method Not Allowed)',
    ]);
  } finally {
    await context.close();
  }
});
