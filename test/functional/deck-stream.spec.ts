import { expect } from '@playwright/test';
import type { Page, WebSocket } from '@playwright/test';
import { openDeck, SLOT_COUNT, test, VIEWPORTS } from './deckPage.js';

const SOCKET_OPEN_HOLD_MS = 1000;

interface StateSocketFixture {
  readonly socket: WebSocket;
  readonly firstFrameText: Promise<string>;
}

async function openDeckWithStateSocket(page: Page): Promise<StateSocketFixture> {
  const socketPromise = page.waitForEvent('websocket');
  const firstFrameText = socketPromise.then((socket) =>
    socket.waitForEvent('framereceived').then((frame) => frameText(frame.payload)),
  );
  await openDeck(page);
  return { socket: await socketPromise, firstFrameText };
}

function frameText(payload: string | Buffer): string {
  return typeof payload === 'string' ? payload : payload.toString('utf8');
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('connects to the state stream of the page host', async ({ page }) => {
      const { socket, firstFrameText } = await openDeckWithStateSocket(page);
      await firstFrameText;

      const pageAddress = new URL(page.url());
      expect(socket.url()).toBe(`ws://${pageAddress.host}/state`);
      expect(socket.url()).toBe('ws://127.0.0.1:8429/state');
    });

    test('receives the empty deck snapshot as the first frame', async ({ page }) => {
      const { firstFrameText } = await openDeckWithStateSocket(page);

      const payload: unknown = JSON.parse(await firstFrameText);
      expect(payload).toEqual({
        type: 'state',
        state: { revision: 0, slots: Array.from({ length: SLOT_COUNT }, () => null) },
      });
    });

    test('keeps the state socket open after the snapshot', async ({ page }) => {
      const { socket, firstFrameText } = await openDeckWithStateSocket(page);
      await firstFrameText;

      await page.waitForTimeout(SOCKET_OPEN_HOLD_MS);

      expect(socket.isClosed()).toBe(false);
    });
  });
}
