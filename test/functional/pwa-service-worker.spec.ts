import { expect, test as base } from '@playwright/test';
import type { Page, Route } from '@playwright/test';
import {
  SLOT_COUNT,
  VIEWPORTS,
  expectSnapshotShape,
  openDeck,
  readPageStructure,
  slotStatesOf,
  watchStateSocket,
} from './support/deckPage.js';
import {
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_SLOT_TAG,
  EMPTY_SLOT_STATE,
  QUANTUM_TRAVEL_TYPE,
  mockActionEndpoint,
  mockLayoutEndpoint,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  onlineStateSnapshot,
  stateMessageText,
} from './support/stateSnapshots.js';
import type { StateSnapshotMessage } from './support/stateSnapshots.js';

const SERVICE_WORKER_PATH = '/sw.js';
const SERVICE_WORKER_MEDIA_TYPE = 'text/javascript; charset=utf-8';
const ACTIVATED_STATE = 'activated';
const OK_STATUS = 200;
const NOT_FOUND_STATUS = 404;
const MANIFEST_PATH = '/manifest.webmanifest';
const MANIFEST_ROUTE = '**/manifest.webmanifest';
const MANIFEST_NAME = 'StarControl';
const ACTION_PATH = '/action';
const LAYOUT_PATH = '/layout';
const STATE_SOCKET_ROUTE = '**/state';
const DECK_STYLE_PATH = '/deck.css';
const SENTINEL_ROUTED_BODY = '{"probe":"routed"}';
const ACTION_ACCEPTED_BODY = '{"status":"accepted"}';
const LAYOUT_SAVED_BODY = '{"status":"saved"}';
const ACTION_COMMAND_BODY = '{"command":"gear-toggle"}';
const JSON_CONTENT_TYPE = 'application/json';
const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
const INSECURE_ORIGIN = 'http://starcontrol.test';
const INSECURE_PAGE_URL = `${INSECURE_ORIGIN}/`;
const INSECURE_ORIGIN_ROUTE = `${INSECURE_ORIGIN}/**`;
const SITE_DIRECTORY = 'dist/site';
const INDEX_FILE = 'index.html';
const UNSAFE_PATH_SEGMENT = '..';
const ASSIGNED_SLOT_INDEX = 0;
const DECK_PAGE_CHILDREN = ['deck-grid', 'deck-settings-button'];
const SETTINGS_IMAGERY = [{ tag: 'svg', inSettingsButton: true }];
const SETTINGS_BUTTON_TAG = 'deck-settings-button';
const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';
const ASSET_MEDIA_TYPES = new Map<string, string>([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.ttf', 'font/ttf'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webmanifest', 'application/manifest+json'],
]);

interface WorkerReport {
  readonly activeState: string | null;
  readonly hasInstalling: boolean;
  readonly hasWaiting: boolean;
  readonly controllerScriptUrl: string | null;
  readonly controllerState: string | null;
  readonly cacheKeys: readonly string[];
}

interface FetchAnswer {
  readonly status: number;
  readonly body: string;
}

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const pageErrors = recordPageErrors(page);
      await use(pageErrors);
      expect(pageErrors).toEqual([]);
    },
    { auto: true },
  ],
});

function fulfilSentinel(route: Route): Promise<void> {
  return route.fulfill({
    status: OK_STATUS,
    contentType: JSON_CONTENT_TYPE,
    body: SENTINEL_ROUTED_BODY,
  });
}

async function serveInsecureOrigin(page: Page, snapshot: StateSnapshotMessage): Promise<void> {
  await page.route(INSECURE_ORIGIN_ROUTE, (route) => fulfilSiteFile(route));
  await page.routeWebSocket(STATE_SOCKET_ROUTE, (socket) => {
    socket.send(stateMessageText(snapshot));
  });
}

async function fulfilSiteFile(route: Route): Promise<void> {
  const requestPath = new URL(route.request().url()).pathname;
  const relativePath = requestPath === '/' ? INDEX_FILE : requestPath.slice(1);
  const contentType = mediaTypeOf(relativePath);
  if (contentType === undefined || relativePath.includes(UNSAFE_PATH_SEGMENT)) {
    await route.fulfill({ status: NOT_FOUND_STATUS, contentType: TEXT_CONTENT_TYPE, body: '' });
    return;
  }
  await route.fulfill({ path: `${SITE_DIRECTORY}/${relativePath}`, contentType });
}

function mediaTypeOf(filePath: string): string | undefined {
  const extensionStart = filePath.lastIndexOf('.');
  if (extensionStart < 0) {
    return undefined;
  }
  return ASSET_MEDIA_TYPES.get(filePath.slice(extensionStart).toLowerCase());
}

function fetchAnswerInPage(page: Page, url: string): Promise<FetchAnswer> {
  return page.evaluate(async (requestUrl) => {
    const response = await fetch(requestUrl);
    return { status: response.status, body: await response.text() };
  }, url);
}

function postAction(page: Page): Promise<FetchAnswer> {
  return page.evaluate(
    async ({ actionUrl, body }) => {
      const response = await fetch(actionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      return { status: response.status, body: await response.text() };
    },
    { actionUrl: ACTION_PATH, body: ACTION_COMMAND_BODY },
  );
}

function putLayout(page: Page, layoutBody: string): Promise<FetchAnswer> {
  return page.evaluate(
    async ({ layoutUrl, body }) => {
      const response = await fetch(layoutUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      return { status: response.status, body: await response.text() };
    },
    { layoutUrl: LAYOUT_PATH, body: layoutBody },
  );
}

test('AC 1: serves the service worker at the site root with the root scope', async ({ page }) => {
  const response = await page.request.get(SERVICE_WORKER_PATH);
  expect(response.status()).toBe(OK_STATUS);
  expect(response.headers()['content-type']).toBe(SERVICE_WORKER_MEDIA_TYPE);
  expect((await response.text()).trim().length).toBeGreaterThan(0);

  await openDeck(page);
  const scope = await page.evaluate(async (registrationUrl) => {
    const registration = await navigator.serviceWorker.register(registrationUrl);
    return registration.scope;
  }, SERVICE_WORKER_PATH);
  expect(scope).toBe(`${new URL(page.url()).origin}/`);
});

test('AC 4: leaves the state socket, /action and /layout untouched and caches nothing', async ({
  page,
}) => {
  const { socket, firstSnapshot } = watchStateSocket(page);
  await openDeck(page);
  const snapshot = await firstSnapshot;
  expectSnapshotShape(snapshot);
  const connected = await socket;
  await connected.waitForEvent('framereceived');
  expect(connected.isClosed()).toBe(false);

  const actionEndpoint = await mockActionEndpoint(page, () => ({ body: ACTION_ACCEPTED_BODY }));
  const layoutEndpoint = await mockLayoutEndpoint(page, () => ({ body: LAYOUT_SAVED_BODY }));
  const layoutBody = JSON.stringify({ slots: emptySlots() });
  expect(await postAction(page)).toEqual({ status: OK_STATUS, body: ACTION_ACCEPTED_BODY });
  expect(await putLayout(page, layoutBody)).toEqual({ status: OK_STATUS, body: LAYOUT_SAVED_BODY });
  expect(actionEndpoint.requests.map((request) => request.method)).toEqual(['POST']);
  expect(layoutEndpoint.requests.map((request) => request.method)).toEqual(['PUT']);
  expect(layoutEndpoint.requests[0]?.body).toBe(layoutBody);
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
});

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 2: registers, installs, activates, passes the network through and caches nothing', async ({
      page,
      browser,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeck(page);
      await firstSnapshot;

      const worker: WorkerReport = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        const controller = navigator.serviceWorker.controller;
        return {
          activeState: registration.active?.state ?? null,
          hasInstalling: registration.installing !== null,
          hasWaiting: registration.waiting !== null,
          controllerScriptUrl: controller?.scriptURL ?? null,
          controllerState: controller?.state ?? null,
          cacheKeys: await caches.keys(),
        };
      });
      expect(worker.activeState).toBe(ACTIVATED_STATE);
      expect(worker.hasInstalling).toBe(false);
      expect(worker.hasWaiting).toBe(false);
      const deckOrigin = new URL(page.url()).origin;
      expect(worker.controllerScriptUrl).toBe(`${deckOrigin}${SERVICE_WORKER_PATH}`);
      expect(worker.controllerState).toBe(ACTIVATED_STATE);
      expect(worker.cacheKeys).toEqual([]);
      const serviceWorkerPaths = page
        .context()
        .serviceWorkers()
        .map((serviceWorker) => new URL(serviceWorker.url()).pathname);
      expect(serviceWorkerPaths).toContain(SERVICE_WORKER_PATH);

      await page.route(MANIFEST_ROUTE, (route) => fulfilSentinel(route));
      const manifestAnswer = await fetchAnswerInPage(page, MANIFEST_PATH);
      expect(manifestAnswer.status).toBe(OK_STATUS);
      const manifest = JSON.parse(manifestAnswer.body) as { name?: string };
      expect(manifest.name).toBe(MANIFEST_NAME);

      const controlContext = await browser.newContext({
        baseURL: deckOrigin,
        serviceWorkers: 'block',
      });
      try {
        const controlPage = await controlContext.newPage();
        await controlPage.route(MANIFEST_ROUTE, (route) => fulfilSentinel(route));
        await controlPage.goto('/');
        const controlAnswer = await fetchAnswerInPage(controlPage, MANIFEST_PATH);
        expect(controlAnswer.status).toBe(OK_STATUS);
        expect(controlAnswer.body).toBe(SENTINEL_ROUTED_BODY);
      } finally {
        await controlContext.close();
      }

      const actionEndpoint = await mockActionEndpoint(page, () => ({ body: ACTION_ACCEPTED_BODY }));
      expect(await postAction(page)).toEqual({ status: OK_STATUS, body: ACTION_ACCEPTED_BODY });
      expect(actionEndpoint.requests.map((request) => request.method)).toEqual(['POST']);

      const fetchedStyle = await fetchAnswerInPage(page, DECK_STYLE_PATH);
      const servedStyle = await page.request.get(DECK_STYLE_PATH);
      expect(servedStyle.status()).toBe(OK_STATUS);
      expect(fetchedStyle.status).toBe(OK_STATUS);
      expect(fetchedStyle.body).toBe(await servedStyle.text());
      expect(await page.evaluate(() => caches.keys())).toEqual([]);
    });

    test('AC 3: plain HTTP LAN origin registers nothing, logs no error and runs the deck', async ({
      page,
      pageErrors,
    }) => {
      const requestedPaths: string[] = [];
      page.on('request', (request) => requestedPaths.push(new URL(request.url()).pathname));
      const slots = emptySlots();
      slots[ASSIGNED_SLOT_INDEX] = QUANTUM_TRAVEL_TYPE;
      await serveInsecureOrigin(page, onlineStateSnapshot({ slots }));

      const response = await page.goto(INSECURE_PAGE_URL);
      expect(response?.status()).toBe(OK_STATUS);
      const context = await page.evaluate(() => ({
        origin: location.origin,
        isSecureContext: window.isSecureContext,
        hasServiceWorker: 'serviceWorker' in navigator,
      }));
      expect(context.origin).toBe(INSECURE_ORIGIN);
      expect(context.isSecureContext).toBe(false);
      expect(context.hasServiceWorker).toBe(false);

      const slotsLocator = page.locator(DECK_SLOT_TAG);
      await expect(slotsLocator).toHaveCount(SLOT_COUNT);
      await expect(slotsLocator.nth(ASSIGNED_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      const slotStates = (await slotStatesOf(slotsLocator)).map((slot) => slot.state);
      expect(slotStates).toEqual([
        BUTTON_SLOT_STATE,
        ...Array.from({ length: SLOT_COUNT - 1 }, () => EMPTY_SLOT_STATE),
      ]);
      expect(requestedPaths).toContain('/');
      expect(requestedPaths).not.toContain(SERVICE_WORKER_PATH);
      expect(pageErrors).toEqual([]);
    });

    test('AC 5: adds no install button or other install UI', async ({ page }) => {
      await openDeck(page);
      const structure = await readPageStructure(page);
      expect(structure.pageChildren).toEqual(DECK_PAGE_CHILDREN);
      expect(structure.texts).toEqual([]);
      expect(structure.imagery).toEqual(SETTINGS_IMAGERY);

      const focusableControls = await page.evaluate(
        ({ selector, settingsTag }) =>
          Array.from(document.querySelectorAll(selector)).map((element) => ({
            tag: element.localName,
            inSettingsButton: element.closest(settingsTag) !== null,
          })),
        { selector: FOCUSABLE_SELECTOR, settingsTag: SETTINGS_BUTTON_TAG },
      );
      expect(focusableControls).toEqual([{ tag: 'button', inSettingsButton: true }]);
    });
  });
}
