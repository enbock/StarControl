import { expect, test as base } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { contrastOnTile, type Surface } from './support/contrast.js';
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
  openDeckViewHarness,
  readOfflineBanner,
  recordActionRequests,
  slotAt,
  slotsWith,
  wordMinimumContrast,
  type OfflineBannerReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { offlineStateSnapshot, onlineStateSnapshot } from './support/stateSnapshots.js';

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

interface PseudoRingReport {
  readonly content: string;
  readonly boxShadow: string;
  readonly pointerEvents: string;
}

interface RingReport {
  readonly colour: string;
  readonly spreadPx: number;
  readonly inset: boolean;
}

interface WordTextReport {
  readonly text: string;
  readonly whiteSpace: string;
  readonly lineCount: number;
}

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
const OFFLINE_CAPTION_COLOUR = 'rgb(223, 231, 239)';
const RING_COLOUR = 'rgb(44, 57, 71)';
const EDIT_RING_COLOUR = 'rgb(250, 200, 72)';
const EDIT_RING_STYLE = 'dashed';
const BOLD_WEIGHT = 700;
const TEXT_MIN_CONTRAST = 4.5;
const OFFLINE_OPACITY = 0.55;
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;
const ROOT_FONT_SIZE_PX = 16;
const LABEL_SIZE_MIN_PX = 0.62 * ROOT_FONT_SIZE_PX;
const LABEL_SIZE_VMIN = 1.5;
const LABEL_SIZE_MAX_PX = 1.15 * ROOT_FONT_SIZE_PX;
const BAND_PADDING_MIN_PX = 0.25 * ROOT_FONT_SIZE_PX;
const BAND_PADDING_VMIN = 0.7;
const BAND_PADDING_MAX_PX = 0.6 * ROOT_FONT_SIZE_PX;
const RING_WIDTH_MIN_PX = 2;
const RING_WIDTH_VMIN = 0.55;
const TILE_RADIUS_MIN_PX = 8;
const TILE_RADIUS_VMIN = 2.6;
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
      const ringWidthPx = ringWidthPxOf(viewport.size);
      for (const [slotIndex, captionText] of [
        [FIRST_SLOT_INDEX, 'STUB'],
        [SECOND_SLOT_INDEX, H2_FUEL_CAPTION],
      ] as const) {
        const slot = slotAt(page, slotIndex);
        const label = `slot ${slotIndex}`;
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);

        const report = await readOfflineBanner(slot);
        expectBannerSpansSlot(report, label);
        expect(report.wordBackground, `${label}: band background`).toBe(BAND_BACKGROUND);
        expect(report.wordColor, `${label}: band word colour`).toBe(BAND_WORD_COLOUR);
        expect(report.captionColor, `${label}: caption colour`).toBe(OFFLINE_CAPTION_COLOUR);
        expect(report.wordFontWeight, `${label}: band word weight`).toBe(BOLD_WEIGHT);
        expect(
          Math.abs(report.wordFontSizePx - labelSizePx(viewport.size)),
          `${label}: band word ${report.wordFontSizePx}px against the label token ${labelSizePx(viewport.size)}px`,
        ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
        expectBandHeight(report, viewport.size, label);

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

        const pseudo = await readPseudoRing(slot);
        const ring = parseRing(pseudo.boxShadow);
        expect(pseudo.content, `${label}: banner ring content`).not.toBe('none');
        expect(ring.inset, `${label}: banner ring is inset`).toBe(true);
        expect(ring.colour, `${label}: banner ring colour`).toBe(RING_COLOUR);
        expect(
          Math.abs(ring.spreadPx - ringWidthPx),
          `${label}: banner ring width ${ring.spreadPx}px against ${ringWidthPx}px`,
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
        Math.abs(placeholderRing.spreadPx - ringWidthPx),
        `placeholder ring width ${placeholderRing.spreadPx}px against ${ringWidthPx}px`,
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

      const wordRatio = contrastOnTile(report.wordColor, report.bandSurface);
      expect(
        wordRatio,
        `band word ${report.wordColor} on ${report.wordBackground} contrast ${wordRatio.toFixed(2)}:1 at ${report.wordFontSizePx}px`,
      ).toBeGreaterThanOrEqual(threshold);

      const captionRatio = contrastOnTile(report.captionColor, report.surface);
      expect(
        captionRatio,
        `offline caption ${report.captionColor} contrast ${captionRatio.toFixed(2)}:1 on the tile`,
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
      expectBannerSpansSlot(report, 'edit mode');
      expectBandHeight(report, viewport.size, 'edit mode');

      const wordSurface: Surface = {
        tileBackground: report.wordBackground,
        tileOpacity: report.bannerOpacity,
        pageBackground: report.surface.tileBackground,
      };
      const captionSurface: Surface = {
        tileBackground: report.surface.tileBackground,
        tileOpacity: report.bannerOpacity,
        pageBackground: report.surface.tileBackground,
      };
      const wordRatio = contrastOnTile(report.wordColor, wordSurface);
      expect(
        wordRatio,
        `edit mode band word ${report.wordColor} at banner opacity ${report.bannerOpacity} contrast ${wordRatio.toFixed(2)}:1 over ${report.surface.tileBackground}`,
      ).toBeGreaterThanOrEqual(wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight));
      const captionRatio = contrastOnTile(report.captionColor, captionSurface);
      expect(
        captionRatio,
        `edit mode caption ${report.captionColor} at banner opacity ${report.bannerOpacity} contrast ${captionRatio.toFixed(2)}:1 on the tile`,
      ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);

      const paint = await readSlotPaint(slot);
      expect(paint.afterContent, 'edit ring content').not.toBe('none');
      expect(paint.afterBorderStyle, 'edit ring style').toBe(EDIT_RING_STYLE);
      expect(paint.afterBorderColor, 'edit ring colour').toBe(EDIT_RING_COLOUR);

      const pseudo = await readPseudoRing(slot);
      const bannerRing = parseRing(pseudo.boxShadow);
      expect(pseudo.content, 'banner ring content in edit mode').not.toBe('none');
      expect(bannerRing.inset, 'banner ring is inset').toBe(true);
      expect(bannerRing.colour, 'banner ring colour in edit mode').toBe(RING_COLOUR);
      expect(
        Math.abs(bannerRing.spreadPx - ringWidthPxOf(viewport.size)),
        `banner ring width ${bannerRing.spreadPx}px against ${ringWidthPxOf(viewport.size)}px`,
      ).toBeLessThanOrEqual(RING_WIDTH_TOLERANCE_PX);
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
      expectBannerSpansSlot(offlineReport, 'offline flip');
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
        expectBannerSpansSlot(report, label);
        expect(report.wordBackground, `${label}: band background`).toBe(BAND_BACKGROUND);
        const wordRatio = contrastOnTile(report.wordColor, report.bandSurface);
        expect(
          wordRatio,
          `${label}: OFFLINE word contrast ${wordRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(
          wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight),
        );
        const captionRatio = contrastOnTile(report.captionColor, report.surface);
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
      expect(placeholderIndex, 'the shared layout keeps one empty slot').toBeGreaterThanOrEqual(0);
      const placeholder = slotAt(page, placeholderIndex);
      await expect(placeholder).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
      await expect(placeholder.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      expect(await placeholder.evaluate((element) => element.childElementCount)).toBe(0);
    });
  });
}

function vminOf(viewportSize: ViewportSize): number {
  return Math.min(viewportSize.width, viewportSize.height) / 100;
}

function clampPx(minimumPx: number, preferredPx: number, maximumPx: number): number {
  return Math.min(Math.max(preferredPx, minimumPx), maximumPx);
}

function labelSizePx(viewportSize: ViewportSize): number {
  return clampPx(
    LABEL_SIZE_MIN_PX,
    LABEL_SIZE_VMIN * vminOf(viewportSize),
    LABEL_SIZE_MAX_PX,
  );
}

function bandPaddingPx(viewportSize: ViewportSize): number {
  return clampPx(
    BAND_PADDING_MIN_PX,
    BAND_PADDING_VMIN * vminOf(viewportSize),
    BAND_PADDING_MAX_PX,
  );
}

function ringWidthPxOf(viewportSize: ViewportSize): number {
  return Math.max(RING_WIDTH_MIN_PX, RING_WIDTH_VMIN * vminOf(viewportSize));
}

function tileRadiusPx(viewportSize: ViewportSize): number {
  return Math.max(TILE_RADIUS_MIN_PX, TILE_RADIUS_VMIN * vminOf(viewportSize));
}

function expectBannerSpansSlot(report: OfflineBannerReport, label: string): void {
  expect(
    Math.abs(report.band.x - report.slot.x),
    `${label}: band left ${report.band.x} against slot left ${report.slot.x}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.band.x + report.band.width - (report.slot.x + report.slot.width)),
    `${label}: band right edge against slot right edge`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.band.width - report.slot.width),
    `${label}: band width ${report.band.width} against slot width ${report.slot.width}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.band.y + report.band.height - (report.slot.y + report.slot.height)),
    `${label}: band bottom ${report.band.y + report.band.height} against slot bottom ${report.slot.y + report.slot.height}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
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

function parseRing(boxShadow: string): RingReport {
  const colour = /rgba?\([^)]*\)/.exec(boxShadow)?.[0];
  const spread = boxShadow.match(/-?\d+(?:\.\d+)?px/g)?.[3];
  if (colour === undefined || spread === undefined) {
    throw new Error(`Unexpected computed box-shadow: "${boxShadow}".`);
  }
  return {
    colour,
    spreadPx: Number.parseFloat(spread),
    inset: boxShadow.includes('inset'),
  };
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

function readPseudoRing(slot: Locator): Promise<PseudoRingReport> {
  return slot.evaluate((slotElement, bannerTag) => {
    const banner = slotElement.querySelector(bannerTag);
    if (banner === null) {
      throw new Error('The slot has no offline banner.');
    }
    const after = getComputedStyle(banner, '::after');
    return { content: after.content, boxShadow: after.boxShadow, pointerEvents: after.pointerEvents };
  }, OFFLINE_BANNER_TAG);
}

function readWordText(slot: Locator): Promise<WordTextReport> {
  return slot.evaluate(
    (slotElement, tagNames) => {
      const word = slotElement.querySelector(tagNames.banner)?.querySelector(tagNames.value);
      if (!(word instanceof HTMLElement)) {
        throw new Error(`The offline banner has no ${tagNames.value} element.`);
      }
      const range = document.createRange();
      range.selectNodeContents(word);
      return {
        text: word.textContent ?? '',
        whiteSpace: getComputedStyle(word).whiteSpace,
        lineCount: range.getClientRects().length,
      };
    },
    { banner: OFFLINE_BANNER_TAG, value: BUTTON_FACE_VALUE_TAG },
  );
}
