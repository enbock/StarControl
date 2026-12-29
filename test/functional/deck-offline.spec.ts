import { expect } from '@playwright/test';
import {
  expectSnapshotShape,
  OFFLINE_DECK_URL,
  openDeck,
  openDeckAt,
  SLOT_COUNT,
  slotStatesOf,
  test,
  watchStateSocket,
} from './support/deckPage.js';
import { EMPTY_SLOT_STATE } from './support/deckViewPage.js';
import type { Page } from '@playwright/test';

const OFFLINE_BANNER_TAG = 'deck-offline-banner';
const DECK_BUTTON_TAG = 'deck-button';

test('shows the offline game state of the server without telemetry', async ({ page }) => {
  const { socket, firstSnapshot } = watchStateSocket(page);
  await openDeckAt(page, OFFLINE_DECK_URL);
  const snapshot = await firstSnapshot;

  expect(new URL(page.url()).origin).toBe(new URL(OFFLINE_DECK_URL).origin);
  expect((await socket).url()).toBe('ws://127.0.0.1:8430/state');
  expectSnapshotShape(snapshot);
  expect(snapshot.state.slots).toEqual(Array.from({ length: SLOT_COUNT }, () => null));
  expect(snapshot.state.game).toEqual({ connection: 'offline' });

  await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  await expect(page.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expectEmptySlots(page);
});

test('shows placeholders without offline banners on the demo page', async ({ page }) => {
  const { firstSnapshot } = watchStateSocket(page);
  await openDeck(page);
  const snapshot = await firstSnapshot;

  expectSnapshotShape(snapshot);
  expect(snapshot.state.game.connection).toBe('online');
  await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  await expect(page.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expectEmptySlots(page);
});

async function expectEmptySlots(page: Page): Promise<void> {
  const slotStates = await slotStatesOf(page.locator('deck-slot'));
  expect(slotStates).toHaveLength(SLOT_COUNT);
  for (const slotState of slotStates) {
    expect(slotState.state).toBe(EMPTY_SLOT_STATE);
    expect(slotState.opacity).toBeLessThan(1);
    expect(slotState.opacity).toBeGreaterThan(0);
  }
}
