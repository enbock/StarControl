import { expect } from '@playwright/test';
import {
  expectSnapshotShape,
  openDeck,
  parseStateSnapshot,
  SLOT_COUNT,
  test,
  VIEWPORTS,
  watchStateSocket,
} from './support/deckPage.js';
import type { StateSnapshot } from './support/deckPage.js';

const SNAPSHOT_BUDGET_MS = 1000;
const INVALID_BINARY_FRAME = 'not json';

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('connects to the state stream of the page host', async ({ page }) => {
      const { socket, firstSnapshot } = watchStateSocket(page);
      await openDeck(page);
      await firstSnapshot;

      const pageAddress = new URL(page.url());
      const connected = await socket;
      expect(connected.url()).toBe(`ws://${pageAddress.host}/state`);
      expect(connected.url()).toBe('ws://127.0.0.1:8429/state');
    });

    test('receives an online first snapshot with empty slots', async ({ page }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeck(page);
      const snapshot = await firstSnapshot;

      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection).toBe('online');
      expect(snapshot.state.slots).toEqual(Array.from({ length: SLOT_COUNT }, () => null));
    });

    test('receives a changed snapshot within one second of the first', async ({ page, deckStream }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeck(page);
      const first = await firstSnapshot;
      expectSnapshotShape(first);

      await expect
        .poll(
          () =>
            deckStream.receivedFrames.some((frame) =>
              stateChanged(parseStateSnapshot(frame), first),
            ),
          { timeout: SNAPSHOT_BUDGET_MS },
        )
        .toBe(true);
    });

    test('keeps the state socket open after the snapshot', async ({ page }) => {
      const { socket, firstSnapshot } = watchStateSocket(page);
      await openDeck(page);
      await firstSnapshot;
      const connected = await socket;

      await connected.waitForEvent('framereceived');

      expect(connected.isClosed()).toBe(false);
    });

    test('ignores a binary frame with invalid JSON and keeps the mocked socket open', async ({
      page,
      pageErrors,
    }) => {
      let routeSocketClosed = false;
      const frameSent = Promise.withResolvers<void>();
      await page.routeWebSocket('**/state', (ws) => {
        ws.onClose(() => {
          routeSocketClosed = true;
        });
        ws.send(Buffer.from(INVALID_BINARY_FRAME));
        frameSent.resolve();
      });

      await openDeck(page);
      await frameSent.promise;
      await page.evaluate(() => new Promise<void>((resolve) => setTimeout(() => resolve(), 0)));

      expect(pageErrors).toEqual([]);
      expect(routeSocketClosed).toBe(false);
    });
  });
}

function stateChanged(later: StateSnapshot, first: StateSnapshot): boolean {
  return (
    later.state.revision > first.state.revision ||
    JSON.stringify(later.state.game) !== JSON.stringify(first.state.game)
  );
}
