import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  BOX_TOLERANCE_PX,
  SETTINGS_MIN_CENTRE_X_RATIO,
  SETTINGS_MIN_CENTRE_Y_RATIO,
  SLOT_COUNT,
  VIEWPORTS,
  boxListOf,
  boxOf,
  expectClose,
  intersects,
  isInside,
  openDeck,
  readPageStructure,
  viewportMetricsOf,
} from './support/deckPage.js';
import {
  blockMarginPx,
  chromeGapPx,
  freeColumnWidthPx,
  gridHeightPx,
  gridTopPx,
  gridWidthPx,
  leftMarginPx,
  settingsSizePx,
} from './support/deckLook.js';
import type { ViewportSize } from './support/deckLook.js';
import { recordPageErrors } from './support/pageErrors.js';

const ENTER_LABEL = 'Enter fullscreen';
const EXIT_LABEL = 'Exit fullscreen';
const GEAR_LABEL = 'Settings';
const ENTER_ICON_PATH = 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z';
const EXIT_ICON_PATH = 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z';
const GEAR_COLOR = 'rgb(199, 211, 224)';
const FOCUS_RING_COLOR = 'rgb(77, 184, 255)';
const FOCUS_OUTLINE_STYLE = 'solid';
const FOCUS_OUTLINE_WIDTH = '2px';
const FOCUS_OUTLINE_OFFSET = '2px';
const FOCUS_OUTLINE = `${FOCUS_OUTLINE_WIDTH} ${FOCUS_OUTLINE_STYLE} ${FOCUS_RING_COLOR}`;
const FOCUS_OUTLINE_REACH_PX = 4;
const TRANSPARENT_BACKGROUND = 'rgba(0, 0, 0, 0)';
const ROUND_RADIUS = '50%';
const STATE_ATTRIBUTE = 'data-fullscreen-state';
const HOST_TAG = 'deck-fullscreen-button';
const GEAR_SIZE_MIN_PX = 44;
const ICON_SCALE = 0.52;
const EDIT_MODE_ATTRIBUTE = 'data-edit-mode';
const EDIT_MODE_VALUE = 'on';
const EDIT_MODE_TEXT = 'EDIT MODE';
const FULLSCREEN_QUERY = /fullscreen/i;
const FORBIDDEN_REQUEST_PATHS = ['/action', '/layout'];
const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';
const REFUSED_SETTLE_MS = 200;
const DEFAULT_VIEWPORT: ViewportSize = { width: 2700, height: 1224 };

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors = recordPageErrors(page);
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

function eventCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { fullscreenChanges: number }).fullscreenChanges);
}

function blurActiveElement(page: Page): Promise<void> {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  });
}

function pathData(locator: Locator): Promise<string | null> {
  return locator.locator('path').getAttribute('d');
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: the fullscreen button sits directly above the gear, right-aligned, round and clear of the page controls', async ({
      page,
    }) => {
      await openDeck(page);
      const fullscreenButton = page.getByRole('button', { name: ENTER_LABEL });
      const gearButton = page.getByRole('button', { name: GEAR_LABEL });
      await expect(fullscreenButton).toHaveCount(1);
      await expect(fullscreenButton).toBeVisible();

      const metrics = await viewportMetricsOf(page);
      const fullscreenBox = await boxOf(fullscreenButton);
      const gearBox = await boxOf(gearButton);

      expectClose(fullscreenBox.width, settingsSizePx(viewport.size), 'fullscreen button width');
      expectClose(fullscreenBox.height, settingsSizePx(viewport.size), 'fullscreen button height');
      expect(fullscreenBox.width, 'touch target width').toBeGreaterThanOrEqual(GEAR_SIZE_MIN_PX);
      expect(fullscreenBox.height, 'touch target height').toBeGreaterThanOrEqual(GEAR_SIZE_MIN_PX);
      expectClose(fullscreenBox.width, gearBox.width, 'width equals the gear');
      expectClose(fullscreenBox.height, gearBox.height, 'height equals the gear');
      expectClose(
        fullscreenBox.x + fullscreenBox.width,
        gearBox.x + gearBox.width,
        'right edges align',
      );
      expectClose(
        fullscreenBox.x + fullscreenBox.width,
        metrics.innerWidth - blockMarginPx(viewport.size),
        'right margin',
      );
      expectClose(
        gearBox.y - (fullscreenBox.y + fullscreenBox.height),
        chromeGapPx(viewport.size),
        'gap to the gear',
      );
      expectClose(
        fullscreenBox.y + fullscreenBox.height + chromeGapPx(viewport.size),
        gearBox.y,
        'fullscreen bottom plus gap at the gear top',
      );

      const paint = await fullscreenButton.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          radius: style.borderTopLeftRadius,
          background: style.backgroundColor,
          color: style.color,
        };
      });
      expect(paint.radius, 'round shape').toBe(ROUND_RADIUS);
      expect(paint.background, 'transparent background').toBe(TRANSPARENT_BACKGROUND);
      expect(paint.color, 'gear colour').toBe(GEAR_COLOR);
      const gearColor = await gearButton.evaluate((element) => getComputedStyle(element).color);
      expect(gearColor, 'the gear uses the same colour').toBe(GEAR_COLOR);

      const icon = fullscreenButton.locator('svg');
      await expect(icon).toBeVisible();
      const iconBox = await boxOf(icon);
      expectClose(iconBox.width, settingsSizePx(viewport.size) * ICON_SCALE, 'icon width');
      expectClose(iconBox.height, settingsSizePx(viewport.size) * ICON_SCALE, 'icon height');
      expectClose(iconBox.width, fullscreenBox.width * ICON_SCALE, 'icon at 52 percent of the button');
      expect(isInside(iconBox, fullscreenBox, BOX_TOLERANCE_PX), 'the icon lies inside the button').toBe(
        true,
      );
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      await expect(icon).toHaveAttribute('focusable', 'false');
      expect(await pathData(fullscreenButton), 'enter icon path').toBe(ENTER_ICON_PATH);

      const gridBox = await boxOf(page.locator('deck-grid'));
      const settingsHostBox = await boxOf(page.locator('deck-settings-button'));
      const gridRight = gridBox.x + gridBox.width;
      expect(
        fullscreenBox.x,
        'the fullscreen button starts inside the free right column',
      ).toBeGreaterThanOrEqual(gridRight - BOX_TOLERANCE_PX);
      expect(
        fullscreenBox.x,
        'the fullscreen button lies right of the free column start',
      ).toBeGreaterThanOrEqual(metrics.innerWidth - freeColumnWidthPx(viewport.size) - BOX_TOLERANCE_PX);
      expect(intersects(fullscreenBox, gearBox), 'no overlap with the gear').toBe(false);
      expect(intersects(fullscreenBox, settingsHostBox), 'no overlap with the settings host').toBe(false);
      expect(intersects(fullscreenBox, gridBox), 'no overlap with the grid').toBe(false);
      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      for (const slotBox of slotBoxes) {
        expect(intersects(fullscreenBox, slotBox), 'no overlap with a slot').toBe(false);
      }
      expect(
        isInside(
          fullscreenBox,
          { x: 0, y: 0, width: metrics.innerWidth, height: metrics.innerHeight },
          BOX_TOLERANCE_PX,
        ),
        'the fullscreen button lies inside the viewport',
      ).toBe(true);

      await page.keyboard.press('Tab');
      await expect(fullscreenButton).toBeFocused();
      const outline = await fullscreenButton.evaluate((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return {
          style: style.outlineStyle,
          width: style.outlineWidth,
          color: style.outlineColor,
          offset: style.outlineOffset,
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
        };
      });
      expect(outline.style, 'outline style').toBe(FOCUS_OUTLINE_STYLE);
      expect(outline.width, 'outline width').toBe(FOCUS_OUTLINE_WIDTH);
      expect(outline.color, 'outline colour').toBe(FOCUS_RING_COLOR);
      expect(outline.offset, 'outline offset').toBe(FOCUS_OUTLINE_OFFSET);
      expect(`${outline.width} ${outline.style} ${outline.color}`, 'focus ring').toBe(FOCUS_OUTLINE);
      expect(outline.left - FOCUS_OUTLINE_REACH_PX).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
      expect(outline.top - FOCUS_OUTLINE_REACH_PX).toBeGreaterThanOrEqual(-BOX_TOLERANCE_PX);
      expect(outline.right + FOCUS_OUTLINE_REACH_PX).toBeLessThanOrEqual(
        outline.innerWidth + BOX_TOLERANCE_PX,
      );
      expect(outline.bottom + FOCUS_OUTLINE_REACH_PX).toBeLessThanOrEqual(
        outline.innerHeight + BOX_TOLERANCE_PX,
      );
      await page.keyboard.press('Tab');
      await expect(gearButton).toBeFocused();
      expect((await readPageStructure(page)).texts).toEqual([]);

      await gearButton.click();
      await expect(page.locator('deck-page')).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_VALUE);
      const indicator = page.locator('edit-mode-indicator');
      await expect(indicator).toHaveText(EDIT_MODE_TEXT);
      const indicatorBox = await boxOf(indicator);
      expect(indicatorBox.width).toBeGreaterThan(0);
      expect(indicatorBox.height).toBeGreaterThan(0);
      expect(
        indicatorBox.x,
        'the indicator starts inside the free right column',
      ).toBeGreaterThanOrEqual(gridRight - BOX_TOLERANCE_PX);
      expect(
        indicatorBox.x + indicatorBox.width,
        'the indicator ends left of the gear',
      ).toBeLessThanOrEqual(gearBox.x + BOX_TOLERANCE_PX);
      expect(intersects(indicatorBox, fullscreenBox), 'no overlap with the indicator').toBe(false);
      const editModeBox = await boxOf(fullscreenButton);
      expectClose(editModeBox.x, fullscreenBox.x, 'edit mode x');
      expectClose(editModeBox.y, fullscreenBox.y, 'edit mode y');
      expectClose(editModeBox.width, fullscreenBox.width, 'edit mode width');
      expectClose(editModeBox.height, fullscreenBox.height, 'edit mode height');
      await gearButton.click();
      await expect(page.locator('deck-page')).not.toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_VALUE,
      );
    });

    test('AC 2 and AC 3: a tap enters fullscreen with the exit state and a second tap exits', async ({
      page,
    }) => {
      await openDeck(page);
      await page.evaluate(() => {
        const probe = window as unknown as { fullscreenChanges: number };
        probe.fullscreenChanges = 0;
        document.addEventListener('fullscreenchange', () => {
          probe.fullscreenChanges += 1;
        });
      });
      const host = page.locator(HOST_TAG);

      await page.getByRole('button', { name: ENTER_LABEL }).click();
      await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
      expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(
        true,
      );
      await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'exit');
      await expect(page.getByRole('button', { name: EXIT_LABEL })).toHaveCount(1);
      await expect(page.getByRole('button', { name: ENTER_LABEL })).toHaveCount(0);
      expect(await pathData(host), 'exit icon path').toBe(EXIT_ICON_PATH);
      await expect.poll(() => eventCount(page), { message: 'enter fullscreen event' }).toBe(1);

      await page.getByRole('button', { name: EXIT_LABEL }).click();
      await page.waitForFunction(() => document.fullscreenElement === null);
      await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'enter');
      await expect(page.getByRole('button', { name: ENTER_LABEL })).toHaveCount(1);
      await expect(page.getByRole('button', { name: EXIT_LABEL })).toHaveCount(0);
      expect(await pathData(host), 'enter icon path').toBe(ENTER_ICON_PATH);
      await expect.poll(() => eventCount(page), { message: 'exit fullscreen event' }).toBe(2);

      const requestPaths: string[] = [];
      page.on('request', (request) => requestPaths.push(new URL(request.url()).pathname));

      await page.getByRole('button', { name: GEAR_LABEL }).click();
      await expect(page.locator('deck-page')).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_VALUE);
      await page.getByRole('button', { name: ENTER_LABEL }).click();
      await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
      await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'exit');
      await expect(page.locator('deck-page')).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_VALUE);
      await expect(page.locator('deck-picker dialog')).toHaveCount(0);
      await page.getByRole('button', { name: EXIT_LABEL }).click();
      await page.waitForFunction(() => document.fullscreenElement === null);
      await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'enter');
      await page.getByRole('button', { name: GEAR_LABEL }).click();
      await expect(page.locator('deck-page')).not.toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_VALUE,
      );

      for (const forbiddenPath of FORBIDDEN_REQUEST_PATHS) {
        expect(
          requestPaths.filter((requestPath) => requestPath === forbiddenPath),
          `no request to ${forbiddenPath}`,
        ).toEqual([]);
      }
    });

    test('AC 4: an external fullscreen exit resets the button to the enter state', async ({
      page,
    }) => {
      await openDeck(page);
      const host = page.locator(HOST_TAG);

      await page.getByRole('button', { name: ENTER_LABEL }).click();
      await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
      await expect(page.getByRole('button', { name: EXIT_LABEL })).toHaveCount(1);
      await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'exit');

      await page.evaluate(() => document.exitFullscreen());
      await page.waitForFunction(() => document.fullscreenElement === null);
      await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'enter');
      await expect(page.getByRole('button', { name: ENTER_LABEL })).toHaveCount(1);
      await expect(page.getByRole('button', { name: EXIT_LABEL })).toHaveCount(0);
      expect(await pathData(host), 'enter icon path').toBe(ENTER_ICON_PATH);
    });
  });
}

test('AC 5: a refused fullscreen request shows no error and keeps the enter state', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () =>
      Promise.reject(new DOMException('Fullscreen request denied', 'NotAllowedError'));
  });
  await openDeck(page);
  const host = page.locator(HOST_TAG);
  const fullscreenButton = page.getByRole('button', { name: ENTER_LABEL });
  await expect(fullscreenButton).toHaveCount(1);
  await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'enter');

  await fullscreenButton.click();
  await page.waitForTimeout(REFUSED_SETTLE_MS);

  expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  await expect(host).toHaveAttribute(STATE_ATTRIBUTE, 'enter');
  await expect(page.getByRole('button', { name: ENTER_LABEL })).toHaveCount(1);
  await expect(page.getByRole('button', { name: EXIT_LABEL })).toHaveCount(0);
  expect(await pathData(host), 'enter icon path').toBe(ENTER_ICON_PATH);
});

test('AC 6: without the fullscreen API the button is not shown and the deck is unchanged', async ({
  page,
}) => {
  await page.addInitScript(() => {
    delete (Element.prototype as { requestFullscreen?: unknown }).requestFullscreen;
    delete (Document.prototype as { exitFullscreen?: unknown }).exitFullscreen;
    Object.defineProperty(Document.prototype, 'fullscreenEnabled', {
      get: () => undefined,
      configurable: true,
    });
  });
  await openDeck(page);

  await expect(page.getByRole('button', { name: FULLSCREEN_QUERY })).toHaveCount(0);
  const host = page.locator(HOST_TAG);
  await expect(host).toHaveAttribute('hidden', '');
  const hostBoxes = await boxListOf(host);
  expect(hostBoxes).toHaveLength(1);
  expect(hostBoxes[0]?.width, 'hidden host width').toBe(0);
  expect(hostBoxes[0]?.height, 'hidden host height').toBe(0);

  const metrics = await viewportMetricsOf(page);
  expect({ width: metrics.innerWidth, height: metrics.innerHeight }).toEqual(DEFAULT_VIEWPORT);

  const gearButton = page.getByRole('button', { name: GEAR_LABEL });
  await expect(gearButton).toHaveCount(1);
  await expect(gearButton).toBeVisible();
  const gearBox = await boxOf(gearButton);
  expectClose(gearBox.width, settingsSizePx(DEFAULT_VIEWPORT), 'gear width');
  expectClose(gearBox.height, settingsSizePx(DEFAULT_VIEWPORT), 'gear height');
  expect(gearBox.width).toBeGreaterThanOrEqual(GEAR_SIZE_MIN_PX);
  expect(gearBox.height).toBeGreaterThanOrEqual(GEAR_SIZE_MIN_PX);
  expectClose(
    gearBox.x + gearBox.width,
    metrics.innerWidth - blockMarginPx(DEFAULT_VIEWPORT),
    'gear right margin',
  );
  expectClose(
    gearBox.y + gearBox.height,
    metrics.innerHeight - blockMarginPx(DEFAULT_VIEWPORT),
    'gear bottom margin',
  );
  const centreX = gearBox.x + gearBox.width / 2;
  const centreY = gearBox.y + gearBox.height / 2;
  expect(centreX, 'gear centre x ratio').toBeGreaterThan(
    metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO,
  );
  expect(centreY, 'gear centre y ratio').toBeGreaterThan(
    metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO,
  );

  const gridBox = await boxOf(page.locator('deck-grid'));
  expectClose(gridBox.x, leftMarginPx(DEFAULT_VIEWPORT), 'grid left margin');
  expectClose(gridBox.y, gridTopPx(DEFAULT_VIEWPORT), 'grid top margin');
  expectClose(gridBox.width, gridWidthPx(DEFAULT_VIEWPORT), 'grid width');
  expectClose(gridBox.height, gridHeightPx(DEFAULT_VIEWPORT), 'grid height');
  expectClose(
    metrics.innerWidth - (gridBox.x + gridBox.width),
    freeColumnWidthPx(DEFAULT_VIEWPORT),
    'free column width',
  );

  const focusables = await page.evaluate(
    (selector) =>
      Array.from(document.querySelectorAll(selector))
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => ({
          tag: element.localName,
          inSettingsButton: element.closest('deck-settings-button') !== null,
        })),
    FOCUSABLE_SELECTOR,
  );
  expect(focusables, 'the only focusable control is the Settings button').toEqual([
    { tag: 'button', inSettingsButton: true },
  ]);

  await blurActiveElement(page);
  await page.keyboard.press('Tab');
  await expect(gearButton).toBeFocused();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.localName ?? '')).toBe('body');

  const children = await page
    .locator('deck-page')
    .evaluate((element) => Array.from(element.children).map((child) => child.localName));
  expect(children).toEqual(['deck-grid', 'deck-fullscreen-button', 'deck-settings-button']);
});
