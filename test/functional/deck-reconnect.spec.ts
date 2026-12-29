import { expect } from '@playwright/test';
import {
  expectSnapshotShape,
  frameText,
  openDeck,
  parseStateSnapshot,
  test,
} from './support/deckPage.js';
import type { StateSnapshot } from './support/deckPage.js';

const RECONNECT_TIMEOUT_MS = 5000;

test.use({ viewport: { width: 2700, height: 1224 } });

test('reconnects after a dropped state socket without reloading the page', async ({ page }) => {
  let connections = 0;
  const forwarded: string[] = [];
  await page.routeWebSocket('**/state', (ws) => {
    connections += 1;
    if (connections === 1) {
      ws.close();
      return;
    }
    const upstream = ws.connectToServer();
    upstream.onMessage((message) => {
      forwarded.push(frameText(message));
      ws.send(message);
    });
    ws.onClose(() => upstream.close());
  });

  await openDeck(page);
  await page.evaluate(() => {
    (window as Window & { __deckMarker?: string }).__deckMarker = 'alive';
  });

  await expect.poll(() => connections, { timeout: RECONNECT_TIMEOUT_MS }).toBeGreaterThanOrEqual(2);
  await expect
    .poll(() => findOnlineSnapshot(forwarded) !== undefined, { timeout: RECONNECT_TIMEOUT_MS })
    .toBe(true);

  const snapshot = findOnlineSnapshot(forwarded);
  if (snapshot === undefined) {
    throw new Error('No online snapshot was forwarded after the reconnect.');
  }
  expectSnapshotShape(snapshot);
  expect(snapshot.state.game.connection).toBe('online');

  const marker = await page.evaluate(
    () => (window as Window & { __deckMarker?: string }).__deckMarker,
  );
  expect(marker).toBe('alive');
});

function findOnlineSnapshot(frames: readonly string[]): StateSnapshot | undefined {
  for (const frame of frames) {
    const snapshot = parseStateSnapshot(frame);
    if (snapshot.state.game.connection === 'online') {
      return snapshot;
    }
  }
  return undefined;
}
