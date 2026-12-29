import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  BOX_TOLERANCE_PX,
  boxListOf,
  boxOf,
  countDistinct,
  expectClose,
  GRID_COLUMN_COUNT,
  GRID_ROW_COUNT,
  intersects,
  MIN_SETTINGS_BUTTON_SIZE_PX,
  openDeck,
  SETTINGS_MIN_CENTRE_X_RATIO,
  SETTINGS_MIN_CENTRE_Y_RATIO,
  SLOT_COUNT,
  slotStatesOf,
  test,
  VIEWPORTS,
  viewportMetricsOf,
} from './support/deckPage.js';

async function describeFocus(page: Page): Promise<{ tag: string | null; inSlot: boolean }> {
  return page.evaluate(() => {
    const activeElement = document.activeElement;
    return {
      tag: activeElement === null ? null : activeElement.localName,
      inSlot: Array.from(document.querySelectorAll('deck-slot')).some((slot) =>
        slot.contains(activeElement),
      ),
    };
  });
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: Given the StarControl server runs on the game PC, when I open the server address in the browser of my phone on the same network, then the deck page loads without installing an app', async ({
      page,
    }) => {
      const response = await page.goto('/');
      expect(response?.status()).toBe(200);
      expect(response?.headers()['content-type']).toContain('text/html');
      await expect(page.locator('deck-page')).toBeVisible();
      await expect(page.locator('deck-slot:visible')).toHaveCount(SLOT_COUNT);
      await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
      await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
      const serviceWorkerController = await page.evaluate(
        () => navigator.serviceWorker?.controller ?? null,
      );
      expect(serviceWorkerController).toBeNull();
    });

    test('AC 2: Given the deck page is loaded, then it is laid out for landscape orientation (Fairphone 6, 1224 × 2700 px) and the deck fills the screen without horizontal or vertical scrolling', async ({
      page,
    }) => {
      await openDeck(page);
      const metrics = await page.evaluate(() => {
        window.scrollTo(100, 100);
        return {
          scrollX: window.scrollX,
          scrollY: window.scrollY,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
        };
      });
      expect(metrics.scrollX).toBe(0);
      expect(metrics.scrollY).toBe(0);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);

      const deckPageBox = await boxOf(page.locator('deck-page'));
      expectClose(deckPageBox.x, 0);
      expectClose(deckPageBox.y, 0);
      expectClose(deckPageBox.width, metrics.innerWidth);
      expectClose(deckPageBox.height, metrics.innerHeight);

      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      for (const slotBox of slotBoxes) {
        expect(slotBox.x).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
        expect(slotBox.y).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
        expect(slotBox.x + slotBox.width).toBeLessThanOrEqual(metrics.innerWidth + BOX_TOLERANCE_PX);
        expect(slotBox.y + slotBox.height).toBeLessThanOrEqual(metrics.innerHeight + BOX_TOLERANCE_PX);
      }

      const overflowingElements = await page.evaluate((tolerance) => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        return Array.from(document.querySelectorAll('body *'))
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) {
              return false;
            }
            return (
              rect.left < -tolerance ||
              rect.top < -tolerance ||
              rect.right > width + tolerance ||
              rect.bottom > height + tolerance
            );
          })
          .map((element) => element.localName);
      }, BOX_TOLERANCE_PX);
      expect(overflowingElements).toEqual([]);
    });

    test('AC 3: Given the deck page is shown, then it contains exactly one page with a 5 × 3 grid of 15 equally sized button slots and a settings button (gear icon) at the bottom right', async ({
      page,
    }) => {
      await openDeck(page);
      await expect(page.locator('deck-page')).toHaveCount(1);

      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      expect(countDistinct(slotBoxes.map((box) => box.x))).toBe(GRID_COLUMN_COUNT);
      expect(countDistinct(slotBoxes.map((box) => box.y))).toBe(GRID_ROW_COUNT);
      const widths = slotBoxes.map((box) => box.width);
      const heights = slotBoxes.map((box) => box.height);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);

      const pageStructure = await page.evaluate(() => ({
        bodyChildTags: Array.from(document.body.children).map((child) => child.localName),
        deckPageChildTags: Array.from(document.querySelector('deck-page')?.children ?? []).map(
          (child) => child.localName,
        ),
      }));
      expect(pageStructure.bodyChildTags).toEqual(['deck-page']);
      expect(pageStructure.deckPageChildTags).toEqual(['deck-grid', 'deck-settings-button']);

      const settingsButton = page.getByRole('button', { name: 'Settings' });
      await expect(settingsButton).toBeVisible();
      await expect(settingsButton.locator('svg[aria-hidden="true"]')).toHaveCount(1);
      const buttonBox = await boxOf(settingsButton);
      expect(buttonBox.width).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);
      expect(buttonBox.height).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);

      const metrics = await viewportMetricsOf(page);
      const centreX = buttonBox.x + buttonBox.width / 2;
      const centreY = buttonBox.y + buttonBox.height / 2;
      expect(centreX).toBeGreaterThan(metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO);
      expect(centreY).toBeGreaterThan(metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO);
      for (const slotBox of slotBoxes) {
        expect(intersects(buttonBox, slotBox)).toBe(false);
      }
    });

    test('AC 4: Given the grid is shown, then it shows no page indicator and no lock badges on the slots', async ({
      page,
    }) => {
      await openDeck(page);
      const gridContent = await page.locator('deck-grid').evaluate((element) => ({
        innerText: (element as HTMLElement).innerText,
        childTags: Array.from(element.children).map((child) => child.localName),
      }));
      expect(gridContent.innerText).toBe('');
      expect(gridContent.childTags).toEqual(Array.from({ length: SLOT_COUNT }, () => 'deck-slot'));
      await expect(page.locator('deck-grid img, deck-grid svg, deck-grid [role="img"]')).toHaveCount(0);

      const deckPageChildTags = await page.locator('deck-page').evaluate((element) =>
        Array.from(element.children).map((child) => child.localName),
      );
      expect(deckPageChildTags).toEqual(['deck-grid', 'deck-settings-button']);

      const documentContent = await page.evaluate(() => {
        const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const texts: string[] = [];
        for (let node = textWalker.nextNode(); node !== null; node = textWalker.nextNode()) {
          const text = (node.textContent ?? '').trim();
          if (text !== '') {
            texts.push(text);
          }
        }
        const imagery = Array.from(
          document.body.querySelectorAll('img, svg, [role="img"], canvas, picture'),
        ).map((element) => ({
          tag: element.localName,
          inSettingsButton: element.closest('deck-settings-button') !== null,
        }));
        return { texts, imagery };
      });
      expect(documentContent.texts).toEqual([]);
      expect(documentContent.imagery).toEqual([{ tag: 'svg', inSettingsButton: true }]);
    });

    test('AC 5: Given a slot has no button assigned, then the slot appears as a dimmed empty placeholder; outside edit mode, tapping it does nothing', async ({
      page,
      deckStream,
    }) => {
      await openDeck(page);
      const slots = page.locator('deck-slot');
      const slotStates = await slotStatesOf(slots);
      expect(slotStates).toHaveLength(SLOT_COUNT);
      for (const slotState of slotStates) {
        expect(slotState.state).toBe('empty');
        expect(slotState.opacity).toBeLessThan(1);
        expect(slotState.opacity).toBeGreaterThan(0);
      }

      const slotStructure = await slots.evaluateAll((elements) =>
        elements.map((element) => ({
          childElementCount: element.childElementCount,
          role: element.getAttribute('role'),
          tabIndex: element.getAttribute('tabindex'),
        })),
      );
      expect(slotStructure).toEqual(
        Array.from({ length: SLOT_COUNT }, () => ({
          childElementCount: 0,
          role: null,
          tabIndex: null,
        })),
      );

      const sentFramesBefore = deckStream.sentFrames.length;
      const urlBefore = page.url();
      const markupBefore = await page.locator('body').evaluate((body) => body.innerHTML);
      const focusBefore = await describeFocus(page);
      const requests: string[] = [];
      page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
      const navigations: string[] = [];
      page.on('framenavigated', (frame) => navigations.push(frame.url()));

      for (let slotIndex = 0; slotIndex < SLOT_COUNT; slotIndex += 1) {
        await slots.nth(slotIndex).tap();
        await slots.nth(slotIndex).click();
      }

      expect(page.url()).toBe(urlBefore);
      expect(navigations).toEqual([]);
      expect(requests).toEqual([]);
      expect(await page.locator('body').evaluate((body) => body.innerHTML)).toBe(markupBefore);
      expect(await describeFocus(page)).toEqual(focusBefore);
      expect(deckStream.sentFrames).toHaveLength(sentFramesBefore);
    });

    test('AC 6: Given the deck page is shown, then every slot is either an assigned button or an empty placeholder', async ({
      page,
    }) => {
      await openDeck(page);
      const slots = page.locator('deck-slot');
      await expect(slots).toHaveCount(SLOT_COUNT);
      const slotContent = await slots.evaluateAll((elements) =>
        elements.map((element) => ({
          state: element.getAttribute('data-state'),
          hasButton: element.querySelector('button') !== null,
        })),
      );
      expect(slotContent).toHaveLength(SLOT_COUNT);
      expect(slotContent.map((slot) => slot.state)).toEqual(
        Array.from({ length: SLOT_COUNT }, () => 'empty'),
      );
      const placeholderCount = slotContent.filter((slot) => slot.state === 'empty').length;
      const buttonCount = slotContent.filter((slot) => slot.hasButton).length;
      expect(buttonCount).toBe(0);
      expect(placeholderCount + buttonCount).toBe(SLOT_COUNT);
    });
  });
}
