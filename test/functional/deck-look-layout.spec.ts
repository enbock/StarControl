import { expect, test as base } from '@playwright/test';
import { compositeOver, parseRgbColor, relativeLuminance } from './support/contrast.js';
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
  clusterDistinct,
  expectClose,
  expectLayoutInsideViewport,
  gapsBetween,
  isInside,
  intersects,
  measureLayout,
  normalisedLayoutOf,
  openDeck,
  readPageStructure,
  readSurfaceStyles,
  viewportMetricsOf,
} from './support/deckPage.js';
import {
  FREE_COLUMN_MIN_WIDTH_RATIO,
  FREE_COLUMN_RATIO_DIFF_TOLERANCE,
  GAP_RATIO_DIFF_TOLERANCE,
  MARGIN_RATIO_DIFF_TOLERANCE,
  TILE_ASPECT_RATIO,
  TILE_ASPECT_TOLERANCE,
  TILE_RATIO_DIFF_TOLERANCE,
  blockMarginPx,
  freeColumnWidthPx,
  gapPx,
  gridHeightPx,
  gridTopPx,
  gridWidthPx,
  leftMarginPx,
  settingsSizePx,
  tileHeightPx,
  tileRadiusPx,
  tileWidthPx,
  type ViewportSize,
} from './support/deckLook.js';
import { enterEditMode, leaveEditMode } from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';

interface AnswerRecord {
  readonly pathname: string;
  readonly status: number;
  readonly contentType: string;
}

const CONTOUR_PATH = '/assets/contour.svg';
const CONTOUR_CONTENT_TYPE = 'image/svg+xml';
const OK_STATUS = 200;
const TABLET_VIEWPORT: ViewportSize = { width: 2700, height: 1224 };
const PHONE_VIEWPORT: ViewportSize = { width: 1080, height: 490 };
const DECK_PAGE_CHILDREN = ['deck-grid', 'deck-fullscreen-button', 'deck-settings-button'];
const DECK_CUSTOM_TAGS = [
  'deck-fullscreen-button',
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

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: the deck shows one block of twenty-one equal square tiles with equal gaps', async ({
      page,
    }) => {
      await openDeck(page);
      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);

      const expectedWidth = tileWidthPx(viewport.size);
      const expectedHeight = tileHeightPx(viewport.size);
      const expectedGap = gapPx(viewport.size);
      for (const slotBox of slotBoxes) {
        expectClose(slotBox.width, expectedWidth, 'tile width');
        expectClose(slotBox.height, expectedHeight, 'tile height');
        expect(
          Math.abs(slotBox.height / slotBox.width - TILE_ASPECT_RATIO),
          `tile ratio ${slotBox.height / slotBox.width} against the square ratio 1`,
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
        expectClose(gap, expectedGap, 'tile gap');
      }
      expect(
        Math.max(...gaps) - Math.min(...gaps),
        'all eight gaps share one value',
      ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
    });

    test('AC 2: the grid keeps its margins and a free right column remains', async ({ page }) => {
      await openDeck(page);
      const gridBox = await boxOf(page.locator('deck-grid'));
      const metrics = await viewportMetricsOf(page);

      expectClose(gridBox.x, leftMarginPx(viewport.size), 'left margin');
      expectClose(gridBox.y, gridTopPx(viewport.size), 'top margin');
      expectClose(gridBox.width, gridWidthPx(viewport.size), 'grid width');
      expectClose(gridBox.height, gridHeightPx(viewport.size), 'grid height');
      const bottomMargin = metrics.innerHeight - (gridBox.y + gridBox.height);
      expectClose(bottomMargin, gridTopPx(viewport.size), 'bottom margin');
      expectClose(bottomMargin, gridBox.y, 'top and bottom margins are equal');
      expect(
        gridBox.y,
        `the top margin ${gridBox.y} keeps the block margin ${blockMarginPx(viewport.size)} as a minimum`,
      ).toBeGreaterThanOrEqual(blockMarginPx(viewport.size) - BOX_TOLERANCE_PX);

      const gridRight = gridBox.x + gridBox.width;
      const freeColumnWidth = metrics.innerWidth - gridRight;
      expectClose(freeColumnWidth, freeColumnWidthPx(viewport.size), 'free right column width');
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
          relativeLuminance(
            compositeOver(parseRgbColor(slotBackground), parseRgbColor(styles.pageBackground)),
          ),
          `tile ${slotBackground} is darker than the page ${styles.pageBackground}`,
        ).toBeLessThan(relativeLuminance(parseRgbColor(styles.pageBackground)));
      }

      const expectedRadius = tileRadiusPx(viewport.size);
      expect(styles.slotRadiiPx).toHaveLength(SLOT_COUNT);
      for (const radiusPx of styles.slotRadiiPx) {
        expectClose(radiusPx, expectedRadius, 'empty placeholder corner radius');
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
      expectClose(buttonBox.width, settingsSizePx(viewport.size), 'settings button width');
      expectClose(buttonBox.height, settingsSizePx(viewport.size), 'settings button height');

      const gridBox = await boxOf(page.locator('deck-grid'));
      const gridRight = gridBox.x + gridBox.width;
      expect(buttonBox.x).toBeGreaterThanOrEqual(gridRight - BOX_TOLERANCE_PX);

      const metrics = await viewportMetricsOf(page);
      const centreX = buttonBox.x + buttonBox.width / 2;
      const centreY = buttonBox.y + buttonBox.height / 2;
      expect(centreX).toBeGreaterThan(metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO);
      expect(centreY).toBeGreaterThan(metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO);
      expectClose(
        buttonBox.y + buttonBox.height,
        metrics.innerHeight - blockMarginPx(viewport.size),
        'settings button bottom edge at the viewport bottom margin',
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

    test('AC 4: the edit-mode indicator sits inside the free column left of the gear and clears every slot', async ({
      page,
    }) => {
      await openDeck(page);
      const gridBox = await boxOf(page.locator('deck-grid'));
      const gridRight = gridBox.x + gridBox.width;
      const metrics = await viewportMetricsOf(page);

      await enterEditMode(page);
      const indicatorBox = await boxOf(page.locator('edit-mode-indicator'));
      const buttonBox = await boxOf(page.getByRole('button', { name: 'Settings' }));

      expect(indicatorBox.width).toBeGreaterThan(0);
      expect(indicatorBox.height).toBeGreaterThan(0);
      expect(
        indicatorBox.x,
        'the indicator starts inside the free right column',
      ).toBeGreaterThanOrEqual(gridRight - BOX_TOLERANCE_PX);
      expect(
        indicatorBox.x + indicatorBox.width,
        'the indicator ends left of the gear',
      ).toBeLessThanOrEqual(buttonBox.x + BOX_TOLERANCE_PX);
      expect(
        indicatorBox.y + indicatorBox.height,
        'the indicator stays inside the viewport',
      ).toBeLessThanOrEqual(metrics.innerHeight + BOX_TOLERANCE_PX);

      const slotBoxes = await boxListOf(page.locator('deck-slot'));
      expect(slotBoxes).toHaveLength(SLOT_COUNT);
      for (const slotBox of slotBoxes) {
        expect(intersects(indicatorBox, slotBox), 'the indicator clears every slot').toBe(false);
      }
      await leaveEditMode(page);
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
      expect(structure.imagery).toEqual([
        { tag: 'svg', inSettingsButton: false },
        { tag: 'svg', inSettingsButton: true },
      ]);
      expect(structure.customTags).toEqual(DECK_CUSTOM_TAGS);
    });
  });
}

test('AC 6: the same proportions hold at both viewports without scrollbars', async ({ page }) => {
  await openDeck(page);

  await page.setViewportSize(TABLET_VIEWPORT);
  const tabletSample = await measureLayout(page);
  expect(
    { width: tabletSample.innerWidth, height: tabletSample.innerHeight },
    'the tablet sample is taken at the tablet viewport',
  ).toEqual(TABLET_VIEWPORT);
  await page.setViewportSize(PHONE_VIEWPORT);
  const phoneSample = await measureLayout(page);
  expect(
    { width: phoneSample.innerWidth, height: phoneSample.innerHeight },
    'the phone sample is taken at the phone viewport',
  ).toEqual(PHONE_VIEWPORT);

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
