import { expect, test as base } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { contrastOnGlassBandWord, contrastOnGlassOfflineCaption } from './support/contrast.js';
import { SHARED_LAYOUT, layoutSlotIndex } from './support/deckServers.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_SHARED_DECK_URL,
  VIEWPORTS,
  expectSnapshotShape,
  isInside,
  openDeckAt,
  watchStateSocket,
} from './support/deckPage.js';
import {
  bandPaddingPx,
  labelSizePx,
  offlineBandLineHeightPx,
  ringWidthPx,
  tileRadiusPx,
  type ViewportSize,
} from './support/deckLook.js';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  H2_FUEL_CAPTION,
  H2_FUEL_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  QT_FUEL_CAPTION,
  QT_FUEL_TYPE,
  QDRIVE_CAPTION,
  SECOND_SLOT_INDEX,
  enterEditMode,
  expectOfflineBandSpansSlot,
  openDeckViewHarness,
  parseRing,
  readBannerRing,
  readOfflineBanner,
  readWordText,
  recordActionRequests,
  slotAt,
  slotsWith,
  wordMinimumContrast,
  type OfflineBannerReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { offlineStateSnapshot, onlineStateSnapshot } from './support/stateSnapshots.js';

interface SlotPaintReport {
  readonly boxShadow: string;
  readonly afterContent: string;
  readonly afterBorderStyle: string;
  readonly afterBorderColor: string;
}

const STUB_PROBE_TYPE = 'stub-probe';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const THIRD_SLOT_INDEX = 2;
const OFFLINE_WORD = 'OFFLINE';
const BAND_BACKGROUND = 'rgb(7, 11, 16)';
const BAND_WORD_COLOUR = 'rgb(213, 224, 234)';
const BAND_LINE_COLOUR = 'rgb(122, 208, 255)';
const OFFLINE_CAPTION_COLOUR = 'rgb(223, 231, 239)';
const RING_COLOUR = 'rgb(44, 57, 71)';
const EDIT_RING_COLOUR = 'rgb(250, 200, 72)';
const EDIT_RING_STYLE = 'dashed';
const BOLD_WEIGHT = 700;
const TEXT_MIN_CONTRAST = 4.5;
const GRAPHIC_MIN_CONTRAST = 3;
const OFFLINE_OPACITY = 0.55;
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;
const RING_WIDTH_TOLERANCE_PX = 0.02;
const SIZE_TOLERANCE_PX = 0.05;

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

test.use({ launchOptions: { args: BROWSER_ARGS } });

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('the offline tile puts the caption at the top and the OFFLINE word in a dark bottom band under the ring overlay', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      slots[SECOND_SLOT_INDEX] = H2_FUEL_TYPE;
      await harness.send(offlineStateSnapshot({ revision: 1, slots }));

      const radiusPx = tileRadiusPx(viewport.size);
      const ringWidth = ringWidthPx(viewport.size);
      const lineHeightPx = offlineBandLineHeightPx(viewport.size);
      for (const [slotIndex, captionText] of [
        [FIRST_SLOT_INDEX, 'STUB'],
        [SECOND_SLOT_INDEX, H2_FUEL_CAPTION],
      ] as const) {
        const slot = slotAt(page, slotIndex);
        const label = `slot ${slotIndex}`;
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);

        const report = await readOfflineBanner(slot);
        expectOfflineBandSpansSlot(report, label);
        expect(report.wordBackground, `${label}: band background`).toBe(BAND_BACKGROUND);
        expect(report.wordColor, `${label}: band word colour`).toBe(BAND_WORD_COLOUR);
        expect(report.captionColor, `${label}: caption colour`).toBe(OFFLINE_CAPTION_COLOUR);
        expect(report.wordFontWeight, `${label}: band word weight`).toBe(BOLD_WEIGHT);
        expect(
          Math.abs(report.wordFontSizePx - labelSizePx(viewport.size)),
          `${label}: band word ${report.wordFontSizePx}px against the label token ${labelSizePx(viewport.size)}px`,
        ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
        expectBandHeight(report, viewport.size, label);
        expectBandLine(report, viewport.size, label);
        expect(
          report.word.y,
          `${label}: word top ${report.word.y} clear of the line bottom ${report.band.y + lineHeightPx}`,
        ).toBeGreaterThanOrEqual(report.band.y + lineHeightPx - BOX_TOLERANCE_PX);
        expect(report.bandLine.backgroundColor, `${label}: band line colour`).toBe(BAND_LINE_COLOUR);

        const wordText = await readWordText(slot);
        expect(wordText.text, `${label}: band word text`).toBe(OFFLINE_WORD);
        expect(wordText.whiteSpace, `${label}: band word white-space`).toBe('nowrap');
        expect(wordText.lineCount, `${label}: band word lines`).toBe(1);
        expect(
          isInside(report.word, report.band, BOX_TOLERANCE_PX),
          `${label}: the word text lies inside the band`,
        ).toBe(true);
        expectWordCentredInBand(report, label);
        expectWordClearOfCorners(report, radiusPx, label);

        await expect(slot.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(captionText);
        expect(
          isInside(report.caption, report.slot, BOX_TOLERANCE_PX),
          `${label}: the caption box lies inside the slot`,
        ).toBe(true);
        expect(
          report.caption.y + report.caption.height,
          `${label}: caption bottom ${report.caption.y + report.caption.height} above band top ${report.band.y}`,
        ).toBeLessThanOrEqual(report.band.y + BOX_TOLERANCE_PX);

        const pseudo = await readBannerRing(slot);
        const ring = parseRing(pseudo.boxShadow);
        expect(pseudo.content, `${label}: banner ring content`).not.toBe('none');
        expect(ring.inset, `${label}: banner ring is inset`).toBe(true);
        expect(ring.colour, `${label}: banner ring colour`).toBe(RING_COLOUR);
        expect(
          Math.abs(ring.spreadPx - ringWidth),
          `${label}: banner ring width ${ring.spreadPx}px against ${ringWidth}px`,
        ).toBeLessThanOrEqual(RING_WIDTH_TOLERANCE_PX);
        expect(pseudo.pointerEvents, `${label}: banner ring pointer events`).toBe('none');

        const paint = await readSlotPaint(slot);
        expect(paint.boxShadow, `${label}: the offline slot draws no slot ring`).toBe('none');
        await expect(slot.locator('button'), `${label}: no button`).toHaveCount(0);
        await expect(slot.locator(DECK_BUTTON_TAG), `${label}: no deck-button`).toHaveCount(0);
        await expect(slot.locator(BUTTON_FACE_TAG), `${label}: no face`).toHaveCount(0);
      }

      const placeholder = slotAt(page, THIRD_SLOT_INDEX);
      await expect(placeholder).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
      await expect(placeholder.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      expect(await placeholder.evaluate((element) => element.childElementCount)).toBe(0);
      const placeholderRing = parseRing(await readSlotBoxShadow(placeholder));
      expect(placeholderRing.inset, 'placeholder ring is inset').toBe(true);
      expect(placeholderRing.colour, 'placeholder ring colour').toBe(RING_COLOUR);
      expect(
        Math.abs(placeholderRing.spreadPx - ringWidth),
        `placeholder ring width ${placeholderRing.spreadPx}px against ${ringWidth}px`,
      ).toBeLessThanOrEqual(RING_WIDTH_TOLERANCE_PX);

      const actionRequests = recordActionRequests(page);
      await slotAt(page, FIRST_SLOT_INDEX).tap();
      await slotAt(page, FIRST_SLOT_INDEX).click();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionRequests.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
    });

    test('the band word clears its size-dependent threshold and the dimmed caption keeps 4.5:1', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(
        offlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toBeVisible();

      const report = await readOfflineBanner(slot);
      expect(report.surface.tileOpacity, 'offline slot opacity').toBeCloseTo(OFFLINE_OPACITY, 5);
      const threshold = wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight);
      expect(
        threshold,
        `the ${report.wordFontSizePx}px ${report.wordFontWeight} band word is below the large-text size`,
      ).toBe(TEXT_MIN_CONTRAST);

      const wordRatio = contrastOnGlassBandWord(report.wordColor, report.wordBackground, {
        tileOpacity: report.surface.tileOpacity,
        bannerOpacity: report.bannerOpacity,
      });
      expect(
        wordRatio,
        `band word ${report.wordColor} on ${report.wordBackground} contrast ${wordRatio.toFixed(2)}:1 at ${report.wordFontSizePx}px`,
      ).toBeGreaterThanOrEqual(threshold);

      const lineRatio = contrastOnGlassBandWord(report.bandLine.backgroundColor, report.wordBackground, {
        tileOpacity: report.surface.tileOpacity,
        bannerOpacity: report.bannerOpacity,
      });
      expect(
        lineRatio,
        `band line ${report.bandLine.backgroundColor} on ${report.wordBackground} contrast ${lineRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(GRAPHIC_MIN_CONTRAST);

      const captionRatio = contrastOnGlassOfflineCaption(report.captionColor, {
        tileOpacity: report.surface.tileOpacity,
        bannerOpacity: report.bannerOpacity,
      });
      expect(
        captionRatio,
        `offline caption ${report.captionColor} contrast ${captionRatio.toFixed(2)}:1 on the glass tile`,
      ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
    });

    test('edit mode raises the offline slot to full opacity and dims the banner, keeping both contrasts and the rings', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(
        offlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);

      await enterEditMode(page);

      const report = await readOfflineBanner(slot);
      expect(report.surface.tileOpacity, 'slot opacity in edit mode').toBe(1);
      expect(report.bannerOpacity, 'banner opacity in edit mode').toBeCloseTo(OFFLINE_OPACITY, 5);
      expectOfflineBandSpansSlot(report, 'edit mode');
      expectBandHeight(report, viewport.size, 'edit mode');

      const wordRatio = contrastOnGlassBandWord(report.wordColor, report.wordBackground, {
        tileOpacity: report.surface.tileOpacity,
        bannerOpacity: report.bannerOpacity,
      });
      expect(
        wordRatio,
        `edit mode band word ${report.wordColor} at banner opacity ${report.bannerOpacity} contrast ${wordRatio.toFixed(2)}:1 over the glass tile`,
      ).toBeGreaterThanOrEqual(wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight));
      const lineRatio = contrastOnGlassBandWord(report.bandLine.backgroundColor, report.wordBackground, {
        tileOpacity: report.surface.tileOpacity,
        bannerOpacity: report.bannerOpacity,
      });
      expect(
        lineRatio,
        `edit mode band line ${report.bandLine.backgroundColor} at banner opacity ${report.bannerOpacity} contrast ${lineRatio.toFixed(2)}:1 over the glass tile`,
      ).toBeGreaterThanOrEqual(GRAPHIC_MIN_CONTRAST);
      const captionRatio = contrastOnGlassOfflineCaption(report.captionColor, {
        tileOpacity: report.surface.tileOpacity,
        bannerOpacity: report.bannerOpacity,
      });
      expect(
        captionRatio,
        `edit mode caption ${report.captionColor} at banner opacity ${report.bannerOpacity} contrast ${captionRatio.toFixed(2)}:1 on the glass tile`,
      ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);

      const paint = await readSlotPaint(slot);
      expect(paint.afterContent, 'edit ring content').not.toBe('none');
      expect(paint.afterBorderStyle, 'edit ring style').toBe(EDIT_RING_STYLE);
      expect(paint.afterBorderColor, 'edit ring colour').toBe(EDIT_RING_COLOUR);

      const pseudo = await readBannerRing(slot);
      const bannerRing = parseRing(pseudo.boxShadow);
      expect(pseudo.content, 'banner ring content in edit mode').not.toBe('none');
      expect(bannerRing.inset, 'banner ring is inset').toBe(true);
      expect(bannerRing.colour, 'banner ring colour in edit mode').toBe(RING_COLOUR);
      expect(
        Math.abs(bannerRing.spreadPx - ringWidthPx(viewport.size)),
        `banner ring width ${bannerRing.spreadPx}px against ${ringWidthPx(viewport.size)}px`,
      ).toBeLessThanOrEqual(RING_WIDTH_TOLERANCE_PX);
      expect(
        { ring: pseudo.zIndex, band: pseudo.bandZIndex },
        'the banner ring overlay paints above the opaque band in tree order (both z-index auto)',
      ).toEqual({ ring: 'auto', band: 'auto' });
    });

    test('an offline flip swaps the face for the band and the next online snapshot brings the live value back', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(
        onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(1);
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
      await expect(slot.locator(BUTTON_FACE_TAG)).toHaveCount(0);
      await expect(slot.locator('button')).toHaveCount(0);
      const offlineReport = await readOfflineBanner(slot);
      expectOfflineBandSpansSlot(offlineReport, 'offline flip');
      expect(offlineReport.wordBackground, 'offline flip band background').toBe(BAND_BACKGROUND);
      expect(offlineReport.wordColor, 'offline flip band word colour').toBe(BAND_WORD_COLOUR);

      await harness.send(
        onlineStateSnapshot({ revision: 3, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
      );
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(1);
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.5');
    });

    test('the real offline deck shows QDRIVE, H2 FUEL and QT FUEL bands, placeholders stay bare and taps send nothing', async ({
      page,
    }) => {
      const actionRequests = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection).toBe('offline');

      const tiles = [
        { caption: QDRIVE_CAPTION, slotIndex: FIRST_SLOT_INDEX },
        { caption: H2_FUEL_CAPTION, slotIndex: layoutSlotIndex(H2_FUEL_TYPE) },
        { caption: QT_FUEL_CAPTION, slotIndex: layoutSlotIndex(QT_FUEL_TYPE) },
      ];
      for (const tile of tiles) {
        const label = `${tile.caption} tile`;
        const slot = slotAt(page, tile.slotIndex);
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        const banner = slot.locator(OFFLINE_BANNER_TAG);
        await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(tile.caption);
        await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(OFFLINE_WORD);
        await expect(banner, label).toHaveText(`${tile.caption} ${OFFLINE_WORD}`);
        await expect(slot.locator(DECK_BUTTON_TAG), label).toHaveCount(0);

        const report = await readOfflineBanner(slot);
        expectOfflineBandSpansSlot(report, label);
        expect(report.wordBackground, `${label}: band background`).toBe(BAND_BACKGROUND);
        const wordRatio = contrastOnGlassBandWord(report.wordColor, report.wordBackground, {
          tileOpacity: report.surface.tileOpacity,
          bannerOpacity: report.bannerOpacity,
        });
        expect(
          wordRatio,
          `${label}: OFFLINE word contrast ${wordRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(
          wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight),
        );
        const captionRatio = contrastOnGlassOfflineCaption(report.captionColor, {
          tileOpacity: report.surface.tileOpacity,
          bannerOpacity: report.bannerOpacity,
        });
        expect(
          captionRatio,
          `${label}: caption contrast ${captionRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
        await slot.tap();
      }
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionRequests.requests).toEqual([]);

      const assignedCount = SHARED_LAYOUT.filter((entry) => entry !== null).length;
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(assignedCount);
      const placeholderIndex = SHARED_LAYOUT.findIndex((entry) => entry === null);
      expect(placeholderIndex, 'the shared layout keeps seven empty slots').toBeGreaterThanOrEqual(0);
      const placeholder = slotAt(page, placeholderIndex);
      await expect(placeholder).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
      await expect(placeholder.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      expect(await placeholder.evaluate((element) => element.childElementCount)).toBe(0);
    });
  });
}

function expectBandHeight(
  report: OfflineBannerReport,
  viewportSize: ViewportSize,
  label: string,
): void {
  const labelPx = labelSizePx(viewportSize);
  const paddingPx = bandPaddingPx(viewportSize);
  const expectedHeight = labelPx + 2 * paddingPx;
  expect(
    report.band.height,
    `${label}: band height ${report.band.height}px holds the ${labelPx}px line plus twice the ${paddingPx}px band padding`,
  ).toBeGreaterThanOrEqual(expectedHeight - SIZE_TOLERANCE_PX);
  expect(
    report.band.height,
    `${label}: band height ${report.band.height}px stays at the ${labelPx}px line plus twice the ${paddingPx}px band padding`,
  ).toBeLessThanOrEqual(expectedHeight + SIZE_TOLERANCE_PX);
}

function expectBandLine(
  report: OfflineBannerReport,
  viewportSize: ViewportSize,
  label: string,
): void {
  const lineHeightPx = offlineBandLineHeightPx(viewportSize);
  expect(report.bandLine.content, `${label}: band line content`).not.toBe('none');
  expect(report.bandLine.position, `${label}: band line position`).toBe('absolute');
  expect(
    Math.abs(report.bandLine.topPx),
    `${label}: band line top ${report.bandLine.topPx}px at the band top edge`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.bandLine.heightPx - lineHeightPx),
    `${label}: band line height ${report.bandLine.heightPx}px against the ${lineHeightPx}px line token`,
  ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
  expect(
    Math.abs(report.bandLine.widthPx - report.band.width),
    `${label}: band line width ${report.bandLine.widthPx}px against the band width ${report.band.width}px`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

function expectWordCentredInBand(report: OfflineBannerReport, label: string): void {
  const bandCentre = report.band.x + report.band.width / 2;
  const wordCentre = report.word.x + report.word.width / 2;
  expect(
    Math.abs(wordCentre - bandCentre),
    `${label}: word centre ${wordCentre} against band centre ${bandCentre}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

function expectWordClearOfCorners(
  report: OfflineBannerReport,
  radiusPx: number,
  label: string,
): void {
  expect(
    report.word.x,
    `${label}: word left ${report.word.x} clear of the ${radiusPx}px corner radius from the band left ${report.band.x}`,
  ).toBeGreaterThanOrEqual(report.band.x + radiusPx - BOX_TOLERANCE_PX);
  expect(
    report.word.x + report.word.width,
    `${label}: word right ${report.word.x + report.word.width} clear of the ${radiusPx}px corner radius from the band right ${report.band.x + report.band.width}`,
  ).toBeLessThanOrEqual(report.band.x + report.band.width - radiusPx + BOX_TOLERANCE_PX);
}

function readSlotBoxShadow(slot: Locator): Promise<string> {
  return slot.evaluate((slotElement) => getComputedStyle(slotElement).boxShadow);
}

function readSlotPaint(slot: Locator): Promise<SlotPaintReport> {
  return slot.evaluate((slotElement) => {
    const after = getComputedStyle(slotElement, '::after');
    return {
      boxShadow: getComputedStyle(slotElement).boxShadow,
      afterContent: after.content,
      afterBorderStyle: after.borderTopStyle,
      afterBorderColor: after.borderTopColor,
    };
  });
}

test('wordMinimumContrast uses the large-text threshold only at 18.66 px and Bold weight 700', () => {
  expect(wordMinimumContrast(9.92, 700), '9.92 px Bold band word').toBe(4.5);
  expect(wordMinimumContrast(18.36, 700), '18.36 px Bold band word below the large-text size').toBe(4.5);
  expect(wordMinimumContrast(18.65, 700), '18.65 px Bold stays below the large-text size').toBe(4.5);
  expect(wordMinimumContrast(18.66, 700), '18.66 px Bold reaches the large-text threshold').toBe(3);
  expect(wordMinimumContrast(19, 700), '19 px Bold').toBe(3);
  expect(wordMinimumContrast(18.66, 400), '18.66 px regular weight is not large text').toBe(4.5);
  expect(wordMinimumContrast(18.66, 699), '18.66 px weight 699 is not Bold').toBe(4.5);
});
