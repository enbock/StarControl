import { expect, test as base } from '@playwright/test';
import type { Page } from '@playwright/test';

export interface Viewport {
  name: string;
  size: { width: number; height: number };
}

export const SLOT_COUNT = 15;

export const VIEWPORTS: Viewport[] = [
  { name: 'landscape 2700 x 1224', size: { width: 2700, height: 1224 } },
  { name: 'phone landscape 1080 x 490', size: { width: 1080, height: 490 } },
];

export const test = base.extend<{ pageErrors: string[] }>({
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

export async function openDeck(page: Page): Promise<void> {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('deck-page')).toBeVisible();
  await expect(page.locator('deck-slot')).toHaveCount(SLOT_COUNT);
}
