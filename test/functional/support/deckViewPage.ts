import { expect } from '@playwright/test';
import type { Page, WebSocketRoute } from '@playwright/test';
import { stateMessageText, type StateSnapshotMessage } from './stateSnapshots.js';

export interface DeckViewProbeCounts {
  readonly creates: number;
  readonly updates: number;
  readonly destroys: number;
  readonly clicks: number;
}

export interface DeckViewHarnessSession {
  send(state: StateSnapshotMessage): Promise<void>;
}

export const DECK_VIEW_HARNESS_PAGE_URL = 'http://127.0.0.1:8429/__harness__/deck-view.html';

const HARNESS_PAGE_ROUTE = '**/__harness__/deck-view.html';
const HARNESS_SCRIPT_ROUTE = '**/__harness__/deck-view-harness.js';
const HARNESS_SCRIPT_PATH = 'build/harness/deck-view-harness.js';
const STATE_SOCKET_ROUTE = '**/state';

const HARNESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>StarControl deck view harness</title>
    <link rel="icon" href="data:,">
  </head>
  <body>
    <deck-page role="main">
      <deck-grid role="group" aria-label="Deck slots"></deck-grid>
      <deck-settings-button></deck-settings-button>
    </deck-page>
    <output data-probe="creates"></output>
    <output data-probe="updates"></output>
    <output data-probe="destroys"></output>
    <output data-probe="clicks"></output>
    <script type="module" src="/__harness__/deck-view-harness.js"></script>
  </body>
</html>`;

export async function openDeckViewHarness(page: Page): Promise<DeckViewHarnessSession> {
  const connected = Promise.withResolvers<WebSocketRoute>();
  await page.route(HARNESS_PAGE_ROUTE, (route) =>
    route.fulfill({ contentType: 'text/html', body: HARNESS_HTML }),
  );
  await page.route(HARNESS_SCRIPT_ROUTE, (route) =>
    route.fulfill({ path: HARNESS_SCRIPT_PATH, contentType: 'text/javascript' }),
  );
  await page.routeWebSocket(STATE_SOCKET_ROUTE, (socket) => {
    connected.resolve(socket);
  });
  const response = await page.goto(DECK_VIEW_HARNESS_PAGE_URL);
  expect(response?.status()).toBe(200);
  return {
    async send(state: StateSnapshotMessage): Promise<void> {
      const socket = await connected.promise;
      socket.send(stateMessageText(state));
    },
  };
}

export function recordPageErrors(page: Page): string[] {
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

export function readProbeCounts(page: Page): Promise<DeckViewProbeCounts> {
  return page.evaluate(() => {
    const readProbe = (name: string): number =>
      Number(document.querySelector(`output[data-probe="${name}"]`)?.textContent ?? '');
    return {
      creates: readProbe('creates'),
      updates: readProbe('updates'),
      destroys: readProbe('destroys'),
      clicks: readProbe('clicks'),
    };
  });
}
