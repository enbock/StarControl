import { expect } from '@playwright/test';
import {
  expectSnapshotShape,
  OFFLINE_DECK_URL,
  openDeckAt,
  SLOT_COUNT,
  slotStatesOf,
  test,
  watchStateSocket,
} from './support/deckPage.js';

test('shows the offline game state of the server without telemetry', async ({ page }) => {
  const { socket, firstSnapshot } = watchStateSocket(page);
  await openDeckAt(page, OFFLINE_DECK_URL);
  const snapshot = await firstSnapshot;

  expect(new URL(page.url()).origin).toBe(new URL(OFFLINE_DECK_URL).origin);
  expect((await socket).url()).toBe('ws://127.0.0.1:8430/state');
  expectSnapshotShape(snapshot);
  expect(snapshot.state.slots).toEqual(Array.from({ length: SLOT_COUNT }, () => null));
  expect(snapshot.state.game).toEqual({ connection: 'offline' });

  const slotStates = await slotStatesOf(page.locator('deck-slot'));
  expect(slotStates).toHaveLength(SLOT_COUNT);
  for (const slotState of slotStates) {
    expect(slotState.state).toBe('empty');
  }
});
