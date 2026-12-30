import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  contrastOnTile,
  parseRgbColor,
  relativeLuminance,
  rgbStringOf,
  type Surface,
} from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  VIEWPORTS,
  boxOf,
  insetBox,
  isInside,
  openDeck,
} from './support/deckPage.js';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_INDICATOR_TAG,
  EMPTY_SLOT_STATE,
  GEAR_TOGGLE_TYPE,
  H2_FUEL_TYPE,
  PICKER_ERROR_TAG,
  PICKER_HEADING_TAG,
  PICKER_OPTIONS_TAG,
  QT_FUEL_TYPE,
  QUANTUM_TRAVEL_TYPE,
  enterEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  pickerOption,
  readOutline,
  readTypography,
  slotAt,
  type DeckViewHarnessSession,
  type TypographyReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
} from './support/stateSnapshots.js';

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

interface RingReport {
  readonly colour: string;
  readonly spreadPx: number;
  readonly inset: boolean;
}

interface TileSurfaceProbe {
  readonly slotToken: string;
  readonly pageToken: string;
  readonly tileBackground: string;
  readonly pageBackground: string;
  readonly pageBackgroundImage: string;
}

interface SlotOverlayReport {
  readonly colour: string;
  readonly borderStyle: string;
  readonly radiusPx: number;
}

interface PickerSurfaceReport {
  readonly dialogBackground: string;
  readonly dialogRadiusPx: number;
  readonly optionBackground: string;
}

interface AnswerRecord {
  readonly pathname: string;
  readonly status: number;
  readonly contentType: string;
}

interface ContrastEntry {
  readonly name: string;
  readonly token: string;
  readonly hex: string;
  readonly minimum: number;
  readonly expected: number;
}

const FONT_FAMILY = 'Saira Condensed';
const LIGHT_WEIGHT = '300';
const BOLD_WEIGHT = '700';
const ROOT_FONT_SIZE_PX = 16;
const CAPTION_LINE_HEIGHT_RATIO = 1.1;
const VALUE_LINE_HEIGHT_RATIO = 1.1;
const PICKER_LINE_HEIGHT_RATIO = 1.2;
const CAPTION_LETTER_SPACING_EM = 0.08;
const VALUE_TO_CAPTION_MIN_RATIO = 1.5;
const SLOT_BG_TOKEN = '#0e141b';
const DECK_BG_TOKEN = '#1a232d';
const TILE_BACKGROUND = 'rgb(14, 20, 27)';
const PAGE_BACKGROUND = 'rgb(26, 35, 45)';
const CONTOUR_PATH = '/assets/contour.svg';
const CONTOUR_FILE = 'contour.svg';
const CONTOUR_CONTENT_TYPE = 'image/svg+xml';
const OK_STATUS = 200;
const SERVER_ERROR_STATUS = 500;
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const EXPECTED_SERVER_ERROR_CONSOLE_ERROR =
  'console error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)';
const SIZE_TOLERANCE_PX = 0.05;
const RING_WIDTH_TOLERANCE_PX = 0.02;
const RADIUS_TOLERANCE_PX = 0.05;
const LETTER_SPACING_TOLERANCE_PX = 0.02;
const LINE_HEIGHT_RATIO_PRECISION = 2;
const CONTRAST_EXPECTATION_TOLERANCE = 0.05;
const OUTLINE_STYLE = 'solid';
const OUTLINE_WIDTH_PX = 2;
const OUTLINE_COLOUR = 'rgb(77, 184, 255)';
const MIN_BAND_TO_RING_GAP_PX = 2;
const MIN_BAND_INNER_INSET_PX = 4;
const OUTLINE_TRUNCATION_ALLOWANCE_PX = 1;
const PLACEHOLDER_RING_COLOUR = 'rgb(44, 57, 71)';
const GEAR_DEPLOYED_RING_COLOUR = 'rgb(0, 230, 176)';
const FUEL_LOW_RING_COLOUR = 'rgb(232, 140, 40)';
const FUEL_CRITICAL_RING_COLOUR = 'rgb(255, 90, 82)';
const CAUTION_COLOUR = 'rgb(250, 200, 72)';
const EDIT_RING_BORDER_STYLE = 'dashed';
const EMPTY_OPACITY = 0.4;
const LOW_HYDROGEN_FUEL = 0.22;
const CRITICAL_QUANTUM_FUEL = 0.08;
const INITIAL_REVISION = 1;
const GEAR_SLOT_INDEX = 0;
const DECOUPLE_SLOT_INDEX = 1;
const H2_SLOT_INDEX = 2;
const QT_SLOT_INDEX = 3;
const PLACEHOLDER_SLOT_INDEX = 4;
const COUPLED_WORD = 'COUPLED';
const GEAR_DEPLOYED_STATE = 'deployed';
const FUEL_LOW_STATE = 'low';
const FUEL_CRITICAL_STATE = 'critical';
const GEAR_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const FUEL_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`;

const CONTRAST_TOKENS: readonly ContrastEntry[] = [
  { name: 'value', token: '--button-value-color', hex: '#e8eef5', minimum: 4.5, expected: 15.85 },
  { name: 'caption', token: '--button-caption-color', hex: '#9fb0c2', minimum: 4.5, expected: 8.34 },
  { name: 'muted', token: '--button-muted-color', hex: '#7d8b99', minimum: 4.5, expected: 5.31 },
  { name: 'cyan', token: '--button-accent', hex: '#4db8ff', minimum: 3, expected: 8.48 },
  { name: 'green', token: '--state-nominal-color', hex: '#00e6b0', minimum: 3, expected: 11.41 },
  { name: 'amber', token: '--state-caution-color', hex: '#fac848', minimum: 3, expected: 11.83 },
  { name: 'orange', token: '--state-caution-deep-color', hex: '#e88c28', minimum: 3, expected: 7.24 },
  { name: 'red', token: '--state-critical-color', hex: '#ff5a52', minimum: 3, expected: 6.03 },
];

const test = base.extend<{ pageErrors: string[]; expectedPageErrors: string[] }>({
  expectedPageErrors: [[], { option: true }],
  pageErrors: [
    async ({ page, expectedPageErrors }, use) => {
      const pageErrors = recordPageErrors(page);
      await use(pageErrors);
      expect(pageErrors).toEqual(expectedPageErrors);
    },
    { auto: true },
  ],
});

test.use({ launchOptions: { args: BROWSER_ARGS } });

function vminOf(viewportSize: ViewportSize): number {
  return Math.min(viewportSize.width, viewportSize.height) / 100;
}

function clampPx(minimumPx: number, preferredPx: number, maximumPx: number): number {
  return Math.min(Math.max(preferredPx, minimumPx), maximumPx);
}

function captionSizePx(viewportSize: ViewportSize): number {
  return clampPx(0.55 * ROOT_FONT_SIZE_PX, 1.2 * vminOf(viewportSize), 1 * ROOT_FONT_SIZE_PX);
}

function valueSizePx(viewportSize: ViewportSize): number {
  return clampPx(1 * ROOT_FONT_SIZE_PX, 3.6 * vminOf(viewportSize), 3.2 * ROOT_FONT_SIZE_PX);
}

function facePaddingPx(viewportSize: ViewportSize): number {
  return clampPx(0.35 * ROOT_FONT_SIZE_PX, 1.4 * vminOf(viewportSize), 0.9 * ROOT_FONT_SIZE_PX);
}

function tileRadiusPx(viewportSize: ViewportSize): number {
  return Math.max(8, 2.6 * vminOf(viewportSize));
}

function ringWidthPx(viewportSize: ViewportSize): number {
  return Math.max(2, 0.55 * vminOf(viewportSize));
}

function requestedOffsetMagnitudePx(ringWidth: number): number {
  return (
    ringWidth + OUTLINE_WIDTH_PX + MIN_BAND_TO_RING_GAP_PX + OUTLINE_TRUNCATION_ALLOWANCE_PX
  );
}

function expectPxClose(actual: number, expected: number, message: string, tolerance: number): void {
  expect(
    Math.abs(actual - expected),
    `${message}: ${actual}px against ${expected}px`,
  ).toBeLessThanOrEqual(tolerance);
}

function expectSairaBold(report: TypographyReport, label: string): void {
  expect(report.fontFamily.startsWith(`"${FONT_FAMILY}"`), `${label}: Saira Condensed family`).toBe(
    true,
  );
  expect(report.fontWeight, `${label}: Bold weight`).toBe(BOLD_WEIGHT);
}

function expectPickerLeading(report: TypographyReport, label: string): void {
  expect(report.lineHeightPx / report.fontSizePx, `${label}: picker leading`).toBeCloseTo(
    PICKER_LINE_HEIGHT_RATIO,
    LINE_HEIGHT_RATIO_PRECISION,
  );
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

function tileSnapshot(revision: number): OnlineStateSnapshot {
  const slots = emptySlots();
  slots[GEAR_SLOT_INDEX] = GEAR_TOGGLE_TYPE;
  slots[DECOUPLE_SLOT_INDEX] = DECOUPLE_TOGGLE_TYPE;
  slots[H2_SLOT_INDEX] = H2_FUEL_TYPE;
  slots[QT_SLOT_INDEX] = QT_FUEL_TYPE;
  return onlineStateSnapshot({
    revision,
    slots,
    hydrogenFuel: LOW_HYDROGEN_FUEL,
    quantumFuel: CRITICAL_QUANTUM_FUEL,
  });
}

async function openTiles(page: Page): Promise<DeckViewHarnessSession> {
  const harness = await openDeckViewHarness(page);
  await harness.send(tileSnapshot(INITIAL_REVISION));
  await expect(slotAt(page, GEAR_SLOT_INDEX)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    BUTTON_SLOT_STATE,
  );
  await expect(slotAt(page, PLACEHOLDER_SLOT_INDEX)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    EMPTY_SLOT_STATE,
  );
  await expect(slotAt(page, GEAR_SLOT_INDEX).locator(GEAR_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    GEAR_DEPLOYED_STATE,
  );
  await expect(slotAt(page, DECOUPLE_SLOT_INDEX).locator(BUTTON_FACE_VALUE_TAG)).toHaveText(
    COUPLED_WORD,
  );
  await expect(slotAt(page, H2_SLOT_INDEX).locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_LOW_STATE,
  );
  await expect(slotAt(page, QT_SLOT_INDEX).locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_CRITICAL_STATE,
  );
  return harness;
}

function readTileSurfaces(page: Page): Promise<TileSurfaceProbe> {
  return page.evaluate(
    (selectors) => {
      const rootStyle = getComputedStyle(document.documentElement);
      const deckPage = document.querySelector(selectors.pageTag);
      const slot = document.querySelector(selectors.slotTag);
      if (deckPage === null || slot === null) {
        throw new Error('The deck page or its first slot is missing.');
      }
      return {
        slotToken: rootStyle.getPropertyValue(selectors.slotToken).trim(),
        pageToken: rootStyle.getPropertyValue(selectors.pageToken).trim(),
        tileBackground: getComputedStyle(slot).backgroundColor,
        pageBackground: getComputedStyle(deckPage).backgroundColor,
        pageBackgroundImage: getComputedStyle(deckPage).backgroundImage,
      };
    },
    {
      pageTag: DECK_PAGE_TAG,
      slotTag: DECK_SLOT_TAG,
      slotToken: '--slot-bg',
      pageToken: '--deck-bg',
    },
  );
}

function readOpacity(locator: Locator): Promise<number> {
  return locator.evaluate((element) => Number(getComputedStyle(element).opacity));
}

function readPaddingTopPx(locator: Locator): Promise<number> {
  return locator.evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingTop));
}

function readOutlineColour(locator: Locator): Promise<string> {
  return locator.evaluate((element) => getComputedStyle(element).outlineColor);
}

function readSlotOverlay(slot: Locator): Promise<SlotOverlayReport> {
  return slot.evaluate((element) => {
    const overlay = getComputedStyle(element, '::after');
    return {
      colour: overlay.borderTopColor,
      borderStyle: overlay.borderTopStyle,
      radiusPx: Number.parseFloat(overlay.borderTopLeftRadius),
    };
  });
}

function readPickerSurfaces(page: Page): Promise<PickerSurfaceReport> {
  return page.evaluate(
    (selectors) => {
      const dialog = document.querySelector(selectors.dialogSelector);
      const option = document.querySelector(selectors.optionSelector);
      if (dialog === null || option === null) {
        throw new Error('The picker dialog or its first option is missing.');
      }
      const dialogStyle = getComputedStyle(dialog);
      return {
        dialogBackground: dialogStyle.backgroundColor,
        dialogRadiusPx: Number.parseFloat(dialogStyle.borderTopLeftRadius),
        optionBackground: getComputedStyle(option).backgroundColor,
      };
    },
    {
      dialogSelector: `${DECK_PICKER_TAG} dialog`,
      optionSelector: `${PICKER_OPTIONS_TAG} button`,
    },
  );
}

test('the real deck page serves the contour background from the site assets', async ({ page }) => {
  const answers: AnswerRecord[] = [];
  page.on('response', (response) => {
    answers.push({
      pathname: new URL(response.url()).pathname,
      status: response.status(),
      contentType: response.headers()['content-type'] ?? '',
    });
  });

  await openDeck(page);

  await expect
    .poll(() => answers, { message: 'the deck page answers the contour request with an SVG' })
    .toContainEqual({
      pathname: CONTOUR_PATH,
      status: OK_STATUS,
      contentType: CONTOUR_CONTENT_TYPE,
    });
});

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('the tile is darker than the contour page and the harness serves the contour asset', async ({
      page,
    }) => {
      const harness = await openTiles(page);
      const surfaces = await readTileSurfaces(page);

      expect(surfaces.slotToken, '--slot-bg token').toBe(SLOT_BG_TOKEN);
      expect(surfaces.pageToken, '--deck-bg token').toBe(DECK_BG_TOKEN);
      expect(surfaces.tileBackground, 'tile background').toBe(TILE_BACKGROUND);
      expect(surfaces.pageBackground, 'page background').toBe(PAGE_BACKGROUND);
      expect(
        relativeLuminance(parseRgbColor(surfaces.tileBackground)),
        'tile relative luminance is below the page luminance',
      ).toBeLessThan(relativeLuminance(parseRgbColor(surfaces.pageBackground)));
      expect(surfaces.pageBackgroundImage, 'page background image').toContain(CONTOUR_PATH);
      await expect
        .poll(() => harness.servedAssets, { message: 'the harness serves the contour asset' })
        .toContain(CONTOUR_FILE);
    });

    test('captions, values, the edit-mode indicator and the picker chrome use the Saira type scale', async ({
      page,
    }) => {
      await openTiles(page);
      const caption = await readTypography(
        slotAt(page, GEAR_SLOT_INDEX).locator(BUTTON_FACE_CAPTION_TAG),
      );
      const value = await readTypography(
        slotAt(page, DECOUPLE_SLOT_INDEX).locator(BUTTON_FACE_VALUE_TAG),
      );
      const facePadding = await readPaddingTopPx(
        slotAt(page, GEAR_SLOT_INDEX).locator(GEAR_ROOT_SELECTOR),
      );
      const captionSize = captionSizePx(viewport.size);
      const valueSize = valueSizePx(viewport.size);

      expectSairaBold(caption, 'caption');
      expectPxClose(caption.fontSizePx, captionSize, 'caption font size', SIZE_TOLERANCE_PX);
      expect(caption.letterSpacingPx, 'caption letter spacing is positive').toBeGreaterThan(0);
      expectPxClose(
        caption.letterSpacingPx,
        CAPTION_LETTER_SPACING_EM * captionSize,
        'caption letter spacing',
        LETTER_SPACING_TOLERANCE_PX,
      );
      expect(caption.lineHeightPx / caption.fontSizePx, 'caption leading').toBeCloseTo(
        CAPTION_LINE_HEIGHT_RATIO,
        LINE_HEIGHT_RATIO_PRECISION,
      );
      expect(caption.scrollHeight, 'caption scroll height fits its box').toBeLessThanOrEqual(
        caption.clientHeight,
      );

      expect(value.fontFamily.startsWith(`"${FONT_FAMILY}"`), 'value family').toBe(true);
      expect(value.fontWeight, 'value weight').toBe(LIGHT_WEIGHT);
      expectPxClose(value.fontSizePx, valueSize, 'value font size', SIZE_TOLERANCE_PX);
      expect(value.fontSizePx, 'value is at least 1.5x the caption size').toBeGreaterThanOrEqual(
        VALUE_TO_CAPTION_MIN_RATIO * caption.fontSizePx,
      );
      expect(value.lineHeightPx / value.fontSizePx, 'value leading').toBeCloseTo(
        VALUE_LINE_HEIGHT_RATIO,
        LINE_HEIGHT_RATIO_PRECISION,
      );
      expect(value.scrollHeight, 'value scroll height fits its box').toBeLessThanOrEqual(
        value.clientHeight,
      );

      expectPxClose(facePadding, facePaddingPx(viewport.size), 'face padding', SIZE_TOLERANCE_PX);

      await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
      await slotAt(page, GEAR_SLOT_INDEX).locator(GEAR_ROOT_SELECTOR).click();
      const warning = slotAt(page, GEAR_SLOT_INDEX).locator(ACTION_WARNING_TAG);
      await expect(warning).toBeVisible();
      expectSairaBold(await readTypography(warning), 'refusal badge');

      await enterEditMode(page);
      expectSairaBold(
        await readTypography(page.locator(EDIT_MODE_INDICATOR_TAG)),
        'edit-mode indicator',
      );

      await openPickerForSlot(page, GEAR_SLOT_INDEX);
      const heading = await readTypography(
        page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`),
      );
      const option = await readTypography(pickerOption(page, QUANTUM_TRAVEL_TYPE));
      expectSairaBold(heading, 'picker heading');
      expectSairaBold(option, 'picker option');
      expectPickerLeading(heading, 'picker heading');
      expectPickerLeading(option, 'picker option');
    });

    test.describe('with the expected server error console line', () => {
      test.use({ expectedPageErrors: [EXPECTED_SERVER_ERROR_CONSOLE_ERROR] });

      test('the picker error text is Saira Bold with the picker leading', async ({ page }) => {
        await mockLayoutEndpoint(page, () => ({ status: SERVER_ERROR_STATUS, body: '' }));
        await openTiles(page);
        await enterEditMode(page);
        await openPickerForSlot(page, GEAR_SLOT_INDEX);

        await pickerOption(page, QUANTUM_TRAVEL_TYPE).click();

        const error = page.locator(`${DECK_PICKER_TAG} ${PICKER_ERROR_TAG}`);
        await expect(error).toBeVisible();
        const report = await readTypography(error);
        expectSairaBold(report, 'picker error');
        expectPickerLeading(report, 'picker error');
      });
    });

    test('state rings carry the tile ring width and the state colours', async ({ page }) => {
      await openTiles(page);
      const ringWidth = ringWidthPx(viewport.size);

      const gearRing = parseRing(
        (await readTypography(slotAt(page, GEAR_SLOT_INDEX).locator(GEAR_ROOT_SELECTOR)))
          .boxShadow,
      );
      expect(gearRing.inset, 'gear ring is inset').toBe(true);
      expectPxClose(gearRing.spreadPx, ringWidth, 'gear ring width', RING_WIDTH_TOLERANCE_PX);
      expect(gearRing.colour, 'gear deployed ring colour').toBe(GEAR_DEPLOYED_RING_COLOUR);

      const placeholderRing = parseRing(
        (await readTypography(slotAt(page, PLACEHOLDER_SLOT_INDEX))).boxShadow,
      );
      expect(placeholderRing.inset, 'placeholder ring is inset').toBe(true);
      expectPxClose(
        placeholderRing.spreadPx,
        ringWidth,
        'placeholder ring width',
        RING_WIDTH_TOLERANCE_PX,
      );
      expect(placeholderRing.colour, 'placeholder ring colour').toBe(PLACEHOLDER_RING_COLOUR);

      const lowRing = parseRing(
        (await readTypography(slotAt(page, H2_SLOT_INDEX).locator(FUEL_ROOT_SELECTOR))).boxShadow,
      );
      expectPxClose(lowRing.spreadPx, ringWidth, 'low fuel ring width', RING_WIDTH_TOLERANCE_PX);
      expect(lowRing.colour, 'low fuel ring colour').toBe(FUEL_LOW_RING_COLOUR);

      const criticalRing = parseRing(
        (await readTypography(slotAt(page, QT_SLOT_INDEX).locator(FUEL_ROOT_SELECTOR))).boxShadow,
      );
      expectPxClose(
        criticalRing.spreadPx,
        ringWidth,
        'critical fuel ring width',
        RING_WIDTH_TOLERANCE_PX,
      );
      expect(criticalRing.colour, 'critical fuel ring colour').toBe(FUEL_CRITICAL_RING_COLOUR);
    });

    test('a focused tile draws its 2 px outline band clear of the ring and at least 4 px inside the ring inner edge', async ({
      page,
    }) => {
      await openTiles(page);
      const slot = slotAt(page, GEAR_SLOT_INDEX);
      const root = slot.locator(GEAR_ROOT_SELECTOR);

      await page.keyboard.press('Tab');
      await expect(root).toBeFocused();

      const outline = await readOutline(root);
      const outlineColour = await readOutlineColour(root);
      const ringWidth = ringWidthPx(viewport.size);
      const requestedMagnitude = requestedOffsetMagnitudePx(ringWidth);

      expect(outline.style, 'outline style').toBe(OUTLINE_STYLE);
      expect(outline.width, 'outline width').toBe(`${OUTLINE_WIDTH_PX}px`);
      expect(outlineColour, 'outline colour').toBe(OUTLINE_COLOUR);
      expect(
        outline.offset,
        `computed ${outline.offset} equals the whole-pixel -Math.trunc(${ringWidth}px ring + ${requestedMagnitude - ringWidth}px)`,
      ).toBe(`${-Math.trunc(requestedMagnitude)}px`);

      const magnitude = Math.abs(Number.parseFloat(outline.offset));
      expect(
        magnitude - ringWidth,
        `the band inner edge lies at least ${MIN_BAND_INNER_INSET_PX} px inside the ring inner edge: ${magnitude - ringWidth}px`,
      ).toBeGreaterThanOrEqual(MIN_BAND_INNER_INSET_PX);
      expect(
        magnitude - OUTLINE_WIDTH_PX - ringWidth,
        `the ${OUTLINE_WIDTH_PX} px band clears the ring by at least ${MIN_BAND_TO_RING_GAP_PX} px: ${magnitude - OUTLINE_WIDTH_PX - ringWidth}px`,
      ).toBeGreaterThanOrEqual(MIN_BAND_TO_RING_GAP_PX);

      const slotBox = await boxOf(slot);
      const rootBox = await boxOf(root);
      expect(
        isInside(insetBox(rootBox, magnitude + OUTLINE_WIDTH_PX), slotBox, BOX_TOLERANCE_PX),
        'the outline band lies inside the slot',
      ).toBe(true);
    });

    test('the placeholder, the edit-mode ring and the picker surfaces follow the tokens', async ({
      page,
    }) => {
      await openTiles(page);
      const placeholder = slotAt(page, PLACEHOLDER_SLOT_INDEX);
      const placeholderRadius = tileRadiusPx(viewport.size);

      expect(
        (await readTypography(placeholder)).backgroundColor,
        'placeholder background',
      ).toBe(TILE_BACKGROUND);
      expect(await readOpacity(placeholder), 'placeholder opacity').toBeCloseTo(EMPTY_OPACITY, 3);

      await enterEditMode(page);
      const overlay = await readSlotOverlay(placeholder);
      expect(overlay.colour, 'edit-mode dashed ring colour').toBe(CAUTION_COLOUR);
      expect(overlay.borderStyle, 'edit-mode ring style').toBe(EDIT_RING_BORDER_STYLE);
      expectPxClose(overlay.radiusPx, placeholderRadius, 'edit-mode ring radius', RADIUS_TOLERANCE_PX);

      await openPickerForSlot(page, GEAR_SLOT_INDEX);
      const picker = await readPickerSurfaces(page);
      expect(picker.dialogBackground, 'picker dialog background').toBe(TILE_BACKGROUND);
      expectPxClose(picker.dialogRadiusPx, placeholderRadius, 'picker dialog radius', RADIUS_TOLERANCE_PX);
      expect(picker.optionBackground, 'picker option background').toBe(PAGE_BACKGROUND);
    });

    test('text and state colours clear their contrast thresholds on the new tile', async ({
      page,
    }) => {
      await openTiles(page);
      const surfaces = await readTileSurfaces(page);
      const tokens = await page.evaluate((names) => {
        const style = getComputedStyle(document.documentElement);
        const values: Record<string, string> = {};
        for (const name of names) {
          values[name] = style.getPropertyValue(name).trim();
        }
        return values;
      }, CONTRAST_TOKENS.map((entry) => entry.token));
      const surface: Surface = {
        tileBackground: surfaces.tileBackground,
        tileOpacity: 1,
        pageBackground: surfaces.pageBackground,
      };

      for (const entry of CONTRAST_TOKENS) {
        const measured = tokens[entry.token] ?? '';
        expect(measured, `${entry.name}: measured ${entry.token}`).toBe(entry.hex);
        const ratio = contrastOnTile(rgbStringOf(measured), surface);
        expect(
          ratio,
          `${entry.name} ${measured} contrast on the tile is ${ratio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(entry.minimum);
        expect(
          Math.abs(ratio - entry.expected),
          `${entry.name} ${measured} contrast on the tile is ${ratio.toFixed(2)}:1 against ${entry.expected}:1`,
        ).toBeLessThanOrEqual(CONTRAST_EXPECTATION_TOLERANCE);
      }
    });
  });
}
