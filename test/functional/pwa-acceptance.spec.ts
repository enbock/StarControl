import { expect, test as base } from '@playwright/test';
import type { Page, Route } from '@playwright/test';
import {
  ANY_ICON_COLOURS,
  BOX_TOLERANCE_PX,
  INSECURE_ORIGIN,
  INSECURE_PAGE_URL,
  MANIFEST_PATH,
  SLOT_COUNT,
  VIEWPORTS,
  boxListOf,
  boxOf,
  expectSnapshotShape,
  focusableControlsOf,
  isInside,
  openDeck,
  readIconPixels,
  readPageStructure,
  readPngHeader,
  requestManifest,
  serveInsecureOrigin,
  slotStatesOf,
  viewportMetricsOf,
  watchStateSocket,
} from './support/deckPage.js';
import type { Box, WebManifest } from './support/deckPage.js';
import {
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_SLOT_TAG,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  QUANTUM_TRAVEL_TYPE,
  layoutBody,
  mockActionEndpoint,
  mockLayoutEndpoint,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { emptySlots, onlineStateSnapshot } from './support/stateSnapshots.js';

const APP_NAME = 'StarControl';
const MANIFEST_MEDIA_TYPE = 'application/manifest+json';
const MANIFEST_ROUTE = `**${MANIFEST_PATH}`;
const PNG_MEDIA_TYPE = 'image/png';
const MARKDOWN_MEDIA_TYPE = 'text/markdown; charset=utf-8';
const APP_ICON_PATH_PREFIX = '/app-icons/';
const ICON_LICENCE_PATH = '/app-icons/LICENSE.md';
const OWN_WORK_STATEMENT = 'own work of this project';
const OK_STATUS = 200;
const DISPLAY_MODE = 'fullscreen';
const ORIENTATION = 'landscape';
const DECK_PAGE_COLOUR = '#1a232d';
const ICON_PURPOSES = ['any', 'maskable'] as const;
const MASKABLE_PURPOSE = 'maskable';
const REQUIRED_ICONS = [
  { sizes: '192x192', purpose: 'any' },
  { sizes: '512x512', purpose: 'any' },
  { sizes: '512x512', purpose: 'maskable' },
] as const;
const SETTINGS_BUTTON_NAME = 'Settings';
const CHROME_IMAGERY = [
  { tag: 'svg', inSettingsButton: false },
  { tag: 'svg', inSettingsButton: true },
];
const FOCUSABLE_CHROME_CONTROLS = [
  { tag: 'button', inSettingsButton: false },
  { tag: 'button', inSettingsButton: true },
];
const DECK_PAGE_CHILDREN = ['deck-grid', 'deck-fullscreen-button', 'deck-settings-button'];
const FULLY_OPAQUE_ALPHA = 255;
const TRANSPARENT_ALPHA = 0;
const SERVICE_WORKER_PATH = '/sw.js';
const SERVICE_WORKER_MEDIA_TYPE = 'text/javascript; charset=utf-8';
const ACTIVATED_STATE = 'activated';
const SENTINEL_ROUTED_BODY = '{"probe":"routed"}';
const JSON_CONTENT_TYPE = 'application/json';
const DECK_STYLE_PATH = '/deck.css';
const ACTION_PATH = '/action';
const LAYOUT_PATH = '/layout';
const ACTION_COMMAND_BODY = '{"command":"gear-toggle"}';
const ACTION_ACCEPTED_BODY = '{"status":"accepted"}';
const LAYOUT_SAVED_BODY = '{"status":"saved"}';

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

function fetchAnswerInPage(page: Page, url: string): Promise<FetchAnswer> {
  return page.evaluate(async (requestUrl) => {
    const response = await fetch(requestUrl);
    return { status: response.status, body: await response.text() };
  }, url);
}

function sendJsonAnswerInPage(
  page: Page,
  url: string,
  method: string,
  body: string,
): Promise<FetchAnswer> {
  return page.evaluate(
    async ({ requestUrl, requestMethod, requestBody }) => {
      const response = await fetch(requestUrl, {
        method: requestMethod,
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      });
      return { status: response.status, body: await response.text() };
    },
    { requestUrl: url, requestMethod: method, requestBody: body },
  );
}

test.describe('Web app manifest, app icon and install metadata', () => {
  for (const viewport of VIEWPORTS) {
    test.describe(viewport.name, () => {
      test.use({ viewport: viewport.size });

      test('AC 1: the manifest is served at the site root with the manifest media type and the install metadata', async ({
        page,
      }) => {
        const { response, manifest, manifestUrl } = await requestManifest(page);
        expect(response.headers()['content-type']).toBe(MANIFEST_MEDIA_TYPE);
        expect(manifest.name).toBe(APP_NAME);
        expect(manifest.short_name).toBe(APP_NAME);
        const siteRoot = new URL('/', manifestUrl);
        const startUrl = new URL(manifest.start_url, manifestUrl);
        const scopeUrl = new URL(manifest.scope, manifestUrl);
        expect(startUrl.origin).toBe(manifestUrl.origin);
        expect(scopeUrl.origin).toBe(manifestUrl.origin);
        expect(startUrl.pathname).toBe(siteRoot.pathname);
        expect(scopeUrl.pathname).toBe(siteRoot.pathname);
        expect(startUrl.pathname.startsWith(scopeUrl.pathname)).toBe(true);
        expect(manifest.display).toBe(DISPLAY_MODE);
        expect(manifest.orientation).toBe(ORIENTATION);
        expect(manifest.background_color).toBe(DECK_PAGE_COLOUR);
        expect(manifest.theme_color).toBe(DECK_PAGE_COLOUR);
      });

      test('AC 2: every listed icon exists as a PNG in the declared size; 192, 512 and a maskable 512 exist', async ({
        page,
      }) => {
        const { manifest, manifestUrl } = await requestManifest(page);
        for (const icon of manifest.icons) {
          const iconUrl = new URL(icon.src, manifestUrl);
          expect(iconUrl.origin, icon.src).toBe(manifestUrl.origin);
          expect(iconUrl.pathname.startsWith(APP_ICON_PATH_PREFIX), icon.src).toBe(true);
          expect(icon.type, icon.src).toBe(PNG_MEDIA_TYPE);
          expect(ICON_PURPOSES, icon.src).toContain(icon.purpose);
          const iconResponse = await page.request.get(iconUrl.href);
          expect(iconResponse.status(), icon.src).toBe(OK_STATUS);
          expect(iconResponse.headers()['content-type'], icon.src).toBe(PNG_MEDIA_TYPE);
          const header = readPngHeader(await iconResponse.body());
          expect(`${header.width}x${header.height}`, icon.src).toBe(icon.sizes);
        }
        const declaredIcons = manifest.icons.map((icon) => ({
          sizes: icon.sizes,
          purpose: icon.purpose,
        }));
        for (const requiredIcon of REQUIRED_ICONS) {
          expect(declaredIcons).toContainEqual({
            sizes: requiredIcon.sizes,
            purpose: requiredIcon.purpose,
          });
        }
      });

      test('AC 3: the page head links the manifest and carries the theme colour; layout and behaviour stay unchanged', async ({
        page,
      }) => {
        const { firstSnapshot } = watchStateSocket(page);
        await openDeck(page);
        const head = await page.evaluate(() => ({
          manifestHrefs: Array.from(document.head.querySelectorAll('link[rel="manifest"]')).map(
            (link) => link.getAttribute('href'),
          ),
          themeColours: Array.from(document.head.querySelectorAll('meta[name="theme-color"]')).map(
            (meta) => meta.getAttribute('content'),
          ),
        }));
        expect(head.manifestHrefs).toEqual([MANIFEST_PATH]);
        expect(head.themeColours).toEqual([DECK_PAGE_COLOUR]);

        await expect(page.locator('deck-page')).toBeVisible();
        await expect(page.locator(DECK_SLOT_TAG)).toHaveCount(SLOT_COUNT);
        await expect(page.getByRole('button', { name: SETTINGS_BUTTON_NAME })).toBeVisible();
        expectSnapshotShape(await firstSnapshot);

        const viewport = await viewportMetricsOf(page);
        const scroll = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
        }));
        expect(scroll.scrollWidth).toBeLessThanOrEqual(viewport.innerWidth);
        expect(scroll.scrollHeight).toBeLessThanOrEqual(viewport.innerHeight);

        const structure = await readPageStructure(page);
        expect(structure.texts).toEqual([]);
        expect(structure.imagery).toEqual(CHROME_IMAGERY);
      });

      test('AC 4: the installed start is fullscreen in landscape and the deck fills the screen without scrollbars at both viewports', async ({
        page,
      }) => {
        const { manifest } = await requestManifest(page);
        expect(manifest.display).toBe(DISPLAY_MODE);
        expect(manifest.orientation).toBe(ORIENTATION);

        await openDeck(page);
        const viewport = await viewportMetricsOf(page);
        const scroll = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
        }));
        expect(scroll.scrollWidth, 'no horizontal scrollbar').toBeLessThanOrEqual(viewport.innerWidth);
        expect(scroll.scrollHeight, 'no vertical scrollbar').toBeLessThanOrEqual(
          viewport.innerHeight,
        );

        const viewportBox: Box = {
          x: 0,
          y: 0,
          width: viewport.innerWidth,
          height: viewport.innerHeight,
        };
        const slotBoxes = await boxListOf(page.locator(DECK_SLOT_TAG));
        expect(slotBoxes).toHaveLength(SLOT_COUNT);
        for (const slotBox of slotBoxes) {
          expect(
            isInside(slotBox, viewportBox, BOX_TOLERANCE_PX),
            'every slot lies inside the viewport',
          ).toBe(true);
        }
        const settingsBox = await boxOf(page.getByRole('button', { name: SETTINGS_BUTTON_NAME }));
        expect(
          isInside(settingsBox, viewportBox, BOX_TOLERANCE_PX),
          'the settings button lies inside the viewport',
        ).toBe(true);
      });

      test('AC 5: the icons are own art in the deck look, committed with a licence note', async ({
        page,
      }) => {
        const licence = await page.request.get(ICON_LICENCE_PATH);
        expect(licence.status()).toBe(OK_STATUS);
        expect(licence.headers()['content-type']).toBe(MARKDOWN_MEDIA_TYPE);
        expect(await licence.text()).toContain(OWN_WORK_STATEMENT);

        const { manifest } = await requestManifest(page);
        await openDeck(page);
        for (const icon of manifest.icons) {
          const report = await readIconPixels(page, icon.src);
          expect(`${report.width}x${report.height}`, icon.src).toBe(icon.sizes);
          if (icon.purpose === MASKABLE_PURPOSE) {
            expect(report.minimumAlpha, icon.src).toBe(FULLY_OPAQUE_ALPHA);
            expect(report.outsideSafeCircleCount, icon.src).toBeGreaterThan(0);
            expect(report.outsideSafeCircleBlendViolations, icon.src).toBe(0);
          } else {
            expect(report.cornerAlpha, icon.src).toBe(TRANSPARENT_ALPHA);
            for (const colourName of ANY_ICON_COLOURS) {
              expect(
                report.opaqueColourCounts[colourName] ?? 0,
                `${icon.src} ${colourName}`,
              ).toBeGreaterThan(0);
            }
          }
        }
      });
    });
  }
});

test.describe('Minimal service worker and registration', () => {
  for (const viewport of VIEWPORTS) {
    test.describe(viewport.name, () => {
      test.use({ viewport: viewport.size });

      test('AC 1: the service worker is served at the site root as JavaScript with the root scope', async ({
        page,
      }) => {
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

      test('AC 2: in a secure context the worker registers, installs and activates and its fetch handler answers same-origin GET with the network response, caching nothing', async ({
        page,
        browser,
      }) => {
        await openDeck(page);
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
        const deckOrigin = new URL(page.url()).origin;
        expect(worker.activeState).toBe(ACTIVATED_STATE);
        expect(worker.hasInstalling).toBe(false);
        expect(worker.hasWaiting).toBe(false);
        expect(worker.controllerScriptUrl).toBe(`${deckOrigin}${SERVICE_WORKER_PATH}`);
        expect(worker.controllerState).toBe(ACTIVATED_STATE);
        expect(worker.cacheKeys).toEqual([]);

        await page.route(MANIFEST_ROUTE, (route) => fulfilSentinel(route));
        const manifestAnswer = await fetchAnswerInPage(page, MANIFEST_PATH);
        expect(manifestAnswer.status).toBe(OK_STATUS);
        const manifest = JSON.parse(manifestAnswer.body) as WebManifest;
        expect(manifest.name).toBe(APP_NAME);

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

        const fetchedStyle = await fetchAnswerInPage(page, DECK_STYLE_PATH);
        const servedStyle = await page.request.get(DECK_STYLE_PATH);
        expect(servedStyle.status()).toBe(OK_STATUS);
        expect(fetchedStyle.status).toBe(OK_STATUS);
        expect(fetchedStyle.body).toBe(await servedStyle.text());
        expect(await page.evaluate(() => caches.keys())).toEqual([]);
      });

      test('AC 3: on plain HTTP over the LAN no console or page error appears and the deck works unchanged', async ({
        page,
        pageErrors,
      }) => {
        const requestedPaths: string[] = [];
        page.on('request', (request) => requestedPaths.push(new URL(request.url()).pathname));
        const slots = emptySlots();
        slots[FIRST_SLOT_INDEX] = QUANTUM_TRAVEL_TYPE;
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
        await expect(slotsLocator.nth(FIRST_SLOT_INDEX)).toHaveAttribute(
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

      test('AC 4: with the worker active, /state, /action and /layout are unchanged and there is no offline or app-shell cache', async ({
        page,
      }) => {
        const { socket, firstSnapshot } = watchStateSocket(page);
        await openDeck(page);
        const snapshot = await firstSnapshot;
        expectSnapshotShape(snapshot);
        const connected = await socket;
        await connected.waitForEvent('framereceived');
        expect(connected.isClosed()).toBe(false);

        const actionEndpoint = await mockActionEndpoint(page, () => ({
          body: ACTION_ACCEPTED_BODY,
        }));
        const layoutEndpoint = await mockLayoutEndpoint(page, () => ({ body: LAYOUT_SAVED_BODY }));
        const layoutRequestBody = layoutBody(emptySlots());
        expect(
          await sendJsonAnswerInPage(page, ACTION_PATH, 'POST', ACTION_COMMAND_BODY),
        ).toEqual({ status: OK_STATUS, body: ACTION_ACCEPTED_BODY });
        expect(
          await sendJsonAnswerInPage(page, LAYOUT_PATH, 'PUT', layoutRequestBody),
        ).toEqual({ status: OK_STATUS, body: LAYOUT_SAVED_BODY });
        expect(actionEndpoint.requests.map((request) => request.method)).toEqual(['POST']);
        expect(layoutEndpoint.requests.map((request) => request.method)).toEqual(['PUT']);
        expect(layoutEndpoint.requests[0]?.body).toBe(layoutRequestBody);
        expect(await page.evaluate(() => caches.keys())).toEqual([]);
      });

      test('AC 5: the page shows no install button or install UI', async ({ page }) => {
        await openDeck(page);
        const structure = await readPageStructure(page);
        expect(structure.pageChildren).toEqual(DECK_PAGE_CHILDREN);
        expect(structure.texts).toEqual([]);
        expect(structure.imagery).toEqual(CHROME_IMAGERY);
        expect(await focusableControlsOf(page)).toEqual(FOCUSABLE_CHROME_CONTROLS);
      });
    });
  }
});
