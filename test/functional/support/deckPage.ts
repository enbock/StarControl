import { expect, test as base } from '@playwright/test';
import type { Locator, Page, WebSocket } from '@playwright/test';
import { recordPageErrors } from './pageErrors.js';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Viewport {
  name: string;
  size: { width: number; height: number };
}

export interface ViewportMetrics {
  innerWidth: number;
  innerHeight: number;
}

export interface SlotState {
  state: string | null;
  opacity: number;
}

export interface DeckStream {
  readonly stateSockets: WebSocket[];
  readonly receivedFrames: string[];
  readonly sentFrames: string[];
}

export interface StateSnapshot {
  readonly type: 'state';
  readonly state: SnapshotState;
}

export interface SnapshotState {
  readonly revision: number;
  readonly slots: (string | null)[];
  readonly game: SnapshotGame;
}

export type SnapshotGame = OfflineSnapshotGame | OnlineSnapshotGame;

export interface OfflineSnapshotGame {
  readonly connection: 'offline';
}

export interface OnlineSnapshotGame {
  readonly connection: 'online';
  readonly actor: unknown;
  readonly vehicle: unknown;
}

export interface StateSocketWatch {
  readonly socket: Promise<WebSocket>;
  readonly firstSnapshot: Promise<StateSnapshot>;
}

export const SLOT_COUNT = 15;
export const OFFLINE_DECK_URL = 'http://127.0.0.1:8430/';
export const LAYOUT_DECK_URL = 'http://127.0.0.1:8431/';
export const OFFLINE_LAYOUT_DECK_URL = 'http://127.0.0.1:8432/';
export const GEAR_DECK_URL = 'http://127.0.0.1:8433/';
export const OFFLINE_GEAR_DECK_URL = 'http://127.0.0.1:8434/';
export const SHARED_DECK_URL = 'http://127.0.0.1:8435/';
export const OFFLINE_SHARED_DECK_URL = 'http://127.0.0.1:8436/';
export const EDIT_DECK_URL = 'http://127.0.0.1:8437/';
export const OFFLINE_EDIT_DECK_URL = 'http://127.0.0.1:8438/';
export const BOX_TOLERANCE_PX = 0.5;
export const GRID_COLUMN_COUNT = 5;
export const GRID_ROW_COUNT = 3;
export const MIN_SETTINGS_BUTTON_SIZE_PX = 44;
export const SETTINGS_MIN_CENTRE_X_RATIO = 0.75;
export const SETTINGS_MIN_CENTRE_Y_RATIO = 0.85;

const STATE_SOCKET_PATH = '/state';
const SETTINGS_BUTTON_NAME = 'Settings';
const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';
const EXTRA_TAB_PRESSES = 3;

export const VIEWPORTS: Viewport[] = [
  { name: 'landscape 2700 x 1224', size: { width: 2700, height: 1224 } },
  { name: 'phone landscape 1080 x 490', size: { width: 1080, height: 490 } },
];

export const test = base.extend<{
  pageErrors: string[];
  deckStream: DeckStream;
  accessibilitySmoke: void;
}>({
  pageErrors: [
    async ({ page }, use) => {
      const pageErrors = recordPageErrors(page);
      await use(pageErrors);
      expect(pageErrors).toEqual([]);
    },
    { auto: true },
  ],
  deckStream: [
    async ({ page }, use) => {
      const deckStream: DeckStream = { stateSockets: [], receivedFrames: [], sentFrames: [] };
      page.on('websocket', (socket) => {
        if (new URL(socket.url()).pathname !== STATE_SOCKET_PATH) {
          return;
        }
        deckStream.stateSockets.push(socket);
        socket.on('framereceived', (frame) => deckStream.receivedFrames.push(frameText(frame.payload)));
        socket.on('framesent', (frame) => deckStream.sentFrames.push(frameText(frame.payload)));
      });
      await use(deckStream);
    },
    { auto: true },
  ],
  accessibilitySmoke: [
    async ({ page }, use) => {
      await use(undefined);
      await expectAccessibilitySmoke(page);
    },
    { auto: true },
  ],
});

export async function openDeckAt(page: Page, url: string): Promise<void> {
  const response = await page.goto(url);
  expect(response?.status()).toBe(200);
  await expect(page.locator('deck-page')).toBeVisible();
  await expect(page.locator('deck-slot')).toHaveCount(SLOT_COUNT);
  await awaitFontsReady(page);
}

export async function awaitFontsReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.all([
      document.fonts.load('300 16px "Saira Condensed"'),
      document.fonts.load('700 16px "Saira Condensed"'),
    ]);
    await document.fonts.ready;
  });
}

export async function openDeck(page: Page): Promise<void> {
  await openDeckAt(page, '/');
}

export function watchStateSocket(page: Page): StateSocketWatch {
  const socket = page.waitForEvent('websocket');
  const firstSnapshot = socket.then((connected) =>
    connected
      .waitForEvent('framereceived')
      .then((frame) => parseStateSnapshot(frameText(frame.payload))),
  );
  return { socket, firstSnapshot };
}

export function parseStateSnapshot(text: string): StateSnapshot {
  return JSON.parse(text) as StateSnapshot;
}

export function expectSnapshotShape(snapshot: StateSnapshot): void {
  expect(snapshot.type).toBe('state');
  expect(Number.isSafeInteger(snapshot.state.revision)).toBe(true);
  expect(snapshot.state.revision).toBeGreaterThanOrEqual(0);
  expect(snapshot.state.slots).toHaveLength(SLOT_COUNT);
  const game = snapshot.state.game;
  expect(['online', 'offline']).toContain(game.connection);
  if (game.connection === 'online') {
    expect(Object.hasOwn(game, 'actor')).toBe(true);
    expect(Object.hasOwn(game, 'vehicle')).toBe(true);
  } else {
    expect(Object.hasOwn(game, 'actor')).toBe(false);
    expect(Object.hasOwn(game, 'vehicle')).toBe(false);
  }
}

export async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error('Locator has no bounding box');
  }
  return box;
}

export function boxListOf(locator: Locator): Promise<Box[]> {
  return locator.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  );
}

export function viewportMetricsOf(page: Page): Promise<ViewportMetrics> {
  return page.evaluate(() => ({ innerWidth: window.innerWidth, innerHeight: window.innerHeight }));
}

export function expectClose(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

export function countDistinct(values: number[]): number {
  const distinct: number[] = [];
  for (const value of values) {
    if (!distinct.some((existing) => Math.abs(existing - value) <= BOX_TOLERANCE_PX)) {
      distinct.push(value);
    }
  }
  return distinct.length;
}

export function intersects(first: Box, second: Box): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  );
}

export function isInside(inner: Box, outer: Box, tolerance: number): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance
  );
}

export function insetBox(box: Box, inset: number): Box {
  return {
    x: box.x + inset,
    y: box.y + inset,
    width: box.width - 2 * inset,
    height: box.height - 2 * inset,
  };
}

export function slotStatesOf(locator: Locator): Promise<SlotState[]> {
  return locator.evaluateAll((slots) =>
    slots.map((slot) => ({
      state: slot.getAttribute('data-state'),
      opacity: Number(getComputedStyle(slot).opacity),
    })),
  );
}

export function slotMarkupOf(locator: Locator): Promise<string[]> {
  return locator.evaluateAll((slots) => slots.map((slot) => slot.outerHTML));
}

export function frameText(payload: string | Buffer): string {
  return typeof payload === 'string' ? payload : payload.toString('utf8');
}

async function expectAccessibilitySmoke(page: Page): Promise<void> {
  await expect(page.getByRole('main')).toHaveCount(1);
  const deckGrid = page.getByRole('group');
  await expect(deckGrid).toHaveCount(1);
  await expect(deckGrid).toHaveAccessibleName(/\S/);
  const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
  await expect(settingsButton).toHaveCount(1);
  await expect(settingsButton).toHaveAccessibleName(SETTINGS_BUTTON_NAME);

  const focusableControls = await page.evaluate(
    (selector) =>
      Array.from(document.querySelectorAll(selector)).map((element) => ({
        tag: element.localName,
        inSettingsButton: element.closest('deck-settings-button') !== null,
      })),
    FOCUSABLE_SELECTOR,
  );
  expect(focusableControls).toEqual([{ tag: 'button', inSettingsButton: true }]);

  await clearFocus(page);
  await page.keyboard.press('Tab');
  await expect(settingsButton).toBeFocused();
  await expectSettingsFocusOutlineInsideViewport(settingsButton);

  const slotFocusedOnTab: boolean[] = [];
  for (let press = 0; press < EXTRA_TAB_PRESSES; press += 1) {
    await page.keyboard.press('Tab');
    slotFocusedOnTab.push(await focusIsInsideSlot(page));
  }
  expect(slotFocusedOnTab).toEqual(Array.from({ length: EXTRA_TAB_PRESSES }, () => false));
}

async function clearFocus(page: Page): Promise<void> {
  await page.evaluate(() => {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) {
      activeElement.blur();
    }
  });
}

async function focusIsInsideSlot(page: Page): Promise<boolean> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('deck-slot')).some((slot) =>
      slot.contains(document.activeElement),
    ),
  );
}

async function expectSettingsFocusOutlineInsideViewport(settingsButton: Locator): Promise<void> {
  const outline = await settingsButton.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      style: style.outlineStyle,
      reach: parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.reach).toBeGreaterThan(0);
  expect(outline.left - outline.reach).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
  expect(outline.top - outline.reach).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
  expect(outline.right + outline.reach).toBeLessThanOrEqual(outline.innerWidth + BOX_TOLERANCE_PX);
  expect(outline.bottom + outline.reach).toBeLessThanOrEqual(outline.innerHeight + BOX_TOLERANCE_PX);
}
