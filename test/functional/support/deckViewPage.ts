import { expect } from '@playwright/test';
import type { Locator, Page, WebSocketRoute } from '@playwright/test';
import {
  emptySlots,
  onlineStateSnapshot,
  stateMessageText,
  type OnlineStateSnapshot,
  type StateSnapshotMessage,
} from './stateSnapshots.js';

export interface DeckViewProbeCounts {
  readonly creates: number;
  readonly updates: number;
  readonly destroys: number;
  readonly clicks: number;
}

export interface ActionRequestRecord {
  readonly method: string;
  readonly contentType: string;
  readonly body: string;
}

export interface ActionAnswer {
  readonly status?: number;
  readonly body: string;
}

export type ActionResponder = (request: ActionRequestRecord) => ActionAnswer | Promise<ActionAnswer>;

export interface ActionEndpointMock {
  readonly requests: readonly ActionRequestRecord[];
  count(): number;
}

export const ACTION_ROUTE = '**/action';
export const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
export const FIRST_SLOT_INDEX = 0;
export const SECOND_SLOT_INDEX = 1;
export const DATA_STATE_ATTRIBUTE = 'data-state';
export const EMPTY_SLOT_STATE = 'empty';
export const BUTTON_SLOT_STATE = 'button';
export const OFFLINE_SLOT_STATE = 'offline';
export const QUANTUM_TRAVEL_TYPE = 'quantum-travel';
export const ACTION_WARNING_TAG = 'deck-action-warning';
export const ACTION_WARNING_TEXT = 'Action refused';
export const NEGATIVE_SETTLE_MS = 200;
export const BUTTON_FACE_TAG = 'button-face';
export const BUTTON_FACE_CAPTION_TAG = 'button-face-caption';
export const BUTTON_FACE_VALUE_TAG = 'button-face-value';
export const OFFLINE_BANNER_TAG = 'deck-offline-banner';
export const QDRIVE_CAPTION = 'QDRIVE';

export interface DeckViewHarnessSession {
  readonly sentMessages: readonly string[];
  send(state: StateSnapshotMessage): Promise<void>;
}

export const DECK_VIEW_HARNESS_PAGE_URL = 'http://127.0.0.1:8429/__harness__/deck-view.html';

const HARNESS_PAGE_ROUTE = '**/__harness__/deck-view.html';
const HARNESS_SCRIPT_ROUTE = '**/__harness__/deck-view-harness.js';
const HARNESS_SCRIPT_PATH = 'build/harness/deck-view-harness.js';
const HARNESS_STYLE_ROUTE = '**/__harness__/deck.css';
const HARNESS_STYLE_PATH = 'dist/site/deck.css';
const STATE_SOCKET_ROUTE = '**/state';
const ACTION_PATH = '/action';
const SETTINGS_BUTTON_NAME = 'Settings';

const HARNESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>StarControl deck view harness</title>
    <link rel="icon" href="data:,">
    <link rel="stylesheet" href="/__harness__/deck.css">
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
  const sentMessages: string[] = [];
  await page.route(HARNESS_PAGE_ROUTE, (route) =>
    route.fulfill({ contentType: 'text/html', body: HARNESS_HTML }),
  );
  await page.route(HARNESS_STYLE_ROUTE, (route) =>
    route.fulfill({ path: HARNESS_STYLE_PATH, contentType: 'text/css' }),
  );
  await page.route(HARNESS_SCRIPT_ROUTE, (route) =>
    route.fulfill({ path: HARNESS_SCRIPT_PATH, contentType: 'text/javascript' }),
  );
  await page.routeWebSocket(STATE_SOCKET_ROUTE, (socket) => {
    socket.onMessage((message) => {
      sentMessages.push(typeof message === 'string' ? message : message.toString('utf8'));
    });
    connected.resolve(socket);
  });
  const response = await page.goto(DECK_VIEW_HARNESS_PAGE_URL);
  expect(response?.status()).toBe(200);
  return {
    sentMessages,
    async send(state: StateSnapshotMessage): Promise<void> {
      const socket = await connected.promise;
      socket.send(stateMessageText(state));
    },
  };
}

export async function mockActionEndpoint(
  page: Page,
  answer: ActionResponder,
): Promise<ActionEndpointMock> {
  const requests: ActionRequestRecord[] = [];
  await page.route(ACTION_ROUTE, async (route) => {
    const request = route.request();
    const record: ActionRequestRecord = {
      method: request.method(),
      contentType: request.headers()['content-type'] ?? '',
      body: request.postData() ?? '',
    };
    requests.push(record);
    const response = await answer(record);
    await route.fulfill({
      status: response.status ?? 200,
      contentType: 'application/json',
      body: response.body,
    });
  });
  return {
    requests,
    count(): number {
      return requests.length;
    },
  };
}

export function recordActionRequests(page: Page): { readonly requests: string[] } {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === ACTION_PATH) {
      requests.push(`${request.method()} ${request.url()}`);
    }
  });
  return { requests };
}

export async function expectTabNeverFocusesSlots(page: Page, presses: number): Promise<void> {
  const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
  await settingsButton.focus();
  await expect(settingsButton).toBeFocused();
  const slotFocusHits: boolean[] = [];
  for (let press = 0; press < presses; press += 1) {
    await page.keyboard.press('Tab');
    slotFocusHits.push(await anyActiveElementInSlot(page));
  }
  expect(slotFocusHits).toEqual(Array.from({ length: presses }, () => false));
}

export function slotAt(page: Page, slotIndex: number): Locator {
  return page.locator('deck-slot').nth(slotIndex);
}

export function slotsWith(slotIndex: number, assignment: string | null): (string | null)[] {
  const slots = emptySlots();
  slots[slotIndex] = assignment;
  return slots;
}

export function onlineSnapshotFor(
  slotIndex: number,
  assignment: string,
  hydrogenFuel?: number,
): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision: 1,
    slots: slotsWith(slotIndex, assignment),
    hydrogenFuel,
  });
}

export function activeElementInSlot(page: Page, slotIndex: number): Promise<boolean> {
  return page.evaluate((index) => {
    const slot = document.querySelectorAll('deck-slot')[index];
    return slot !== undefined && slot.contains(document.activeElement);
  }, slotIndex);
}

export function anyActiveElementInSlot(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('deck-slot')).some((slot) =>
      slot.contains(document.activeElement),
    ),
  );
}

export function readProbeCounts(page: Page): Promise<DeckViewProbeCounts> {
  return page.evaluate(() => {
    const probeText = (name: string): string => {
      const probe = document.querySelector(`output[data-probe="${name}"]`);
      const text = probe?.textContent?.trim() ?? '';
      if (text === '') {
        throw new Error(`The deck view harness probe "${name}" is missing or empty.`);
      }
      return text;
    };
    const readProbe = (name: string): number => {
      const text = probeText(name);
      const count = Number(text);
      if (!Number.isInteger(count) || count < 0) {
        throw new Error(`The deck view harness probe "${name}" is not a counter: "${text}".`);
      }
      return count;
    };
    return {
      creates: readProbe('creates'),
      updates: readProbe('updates'),
      destroys: readProbe('destroys'),
      clicks: readProbe('clicks'),
    };
  });
}
