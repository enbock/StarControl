import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Viewport {
  name: string;
  size: { width: number; height: number };
}

const BOX_TOLERANCE_PX = 0.5;
const SLOT_COUNT = 15;
const GRID_COLUMN_COUNT = 5;
const GRID_ROW_COUNT = 3;
const MIN_SETTINGS_BUTTON_SIZE_PX = 44;
const SETTINGS_MIN_CENTRE_X_RATIO = 0.75;
const SETTINGS_MIN_CENTRE_Y_RATIO = 0.85;

const VIEWPORTS: Viewport[] = [
  { name: 'landscape 2700 x 1224', size: { width: 2700, height: 1224 } },
  { name: 'phone landscape 1080 x 490', size: { width: 1080, height: 490 } },
];

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const pageErrors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') {
          pageErrors.push(`console error: ${message.text()}`);
        }
      });
      page.on('pageerror', (error) => {
        pageErrors.push(`page error: ${error.message}`);
      });
      await use(pageErrors);
      expect(pageErrors).toEqual([]);
    },
    { auto: true },
  ],
});

async function openDeck(page: Page): Promise<void> {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('deck-page')).toBeVisible();
  await expect(page.locator('deck-slot')).toHaveCount(SLOT_COUNT);
}

async function boundingBoxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error('Locator has no bounding box');
  }
  return box;
}

function boxesOf(locator: Locator): Promise<Box[]> {
  return locator.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  );
}

function viewportMetricsOf(page: Page): Promise<{ innerWidth: number; innerHeight: number }> {
  return page.evaluate(() => ({ innerWidth: window.innerWidth, innerHeight: window.innerHeight }));
}

function expectClose(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

function countDistinct(values: number[]): number {
  const distinct: number[] = [];
  for (const value of values) {
    if (!distinct.some((existing) => Math.abs(existing - value) <= BOX_TOLERANCE_PX)) {
      distinct.push(value);
    }
  }
  return distinct.length;
}

function intersects(first: Box, second: Box): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  );
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('loads the deck page shell', async ({ page }) => {
      const response = await page.goto('/');
      expect(response?.status()).toBe(200);
      await expect(page.locator('deck-page')).toBeVisible();
      await expect(page).toHaveTitle('StarControl');
    });

    test('fills the viewport without scrolling and keeps every slot inside', async ({ page }) => {
      await openDeck(page);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollX: window.scrollX,
        scrollY: window.scrollY,
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
      expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight);
      expect(metrics.scrollX).toBe(0);
      expect(metrics.scrollY).toBe(0);

      const deckPageBox = await boundingBoxOf(page.locator('deck-page'));
      expectClose(deckPageBox.x, 0);
      expectClose(deckPageBox.y, 0);
      expectClose(deckPageBox.width, metrics.innerWidth);
      expectClose(deckPageBox.height, metrics.innerHeight);

      const slotBoxes = await boxesOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      for (const slotBox of slotBoxes) {
        expect(slotBox.x).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
        expect(slotBox.y).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
        expect(slotBox.x + slotBox.width).toBeLessThanOrEqual(metrics.innerWidth + BOX_TOLERANCE_PX);
        expect(slotBox.y + slotBox.height).toBeLessThanOrEqual(metrics.innerHeight + BOX_TOLERANCE_PX);
      }

      const gridBox = await boundingBoxOf(page.locator('deck-grid'));
      const settingsRowBox = await boundingBoxOf(page.locator('deck-settings-button'));
      expect(gridBox.y + gridBox.height).toBeLessThanOrEqual(settingsRowBox.y + settingsRowBox.height + BOX_TOLERANCE_PX);
      expect(gridBox.y + gridBox.height).toBeLessThanOrEqual(settingsRowBox.y + BOX_TOLERANCE_PX);
    });

    test('lays out 15 equally sized slots in a 5 x 3 grid', async ({ page }) => {
      await openDeck(page);
      const slotBoxes = await boxesOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      expect(countDistinct(slotBoxes.map((box) => box.x))).toBe(GRID_COLUMN_COUNT);
      expect(countDistinct(slotBoxes.map((box) => box.y))).toBe(GRID_ROW_COUNT);

      const widths = slotBoxes.map((box) => box.width);
      const heights = slotBoxes.map((box) => box.height);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    });

    test('shows the settings button bottom right without covering a slot', async ({ page }) => {
      await openDeck(page);
      const settingsButton = page.getByRole('button', { name: 'Settings' });
      await expect(settingsButton).toBeVisible();
      const buttonBox = await boundingBoxOf(settingsButton);
      expect(buttonBox.width).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);
      expect(buttonBox.height).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);

      const metrics = await viewportMetricsOf(page);
      const centreX = buttonBox.x + buttonBox.width / 2;
      const centreY = buttonBox.y + buttonBox.height / 2;
      expect(centreX).toBeGreaterThan(metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO);
      expect(centreY).toBeGreaterThan(metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO);

      const slotBoxes = await boxesOf(page.locator('deck-slot'));
      for (const slotBox of slotBoxes) {
        expect(intersects(buttonBox, slotBox)).toBe(false);
      }
    });

    test('shows no page indicator and no lock badges', async ({ page }) => {
      await openDeck(page);
      const grid = page.locator('deck-grid');
      const gridContent = await grid.evaluate((element) => ({
        innerText: (element as HTMLElement).innerText,
        childTags: Array.from(element.children).map((child) => child.localName),
      }));
      expect(gridContent.innerText).toBe('');
      expect(gridContent.childTags).toEqual(Array.from({ length: SLOT_COUNT }, () => 'deck-slot'));
      await expect(grid.locator('img, svg, [role="img"]')).toHaveCount(0);

      const deckPageChildTags = await page
        .locator('deck-page')
        .evaluate((element) => Array.from(element.children).map((child) => child.localName));
      expect(deckPageChildTags).toEqual(['deck-grid', 'deck-settings-button']);
    });

    test('focuses only the settings button and no slot', async ({ page }) => {
      await openDeck(page);
      const settingsButton = page.getByRole('button', { name: 'Settings' });
      await page.keyboard.press('Tab');
      await expect(settingsButton).toBeFocused();

      await page.keyboard.press('Tab');
      const focusInsideSlot = await page.evaluate(() => {
        const activeElement = document.activeElement;
        if (activeElement === null) {
          return false;
        }
        return Array.from(document.querySelectorAll('deck-slot')).some((slot) => slot.contains(activeElement));
      });
      expect(focusInsideSlot).toBe(false);

      const slotFocusState = await page.locator('deck-slot').evaluateAll((slots) =>
        slots.map((slot) => ({
          hasTabIndex: slot.hasAttribute('tabindex'),
          hasButton: slot.querySelector('button') !== null,
        })),
      );
      expect(slotFocusState).toEqual(
        Array.from({ length: SLOT_COUNT }, () => ({ hasTabIndex: false, hasButton: false })),
      );
    });
  });
}
