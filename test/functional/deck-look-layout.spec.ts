import { expect, test as base } from '@playwright/test';
import type { Page } from '@playwright/test';
import { parseRgbColor, relativeLuminance } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  GRID_COLUMN_COUNT,
  GRID_ROW_COUNT,
  MIN_SETTINGS_BUTTON_SIZE_PX,
  SETTINGS_MIN_CENTRE_X_RATIO,
  SETTINGS_MIN_CENTRE_Y_RATIO,
  SLOT_COUNT,
  VIEWPORTS,
  boxListOf,
  boxOf,
  isInside,
  intersects,
  openDeck,
  viewportMetricsOf,
  type Box,
} from './support/deckPage.js';
import { recordPageErrors } from './support/pageErrors.js';

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

interface AnswerRecord {
  readonly pathname: string;
  readonly status: number;
  readonly contentType: string;
}

interface SurfaceStyleReport {
  readonly pageBackgroundImage: string;
  readonly pageBackground: string;
  readonly slotBackgrounds: readonly string[];
  readonly slotRadiiPx: readonly number[];
}

interface PageStructureReport {
  readonly pageChildren: readonly string[];
  readonly gridInnerText: string;
  readonly gridChildren: readonly string[];
  readonly texts: readonly string[];
  readonly imagery: readonly { readonly tag: string; readonly inSettingsButton: boolean }[];
  readonly customTags: readonly string[];
}

interface LayoutSample {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
  readonly tileBox: Box;
  readonly gridBox: Box;
  readonly slotBoxes: readonly Box[];
  readonly settingsBox: Box;
}

interface NormalisedLayout {
  readonly tileRatio: number;
  readonly gapToHeight: number;
  readonly leftMarginToHeight: number;
  readonly blockMarginToHeight: number;
  readonly freeColumnToWidth: number;
}

const CONTOUR_PATH = '/assets/contour.svg';
const CONTOUR_CONTENT_TYPE = 'image/svg+xml';
const OK_STATUS = 200;
const GAP_VMIN = 3.6;
const BLOCK_MARGIN_VMIN = 4.8;
const LEFT_MARGIN_VMIN = 8;
const SETTINGS_VMIN = 8;
const SETTINGS_MAX_PX = 96;
const TILE_RADIUS_MIN_PX = 8;
const TILE_RADIUS_VMIN = 2.6;
const TILE_ASPECT_RATIO = 8 / 7;
const TILE_ASPECT_TOLERANCE = 0.01;
const FREE_COLUMN_MIN_WIDTH_RATIO = 0.3;
const TILE_RATIO_DIFF_TOLERANCE = 0.005;
const GAP_RATIO_DIFF_TOLERANCE = 0.003;
const MARGIN_RATIO_DIFF_TOLERANCE = 0.005;
const FREE_COLUMN_RATIO_DIFF_TOLERANCE = 0.005;
const TABLET_VIEWPORT: ViewportSize = { width: 2700, height: 1224 };
const PHONE_VIEWPORT: ViewportSize = { width: 1080, height: 490 };
const DECK_PAGE_CHILDREN = ['deck-grid', 'deck-settings-button'];
const DECK_CUSTOM_TAGS = [
  'deck-grid',
  'deck-page',
  'deck-settings-button',
  'deck-slot',
  'edit-mode-indicator',
];

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const pageErrors = recordPageErrors(page);
      await use(pageErrors);
      expect(pageErrors).toEqual([]);
    },
    { auto: true },
  ],
});

function vminOf(viewportSize: ViewportSize): number {
  return Math.min(viewportSize.width, viewportSize.height) / 100;
}

function clampPx(minimumPx: number, preferredPx: number, maximumPx: number): number {
  return Math.min(Math.max(preferredPx, minimumPx), maximumPx);
}

function gapPx(viewportSize: ViewportSize): number {
  return GAP_VMIN * vminOf(viewportSize);
}

function blockMarginPx(viewportSize: ViewportSize): number {
  return BLOCK_MARGIN_VMIN * vminOf(viewportSize);
}

function leftMarginPx(viewportSize: ViewportSize): number {
  return LEFT_MARGIN_VMIN * vminOf(viewportSize);
}

function tileHeightPx(viewportSize: ViewportSize): number {
  const availableHeight =
    viewportSize.height - 2 * blockMarginPx(viewportSize) - 2 * gapPx(viewportSize);
  return availableHeight / GRID_ROW_COUNT;
}

function tileWidthPx(viewportSize: ViewportSize): number {
  return (tileHeightPx(viewportSize) / 8) * 7;
}

function gridWidthPx(viewportSize: ViewportSize): number {
  return (
    GRID_COLUMN_COUNT * tileWidthPx(viewportSize) + (GRID_COLUMN_COUNT - 1) * gapPx(viewportSize)
  );
}

function gridHeightPx(viewportSize: ViewportSize): number {
  return (
    GRID_ROW_COUNT * tileHeightPx(viewportSize) + (GRID_ROW_COUNT - 1) * gapPx(viewportSize)
  );
}

function freeColumnWidthPx(viewportSize: ViewportSize): number {
  return viewportSize.width - leftMarginPx(viewportSize) - gridWidthPx(viewportSize);
}

function settingsSizePx(viewportSize: ViewportSize): number {
  return clampPx(MIN_SETTINGS_BUTTON_SIZE_PX, SETTINGS_VMIN * vminOf(viewportSize), SETTINGS_MAX_PX);
}

function tileRadiusPx(viewportSize: ViewportSize): number {
  return Math.max(TILE_RADIUS_MIN_PX, TILE_RADIUS_VMIN * vminOf(viewportSize));
}

function expectPxClose(actual: number, expected: number, message: string): void {
  expect(Math.abs(actual - expected), `${message}: ${actual}px against ${expected}px`).toBeLessThanOrEqual(
    BOX_TOLERANCE_PX,
  );
}

function clusterDistinct(values: readonly number[]): number[] {
  const sorted = [...values].sort((first, second) => first - second);
  const clusters: number[] = [];
  for (const value of sorted) {
    const last = clusters.at(-1);
    if (last === undefined || value - last > BOX_TOLERANCE_PX) {
      clusters.push(value);
    }
  }
  return clusters;
}

function gapsBetween(starts: readonly number[], tileSpan: number): number[] {
  return starts.slice(1).map((start, index) => start - (starts[index] ?? start) - tileSpan);
}

function readSurfaceStyles(page: Page): Promise<SurfaceStyleReport> {
  return page.evaluate(() => {
    const deckPage = document.querySelector('deck-page');
    if (deckPage === null) {
      throw new Error('The deck page is missing.');
    }
    const slots = Array.from(document.querySelectorAll('deck-slot'));
    const slotStyles = slots.map((slot) => getComputedStyle(slot));
    return {
      pageBackgroundImage: getComputedStyle(deckPage).backgroundImage,
      pageBackground: getComputedStyle(deckPage).backgroundColor,
      slotBackgrounds: slotStyles.map((style) => style.backgroundColor),
      slotRadiiPx: slotStyles.map((style) => Number.parseFloat(style.borderTopLeftRadius)),
    };
  });
}

function readPageStructure(page: Page): Promise<PageStructureReport> {
  return page.evaluate(() => {
    const deckPage = document.querySelector('deck-page');
    const grid = document.querySelector('deck-grid');
    if (deckPage === null || grid === null) {
      throw new Error('The deck page or grid is missing.');
    }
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
    const customTags = Array.from(
      new Set(
        Array.from(document.body.querySelectorAll('*'))
          .map((element) => element.localName)
          .filter((tag) => tag.includes('-')),
      ),
    ).sort();
    return {
      pageChildren: Array.from(deckPage.children).map((child) => child.localName),
      gridInnerText: (grid as HTMLElement).innerText,
      gridChildren: Array.from(grid.children).map((child) => child.localName),
      texts,
      imagery,
      customTags,
    };
  });
}

function measureLayout(page: Page): Promise<LayoutSample> {
  return page.evaluate(() => {
    const rectOf = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    const grid = document.querySelector('deck-grid');
    const settingsButton = document.querySelector('deck-settings-button button');
    const slots = Array.from(document.querySelectorAll('deck-slot'));
    const firstSlot = slots[0];
    if (grid === null || settingsButton === null || firstSlot === undefined) {
      throw new Error('The deck layout is incomplete.');
    }
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      tileBox: rectOf(firstSlot),
      gridBox: rectOf(grid),
      slotBoxes: slots.map(rectOf),
      settingsBox: rectOf(settingsButton),
    };
  });
}

function normalisedLayoutOf(sample: LayoutSample): NormalisedLayout {
  const columnStarts = clusterDistinct(sample.slotBoxes.map((box) => box.x));
  const gap =
    columnStarts.length > 1
      ? (columnStarts[1] ?? 0) - (columnStarts[0] ?? 0) - sample.tileBox.width
      : Number.NaN;
  const gridRight = sample.gridBox.x + sample.gridBox.width;
  return {
    tileRatio: sample.tileBox.height / sample.tileBox.width,
    gapToHeight: gap / sample.innerHeight,
    leftMarginToHeight: sample.gridBox.x / sample.innerHeight,
    blockMarginToHeight: sample.gridBox.y / sample.innerHeight,
    freeColumnToWidth: (sample.innerWidth - gridRight) / sample.innerWidth,
  };
}

function expectLayoutInsideViewport(sample: LayoutSample): void {
  expect(sample.scrollWidth, 'no horizontal scrollbar').toBeLessThanOrEqual(sample.innerWidth);
  expect(sample.scrollHeight, 'no vertical scrollbar').toBeLessThanOrEqual(sample.innerHeight);
  const viewportBox: Box = { x: 0, y: 0, width: sample.innerWidth, height: sample.innerHeight };
  for (const slotBox of sample.slotBoxes) {
    expect(isInside(slotBox, viewportBox, BOX_TOLERANCE_PX), 'every slot lies inside the viewport').toBe(
      true,
    );
  }
  expect(
    isInside(sample.settingsBox, viewportBox, BOX_TOLERANCE_PX),
    'the settings button lies inside the viewport',
  ).toBe(true);
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: the deck shows one block of fifteen equal portrait tiles with equal gaps', async ({
      page,
    }) => {
      await openDeck(page);
      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);

      const expectedWidth = tileWidthPx(viewport.size);
      const expectedHeight = tileHeightPx(viewport.size);
      const expectedGap = gapPx(viewport.size);
      for (const slotBox of slotBoxes) {
        expectPxClose(slotBox.width, expectedWidth, 'tile width');
        expectPxClose(slotBox.height, expectedHeight, 'tile height');
        expect(
          Math.abs(slotBox.height / slotBox.width - TILE_ASPECT_RATIO),
          `tile ratio ${slotBox.height / slotBox.width} against 8:7`,
        ).toBeLessThanOrEqual(TILE_ASPECT_TOLERANCE);
      }

      const columnStarts = clusterDistinct(slotBoxes.map((box) => box.x));
      const rowStarts = clusterDistinct(slotBoxes.map((box) => box.y));
      expect(columnStarts).toHaveLength(GRID_COLUMN_COUNT);
      expect(rowStarts).toHaveLength(GRID_ROW_COUNT);

      const gaps = [
        ...gapsBetween(columnStarts, expectedWidth),
        ...gapsBetween(rowStarts, expectedHeight),
      ];
      expect(gaps).toHaveLength(GRID_COLUMN_COUNT - 1 + GRID_ROW_COUNT - 1);
      for (const gap of gaps) {
        expectPxClose(gap, expectedGap, 'tile gap');
      }
      expect(
        Math.max(...gaps) - Math.min(...gaps),
        'all six gaps share one value',
      ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    });

    test('AC 2: the grid keeps its margins and a free right column remains', async ({ page }) => {
      await openDeck(page);
      const gridBox = await boxOf(page.locator('deck-grid'));
      const metrics = await viewportMetricsOf(page);

      expectPxClose(gridBox.x, leftMarginPx(viewport.size), 'left margin');
      expectPxClose(gridBox.y, blockMarginPx(viewport.size), 'top margin');
      expectPxClose(gridBox.width, gridWidthPx(viewport.size), 'grid width');
      expectPxClose(gridBox.height, gridHeightPx(viewport.size), 'grid height');
      const bottomMargin = metrics.innerHeight - (gridBox.y + gridBox.height);
      expectPxClose(bottomMargin, blockMarginPx(viewport.size), 'bottom margin');
      expectPxClose(bottomMargin, gridBox.y, 'top and bottom margins are equal');

      const gridRight = gridBox.x + gridBox.width;
      const freeColumnWidth = metrics.innerWidth - gridRight;
      expectPxClose(freeColumnWidth, freeColumnWidthPx(viewport.size), 'free right column width');
      expect(
        freeColumnWidth,
        `the free column is at least ${FREE_COLUMN_MIN_WIDTH_RATIO * 100}% of the width`,
      ).toBeGreaterThanOrEqual(FREE_COLUMN_MIN_WIDTH_RATIO * metrics.innerWidth);

      const settingsRowBox = await boxOf(page.locator('deck-settings-button'));
      expect(settingsRowBox.x).toBeGreaterThanOrEqual(gridRight - BOX_TOLERANCE_PX);
      expect(settingsRowBox.x + settingsRowBox.width).toBeLessThanOrEqual(
        metrics.innerWidth + BOX_TOLERANCE_PX,
      );
      expect(settingsRowBox.y + settingsRowBox.height).toBeLessThanOrEqual(
        metrics.innerHeight + BOX_TOLERANCE_PX,
      );
    });

    test('AC 3: the contour background carries darker rounded tiles', async ({ page }) => {
      const answers: AnswerRecord[] = [];
      page.on('response', (response) => {
        answers.push({
          pathname: new URL(response.url()).pathname,
          status: response.status(),
          contentType: response.headers()['content-type'] ?? '',
        });
      });

      await openDeck(page);
      const styles = await readSurfaceStyles(page);

      expect(styles.pageBackgroundImage, 'page background image').toContain(CONTOUR_PATH);
      await expect
        .poll(() => answers, { message: 'the contour request is answered as an SVG' })
        .toContainEqual({
          pathname: CONTOUR_PATH,
          status: OK_STATUS,
          contentType: CONTOUR_CONTENT_TYPE,
        });

      expect(styles.slotBackgrounds).toHaveLength(SLOT_COUNT);
      for (const slotBackground of styles.slotBackgrounds) {
        expect(
          relativeLuminance(parseRgbColor(slotBackground)),
          `tile ${slotBackground} is darker than the page ${styles.pageBackground}`,
        ).toBeLessThan(relativeLuminance(parseRgbColor(styles.pageBackground)));
      }

      const expectedRadius = tileRadiusPx(viewport.size);
      expect(styles.slotRadiiPx).toHaveLength(SLOT_COUNT);
      for (const radiusPx of styles.slotRadiiPx) {
        expectPxClose(radiusPx, expectedRadius, 'empty placeholder corner radius');
      }
    });

    test('AC 4: the settings gear sits bottom right in the free column at 44 px or more', async ({
      page,
    }) => {
      await openDeck(page);
      const settingsButton = page.getByRole('button', { name: 'Settings' });
      await expect(settingsButton).toBeVisible();
      const buttonBox = await boxOf(settingsButton);
      expect(buttonBox.width).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);
      expect(buttonBox.height).toBeGreaterThanOrEqual(MIN_SETTINGS_BUTTON_SIZE_PX);
      expectPxClose(buttonBox.width, settingsSizePx(viewport.size), 'settings button width');
      expectPxClose(buttonBox.height, settingsSizePx(viewport.size), 'settings button height');

      const gridBox = await boxOf(page.locator('deck-grid'));
      const gridRight = gridBox.x + gridBox.width;
      expect(buttonBox.x).toBeGreaterThanOrEqual(gridRight - BOX_TOLERANCE_PX);

      const metrics = await viewportMetricsOf(page);
      const centreX = buttonBox.x + buttonBox.width / 2;
      const centreY = buttonBox.y + buttonBox.height / 2;
      expect(centreX).toBeGreaterThan(metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO);
      expect(centreY).toBeGreaterThan(metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO);
      expectPxClose(
        buttonBox.y + buttonBox.height,
        gridBox.y + gridBox.height,
        'settings button bottom edge',
      );

      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      for (const slotBox of slotBoxes) {
        expect(intersects(buttonBox, slotBox), 'the settings button clears every slot').toBe(false);
      }

      const gearIcon = settingsButton.locator('svg');
      await expect(gearIcon).toBeVisible();
      const iconBox = await boxOf(gearIcon);
      expect(iconBox.width).toBeGreaterThan(0);
      expect(iconBox.height).toBeGreaterThan(0);
      expect(isInside(iconBox, buttonBox, BOX_TOLERANCE_PX), 'the gear icon lies inside the button').toBe(
        true,
      );
    });

    test('AC 5: the page shows no page pill and no lock badges', async ({ page }) => {
      await openDeck(page);
      const structure = await readPageStructure(page);

      expect(structure.pageChildren).toEqual(DECK_PAGE_CHILDREN);
      expect(structure.gridInnerText).toBe('');
      expect(structure.gridChildren).toEqual(
        Array.from({ length: SLOT_COUNT }, () => 'deck-slot'),
      );
      expect(structure.texts).toEqual([]);
      expect(structure.imagery).toEqual([{ tag: 'svg', inSettingsButton: true }]);
      expect(structure.customTags).toEqual(DECK_CUSTOM_TAGS);
    });
  });
}

test('AC 6: the same proportions hold at both viewports without scrollbars', async ({ page }) => {
  await openDeck(page);

  await page.setViewportSize(TABLET_VIEWPORT);
  const tabletSample = await measureLayout(page);
  await page.setViewportSize(PHONE_VIEWPORT);
  const phoneSample = await measureLayout(page);

  expectLayoutInsideViewport(tabletSample);
  expectLayoutInsideViewport(phoneSample);

  const tabletLayout = normalisedLayoutOf(tabletSample);
  const phoneLayout = normalisedLayoutOf(phoneSample);
  expect(
    Math.abs(tabletLayout.tileRatio - phoneLayout.tileRatio),
    `tile height / width: ${tabletLayout.tileRatio} against ${phoneLayout.tileRatio}`,
  ).toBeLessThanOrEqual(TILE_RATIO_DIFF_TOLERANCE);
  expect(
    Math.abs(tabletLayout.gapToHeight - phoneLayout.gapToHeight),
    `gap / height: ${tabletLayout.gapToHeight} against ${phoneLayout.gapToHeight}`,
  ).toBeLessThanOrEqual(GAP_RATIO_DIFF_TOLERANCE);
  expect(
    Math.abs(tabletLayout.leftMarginToHeight - phoneLayout.leftMarginToHeight),
    `left margin / height: ${tabletLayout.leftMarginToHeight} against ${phoneLayout.leftMarginToHeight}`,
  ).toBeLessThanOrEqual(MARGIN_RATIO_DIFF_TOLERANCE);
  expect(
    Math.abs(tabletLayout.blockMarginToHeight - phoneLayout.blockMarginToHeight),
    `block margin / height: ${tabletLayout.blockMarginToHeight} against ${phoneLayout.blockMarginToHeight}`,
  ).toBeLessThanOrEqual(MARGIN_RATIO_DIFF_TOLERANCE);
  expect(
    Math.abs(tabletLayout.freeColumnToWidth - phoneLayout.freeColumnToWidth),
    `free column / width: ${tabletLayout.freeColumnToWidth} against ${phoneLayout.freeColumnToWidth}`,
  ).toBeLessThanOrEqual(FREE_COLUMN_RATIO_DIFF_TOLERANCE);
});
