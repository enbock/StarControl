import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { QuietProbeCounts } from './fixtures/liveStateHarness.js';

type ProbeName = 'connection' | 'hydrogen-fuel' | 'revision' | 'snapshots';

interface LiveValues {
  readonly hydrogenFuel: string;
  readonly snapshots: number;
}

const HARNESS_PAGE_URL = 'http://127.0.0.1:8429/__harness__/live-state.html';
const HARNESS_PAGE_ROUTE = '**/__harness__/live-state.html';
const HARNESS_SCRIPT_ROUTE = '**/__harness__/live-state-harness.js';
const HARNESS_SCRIPT_PATH = 'build/harness/live-state-harness.js';
const HARNESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>StarControl live state harness</title>
    <link rel="icon" href="data:,">
  </head>
  <body>
    <output data-probe="connection"></output>
    <output data-probe="hydrogen-fuel"></output>
    <output data-probe="revision"></output>
    <output data-probe="snapshots"></output>
    <script type="module" src="/__harness__/live-state-harness.js"></script>
  </body>
</html>`;
const SNAPSHOT_BUDGET_MS = 1000;
const ONLINE_TEXT = 'online';
const NUMERIC_TEXT = /^\d/;
const REVISION_TEXT = /^\d+$/;
const STATE_SOCKET_ROUTE = '**/state';
const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
const QUIET_PROBE_OPEN_TIMEOUT_MS = 5000;
const QUIET_CLOSE_OBSERVATION_MS = 150;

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

test.use({ launchOptions: { args: BROWSER_ARGS } });

test('shows a live value and changes within 1 s', async ({ page }) => {
  await openHarness(page);

  await expect(probeOf(page, 'connection')).toHaveText(ONLINE_TEXT);
  await expect(probeOf(page, 'revision')).toHaveText(REVISION_TEXT);
  await expect(probeOf(page, 'hydrogen-fuel')).toHaveText(NUMERIC_TEXT);

  await expectLiveChange(page);
});

test('keeps updating after the socket drops', async ({ page }) => {
  let connections = 0;
  await page.routeWebSocket(STATE_SOCKET_ROUTE, async (ws) => {
    connections += 1;
    if (connections === 1) {
      await ws.close();
      return;
    }
    const upstream = ws.connectToServer();
    upstream.onMessage((message) => ws.send(message));
    ws.onClose(async () => {
      await upstream.close();
    });
  });

  await openHarness(page);

  await expect(probeOf(page, 'connection')).toHaveText(ONLINE_TEXT);
  expect(connections).toBeGreaterThanOrEqual(2);
  await expect(probeOf(page, 'hydrogen-fuel')).toHaveText(NUMERIC_TEXT);

  await expectLiveChange(page);
});

test('closes the socket quietly after close()', async ({ page }) => {
  const socketClosed = Promise.withResolvers<void>();
  await page.routeWebSocket(STATE_SOCKET_ROUTE, (ws) => {
    ws.onClose(async () => {
      socketClosed.resolve();
      await ws.close();
    });
  });

  await openHarness(page);
  await startQuietProbe(page);
  await expect
    .poll(async () => (await readQuietProbe(page)).opens, { timeout: QUIET_PROBE_OPEN_TIMEOUT_MS })
    .toBe(1);

  const closeObserved = socketClosed.promise;
  await closeQuietProbe(page);
  await closeObserved;
  await page.waitForTimeout(QUIET_CLOSE_OBSERVATION_MS);

  expect(await readQuietProbe(page)).toEqual({ opens: 1, messages: 0, closes: 0 });
});

function recordPageErrors(page: Page): string[] {
  const pageErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      pageErrors.push(`console error: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(`page error: ${error.message}`);
  });
  return pageErrors;
}

async function openHarness(page: Page): Promise<void> {
  await page.route(HARNESS_PAGE_ROUTE, (route) =>
    route.fulfill({ contentType: 'text/html', body: HARNESS_HTML }),
  );
  await page.route(HARNESS_SCRIPT_ROUTE, (route) =>
    route.fulfill({ path: HARNESS_SCRIPT_PATH, contentType: 'text/javascript' }),
  );
  const response = await page.goto(HARNESS_PAGE_URL);
  expect(response?.status()).toBe(200);
}

function probeOf(page: Page, name: ProbeName): Locator {
  return page.locator(`output[data-probe="${name}"]`);
}

function startQuietProbe(page: Page): Promise<void> {
  return page.evaluate(() => {
    const harness = window.liveStateHarness;
    if (harness === undefined) {
      throw new Error('The live state harness hook is missing on the page.');
    }
    harness.startQuietProbe();
  });
}

function closeQuietProbe(page: Page): Promise<void> {
  return page.evaluate(() => {
    const harness = window.liveStateHarness;
    if (harness === undefined) {
      throw new Error('The live state harness hook is missing on the page.');
    }
    harness.closeQuietProbe();
  });
}

function readQuietProbe(page: Page): Promise<QuietProbeCounts> {
  return page.evaluate(() => {
    const harness = window.liveStateHarness;
    if (harness === undefined) {
      throw new Error('The live state harness hook is missing on the page.');
    }
    return harness.readQuietProbe();
  });
}

function readLiveValues(page: Page): Promise<LiveValues> {
  return page.evaluate(() => {
    const readProbe = (name: string): string =>
      document.querySelector(`output[data-probe="${name}"]`)?.textContent ?? '';
    return {
      hydrogenFuel: readProbe('hydrogen-fuel'),
      snapshots: Number(readProbe('snapshots')),
    };
  });
}

async function expectLiveChange(page: Page): Promise<void> {
  const before = await readLiveValues(page);
  await expect
    .poll(
      async () => {
        const current = await readLiveValues(page);
        return current.hydrogenFuel !== before.hydrogenFuel && current.snapshots > before.snapshots;
      },
      { timeout: SNAPSHOT_BUDGET_MS },
    )
    .toBe(true);
}
