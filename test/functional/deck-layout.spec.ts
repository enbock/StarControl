import { expect } from '@playwright/test';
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
  test,
  VIEWPORTS,
  viewportMetricsOf,
} from './support/deckPage.js';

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

      const gridBox = await boxOf(page.locator('deck-grid'));
      const settingsRowBox = await boxOf(page.locator('deck-settings-button'));
      expect(settingsRowBox.x).toBeGreaterThanOrEqual(
        gridBox.x + gridBox.width - BOX_TOLERANCE_PX,
      );
      expect(settingsRowBox.x + settingsRowBox.width).toBeLessThanOrEqual(
        metrics.innerWidth + BOX_TOLERANCE_PX,
      );
      expect(settingsRowBox.y + settingsRowBox.height).toBeLessThanOrEqual(
        metrics.innerHeight + BOX_TOLERANCE_PX,
      );
    });

    test('lays out 21 equally sized slots in a 7 x 3 grid', async ({ page }) => {
      await openDeck(page);
      const slotBoxes = await boxListOf(page.locator('deck-slot'));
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
      const buttonBox = await boxOf(settingsButton);
      expect(buttonBox.width).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);
      expect(buttonBox.height).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);

      const metrics = await viewportMetricsOf(page);
      const centreX = buttonBox.x + buttonBox.width / 2;
      const centreY = buttonBox.y + buttonBox.height / 2;
      expect(centreX).toBeGreaterThan(metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO);
      expect(centreY).toBeGreaterThan(metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO);

      const slotBoxes = await boxListOf(page.locator('deck-slot'));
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
      expect(deckPageChildTags).toEqual([
        'deck-grid',
        'deck-fullscreen-button',
        'deck-settings-button',
      ]);
    });

    test('focuses the fullscreen button, then the settings button and no slot', async ({ page }) => {
      await openDeck(page);
      const fullscreenButton = page.getByRole('button', { name: 'Enter fullscreen' });
      const settingsButton = page.getByRole('button', { name: 'Settings' });
      await page.keyboard.press('Tab');
      await expect(fullscreenButton).toBeFocused();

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
