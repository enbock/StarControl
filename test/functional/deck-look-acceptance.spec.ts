import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  OPERATOR_MODE_BUTTON_TYPES,
  OPERATOR_MODE_ENTRIES,
} from '../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import type { QuantumTravelPhase, QuantumTravelState } from '../../src/Core/Deck/VehicleGameState.js';
import {
  GLASS_DIALOG_FILL,
  GLASS_FILL,
  GLASS_OPTION_FILL,
  compositeOver,
  contrastOnGlass,
  contrastOnGlassBandWord,
  contrastOnGlassOfflineCaption,
  parseRgbColor,
  relativeLuminance,
  rgbStringOf,
} from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  GRID_COLUMN_COUNT,
  GRID_ROW_COUNT,
  MIN_SETTINGS_BUTTON_SIZE_PX,
  OFFLINE_SHARED_DECK_URL,
  SETTINGS_MIN_CENTRE_X_RATIO,
  SETTINGS_MIN_CENTRE_Y_RATIO,
  SHARED_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  boxListOf,
  boxOf,
  clusterDistinct,
  expectClose,
  expectLayoutInsideViewport,
  expectSnapshotShape,
  gapsBetween,
  insetBox,
  intersects,
  isInside,
  measureLayout,
  normalisedLayoutOf,
  openDeck,
  openDeckAt,
  readPageStructure,
  readSurfaceStyles,
  viewportMetricsOf,
  watchStateSocket,
  type LayoutSample,
  type SurfaceStyleReport,
} from './support/deckPage.js';
import {
  FREE_COLUMN_MIN_WIDTH_RATIO,
  FREE_COLUMN_RATIO_DIFF_TOLERANCE,
  GAP_RATIO_DIFF_TOLERANCE,
  MARGIN_RATIO_DIFF_TOLERANCE,
  OUTLINE_COLOUR,
  OUTLINE_STYLE,
  OUTLINE_WIDTH,
  OUTLINE_WIDTH_PX,
  TILE_ASPECT_RATIO,
  TILE_ASPECT_TOLERANCE,
  TILE_RATIO_DIFF_TOLERANCE,
  blockMarginPx,
  captionSizePx,
  expectInsideOutlineOffset,
  freeColumnWidthPx,
  gapPx,
  gridHeightPx,
  gridTopPx,
  gridWidthPx,
  labelSizePx,
  leftMarginPx,
  offlineBandLineHeightPx,
  outlineOffsetMagnitudePx,
  qdriveSecondarySizePx,
  qdriveValueSizePx,
  ringWidthPx,
  settingsSizePx,
  tileHeightPx,
  tileRadiusPx,
  tileWidthPx,
  valueSizePx,
  type ViewportSize,
} from './support/deckLook.js';
import { SHARED_LAYOUT, layoutSlotIndex } from './support/deckServers.js';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECOUPLE_CAPTION,
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  DECK_PICKER_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_INDICATOR_TAG,
  EDIT_MODE_TEXT,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  FUEL_ARC_TAG,
  FUEL_CRITICAL_STATE,
  FUEL_DIAL_TAG,
  FUEL_END_TAG,
  FUEL_LOW_STATE,
  FUEL_NORMAL_STATE,
  FUEL_UNAVAILABLE_STATE,
  FUEL_VALUE_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  H2_FUEL_CAPTION,
  H2_FUEL_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  OPERATOR_MODE_TYPE_PREFIX,
  PICKER_HEADING_TAG,
  QDRIVE_CAPTION,
  QT_FUEL_CAPTION,
  QT_FUEL_TYPE,
  QUANTUM_TRAVEL_TYPE,
  enterEditMode,
  expectArtRootBox,
  expectContentFits,
  expectDialFitsContent,
  expectFuelDialFits,
  expectOfflineBandSpansSlot,
  expectValuesInsideContent,
  leaveEditMode,
  openDeckViewHarness,
  openPickerForSlot,
  operatorModeTypeOf,
  parseRing,
  pickerDialog,
  pickerOption,
  readBannerRing,
  readFontFamilyProbe,
  readFuelFit,
  readOfflineBanner,
  readOutline,
  readPickerSurfaces,
  readSlotAfter,
  readStyleTokens,
  readTileFit,
  readTileLook,
  readTypography,
  readWordText,
  recordActionRequests,
  recordLayoutRequests,
  slotAt,
  slotEditButton,
  slotsWith,
  wordMinimumContrast,
  type FuelFitSelectors,
  type OfflineBannerReport,
  type TileFitReport,
  type TypographyReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

interface AnswerRecord {
  readonly method: string;
  readonly pathname: string;
  readonly status: number;
  readonly contentType: string;
}

interface ContrastCheckpoint {
  readonly name: string;
  readonly token: string;
  readonly hex: string;
  readonly minimum: number;
  readonly expected: number;
}

interface QdriveCycleShape {
  readonly state: string;
  readonly values: readonly string[];
}

interface QdriveValueSample {
  readonly text: string;
  readonly fontSizePx: number;
  readonly fontWeight: string;
  readonly color: string;
}

interface QdriveSample {
  readonly state: string;
  readonly values: readonly QdriveValueSample[];
}

interface FuelTick {
  readonly state: string | null;
  readonly valueText: string;
  readonly valueFontWeight: string;
  readonly fill: number | null;
  readonly sweepDegrees: number | null;
  readonly accent: string;
  readonly arcColor: string;
  readonly hasArt: boolean;
}

interface FuelSample {
  readonly h2: FuelTick;
  readonly qt: FuelTick;
}

interface GearLookTick {
  readonly state: string | null;
  readonly hasArt: boolean;
  readonly ringColour: string | null;
  readonly glyphColor: string | null;
  readonly glyphMaskPath: string | null;
}

interface DecoupleLookTick {
  readonly state: string | null;
  readonly word: string;
  readonly weight: string;
  readonly fontSizePx: number;
  readonly color: string;
  readonly ringColour: string | null;
}

interface OperatorLookTick {
  readonly slotIndex: number;
  readonly buttonType: string | null;
  readonly state: string | null;
  readonly ringColour: string | null;
  readonly glyphColor: string | null;
  readonly markerColor: string | null;
  readonly markerVisibility: string | null;
  readonly markerWidth: number;
}

interface DeckLookSample {
  readonly gear: GearLookTick;
  readonly decouple: DecoupleLookTick;
  readonly operators: readonly OperatorLookTick[];
}

interface UnavailableTileSample {
  readonly label: string;
  readonly text: string;
  readonly fontFamily: string;
  readonly fontWeight: string;
  readonly fontSizePx: number;
  readonly color: string;
  readonly slotBackground: string;
}

interface UnavailableSample {
  readonly pageBackground: string;
  readonly tiles: readonly UnavailableTileSample[];
}

const FONT_FAMILY = 'Saira Condensed';
const LIGHT_WEIGHT = '300';
const BOLD_WEIGHT = '700';
const SLOT_EDGE_TOKEN = '#2c3947';
const VALUE_COLOR_HEX = '#e8eef5';
const CAPTION_COLOR_HEX = '#9fb0c2';
const MUTED_COLOR_HEX = '#7d8b99';
const CYAN_HEX = '#4db8ff';
const GREEN_HEX = '#00e6b0';
const AMBER_HEX = '#fac848';
const ORANGE_HEX = '#e88c28';
const RED_HEX = '#ff5a52';
const VALUE_COLOUR = rgbStringOf(VALUE_COLOR_HEX);
const CAPTION_COLOUR = rgbStringOf(CAPTION_COLOR_HEX);
const MUTED_COLOUR = rgbStringOf(MUTED_COLOR_HEX);
const CYAN_COLOUR = rgbStringOf(CYAN_HEX);
const GREEN_COLOUR = rgbStringOf(GREEN_HEX);
const AMBER_COLOUR = rgbStringOf(AMBER_HEX);
const ORANGE_COLOUR = rgbStringOf(ORANGE_HEX);
const RED_COLOUR = rgbStringOf(RED_HEX);
const SLATE_COLOUR = CAPTION_COLOUR;
const PLACEHOLDER_RING_COLOUR = rgbStringOf(SLOT_EDGE_TOKEN);
const CAUTION_COLOUR = AMBER_COLOUR;
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const BAND_BACKGROUND = 'rgb(7, 11, 16)';
const BAND_WORD_COLOUR = 'rgb(213, 224, 234)';
const BAND_LINE_COLOUR = 'rgb(122, 208, 255)';
const NO_DATA_TEXT = '—';
const OFFLINE_WORD = 'OFFLINE';
const CONTOUR_PATH = '/assets/contour.svg';
const CONTOUR_CONTENT_TYPE = 'image/svg+xml';
const OK_STATUS = 200;
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const LIGHT_FONT_FILE = 'SairaCondensed-Light.ttf';
const BOLD_FONT_FILE = 'SairaCondensed-Bold.ttf';
const FONT_CONTENT_TYPE = 'font/ttf';
const LICENCE_PATH = '/fonts/OFL.txt';
const LICENCE_CONTENT_TYPE = 'text/plain; charset=utf-8';
const LICENCE_MARKER = 'SIL Open Font License';
const GET_METHOD = 'GET';
const SIZE_TOLERANCE_PX = 0.05;
const RING_TOLERANCE_PX = 0.02;
const RADIUS_TOLERANCE_PX = 0.05;
const CENTERING_TOLERANCE_PX = 1.5;
const TEXT_MIN_CONTRAST = 4.5;
const GRAPHIC_MIN_CONTRAST = 3;
const CONTRAST_EXPECTATION_TOLERANCE = 0.05;
const EMPTY_OPACITY = 0.4;
const OFFLINE_OPACITY = 0.55;
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;
const LOW_FUEL_RATIO = 0.22;
const CRITICAL_FUEL_RATIO = 0.08;
const NORMAL_FUEL_RATIO = 0.9;
const FULL_FUEL_RATIO = 1;
const LOW_MAX_PERCENT = 25;
const CRITICAL_MAX_PERCENT = 10;
const SWEEP_DEGREES_AT_FULL = 270;
const SWEEP_TOLERANCE_DEGREES = 0.1;
const VALUE_TEXT_PATTERN = /^(—|\d{1,3}%)$/;
const VALUE_BUDGET_MS = 1000;
const CYCLE_TIMEOUT_MS = 8000;
const POLL_INTERVAL_MS = 50;
const OBSERVATION_WINDOW_MS = 8000;
const SAMPLE_INTERVAL_MS = 50;
const MIN_SAMPLE_COUNT = 100;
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
const FACE_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`;
const BUTTON_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const FACE_ROOT_TYPES: readonly string[] = [QUANTUM_TRAVEL_TYPE, H2_FUEL_TYPE, QT_FUEL_TYPE];
const GEAR_UP_ICON_PATH = '/icons/icon_common_landing_gear.svg';
const GEAR_DOWN_ICON_PATH = '/icons/icon_common_landing_gear_down.svg';
const GEAR_STATE_COLOURS: Readonly<Record<string, string>> = {
  retracted: SLATE_COLOUR,
  deploying: AMBER_COLOUR,
  deployed: GREEN_COLOUR,
  retracting: ORANGE_COLOUR,
};
const GEAR_STATE_ICONS: Readonly<Record<string, string>> = {
  retracted: GEAR_UP_ICON_PATH,
  deploying: GEAR_DOWN_ICON_PATH,
  deployed: GEAR_DOWN_ICON_PATH,
  retracting: GEAR_UP_ICON_PATH,
};
const DECOUPLE_STATE_COLOURS: Readonly<Record<string, string>> = {
  coupled: GREEN_COLOUR,
  decoupled: AMBER_COLOUR,
  unavailable: MUTED_COLOUR,
};
const DECOUPLE_RING_COLOURS: Readonly<Record<string, string>> = {
  coupled: GREEN_COLOUR,
  decoupled: AMBER_COLOUR,
  unavailable: PLACEHOLDER_RING_COLOUR,
};
const DECOUPLE_WORDS: Readonly<Record<string, string>> = {
  coupled: 'COUPLED',
  decoupled: 'DECOUPLED',
  unavailable: NO_DATA_TEXT,
};
const QDRIVE_STATE_WORDS: readonly (readonly [QuantumTravelPhase, string])[] = [
  ['off', 'OFF'],
  ['idle', 'IDLE'],
  ['aligning', 'ALIGNING'],
  ['cooldown', 'COOLDOWN'],
];
const QDRIVE_STATE_WORD_SET: readonly string[] = QDRIVE_STATE_WORDS.map(([phase]) => phase);
const TRAVELING_STATE = 'traveling';
const UNAVAILABLE_STATE = 'unavailable';
const GEAR_DEPLOYED_STATE = 'deployed';
const ACTIVE_STATE = 'active';
const INACTIVE_STATE = 'inactive';
const TRAVELING_QUANTUM_TRAVEL: QuantumTravelState = {
  phase: TRAVELING_STATE,
  etaSeconds: 42,
  remainingDistanceM: 23_500_000,
};
const ETA_TEXT = '0:42';
const DISTANCE_TEXT = '23.50 Mm';
const QDRIVE_CYCLE_SHAPES: readonly QdriveCycleShape[] = [
  { state: 'off', values: ['OFF'] },
  { state: 'idle', values: ['IDLE'] },
  { state: 'aligning', values: ['ALIGNING'] },
  { state: TRAVELING_STATE, values: [ETA_TEXT, DISTANCE_TEXT] },
  { state: TRAVELING_STATE, values: ['0:38', '21.00 Mm'] },
  { state: 'cooldown', values: ['COOLDOWN'] },
  { state: TRAVELING_STATE, values: ['0:27', '15.10 Mm'] },
  { state: UNAVAILABLE_STATE, values: [NO_DATA_TEXT] },
];
const SHARED_ASSIGNED: readonly { readonly index: number; readonly type: string }[] = SHARED_LAYOUT.flatMap(
  (type, index) => (type === null ? [] : [{ index, type }]),
);
const SHARED_PLACEHOLDER_INDEX = SHARED_LAYOUT.findIndex((entry) => entry === null);
const SHARED_OFFLINE_TILES: readonly { readonly slotIndex: number; readonly caption: string }[] = [
  { slotIndex: layoutSlotIndex(QUANTUM_TRAVEL_TYPE), caption: QDRIVE_CAPTION },
  { slotIndex: layoutSlotIndex(GEAR_TOGGLE_TYPE), caption: GEAR_CAPTION },
  { slotIndex: layoutSlotIndex(DECOUPLE_TOGGLE_TYPE), caption: DECOUPLE_CAPTION },
  ...OPERATOR_MODE_ENTRIES.map((entry) => ({
    slotIndex: layoutSlotIndex(entry.type),
    caption: entry.caption,
  })),
  { slotIndex: layoutSlotIndex(H2_FUEL_TYPE), caption: H2_FUEL_CAPTION },
  { slotIndex: layoutSlotIndex(QT_FUEL_TYPE), caption: QT_FUEL_CAPTION },
];
const OPERATOR_SLOT_TYPES: readonly { readonly index: number; readonly type: string }[] =
  OPERATOR_MODE_ENTRIES.map((entry) => ({ index: layoutSlotIndex(entry.type), type: entry.type }));
const HARNESS_GEAR_INDEX = 0;
const HARNESS_DECOUPLE_INDEX = 1;
const HARNESS_H2_INDEX = 2;
const HARNESS_QT_INDEX = 3;
const HARNESS_QDRIVE_INDEX = 4;
const HARNESS_PLACEHOLDER_INDEX = 5;
const FUEL_FIT_SELECTORS: FuelFitSelectors = {
  rootSelector: FACE_ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  dialTag: FUEL_DIAL_TAG,
  arcTag: FUEL_ARC_TAG,
  valueTag: FUEL_VALUE_TAG,
  faceValueTag: BUTTON_FACE_VALUE_TAG,
  endTag: FUEL_END_TAG,
};
const CONTRAST_CHECKPOINTS: readonly ContrastCheckpoint[] = [
  { name: 'value', token: '--button-value-color', hex: VALUE_COLOR_HEX, minimum: 4.5, expected: 14.81 },
  { name: 'caption', token: '--button-caption-color', hex: CAPTION_COLOR_HEX, minimum: 4.5, expected: 7.80 },
  { name: 'muted', token: '--button-muted-color', hex: MUTED_COLOR_HEX, minimum: 4.5, expected: 4.96 },
  { name: 'cyan', token: '--button-accent', hex: CYAN_HEX, minimum: 3, expected: 7.92 },
  { name: 'green', token: '--state-nominal-color', hex: GREEN_HEX, minimum: 3, expected: 10.67 },
  { name: 'amber', token: '--state-caution-color', hex: AMBER_HEX, minimum: 3, expected: 11.06 },
  { name: 'orange', token: '--state-caution-deep-color', hex: ORANGE_HEX, minimum: 3, expected: 6.77 },
  { name: 'red', token: '--state-critical-color', hex: RED_HEX, minimum: 3, expected: 5.63 },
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

test.use({ launchOptions: { args: BROWSER_ARGS } });

function requireValue<T>(value: T | null | undefined, description: string): T {
  if (value === null || value === undefined) {
    throw new Error(`The ${description} is missing.`);
  }
  return value;
}

function expectPxClose(actual: number, expected: number, message: string, tolerance: number = SIZE_TOLERANCE_PX): void {
  expect(Math.abs(actual - expected), `${message}: ${actual}px against ${expected}px`).toBeLessThanOrEqual(
    tolerance,
  );
}

function expectSairaFamily(report: TypographyReport, label: string): void {
  expect(report.fontFamily.startsWith(`"${FONT_FAMILY}"`), `${label}: Saira Condensed family`).toBe(true);
}

function expectSairaWeight(report: TypographyReport, weight: string, label: string): void {
  expectSairaFamily(report, label);
  expect(report.fontWeight, `${label}: weight ${weight}`).toBe(weight);
}

function expectValueTypography(
  report: TypographyReport,
  expectedSizePx: number,
  expectedColour: string,
  label: string,
): void {
  expectSairaWeight(report, LIGHT_WEIGHT, label);
  expectPxClose(report.fontSizePx, expectedSizePx, `${label}: value size`);
  expect(report.color, `${label}: colour`).toBe(expectedColour);
}

function rootSelectorForType(type: string): string {
  return FACE_ROOT_TYPES.includes(type) ? FACE_ROOT_SELECTOR : BUTTON_ROOT_SELECTOR;
}

function expectedRingColourFor(type: string, state: string): string {
  if (type === QUANTUM_TRAVEL_TYPE) {
    return state === UNAVAILABLE_STATE ? PLACEHOLDER_RING_COLOUR : CYAN_COLOUR;
  }
  if (type === H2_FUEL_TYPE || type === QT_FUEL_TYPE) {
    switch (state) {
      case FUEL_NORMAL_STATE:
        return CYAN_COLOUR;
      case FUEL_LOW_STATE:
        return ORANGE_COLOUR;
      case FUEL_CRITICAL_STATE:
        return RED_COLOUR;
      case UNAVAILABLE_STATE:
        return PLACEHOLDER_RING_COLOUR;
      default:
        throw new Error(`Unexpected fuel state "${state}".`);
    }
  }
  if (type === GEAR_TOGGLE_TYPE) {
    return state === UNAVAILABLE_STATE
      ? PLACEHOLDER_RING_COLOUR
      : requireValue(GEAR_STATE_COLOURS[state], `gear state ${state}`);
  }
  if (type === DECOUPLE_TOGGLE_TYPE) {
    return requireValue(DECOUPLE_RING_COLOURS[state], `decouple state ${state}`);
  }
  if (type.startsWith(OPERATOR_MODE_TYPE_PREFIX)) {
    switch (state) {
      case ACTIVE_STATE:
        return GREEN_COLOUR;
      case INACTIVE_STATE:
        return SLATE_COLOUR;
      default:
        throw new Error(`Unexpected operator state "${state}".`);
    }
  }
  throw new Error(`No ring rule for button type "${type}".`);
}

function qdriveShapeKey(shape: QdriveCycleShape): string {
  return `${shape.state} ${QDRIVE_CAPTION} ${shape.values.join(' ')}`;
}

function levelOfPercent(percent: number): string {
  if (percent <= CRITICAL_MAX_PERCENT) {
    return FUEL_CRITICAL_STATE;
  }
  if (percent <= LOW_MAX_PERCENT) {
    return FUEL_LOW_STATE;
  }
  return FUEL_NORMAL_STATE;
}

function accentHexForLevel(level: string): string {
  switch (level) {
    case FUEL_NORMAL_STATE:
      return CYAN_HEX;
    case FUEL_LOW_STATE:
      return ORANGE_HEX;
    case FUEL_CRITICAL_STATE:
      return RED_HEX;
    default:
      return SLOT_EDGE_TOKEN;
  }
}

function stateWordOf(phase: string): string {
  const entry = QDRIVE_STATE_WORDS.find(([candidate]) => candidate === phase);
  return requireValue(entry, `state word for ${phase}`)[1];
}

async function awaitSharedDeckInState(page: Page, state: string): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(
          ({ slotTag, stateAttribute, slotState }) =>
            Array.from(document.querySelectorAll(slotTag)).filter(
              (slot) => slot.getAttribute(stateAttribute) === slotState,
            ).length,
          { slotTag: DECK_SLOT_TAG, stateAttribute: DATA_STATE_ATTRIBUTE, slotState: state },
        ),
      {
        timeout: CYCLE_TIMEOUT_MS,
        intervals: [POLL_INTERVAL_MS],
        message: `the shared deck shows its fourteen assigned tiles in state ${state}`,
      },
    )
    .toBe(SHARED_ASSIGNED.length);
}

async function pollForValue<T>(
  page: Page,
  read: () => Promise<T | null>,
  message: string,
): Promise<T> {
  const deadline = Date.now() + CYCLE_TIMEOUT_MS;
  for (;;) {
    const value = await read();
    if (value !== null) {
      return value;
    }
    if (Date.now() >= deadline) {
      throw new Error(message);
    }
    await page.waitForTimeout(POLL_INTERVAL_MS);
  }
}

async function openExtraPage(page: Page): Promise<{ extraPage: Page; recordedErrors: string[] }> {
  const extraPage = await page.context().newPage();
  const recordedErrors = recordPageErrors(extraPage);
  return { extraPage, recordedErrors };
}

function expectNormalisedLayout(
  sample: LayoutSample,
  viewportSize: ViewportSize,
  label: string,
): void {
  const layout = normalisedLayoutOf(sample);
  expect(
    Math.abs(layout.tileRatio - TILE_ASPECT_RATIO),
    `${label}: tile height / width ${layout.tileRatio} against the square ratio 1`,
  ).toBeLessThanOrEqual(TILE_RATIO_DIFF_TOLERANCE);
  const expectedGapToHeight = gapPx(viewportSize) / viewportSize.height;
  expect(
    Math.abs(layout.gapToHeight - expectedGapToHeight),
    `${label}: gap / height ${layout.gapToHeight} against ${expectedGapToHeight}`,
  ).toBeLessThanOrEqual(GAP_RATIO_DIFF_TOLERANCE);
  const expectedLeftMarginToHeight = leftMarginPx(viewportSize) / viewportSize.height;
  expect(
    Math.abs(layout.leftMarginToHeight - expectedLeftMarginToHeight),
    `${label}: left margin / height ${layout.leftMarginToHeight} against ${expectedLeftMarginToHeight}`,
  ).toBeLessThanOrEqual(MARGIN_RATIO_DIFF_TOLERANCE);
  const expectedBlockMarginToHeight = gridTopPx(viewportSize) / viewportSize.height;
  expect(
    Math.abs(layout.blockMarginToHeight - expectedBlockMarginToHeight),
    `${label}: top margin / height ${layout.blockMarginToHeight} against ${expectedBlockMarginToHeight}`,
  ).toBeLessThanOrEqual(MARGIN_RATIO_DIFF_TOLERANCE);
  const expectedFreeColumnToWidth = freeColumnWidthPx(viewportSize) / viewportSize.width;
  expect(
    Math.abs(layout.freeColumnToWidth - expectedFreeColumnToWidth),
    `${label}: free column / width ${layout.freeColumnToWidth} against ${expectedFreeColumnToWidth}`,
  ).toBeLessThanOrEqual(FREE_COLUMN_RATIO_DIFF_TOLERANCE);
}

function assertTilesDarkerAndRounded(
  styles: SurfaceStyleReport,
  viewportSize: ViewportSize,
  label: string,
): void {
  expect(styles.slotBackgrounds).toHaveLength(SLOT_COUNT);
  for (const slotBackground of styles.slotBackgrounds) {
    expect(slotBackground, `${label}: glass tile fill`).toBe(GLASS_FILL);
    expect(
      relativeLuminance(
        compositeOver(parseRgbColor(slotBackground), parseRgbColor(styles.pageBackground)),
      ),
      `${label}: tile ${slotBackground} is darker than the page ${styles.pageBackground}`,
    ).toBeLessThan(relativeLuminance(parseRgbColor(styles.pageBackground)));
  }
  const expectedRadius = tileRadiusPx(viewportSize);
  expect(styles.slotRadiiPx).toHaveLength(SLOT_COUNT);
  for (const radiusPx of styles.slotRadiiPx) {
    expect(radiusPx, `${label}: corner radius ${radiusPx}px is at least 8 px`).toBeGreaterThanOrEqual(8);
    expect(
      Math.abs(radiusPx - expectedRadius),
      `${label}: corner radius ${radiusPx}px against the token ${expectedRadius}px`,
    ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  }
}

function lookSlots(): (string | null)[] {
  const slots = emptySlots();
  slots[HARNESS_GEAR_INDEX] = GEAR_TOGGLE_TYPE;
  slots[HARNESS_DECOUPLE_INDEX] = DECOUPLE_TOGGLE_TYPE;
  slots[HARNESS_H2_INDEX] = H2_FUEL_TYPE;
  slots[HARNESS_QT_INDEX] = QT_FUEL_TYPE;
  slots[HARNESS_QDRIVE_INDEX] = QUANTUM_TRAVEL_TYPE;
  return slots;
}

function lookSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'> = {},
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: lookSlots(), ...options });
}

function ringStateSlots(): (string | null)[] {
  const slots = emptySlots();
  slots[0] = GEAR_TOGGLE_TYPE;
  slots[1] = operatorModeTypeOf('flight');
  slots[2] = operatorModeTypeOf('combat');
  slots[3] = H2_FUEL_TYPE;
  slots[4] = QT_FUEL_TYPE;
  slots[5] = DECOUPLE_TOGGLE_TYPE;
  return slots;
}

function ringStateSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>,
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: ringStateSlots(), ...options });
}

function faceRootAt(page: Page, slotIndex: number): Locator {
  return slotAt(page, slotIndex).locator(FACE_ROOT_SELECTOR);
}

async function expectStateRing(
  page: Page,
  slotIndex: number,
  expectedHex: string,
  label: string,
  minimumContrast: number,
): Promise<void> {
  const look = await readTileLook(slotAt(page, slotIndex));
  expect(look.ringColour, `${label}: ring colour`).toBe(rgbStringOf(expectedHex));
  const ratio = contrastOnGlass(rgbStringOf(expectedHex), { tileOpacity: look.slotOpacity });
  expect(
    ratio,
    `${label}: ring ${expectedHex} on the glass tile contrast ${ratio.toFixed(2)}:1`,
  ).toBeGreaterThanOrEqual(minimumContrast);
}

function isQdriveShowingValue(page: Page, slotIndex: number): Promise<boolean> {
  return page.evaluate(
    ({ index, selectors }) => {
      const slot = document.querySelectorAll(selectors.slotTag)[index];
      const root = slot?.querySelector(selectors.rootSelector) ?? null;
      if (!(root instanceof HTMLElement)) {
        return false;
      }
      const values = Array.from(root.querySelectorAll(selectors.valueTag));
      return values.length > 0 && values.every((value) => (value.textContent ?? '').trim() !== '');
    },
    {
      index: slotIndex,
      selectors: {
        slotTag: DECK_SLOT_TAG,
        rootSelector: FACE_ROOT_SELECTOR,
        valueTag: BUTTON_FACE_VALUE_TAG,
      },
    },
  );
}

function collectQdriveSamples(
  page: Page,
  slotIndex: number,
  windowMs: number,
  intervalMs: number,
): Promise<QdriveSample[]> {
  return page.evaluate(
    async ({ index, durationMs, interval, selectors }) => {
      const readTick = (): { state: string; values: { text: string; fontSizePx: number; fontWeight: string; color: string }[] } => {
        const slot = document.querySelectorAll(selectors.slotTag)[index];
        const root = slot?.querySelector(selectors.rootSelector) ?? null;
        if (!(root instanceof HTMLElement)) {
          return { state: '', values: [] };
        }
        return {
          state: root.getAttribute(selectors.stateAttribute) ?? '',
          values: Array.from(root.querySelectorAll(selectors.valueTag)).map((value) => {
            const style = getComputedStyle(value);
            return {
              text: (value.textContent ?? '').trim(),
              fontSizePx: Number.parseFloat(style.fontSize),
              fontWeight: style.fontWeight,
              color: style.color,
            };
          }),
        };
      };
      const samples = [readTick()];
      const timer = setInterval(() => {
        samples.push(readTick());
      }, interval);
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), durationMs);
      });
      clearInterval(timer);
      return samples;
    },
    {
      index: slotIndex,
      durationMs: windowMs,
      interval: intervalMs,
      selectors: {
        slotTag: DECK_SLOT_TAG,
        rootSelector: FACE_ROOT_SELECTOR,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        valueTag: BUTTON_FACE_VALUE_TAG,
      },
    },
  );
}

function fuelTilesShowingValues(page: Page, slotIndexes: readonly number[]): Promise<boolean> {
  return page.evaluate(
    ({ indexes, selectors }) =>
      indexes.every((slotIndex) => {
        const slot = document.querySelectorAll(selectors.slotTag)[slotIndex];
        if (slot === undefined) {
          return false;
        }
        const root = slot.querySelector(selectors.rootSelector);
        if (!(root instanceof HTMLElement)) {
          return false;
        }
        const state = root.getAttribute(selectors.stateAttribute) ?? '';
        if (!selectors.liveStates.includes(state)) {
          return false;
        }
        const value = root.querySelector(selectors.valueTag) ?? root.querySelector(selectors.faceValueTag);
        return (value?.textContent ?? '').trim() !== '';
      }),
    {
      indexes: [...slotIndexes],
      selectors: {
        slotTag: DECK_SLOT_TAG,
        rootSelector: FACE_ROOT_SELECTOR,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        valueTag: FUEL_VALUE_TAG,
        faceValueTag: BUTTON_FACE_VALUE_TAG,
        liveStates: [FUEL_NORMAL_STATE, FUEL_LOW_STATE, FUEL_CRITICAL_STATE, FUEL_UNAVAILABLE_STATE],
      },
    },
  );
}

function collectFuelSamples(
  page: Page,
  h2Index: number,
  qtIndex: number,
  windowMs: number,
  intervalMs: number,
): Promise<FuelSample[]> {
  return page.evaluate(
    async ({ indexes, durationMs, interval, selectors }) => {
      const splitTopLevel = (text: string): string[] => {
        const parts: string[] = [];
        let depth = 0;
        let start = 0;
        for (let position = 0; position < text.length; position += 1) {
          const character = text.charAt(position);
          if (character === '(') {
            depth += 1;
          } else if (character === ')') {
            depth -= 1;
          } else if (character === ',' && depth === 0) {
            parts.push(text.slice(start, position).trim());
            start = position + 1;
          }
        }
        parts.push(text.slice(start).trim());
        return parts;
      };
      const sweepDegreesOf = (backgroundImage: string): number | null => {
        const gradientPrefix = 'conic-gradient(';
        const layerSeparator = '), ';
        const anglePattern = /-?\d+(?:\.\d+)?deg/g;
        const firstLayer = backgroundImage.split(layerSeparator)[0];
        if (firstLayer === undefined || !firstLayer.startsWith(gradientPrefix)) {
          return null;
        }
        const stops = splitTopLevel(firstLayer.slice(gradientPrefix.length)).slice(1);
        const secondStop = stops[1];
        if (secondStop === undefined) {
          return null;
        }
        const angles = secondStop.match(anglePattern);
        const sweep = angles?.at(-1);
        return sweep === undefined ? null : Number.parseFloat(sweep);
      };
      const readTick = (slotIndex: number) => {
        const slot = document.querySelectorAll(selectors.slotTag)[slotIndex];
        const root = slot?.querySelector(selectors.rootSelector) ?? null;
        if (!(root instanceof HTMLElement)) {
          return {
            state: null,
            valueText: '',
            valueFontWeight: '',
            fill: null,
            sweepDegrees: null,
            accent: '',
            arcColor: '',
            hasArt: false,
          };
        }
        const value =
          root.querySelector(selectors.valueTag) ?? root.querySelector(selectors.faceValueTag);
        const style = getComputedStyle(root);
        const fillText = style.getPropertyValue(selectors.fillProperty).trim();
        const arc = root.querySelector(selectors.arcTag);
        const valueStyle = value instanceof HTMLElement ? getComputedStyle(value) : null;
        return {
          state: root.getAttribute(selectors.stateAttribute),
          valueText: (value?.textContent ?? '').trim(),
          valueFontWeight: valueStyle?.fontWeight ?? '',
          fill: fillText === '' ? null : Number(fillText),
          sweepDegrees:
            arc instanceof HTMLElement ? sweepDegreesOf(getComputedStyle(arc).backgroundImage) : null,
          accent: style.getPropertyValue(selectors.accentProperty).trim(),
          arcColor: style.getPropertyValue(selectors.arcColorProperty).trim(),
          hasArt: root.querySelector(selectors.artTag) !== null,
        };
      };
      const readSample = () => ({ h2: readTick(indexes.h2), qt: readTick(indexes.qt) });
      const samples = [readSample()];
      const timer = setInterval(() => {
        samples.push(readSample());
      }, interval);
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), durationMs);
      });
      clearInterval(timer);
      return samples;
    },
    {
      indexes: { h2: h2Index, qt: qtIndex },
      durationMs: windowMs,
      interval: intervalMs,
      selectors: {
        slotTag: DECK_SLOT_TAG,
        rootSelector: FACE_ROOT_SELECTOR,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        valueTag: FUEL_VALUE_TAG,
        faceValueTag: BUTTON_FACE_VALUE_TAG,
        fillProperty: '--fuel-fill',
        arcTag: FUEL_ARC_TAG,
        accentProperty: '--button-accent',
        arcColorProperty: '--fuel-color',
        artTag: 'fuel-art',
      },
    },
  );
}

function collectLookSamples(
  page: Page,
  windowMs: number,
  intervalMs: number,
): Promise<DeckLookSample[]> {
  return page.evaluate(
    async ({ durationMs, interval, selectors }) => {
      const ringColourOfShadow = (boxShadow: string): string | null =>
        /rgba?\([^)]*\)/.exec(boxShadow)?.[0] ?? null;
      const maskPathOf = (maskImage: string): string | null => {
        const match = /^url\("?([^")]+)"?\)$/.exec(maskImage);
        return match?.[1] === undefined ? null : new URL(match[1]).pathname;
      };
      const rootAt = (slotIndex: number): HTMLElement | null => {
        const slot = document.querySelectorAll(selectors.slotTag)[slotIndex];
        const root = slot?.querySelector(selectors.buttonRootSelector) ?? null;
        return root instanceof HTMLElement ? root : null;
      };
      const readGear = () => {
        const root = rootAt(selectors.gearIndex);
        if (root === null) {
          return { state: null, hasArt: false, ringColour: null, glyphColor: null, glyphMaskPath: null };
        }
        const glyph = root.querySelector(selectors.gearGlyphTag);
        return {
          state: root.getAttribute(selectors.stateAttribute),
          hasArt: root.querySelector(selectors.gearArtTag) !== null,
          ringColour: ringColourOfShadow(getComputedStyle(root).boxShadow),
          glyphColor: glyph instanceof HTMLElement ? getComputedStyle(glyph).backgroundColor : null,
          glyphMaskPath:
            glyph instanceof HTMLElement ? maskPathOf(getComputedStyle(glyph).maskImage) : null,
        };
      };
      const readDecouple = () => {
        const root = rootAt(selectors.decoupleIndex);
        const value = root?.querySelector(selectors.faceValueTag) ?? null;
        if (root === null || !(value instanceof HTMLElement)) {
          return { state: null, word: '', weight: '', fontSizePx: 0, color: '', ringColour: null };
        }
        const valueStyle = getComputedStyle(value);
        return {
          state: root.getAttribute(selectors.stateAttribute),
          word: (value.textContent ?? '').trim(),
          weight: valueStyle.fontWeight,
          fontSizePx: Number.parseFloat(valueStyle.fontSize),
          color: valueStyle.color,
          ringColour: ringColourOfShadow(getComputedStyle(root).boxShadow),
        };
      };
      const readOperator = (slotIndex: number) => {
        const root = rootAt(slotIndex);
        const glyph = root?.querySelector(selectors.operatorGlyphTag) ?? null;
        const marker = root?.querySelector(selectors.operatorMarkerTag) ?? null;
        if (root === null || !(glyph instanceof HTMLElement) || !(marker instanceof HTMLElement)) {
          return {
            slotIndex,
            buttonType: null,
            state: null,
            ringColour: null,
            glyphColor: null,
            markerColor: null,
            markerVisibility: null,
            markerWidth: 0,
          };
        }
        return {
          slotIndex,
          buttonType: root.getAttribute(selectors.typeAttribute),
          state: root.getAttribute(selectors.stateAttribute),
          ringColour: ringColourOfShadow(getComputedStyle(root).boxShadow),
          glyphColor: getComputedStyle(glyph).backgroundColor,
          markerColor: getComputedStyle(marker).backgroundColor,
          markerVisibility: getComputedStyle(marker).visibility,
          markerWidth: marker.getBoundingClientRect().width,
        };
      };
      const readSample = () => ({
        gear: readGear(),
        decouple: readDecouple(),
        operators: selectors.operatorIndexes.map(readOperator),
      });
      const samples = [readSample()];
      const timer = setInterval(() => {
        samples.push(readSample());
      }, interval);
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), durationMs);
      });
      clearInterval(timer);
      return samples;
    },
    {
      durationMs: windowMs,
      interval: intervalMs,
      selectors: {
        slotTag: DECK_SLOT_TAG,
        buttonRootSelector: BUTTON_ROOT_SELECTOR,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        typeAttribute: 'data-button-type',
        faceValueTag: BUTTON_FACE_VALUE_TAG,
        gearIndex: layoutSlotIndex(GEAR_TOGGLE_TYPE),
        gearArtTag: 'gear-art',
        gearGlyphTag: 'gear-art-glyph',
        decoupleIndex: layoutSlotIndex(DECOUPLE_TOGGLE_TYPE),
        operatorIndexes: OPERATOR_SLOT_TYPES.map((entry) => entry.index),
        operatorGlyphTag: 'operator-art-glyph',
        operatorMarkerTag: 'operator-art-marker',
      },
    },
  );
}

interface UnavailableTarget {
  readonly slotIndex: number;
  readonly rootSelector: string;
  readonly label: string;
}

function readUnavailableSample(
  page: Page,
  targets: readonly UnavailableTarget[],
): Promise<UnavailableSample | null> {
  return page.evaluate(
    ({ entries, selectors }) => {
      const tiles: {
        label: string;
        text: string;
        fontFamily: string;
        fontWeight: string;
        fontSizePx: number;
        color: string;
        slotBackground: string;
      }[] = [];
      for (const entry of entries) {
        const slot = document.querySelectorAll(selectors.slotTag)[entry.slotIndex];
        const root = slot?.querySelector(entry.rootSelector) ?? null;
        if (
          !(root instanceof HTMLElement) ||
          root.getAttribute(selectors.stateAttribute) !== selectors.unavailableState
        ) {
          return null;
        }
        const value = root.querySelector(selectors.faceValueTag);
        if (
          !(value instanceof HTMLElement) ||
          (value.textContent ?? '').trim() !== selectors.noDataText
        ) {
          return null;
        }
        const style = getComputedStyle(value);
        tiles.push({
          label: entry.label,
          text: (value.textContent ?? '').trim(),
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          fontSizePx: Number.parseFloat(style.fontSize),
          color: style.color,
          slotBackground: slot === undefined ? '' : getComputedStyle(slot).backgroundColor,
        });
      }
      return {
        pageBackground: getComputedStyle(document.body).backgroundColor,
        tiles,
      };
    },
    {
      entries: targets.map((target) => ({ ...target })),
      selectors: {
        slotTag: DECK_SLOT_TAG,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        unavailableState: UNAVAILABLE_STATE,
        faceValueTag: BUTTON_FACE_VALUE_TAG,
        noDataText: NO_DATA_TEXT,
      },
    },
  );
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test.describe('DeckLook User Story 1 - grid arrangement and tile dimensions', () => {
      test('AC 1: the deck page shows one 7 x 3 block of twenty-one equal square tiles with equal gaps', async ({
        page,
      }) => {
        await openDeck(page);
        const slotBoxes = await boxListOf(page.locator(DECK_SLOT_TAG));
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

      test('AC 2: the grid block sits left/centre with margins and a free right column', async ({
        page,
      }) => {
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
        expect(settingsRowBox.x, 'the settings row sits in the free right column').toBeGreaterThanOrEqual(
          gridRight - BOX_TOLERANCE_PX,
        );
        expect(settingsRowBox.x + settingsRowBox.width).toBeLessThanOrEqual(
          metrics.innerWidth + BOX_TOLERANCE_PX,
        );
        expect(settingsRowBox.y + settingsRowBox.height).toBeLessThanOrEqual(
          metrics.innerHeight + BOX_TOLERANCE_PX,
        );
      });

      test('AC 3: the page carries the contour-line background and the tiles are darker with rounded corners', async ({
        page,
      }) => {
        const answers: AnswerRecord[] = [];
        page.on('response', (response) => {
          answers.push({
            method: response.request().method(),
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
            method: GET_METHOD,
            pathname: CONTOUR_PATH,
            status: OK_STATUS,
            contentType: CONTOUR_CONTENT_TYPE,
          });
        assertTilesDarkerAndRounded(styles, viewport.size, 'empty placeholders');

        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);
        assertTilesDarkerAndRounded(await readSurfaceStyles(page), viewport.size, 'filled tiles');

        await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
        await awaitSharedDeckInState(page, OFFLINE_SLOT_STATE);
        assertTilesDarkerAndRounded(await readSurfaceStyles(page), viewport.size, 'offline tiles');
      });

      test('AC 4: the settings gear sits bottom-right in the free column at 44 x 44 px, no overlap', async ({
        page,
      }) => {
        await openDeck(page);
        const settingsButton = page.getByRole('button', { name: 'Settings' });
        await expect(settingsButton).toBeVisible();
        const buttonBox = await boxOf(settingsButton);
        expect(buttonBox.width, 'settings button width').toBeGreaterThanOrEqual(
          MIN_SETTINGS_BUTTON_SIZE_PX,
        );
        expect(buttonBox.height, 'settings button height').toBeGreaterThanOrEqual(
          MIN_SETTINGS_BUTTON_SIZE_PX,
        );
        expectClose(buttonBox.width, settingsSizePx(viewport.size), 'settings button width');
        expectClose(buttonBox.height, settingsSizePx(viewport.size), 'settings button height');

        const gridBox = await boxOf(page.locator('deck-grid'));
        const gridRight = gridBox.x + gridBox.width;
        expect(buttonBox.x, 'the gear sits at or right of the grid right edge').toBeGreaterThanOrEqual(
          gridRight - BOX_TOLERANCE_PX,
        );

        const metrics = await viewportMetricsOf(page);
        const centreX = buttonBox.x + buttonBox.width / 2;
        const centreY = buttonBox.y + buttonBox.height / 2;
        expect(centreX, 'settings centre x ratio').toBeGreaterThan(
          metrics.innerWidth * SETTINGS_MIN_CENTRE_X_RATIO,
        );
        expect(centreY, 'settings centre y ratio').toBeGreaterThan(
          metrics.innerHeight * SETTINGS_MIN_CENTRE_Y_RATIO,
        );
        expectClose(
          buttonBox.y + buttonBox.height,
          metrics.innerHeight - blockMarginPx(viewport.size),
          'settings button bottom edge at the viewport bottom margin',
        );

        const slotBoxes = await boxListOf(page.locator(DECK_SLOT_TAG));
        expect(slotBoxes).toHaveLength(SLOT_COUNT);
        for (const slotBox of slotBoxes) {
          expect(intersects(buttonBox, slotBox), 'the settings button clears every slot').toBe(false);
        }

        const gearIcon = settingsButton.locator('svg');
        await expect(gearIcon).toBeVisible();
        const iconBox = await boxOf(gearIcon);
        expect(iconBox.width, 'gear icon width').toBeGreaterThan(0);
        expect(iconBox.height, 'gear icon height').toBeGreaterThan(0);
        expect(
          isInside(iconBox, buttonBox, BOX_TOLERANCE_PX),
          'the gear icon lies inside the button',
        ).toBe(true);
      });

      test('AC 5: no page pill or lock badges', async ({ page }) => {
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

    test.describe('DeckLook User Story 2 - tile design and typography', () => {
      test('AC 1: tiles use the StarDeck look - dark face, state ring, upper caption, centred value or art', async ({
        page,
      }) => {
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);

        for (const { index, type } of SHARED_ASSIGNED) {
          const label = `${type} slot ${index}`;
          const look = await readTileLook(slotAt(page, index));
          expect(look.slotState, label).toBe(BUTTON_SLOT_STATE);
          expect(look.slotBackground, `${label}: slot glass fill`).toBe(GLASS_FILL);
          expect(look.faceBackground, `${label}: face background`).toBe(TRANSPARENT);

          const caption = requireValue(look.caption, `${label} caption box`);
          const content = requireValue(look.content, `${label} content box`);
          expect(
            caption.y + caption.height,
            `${label}: caption bottom ${caption.y + caption.height} above content top ${content.y}`,
          ).toBeLessThanOrEqual(content.y + BOX_TOLERANCE_PX);

          const group = requireValue(look.group, `${label} value or art box`);
          const contentCentreX = content.x + content.width / 2;
          const contentCentreY = content.y + content.height / 2;
          const groupCentreX = group.x + group.width / 2;
          const groupCentreY = group.y + group.height / 2;
          expect(
            Math.abs(groupCentreX - contentCentreX),
            `${label}: value or art centre x ${groupCentreX} against the content centre ${contentCentreX}`,
          ).toBeLessThanOrEqual(CENTERING_TOLERANCE_PX);
          expect(
            Math.abs(groupCentreY - contentCentreY),
            `${label}: value or art centre y ${groupCentreY} against the content centre ${contentCentreY}`,
          ).toBeLessThanOrEqual(CENTERING_TOLERANCE_PX);

          const state = requireValue(look.faceState, `${label} face state`);
          expect(look.ringColour, `${label} (${state}): ring colour`).toBe(
            expectedRingColourFor(type, state),
          );
        }
      });

      test('AC 2: every text uses Saira Condensed served from the site, licence shipped, no external font request', async ({
        page,
      }) => {
        const recordedRequests: string[] = [];
        const recordedAnswers: AnswerRecord[] = [];
        let recording = true;
        page.on('request', (request) => {
          if (recording) {
            recordedRequests.push(request.url());
          }
        });
        page.on('response', (response) => {
          if (recording) {
            recordedAnswers.push({
              method: response.request().method(),
              pathname: new URL(response.url()).pathname,
              status: response.status(),
              contentType: response.headers()['content-type'] ?? '',
            });
          }
        });

        const layoutRequests = recordLayoutRequests(page);
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);

        const sharedOrigin = new URL(SHARED_DECK_URL).origin;
        expect(
          recordedRequests.filter((url) => new URL(url).origin !== sharedOrigin),
          'every request stays on the shared deck origin',
        ).toEqual([]);
        for (const fontFile of [LIGHT_FONT_FILE, BOLD_FONT_FILE]) {
          const pathname = `/fonts/${fontFile}`;
          await expect
            .poll(() => recordedAnswers, { message: `the page requests ${pathname}` })
            .toContainEqual({
              method: GET_METHOD,
              pathname,
              status: OK_STATUS,
              contentType: FONT_CONTENT_TYPE,
            });
        }
        const licence = await page.request.get(new URL(LICENCE_PATH, SHARED_DECK_URL).href);
        expect(licence.status(), 'OFL.txt status').toBe(OK_STATUS);
        expect(licence.headers()['content-type'], 'OFL.txt content type').toBe(LICENCE_CONTENT_TYPE);
        expect(await licence.text(), 'OFL.txt text').toContain(LICENCE_MARKER);

        const fontProbe = await readFontFamilyProbe(page);
        const loadedWeights = fontProbe.faces
          .filter((face) => face.family === FONT_FAMILY && face.status === 'loaded')
          .map((face) => face.weight)
          .sort();
        expect(loadedWeights, 'both Saira Condensed faces are loaded').toEqual([LIGHT_WEIGHT, BOLD_WEIGHT]);
        expect(fontProbe.lightWidth, 'the Light width probe differs from the fallback').not.toBe(
          fontProbe.lightFallbackWidth,
        );
        expect(fontProbe.boldWidth, 'the Bold width probe differs from the fallback').not.toBe(
          fontProbe.boldFallbackWidth,
        );
        recording = false;

        const gearSlot = slotAt(page, layoutSlotIndex(GEAR_TOGGLE_TYPE));
        const decoupleSlot = slotAt(page, layoutSlotIndex(DECOUPLE_TOGGLE_TYPE));
        expectSairaFamily(
          await readTypography(gearSlot.locator(BUTTON_FACE_CAPTION_TAG)),
          'caption',
        );
        expectSairaFamily(
          await readTypography(decoupleSlot.locator(BUTTON_FACE_VALUE_TAG)),
          'value',
        );

        await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
        await awaitSharedDeckInState(page, OFFLINE_SLOT_STATE);
        const bandWord = await readTypography(
          gearSlot.locator(OFFLINE_BANNER_TAG).locator(BUTTON_FACE_VALUE_TAG),
        );
        expectSairaFamily(bandWord, 'band word');

        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);
        const qdriveSlot = slotAt(page, layoutSlotIndex(QUANTUM_TRAVEL_TYPE));
        const stateWordFamily = await pollForValue(
          page,
          () =>
            page.evaluate(
              ({ selectors }) => {
                const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
                const root = slot?.querySelector(selectors.rootSelector) ?? null;
                if (!(root instanceof HTMLElement)) {
                  return null;
                }
                const state = root.getAttribute(selectors.stateAttribute) ?? '';
                if (!selectors.stateWords.includes(state)) {
                  return null;
                }
                const value = root.querySelector(selectors.valueTag);
                return value === null ? null : getComputedStyle(value).fontFamily;
              },
              {
                selectors: {
                  slotTag: DECK_SLOT_TAG,
                  slotIndex: layoutSlotIndex(QUANTUM_TRAVEL_TYPE),
                  rootSelector: FACE_ROOT_SELECTOR,
                  stateAttribute: DATA_STATE_ATTRIBUTE,
                  valueTag: BUTTON_FACE_VALUE_TAG,
                  stateWords: [...QDRIVE_STATE_WORD_SET],
                },
              },
            ),
          'the QDRIVE tile shows a state word within one demo cycle',
        );
        expect(
          stateWordFamily.startsWith(`"${FONT_FAMILY}"`),
          `QDRIVE state word: Saira Condensed family "${stateWordFamily}"`,
        ).toBe(true);
        await expect(qdriveSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

        await enterEditMode(page);
        expectSairaFamily(
          await readTypography(page.locator(EDIT_MODE_INDICATOR_TAG)),
          'edit-mode indicator',
        );
        await openPickerForSlot(page, FIRST_SLOT_INDEX);
        expectSairaFamily(
          await readTypography(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`)),
          'picker heading',
        );
        expectSairaFamily(
          await readTypography(pickerOption(page, QUANTUM_TRAVEL_TYPE)),
          'picker option',
        );
        await page.keyboard.press('Escape');
        await expect(pickerDialog(page)).toBeHidden();
        await leaveEditMode(page);
        expect(layoutRequests.requests, 'the read-only shared demo saves no layout').toEqual([]);
      });

      test('AC 3: the digits use the large light-weight style and captions the smaller spaced uppercase style', async ({
        page,
      }) => {
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);

        const captionSize = captionSizePx(viewport.size);
        const valueSize = valueSizePx(viewport.size);
        for (const { index } of SHARED_ASSIGNED) {
          const captionLocator = slotAt(page, index).locator(BUTTON_FACE_CAPTION_TAG);
          const caption = await readTypography(captionLocator);
          const captionText = await captionLocator.textContent();
          const label = `shared slot ${index} caption`;
          expectSairaWeight(caption, BOLD_WEIGHT, label);
          expectPxClose(caption.fontSizePx, captionSize, `${label} size`);
          expect(
            requireValue(captionText, `${label} text`),
            `${label}: uppercase text`,
          ).toBe(requireValue(captionText, `${label} text`).toUpperCase());
          expect(caption.letterSpacingPx, `${label}: letter spacing`).toBeGreaterThan(0);
        }

        const decoupleSlot = slotAt(page, layoutSlotIndex(DECOUPLE_TOGGLE_TYPE));
        const decoupleValue = await readTypography(decoupleSlot.locator(BUTTON_FACE_VALUE_TAG));
        const decoupleCaption = await readTypography(decoupleSlot.locator(BUTTON_FACE_CAPTION_TAG));
        expectSairaWeight(decoupleValue, LIGHT_WEIGHT, 'shared decouple value');
        expectPxClose(decoupleValue.fontSizePx, valueSize, 'shared decouple value size');
        expect(
          decoupleValue.fontSizePx,
          `the value ${decoupleValue.fontSizePx}px is at least 1.5x the caption ${decoupleCaption.fontSizePx}px`,
        ).toBeGreaterThanOrEqual(1.5 * decoupleCaption.fontSizePx);

        const { extraPage, recordedErrors } = await openExtraPage(page);
        const harness = await openDeckViewHarness(extraPage);
        await harness.send(lookSnapshot(1, { gear: GEAR_DEPLOYED_STATE, ifcsCoupled: true }));
        const harnessDecouple = slotAt(extraPage, HARNESS_DECOUPLE_INDEX);
        const decoupleRoot = harnessDecouple.locator(BUTTON_ROOT_SELECTOR);
        await expect(decoupleRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'coupled');
        const harnessValue = await readTypography(harnessDecouple.locator(BUTTON_FACE_VALUE_TAG));
        const harnessCaption = await readTypography(harnessDecouple.locator(BUTTON_FACE_CAPTION_TAG));
        expectSairaWeight(harnessValue, LIGHT_WEIGHT, 'harness decouple value');
        expectPxClose(harnessValue.fontSizePx, valueSize, 'harness decouple value size');
        expectSairaWeight(harnessCaption, BOLD_WEIGHT, 'harness decouple caption');
        expect(
          requireValue(await harnessDecouple.locator(BUTTON_FACE_CAPTION_TAG).textContent(), 'harness caption text'),
          'harness caption: uppercase text',
        ).toBe(DECOUPLE_CAPTION);
        expect(harnessCaption.letterSpacingPx, 'harness caption letter spacing').toBeGreaterThan(0);
        expectPxClose(harnessCaption.fontSizePx, captionSize, 'harness caption size');
        expect(
          harnessValue.fontSizePx,
          `the harness value ${harnessValue.fontSizePx}px is at least 1.5x the caption ${harnessCaption.fontSizePx}px`,
        ).toBeGreaterThanOrEqual(1.5 * harnessCaption.fontSizePx);
        expect(recordedErrors).toEqual([]);
        await extraPage.close();
      });

      test('AC 4: the ring follows the state colour', async ({ page }) => {
        const harness = await openDeckViewHarness(page);
        await harness.send(
          ringStateSnapshot(1, {
            gear: GEAR_DEPLOYED_STATE,
            operatorMode: 'flight',
            hydrogenFuel: NORMAL_FUEL_RATIO,
            quantumFuel: LOW_FUEL_RATIO,
          }),
        );
        await expect(slotAt(page, 0).locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          GEAR_DEPLOYED_STATE,
        );
        await expect(slotAt(page, 1).locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          ACTIVE_STATE,
        );
        await expect(slotAt(page, 2).locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          INACTIVE_STATE,
        );
        await expect(faceRootAt(page, 3)).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_NORMAL_STATE);
        await expect(faceRootAt(page, 4)).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_LOW_STATE);
        await expect(slotAt(page, 5).locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          'coupled',
        );
        await expect(slotAt(page, 6)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);

        await expectStateRing(page, 0, GREEN_HEX, 'gear deployed', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(page, 1, GREEN_HEX, 'operator active', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(page, 2, CAPTION_COLOR_HEX, 'operator inactive', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(page, 3, CYAN_HEX, 'fuel normal', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(page, 4, ORANGE_HEX, 'fuel low', GRAPHIC_MIN_CONTRAST);

        await harness.send(
          ringStateSnapshot(2, {
            gear: null,
            operatorMode: null,
            hydrogenFuel: CRITICAL_FUEL_RATIO,
            quantumFuel: NORMAL_FUEL_RATIO,
          }),
        );
        await expect(slotAt(page, 0).locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          UNAVAILABLE_STATE,
        );
        await expect(faceRootAt(page, 3)).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_CRITICAL_STATE);
        await expect(faceRootAt(page, 4)).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_NORMAL_STATE);

        await expectStateRing(page, 0, SLOT_EDGE_TOKEN, 'gear unavailable', 0);
        await expectStateRing(page, 3, RED_HEX, 'fuel critical', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(page, 4, CYAN_HEX, 'quantum fuel normal', GRAPHIC_MIN_CONTRAST);
        const gearValue = await readTypography(slotAt(page, 0).locator(BUTTON_FACE_VALUE_TAG));
        expect(gearValue.color, 'the unavailable gear shows the muted em dash').toBe(MUTED_COLOUR);
        expectSairaWeight(gearValue, LIGHT_WEIGHT, 'unavailable gear value');

        const placeholder = await readTileLook(slotAt(page, 6));
        expect(placeholder.slotState).toBe(EMPTY_SLOT_STATE);
        expect(placeholder.slotRingColour, 'placeholder ring colour').toBe(PLACEHOLDER_RING_COLOUR);
        expect(placeholder.slotOpacity, 'placeholder opacity').toBeCloseTo(EMPTY_OPACITY, 5);
        const placeholderRatio = contrastOnGlass(PLACEHOLDER_RING_COLOUR, {
          tileOpacity: placeholder.slotOpacity,
        });
        expect(
          placeholderRatio,
          `the placeholder ring stays muted at ${placeholderRatio.toFixed(2)}:1`,
        ).toBeLessThan(GRAPHIC_MIN_CONTRAST);
      });

      test('AC 5: the placeholder, edit mode and picker follow the look', async ({ page }) => {
        const layoutRequests = recordLayoutRequests(page);
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);

        const placeholderIndex = requireValue(SHARED_PLACEHOLDER_INDEX, 'shared placeholder index');
        const placeholder = await readTileLook(slotAt(page, placeholderIndex));
        expect(placeholder.slotState, 'the empty placeholder stays empty').toBe(EMPTY_SLOT_STATE);
        expect(placeholder.slotBackground, 'placeholder tile surface').toBe(GLASS_FILL);
        expect(placeholder.slotRingColour, 'placeholder muted ring').toBe(PLACEHOLDER_RING_COLOUR);
        expect(placeholder.slotOpacity, 'placeholder dimming').toBeCloseTo(EMPTY_OPACITY, 5);

        const radiusPx = tileRadiusPx(viewport.size);
        await enterEditMode(page);
        const indicator = page.locator(EDIT_MODE_INDICATOR_TAG);
        await expect(indicator, 'edit-mode indicator text').toHaveText(EDIT_MODE_TEXT);
        const indicatorStyle = await readTypography(indicator);
        expectSairaWeight(indicatorStyle, BOLD_WEIGHT, 'edit-mode indicator');
        expect(indicatorStyle.color, 'edit-mode indicator caution colour').toBe(CAUTION_COLOUR);

        for (const slotIndex of [FIRST_SLOT_INDEX, placeholderIndex]) {
          const overlay = await readSlotAfter(slotAt(page, slotIndex));
          const label = `edit ring slot ${slotIndex}`;
          expect(overlay.content, `${label}: content`).not.toBe('none');
          expect(overlay.borderStyle, `${label}: style`).toBe('dashed');
          expect(overlay.borderColour, `${label}: colour`).toBe(CAUTION_COLOUR);
          expect(
            Math.abs(overlay.radiusPx - radiusPx),
            `${label}: radius ${overlay.radiusPx}px against the tile radius ${radiusPx}px`,
          ).toBeLessThanOrEqual(RADIUS_TOLERANCE_PX);
        }

        await page.keyboard.press('Tab');
        const afterSettings = await page.evaluate(() => document.activeElement?.localName ?? '');
        expect(afterSettings, 'Tab leaves the page from the last focusable Settings button').toBe('body');
        for (let slotIndex = 0; slotIndex < SLOT_COUNT; slotIndex += 1) {
          await page.keyboard.press('Tab');
          const editButton = slotEditButton(slotAt(page, slotIndex));
          const label = `edit button ${slotIndex}`;
          await expect(editButton, `${label} is reachable by Tab`).toBeFocused();
          const outline = await readOutline(editButton);
          expect(outline.style, `${label}: outline style`).toBe(OUTLINE_STYLE);
          expect(outline.width, `${label}: outline width`).toBe(OUTLINE_WIDTH);
          expect(outline.colour, `${label}: outline colour`).toBe(OUTLINE_COLOUR);
          expectInsideOutlineOffset(outline.offset, viewport.size, label);
          const slotBox = await boxOf(slotAt(page, slotIndex));
          const editButtonBox = await boxOf(editButton);
          const inset = outlineOffsetMagnitudePx(outline.offset) + OUTLINE_WIDTH_PX;
          expect(
            isInside(insetBox(editButtonBox, inset), slotBox, BOX_TOLERANCE_PX),
            `${label}: the outline band lies inside the slot`,
          ).toBe(true);
        }

        await openPickerForSlot(page, FIRST_SLOT_INDEX);
        const heading = await readTypography(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`));
        const option = await readTypography(pickerOption(page, QUANTUM_TRAVEL_TYPE));
        expectSairaWeight(heading, BOLD_WEIGHT, 'picker heading');
        expectSairaWeight(option, BOLD_WEIGHT, 'picker option');
        const picker = await readPickerSurfaces(page);
        expect(picker.dialogBackground, 'picker dialog surface').toBe(GLASS_DIALOG_FILL);
        expect(
          Math.abs(picker.dialogRadiusPx - radiusPx),
          `picker dialog radius ${picker.dialogRadiusPx}px against the tile radius ${radiusPx}px`,
        ).toBeLessThanOrEqual(RADIUS_TOLERANCE_PX);
        expect(picker.optionBackground, 'picker option surface').toBe(GLASS_OPTION_FILL);
        await page.keyboard.press('Escape');
        await expect(pickerDialog(page)).toBeHidden();
        await leaveEditMode(page);
        expect(layoutRequests.requests, 'the read-only shared demo saves no layout').toEqual([]);
      });

      test('AC 6: contrast and accessibility hold', async ({ page }) => {
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);

        const surfaces = await readSurfaceStyles(page);
        const tileBackground = requireValue(surfaces.slotBackgrounds[0], 'shared tile background');
        expect(tileBackground, 'shared tile background').toBe(GLASS_FILL);
        const tokens = await readStyleTokens(
          page,
          CONTRAST_CHECKPOINTS.map((entry) => entry.token),
        );
        for (const entry of CONTRAST_CHECKPOINTS) {
          const measured = requireValue(tokens[entry.token], `${entry.name} token`);
          expect(measured, `${entry.name}: measured ${entry.token}`).toBe(entry.hex);
          const ratio = contrastOnGlass(rgbStringOf(measured));
          expect(
            ratio,
            `${entry.name} ${measured} contrast on the glass tile is ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(entry.minimum);
          expect(
            Math.abs(ratio - entry.expected),
            `${entry.name} ${measured} contrast on the tile is ${ratio.toFixed(2)}:1 against ${entry.expected}:1`,
          ).toBeLessThanOrEqual(CONTRAST_EXPECTATION_TOLERANCE);
        }

        const settingsButton = page.getByRole('button', { name: 'Settings' });
        await expect(settingsButton).toHaveCount(1);
        await expect(settingsButton).toHaveAccessibleName('Settings');
        await expect(page.getByRole('button', { name: /^GEAR (RETRACTED|DEPLOYING|DEPLOYED|RETRACTING|NO DATA)$/ })).toHaveCount(1);
        await expect(
          page.getByRole('button', { name: /^DECOUPLE (COUPLED|DECOUPLED|NO DATA)$/ }),
        ).toHaveCount(1);
        for (const entry of OPERATOR_MODE_ENTRIES) {
          await expect(
            page.getByRole('button', { name: new RegExp(`^${entry.caption} (ACTIVE|INACTIVE)$`) }),
            `${entry.mode} tile accessible name`,
          ).toHaveCount(1);
        }

        await page.evaluate(() => {
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        });
        const gearRoot = slotAt(page, layoutSlotIndex(GEAR_TOGGLE_TYPE)).locator(BUTTON_ROOT_SELECTOR);
        await page.keyboard.press('Tab');
        await expect(gearRoot, 'the first Tab stop is the GEAR tile').toBeFocused();
        const outline = await readOutline(gearRoot);
        expect(outline.style, 'focused tile outline style').toBe(OUTLINE_STYLE);
        expect(outline.width, 'focused tile outline width').toBe(OUTLINE_WIDTH);
        expect(outline.colour, 'focused tile outline colour').toBe(OUTLINE_COLOUR);
        expectInsideOutlineOffset(outline.offset, viewport.size, 'focused tile');
        const gearSlotBox = await boxOf(slotAt(page, layoutSlotIndex(GEAR_TOGGLE_TYPE)));
        const gearRootBox = await boxOf(gearRoot);
        const gearInset = outlineOffsetMagnitudePx(outline.offset) + OUTLINE_WIDTH_PX;
        expect(
          isInside(insetBox(gearRootBox, gearInset), gearSlotBox, BOX_TOLERANCE_PX),
          'the focus outline band lies inside the slot',
        ).toBe(true);

        const decoupleRoot = slotAt(page, layoutSlotIndex(DECOUPLE_TOGGLE_TYPE)).locator(
          BUTTON_ROOT_SELECTOR,
        );
        await page.keyboard.press('Tab');
        await expect(decoupleRoot, 'the second Tab stop is the DECOUPLE tile').toBeFocused();
        const firstOperatorRoot = slotAt(
          page,
          layoutSlotIndex(`${OPERATOR_MODE_TYPE_PREFIX}flight`),
        ).locator(BUTTON_ROOT_SELECTOR);
        await page.keyboard.press('Tab');
        await expect(firstOperatorRoot, 'the third Tab stop is the first operator tile').toBeFocused();

        const { extraPage, recordedErrors } = await openExtraPage(page);
        const harness = await openDeckViewHarness(extraPage);
        await harness.send(
          lookSnapshot(1, {
            gear: GEAR_DEPLOYED_STATE,
            ifcsCoupled: true,
            hydrogenFuel: 0.7,
          }),
        );
        const decoupleSlot = slotAt(extraPage, HARNESS_DECOUPLE_INDEX);
        await expect(decoupleSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          'coupled',
        );
        await expect(faceRootAt(extraPage, HARNESS_H2_INDEX)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          FUEL_NORMAL_STATE,
        );
        const decoupleLook = await readTileLook(decoupleSlot);
        expect(decoupleLook.slotBackground, 'harness tile glass fill').toBe(GLASS_FILL);
        const captionColour = (await readTypography(decoupleSlot.locator(BUTTON_FACE_CAPTION_TAG))).color;
        expect(captionColour, 'measured caption colour').toBe(CAPTION_COLOUR);
        const captionRatio = contrastOnGlass(captionColour, {
          tileOpacity: decoupleLook.slotOpacity,
          sheened: true,
        });
        expect(
          captionRatio,
          `measured caption ${captionColour} contrast ${captionRatio.toFixed(2)}:1 on the glass tile`,
        ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);

        const fuelSlot = slotAt(extraPage, HARNESS_H2_INDEX);
        const fuelLook = await readTileLook(fuelSlot);
        const fuelValueColour = (await readTypography(fuelSlot.locator(FUEL_VALUE_TAG))).color;
        expect(fuelValueColour, 'measured value colour').toBe(VALUE_COLOUR);
        const valueRatio = contrastOnGlass(fuelValueColour, { tileOpacity: fuelLook.slotOpacity });
        expect(
          valueRatio,
          `measured value ${fuelValueColour} contrast ${valueRatio.toFixed(2)}:1 on the glass tile`,
        ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);

        await expectStateRing(extraPage, HARNESS_GEAR_INDEX, GREEN_HEX, 'harness gear deployed', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(extraPage, HARNESS_H2_INDEX, CYAN_HEX, 'harness fuel normal', GRAPHIC_MIN_CONTRAST);
        await expectStateRing(extraPage, HARNESS_DECOUPLE_INDEX, GREEN_HEX, 'harness decouple coupled', GRAPHIC_MIN_CONTRAST);

        await harness.send(lookSnapshot(2, { withVehicle: false }));
        await expect(slotAt(extraPage, HARNESS_GEAR_INDEX).locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          UNAVAILABLE_STATE,
        );
        const mutedLook = await readTileLook(slotAt(extraPage, HARNESS_GEAR_INDEX));
        expect(mutedLook.slotBackground, 'harness muted tile glass fill').toBe(GLASS_FILL);
        const mutedColour = (
          await readTypography(slotAt(extraPage, HARNESS_GEAR_INDEX).locator(BUTTON_FACE_VALUE_TAG))
        ).color;
        expect(mutedColour, 'measured muted colour').toBe(MUTED_COLOUR);
        const mutedRatio = contrastOnGlass(mutedColour, { tileOpacity: mutedLook.slotOpacity });
        expect(
          mutedRatio,
          `measured muted ${mutedColour} contrast ${mutedRatio.toFixed(2)}:1 on the glass tile`,
        ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
        expect(recordedErrors).toEqual([]);
        await extraPage.close();
      });
    });

    test.describe('DeckLook User Story 3 - offline bottom band', () => {
      test('AC 1: an offline tile shows its caption at the top and the OFFLINE band across the bottom', async ({
        page,
      }) => {
        const { firstSnapshot } = watchStateSocket(page);
        await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
        const snapshot = await firstSnapshot;
        expectSnapshotShape(snapshot);
        expect(snapshot.state.game.connection).toBe('offline');
        expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);
        await awaitSharedDeckInState(page, OFFLINE_SLOT_STATE);
        const bandLineHeight = offlineBandLineHeightPx(viewport.size);

        for (const tile of SHARED_OFFLINE_TILES) {
          const slot = slotAt(page, tile.slotIndex);
          const label = `${tile.caption} tile`;
          await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
          const banner = slot.locator(OFFLINE_BANNER_TAG);
          await expect(banner, label).toHaveText(`${tile.caption} ${OFFLINE_WORD}`);
          await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(tile.caption);
          await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(OFFLINE_WORD);

          const report: OfflineBannerReport = await readOfflineBanner(slot);
          expectOfflineBandSpansSlot(report, label);
          expect(report.wordBackground, `${label}: band colour`).toBe(BAND_BACKGROUND);
          expect(report.wordColor, `${label}: band word colour`).toBe(BAND_WORD_COLOUR);
          expect(report.bandLine.content, `${label}: band line content`).not.toBe('none');
          expect(report.bandLine.backgroundColor, `${label}: band line colour`).toBe(
            BAND_LINE_COLOUR,
          );
          expect(
            Math.abs(report.bandLine.topPx),
            `${label}: band line top ${report.bandLine.topPx}px at the band top edge`,
          ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
          expect(
            Math.abs(report.bandLine.heightPx - bandLineHeight),
            `${label}: band line height ${report.bandLine.heightPx}px against the ${bandLineHeight}px line token`,
          ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
          expect(
            Math.abs(report.bandLine.widthPx - report.band.width),
            `${label}: band line width ${report.bandLine.widthPx}px against the band width ${report.band.width}px`,
          ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
          expect(
            report.caption.y + report.caption.height,
            `${label}: caption bottom ${report.caption.y + report.caption.height} above band top ${report.band.y}`,
          ).toBeLessThanOrEqual(report.band.y + BOX_TOLERANCE_PX);

          const wordText = await readWordText(slot);
          expect(wordText.text, `${label}: word text`).toBe(OFFLINE_WORD);
          expect(wordText.lineCount, `${label}: word lines`).toBe(1);
          expect(wordText.whiteSpace, `${label}: word white-space`).toBe('nowrap');
          expect(
            isInside(report.word, report.band, BOX_TOLERANCE_PX),
            `${label}: the word text lies inside the band`,
          ).toBe(true);
        }
      });

      test('AC 2: the offline tile is dimmed, holds no plugin DOM or button, and tapping sends nothing', async ({
        page,
      }) => {
        const actionRequests = recordActionRequests(page);
        const { firstSnapshot } = watchStateSocket(page);
        await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
        await firstSnapshot;
        await awaitSharedDeckInState(page, OFFLINE_SLOT_STATE);
        const ringWidth = ringWidthPx(viewport.size);

        for (const { index, type } of SHARED_ASSIGNED) {
          const slot = slotAt(page, index);
          const label = `${type} slot ${index}`;
          await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
          await expect(slot.locator(DECK_BUTTON_TAG), `${label}: no deck-button`).toHaveCount(0);
          await expect(slot.locator('button'), `${label}: no button`).toHaveCount(0);
          await expect(slot.locator(BUTTON_FACE_TAG), `${label}: no button-face`).toHaveCount(0);
          const report = await readOfflineBanner(slot);
          expect(report.surface.tileOpacity, `${label}: slot opacity`).toBeCloseTo(OFFLINE_OPACITY, 5);
          const ringReport = await readBannerRing(slot);
          const ring = parseRing(ringReport.boxShadow);
          expect(ringReport.content, `${label}: banner ring content`).not.toBe('none');
          expect(ring.inset, `${label}: banner ring is inset`).toBe(true);
          expect(ring.colour, `${label}: banner ring colour`).toBe(PLACEHOLDER_RING_COLOUR);
          expect(
            Math.abs(ring.spreadPx - ringWidth),
            `${label}: banner ring width ${ring.spreadPx}px against ${ringWidth}px`,
          ).toBeLessThanOrEqual(RING_TOLERANCE_PX);
          expect(ringReport.pointerEvents, `${label}: banner ring pointer events`).toBe('none');
        }

        for (const tile of [
          { slotIndex: layoutSlotIndex(QUANTUM_TRAVEL_TYPE), caption: QDRIVE_CAPTION },
          { slotIndex: layoutSlotIndex(H2_FUEL_TYPE), caption: H2_FUEL_CAPTION },
          { slotIndex: layoutSlotIndex(QT_FUEL_TYPE), caption: QT_FUEL_CAPTION },
        ]) {
          await slotAt(page, tile.slotIndex).tap();
          await slotAt(page, tile.slotIndex).click();
        }
        await page.waitForTimeout(NEGATIVE_SETTLE_MS);
        expect(actionRequests.requests, 'offline taps send no action').toEqual([]);
        expect(await page.locator(ACTION_WARNING_TAG).count(), 'no refusal warning appears').toBe(0);
      });

      test('AC 3: an empty placeholder shows no band and stays a placeholder', async ({ page }) => {
        const harness = await openDeckViewHarness(page);
        const slots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
        await harness.send(offlineStateSnapshot({ revision: 1, slots }));

        const assignedSlot = slotAt(page, FIRST_SLOT_INDEX);
        await expect(assignedSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        await expect(assignedSlot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
        await expect(assignedSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(`${GEAR_CAPTION} ${OFFLINE_WORD}`);

        await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
        for (let slotIndex = FIRST_SLOT_INDEX + 1; slotIndex < SLOT_COUNT; slotIndex += 1) {
          const placeholder = slotAt(page, slotIndex);
          await expect(placeholder, `slot ${slotIndex}`).toHaveAttribute(
            DATA_STATE_ATTRIBUTE,
            EMPTY_SLOT_STATE,
          );
          await expect(placeholder.locator(OFFLINE_BANNER_TAG), `slot ${slotIndex}: no band`).toHaveCount(0);
          expect(
            await placeholder.evaluate((element) => element.childElementCount),
            `slot ${slotIndex}: no children`,
          ).toBe(0);
        }
      });

      test('AC 4: a reconnect removes the band and shows the live button again', async ({ page }) => {
        const harness = await openDeckViewHarness(page);
        const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
        await harness.send(
          onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
        );
        const slot = slotAt(page, FIRST_SLOT_INDEX);
        await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');

        await harness.send(offlineStateSnapshot({ revision: 2, slots }));
        await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
        await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
        await expect(slot.locator(BUTTON_FACE_TAG)).toHaveCount(0);
        await expect(slot.locator('button')).toHaveCount(0);
        expectOfflineBandSpansSlot(await readOfflineBanner(slot), 'offline flip');

        await harness.send(
          onlineStateSnapshot({ revision: 3, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
        );
        await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
        await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(1);
        await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.5');

        const { extraPage, recordedErrors } = await openExtraPage(page);
        await openDeckAt(extraPage, OFFLINE_SHARED_DECK_URL);
        const fuelSlot = slotAt(extraPage, layoutSlotIndex(H2_FUEL_TYPE));
        await expect(fuelSlot.locator(OFFLINE_BANNER_TAG)).toBeVisible();
        await extraPage.reload();
        await expect(fuelSlot.locator(OFFLINE_BANNER_TAG)).toBeVisible();
        await expect(fuelSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        await expect(extraPage.locator(OFFLINE_BANNER_TAG)).toHaveCount(SHARED_ASSIGNED.length);
        const reloaded = await readOfflineBanner(fuelSlot);
        expect(reloaded.wordBackground, 'reloaded band colour').toBe(BAND_BACKGROUND);
        expect(reloaded.wordColor, 'reloaded band word colour').toBe(BAND_WORD_COLOUR);
        expectOfflineBandSpansSlot(reloaded, 'reloaded shared offline deck');
        expect(recordedErrors).toEqual([]);
        await extraPage.close();
      });

      test('AC 5: the band word meets its contrast threshold and the dimmed caption keeps 4.5:1', async ({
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
          `the ${report.wordFontSizePx}px ${report.wordFontWeight} band word threshold`,
        ).toBe(TEXT_MIN_CONTRAST);
        const wordRatio = contrastOnGlassBandWord(report.wordColor, report.wordBackground, {
          tileOpacity: report.surface.tileOpacity,
          bannerOpacity: report.bannerOpacity,
        });
        expect(
          wordRatio,
          `band word ${report.wordColor} on ${report.wordBackground} contrast ${wordRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(threshold);
        const captionRatio = contrastOnGlassOfflineCaption(report.captionColor, {
          tileOpacity: report.surface.tileOpacity,
          bannerOpacity: report.bannerOpacity,
        });
        expect(
          captionRatio,
          `offline caption ${report.captionColor} on the glass tile contrast ${captionRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);

        await enterEditMode(page);
        const editReport = await readOfflineBanner(slot);
        expect(editReport.surface.tileOpacity, 'slot opacity in edit mode').toBe(1);
        expect(editReport.bannerOpacity, 'banner opacity in edit mode').toBeCloseTo(OFFLINE_OPACITY, 5);
        const editWordRatio = contrastOnGlassBandWord(
          editReport.wordColor,
          editReport.wordBackground,
          { tileOpacity: editReport.surface.tileOpacity, bannerOpacity: editReport.bannerOpacity },
        );
        expect(
          editWordRatio,
          `edit mode band word ${editReport.wordColor} at banner opacity ${editReport.bannerOpacity} contrast ${editWordRatio.toFixed(2)}:1 over the glass tile`,
        ).toBeGreaterThanOrEqual(
          wordMinimumContrast(editReport.wordFontSizePx, editReport.wordFontWeight),
        );
        const editCaptionRatio = contrastOnGlassOfflineCaption(editReport.captionColor, {
          tileOpacity: editReport.surface.tileOpacity,
          bannerOpacity: editReport.bannerOpacity,
        });
        expect(
          editCaptionRatio,
          `edit mode caption ${editReport.captionColor} at banner opacity ${editReport.bannerOpacity} contrast ${editCaptionRatio.toFixed(2)}:1 on the glass tile`,
        ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
      });
    });

    test.describe('DeckLook User Story 4 - display variants', () => {
      test('AC 1: the Quantum Travel tile shows ETA and distance in the large digit style and the state word in the label style', async ({
        page,
      }) => {
        const { extraPage, recordedErrors } = await openExtraPage(page);
        const harness = await openDeckViewHarness(extraPage);
        const harnessSlots = slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE);
        await harness.send(
          onlineStateSnapshot({
            revision: 1,
            slots: harnessSlots,
            quantumTravel: TRAVELING_QUANTUM_TRAVEL,
          }),
        );
        const harnessSlot = slotAt(extraPage, FIRST_SLOT_INDEX);
        const harnessFace = harnessSlot.locator(FACE_ROOT_SELECTOR);
        await expect(harnessFace).toHaveAttribute(DATA_STATE_ATTRIBUTE, TRAVELING_STATE);
        await expect(harnessFace.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
        const harnessValues = harnessFace.locator(BUTTON_FACE_VALUE_TAG);
        await expect(harnessValues).toHaveCount(2);
        await expect(harnessValues).toHaveText([ETA_TEXT, DISTANCE_TEXT]);
        const eta = await readTypography(harnessValues.nth(0));
        const distance = await readTypography(harnessValues.nth(1));
        expectValueTypography(
          eta,
          qdriveValueSizePx(viewport.size),
          VALUE_COLOUR,
          'QDRIVE traveling ETA',
        );
        expectValueTypography(
          distance,
          qdriveSecondarySizePx(viewport.size),
          VALUE_COLOUR,
          'QDRIVE traveling distance',
        );
        expect(distance.fontSizePx, 'the distance is smaller than the ETA').toBeLessThan(
          eta.fontSizePx,
        );

        let revision = 2;
        for (const [phase, word] of QDRIVE_STATE_WORDS) {
          await harness.send(
            onlineStateSnapshot({
              revision,
              slots: harnessSlots,
              quantumTravel: { phase, etaSeconds: null, remainingDistanceM: null },
            }),
          );
          revision += 1;
          await expect(harnessFace, phase).toHaveAttribute(DATA_STATE_ATTRIBUTE, phase);
          const stateValues = harnessFace.locator(BUTTON_FACE_VALUE_TAG);
          await expect(stateValues, phase).toHaveCount(1);
          await expect(stateValues, phase).toHaveText([word]);
          const wordStyle = await readTypography(stateValues.nth(0));
          expectSairaWeight(wordStyle, BOLD_WEIGHT, `QDRIVE ${phase}`);
          expectPxClose(wordStyle.fontSizePx, labelSizePx(viewport.size), `QDRIVE ${phase} label size`);
          expect(wordStyle.letterSpacingPx, `QDRIVE ${phase} letter spacing`).toBeGreaterThan(0);
          expect(wordStyle.color, `QDRIVE ${phase} accent colour`).toBe(CYAN_COLOUR);
        }
        expect(recordedErrors).toEqual([]);
        await extraPage.close();

        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);
        const qdriveIndex = layoutSlotIndex(QUANTUM_TRAVEL_TYPE);
        await expect
          .poll(() => isQdriveShowingValue(page, qdriveIndex), {
            timeout: VALUE_BUDGET_MS,
            intervals: [SAMPLE_INTERVAL_MS],
            message: 'the QDRIVE tile shows a value within 1000 ms of the first snapshot',
          })
          .toBe(true);

        const samples = await collectQdriveSamples(
          page,
          qdriveIndex,
          OBSERVATION_WINDOW_MS,
          SAMPLE_INTERVAL_MS,
        );
        expect(samples.length, 'the observation loop takes at least 100 samples').toBeGreaterThanOrEqual(
          MIN_SAMPLE_COUNT,
        );
        const seenShapes = new Set<string>();
        for (const [sampleIndex, sample] of samples.entries()) {
          const shapeKey = `${sample.state} ${QDRIVE_CAPTION} ${sample.values.map((value) => value.text).join(' ')}`;
          const where = `sample ${sampleIndex}: ${shapeKey}`;
          expect(
            QDRIVE_CYCLE_SHAPES.some((shape) => qdriveShapeKey(shape) === shapeKey),
            `${where} equals an agreed demo cycle shape`,
          ).toBe(true);
          seenShapes.add(shapeKey);
          if (sample.state === TRAVELING_STATE) {
            expect(sample.values, `${where}: two traveling value lines`).toHaveLength(2);
            const [etaSample, distanceSample] = sample.values;
            const etaValue = requireValue(etaSample, `${where} ETA`);
            const distanceValue = requireValue(distanceSample, `${where} distance`);
            expect(etaValue.fontWeight, `${where}: ETA weight`).toBe(LIGHT_WEIGHT);
            expectPxClose(
              etaValue.fontSizePx,
              qdriveValueSizePx(viewport.size),
              `${where}: ETA size`,
            );
            expect(etaValue.color, `${where}: ETA colour`).toBe(VALUE_COLOUR);
            expect(distanceValue.fontWeight, `${where}: distance weight`).toBe(LIGHT_WEIGHT);
            expectPxClose(
              distanceValue.fontSizePx,
              qdriveSecondarySizePx(viewport.size),
              `${where}: distance size`,
            );
            expect(distanceValue.color, `${where}: distance colour`).toBe(VALUE_COLOUR);
            expect(distanceValue.fontSizePx, `${where}: distance smaller than ETA`).toBeLessThan(
              etaValue.fontSizePx,
            );
          } else if (sample.state === UNAVAILABLE_STATE) {
            expect(sample.values).toHaveLength(1);
            expect(sample.values[0]?.text, where).toBe(NO_DATA_TEXT);
          } else {
            expect(sample.values, `${where}: one state word`).toHaveLength(1);
            const wordSample = requireValue(sample.values[0], `${where} state word`);
            expect(wordSample.text, where).toBe(stateWordOf(sample.state));
            expect(wordSample.fontWeight, `${where}: state word weight`).toBe(BOLD_WEIGHT);
            expectPxClose(
              wordSample.fontSizePx,
              labelSizePx(viewport.size),
              `${where}: state word label size`,
            );
            expect(wordSample.color, `${where}: state word colour`).toBe(CYAN_COLOUR);
          }
        }
        expect(
          [...seenShapes].sort(),
          'the observation window sees all eight agreed demo cycle shapes',
        ).toEqual(QDRIVE_CYCLE_SHAPES.map(qdriveShapeKey).sort());
      });

      test('AC 2: the fuel tiles keep the E-F arc style and the agreed thresholds, colours and em dash cases', async ({
        page,
      }) => {
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);
        const h2Index = layoutSlotIndex(H2_FUEL_TYPE);
        const qtIndex = layoutSlotIndex(QT_FUEL_TYPE);
        await expect
          .poll(() => fuelTilesShowingValues(page, [h2Index, qtIndex]), {
            timeout: VALUE_BUDGET_MS,
            intervals: [SAMPLE_INTERVAL_MS],
            message: 'both fuel tiles show a level or the em dash within 1000 ms of the first snapshot',
          })
          .toBe(true);

        const samples = await collectFuelSamples(
          page,
          h2Index,
          qtIndex,
          OBSERVATION_WINDOW_MS,
          SAMPLE_INTERVAL_MS,
        );
        expect(samples.length, 'the observation loop takes at least 100 samples').toBeGreaterThanOrEqual(
          MIN_SAMPLE_COUNT,
        );
        const seenReadings: Record<'h2' | 'qt', Set<string>> = { h2: new Set(), qt: new Set() };
        for (const [sampleIndex, sample] of samples.entries()) {
          for (const side of ['h2', 'qt'] as const) {
            const tick = sample[side];
            const where = `${side} sample ${sampleIndex}: ${JSON.stringify(tick)}`;
            expect(tick.valueText, where).toMatch(VALUE_TEXT_PATTERN);
            expect(tick.valueFontWeight, `${where}: value weight`).toBe(LIGHT_WEIGHT);
            if (tick.valueText === NO_DATA_TEXT) {
              expect(tick.state, `${where}: em dash state`).toBe(FUEL_UNAVAILABLE_STATE);
              expect(tick.hasArt, `${where}: em dash shows no art`).toBe(false);
              expect(tick.fill, `${where}: em dash keeps no fill`).toBeNull();
              expect(tick.accent, `${where}: em dash accent`).toBe(SLOT_EDGE_TOKEN);
              seenReadings[side].add(`${NO_DATA_TEXT} ${FUEL_UNAVAILABLE_STATE}`);
              continue;
            }
            const percent = Number.parseInt(tick.valueText, 10);
            const level = levelOfPercent(percent);
            expect(tick.state, `${where}: state matches the printed percent`).toBe(level);
            expect(tick.hasArt, `${where}: a reading shows the arc art`).toBe(true);
            const fill = requireValue(tick.fill, `${where} fill`);
            expect(fill, `${where}: fill equals the printed percent over 100`).toBeCloseTo(
              percent / 100,
              5,
            );
            const sweep = requireValue(tick.sweepDegrees, `${where} arc sweep`);
            expect(
              Math.abs(sweep - (percent / 100) * SWEEP_DEGREES_AT_FULL),
              `${where}: arc sweep ${sweep}deg against ${(percent / 100) * SWEEP_DEGREES_AT_FULL}deg`,
            ).toBeLessThanOrEqual(SWEEP_TOLERANCE_DEGREES);
            const accentHex = accentHexForLevel(level);
            expect(tick.accent, `${where}: accent colour`).toBe(accentHex);
            expect(tick.arcColor, `${where}: arc colour`).toBe(accentHex);
            seenReadings[side].add(`${tick.valueText} ${level}`);
          }
        }
        expect(
          [...seenReadings.h2].some((reading) => reading.endsWith(` ${FUEL_NORMAL_STATE}`)),
          'the H2 tile shows a normal reading within the observation window',
        ).toBe(true);
        expect(seenReadings.h2.has(`22% ${FUEL_LOW_STATE}`), 'the H2 tile shows 22% low').toBe(true);
        expect(
          seenReadings.h2.has(`${NO_DATA_TEXT} ${FUEL_UNAVAILABLE_STATE}`),
          'the H2 tile shows the em dash',
        ).toBe(true);
        expect(
          [...seenReadings.qt].some((reading) => reading.endsWith(` ${FUEL_NORMAL_STATE}`)),
          'the QT tile shows a normal reading within the observation window',
        ).toBe(true);
        expect(seenReadings.qt.has(`8% ${FUEL_CRITICAL_STATE}`), 'the QT tile shows 8% critical').toBe(
          true,
        );
        expect(
          seenReadings.qt.has(`${NO_DATA_TEXT} ${FUEL_UNAVAILABLE_STATE}`),
          'the QT tile shows the em dash',
        ).toBe(true);

        const { extraPage, recordedErrors } = await openExtraPage(page);
        const harness = await openDeckViewHarness(extraPage);
        const harnessSlots = emptySlots();
        harnessSlots[0] = H2_FUEL_TYPE;
        harnessSlots[1] = QT_FUEL_TYPE;
        await harness.send(
          onlineStateSnapshot({
            revision: 1,
            slots: harnessSlots,
            hydrogenFuel: FULL_FUEL_RATIO,
            quantumFuel: FULL_FUEL_RATIO,
          }),
        );
        for (const slotIndex of [0, 1]) {
          const slot = slotAt(extraPage, slotIndex);
          await expect(slot.locator(FACE_ROOT_SELECTOR)).toHaveAttribute(
            DATA_STATE_ATTRIBUTE,
            FUEL_NORMAL_STATE,
          );
          await expect(slot.locator(FUEL_VALUE_TAG)).toHaveText('100%');
          const fit = await readFuelFit(slot, FUEL_FIT_SELECTORS);
          const label = `fuel 100% slot ${slotIndex}`;
          expectFuelDialFits(fit, label);
          const dial = requireValue(fit.dial, `${label} dial`);
          expect(fit.ends, `${label}: two E-F ends`).toHaveLength(2);
          for (const [endIndex, end] of fit.ends.entries()) {
            expect(
              isInside(end, dial, BOX_TOLERANCE_PX),
              `${label}: fuel end ${endIndex} lies inside the dial`,
            ).toBe(true);
            expect(
              isInside(end, fit.content, BOX_TOLERANCE_PX),
              `${label}: fuel end ${endIndex} lies inside the content box`,
            ).toBe(true);
          }
        }
        expect(recordedErrors).toEqual([]);
        await extraPage.close();
      });

      test('AC 3: the gear, decouple and operator tiles follow the sheet', async ({ page }) => {
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);

        const samples = await collectLookSamples(page, OBSERVATION_WINDOW_MS, SAMPLE_INTERVAL_MS);
        expect(samples.length, 'the observation loop takes at least 100 samples').toBeGreaterThanOrEqual(
          MIN_SAMPLE_COUNT,
        );
        const valueSize = valueSizePx(viewport.size);
        const gearStates = new Set<string>();
        const decoupleStates = new Set<string>();
        const activeOperatorTypes = new Set<string>();
        let sawNoActiveOperator = false;

        for (const [sampleIndex, sample] of samples.entries()) {
          const gearState = requireValue(sample.gear.state, `sample ${sampleIndex} gear state`);
          gearStates.add(gearState);
          if (gearState === UNAVAILABLE_STATE) {
            expect(sample.gear.hasArt, `sample ${sampleIndex}: unavailable gear shows no art`).toBe(false);
          } else {
            const expectedColour = requireValue(GEAR_STATE_COLOURS[gearState], `gear colour ${gearState}`);
            expect(sample.gear.hasArt, `sample ${sampleIndex} gear ${gearState}: art present`).toBe(true);
            expect(sample.gear.ringColour, `sample ${sampleIndex} gear ${gearState}: ring`).toBe(
              expectedColour,
            );
            expect(sample.gear.glyphColor, `sample ${sampleIndex} gear ${gearState}: glyph colour`).toBe(
              expectedColour,
            );
            expect(sample.gear.glyphMaskPath, `sample ${sampleIndex} gear ${gearState}: glyph mask`).toBe(
              requireValue(GEAR_STATE_ICONS[gearState], `gear icon ${gearState}`),
            );
          }

          const decoupleState = requireValue(
            sample.decouple.state,
            `sample ${sampleIndex} decouple state`,
          );
          decoupleStates.add(decoupleState);
          expect(sample.decouple.word, `sample ${sampleIndex} decouple word`).toBe(
            requireValue(DECOUPLE_WORDS[decoupleState], `decouple word ${decoupleState}`),
          );
          expect(sample.decouple.weight, `sample ${sampleIndex} decouple weight`).toBe(LIGHT_WEIGHT);
          expect(
            Math.abs(sample.decouple.fontSizePx - valueSize),
            `sample ${sampleIndex} decouple word ${sample.decouple.fontSizePx}px against ${valueSize}px`,
          ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
          expect(sample.decouple.color, `sample ${sampleIndex} decouple word colour`).toBe(
            requireValue(DECOUPLE_STATE_COLOURS[decoupleState], `decouple colour ${decoupleState}`),
          );
          expect(sample.decouple.ringColour, `sample ${sampleIndex} decouple ring`).toBe(
            requireValue(DECOUPLE_RING_COLOURS[decoupleState], `decouple ring ${decoupleState}`),
          );

          const activeTiles = sample.operators.filter((tile) => tile.state === ACTIVE_STATE);
          expect(
            activeTiles.length,
            `sample ${sampleIndex}: at most one operator tile is active`,
          ).toBeLessThanOrEqual(1);
          const activeTile = activeTiles[0];
          if (activeTile === undefined) {
            sawNoActiveOperator = true;
          } else {
            expect(activeTile.buttonType, `sample ${sampleIndex}: active operator type`).toBe(
              requireValue(
                OPERATOR_SLOT_TYPES.find((entry) => entry.index === activeTile.slotIndex),
                `operator type at slot ${activeTile.slotIndex}`,
              ).type,
            );
            expect(activeTile.glyphColor, `sample ${sampleIndex}: active glyph colour`).toBe(GREEN_COLOUR);
            expect(activeTile.markerColor, `sample ${sampleIndex}: active marker colour`).toBe(GREEN_COLOUR);
            expect(activeTile.markerVisibility, `sample ${sampleIndex}: active marker visibility`).toBe(
              'visible',
            );
            expect(activeTile.markerWidth, `sample ${sampleIndex}: active marker width`).toBeGreaterThan(0);
            expect(activeTile.ringColour, `sample ${sampleIndex}: active ring colour`).toBe(GREEN_COLOUR);
            activeOperatorTypes.add(requireValue(activeTile.buttonType, 'active operator type'));
          }
          for (const tile of sample.operators) {
            if (tile === activeTile) {
              continue;
            }
            const where = `sample ${sampleIndex} operator slot ${tile.slotIndex}`;
            expect(tile.state, `${where}: inactive state`).toBe(INACTIVE_STATE);
            expect(tile.glyphColor, `${where}: inactive glyph colour`).toBe(SLATE_COLOUR);
            expect(tile.markerColor, `${where}: inactive marker colour`).toBe(SLATE_COLOUR);
            expect(tile.markerVisibility, `${where}: inactive marker visibility`).toBe('hidden');
            expect(tile.ringColour, `${where}: inactive ring colour`).toBe(SLATE_COLOUR);
          }
        }

        expect([...gearStates].sort(), 'the gear states seen in the demo cycle').toEqual(
          ['deployed', 'deploying', 'retracted', 'retracting', UNAVAILABLE_STATE].sort(),
        );
        expect([...decoupleStates].sort(), 'the decouple states seen in the demo cycle').toEqual(
          ['coupled', 'decoupled', UNAVAILABLE_STATE].sort(),
        );
        expect(
          [...activeOperatorTypes].sort(),
          'each of the nine operator modes is seen active within the observation window',
        ).toEqual([...OPERATOR_MODE_BUTTON_TYPES].sort());
        expect(
          sawNoActiveOperator,
          'the observation window sees a step with no active operator tile',
        ).toBe(true);

        for (const { index } of SHARED_ASSIGNED) {
          const caption = await readTypography(slotAt(page, index).locator(BUTTON_FACE_CAPTION_TAG));
          expect(caption.fontWeight, `shared slot ${index} caption weight`).toBe(BOLD_WEIGHT);
        }
      });

      test('AC 4: the muted em dash follows the sheet', async ({ page }) => {
        const valueSize = valueSizePx(viewport.size);
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);
        const sharedTargets: readonly UnavailableTarget[] = [
          QUANTUM_TRAVEL_TYPE,
          GEAR_TOGGLE_TYPE,
          DECOUPLE_TOGGLE_TYPE,
          H2_FUEL_TYPE,
          QT_FUEL_TYPE,
        ].map((type) => ({
          slotIndex: layoutSlotIndex(type),
          rootSelector: rootSelectorForType(type),
          label: type,
        }));
        const sample = await pollForValue(
          page,
          () => readUnavailableSample(page, sharedTargets),
          'the shared demo reaches its no-vehicle step within one demo cycle',
        );
        expect(sample.tiles).toHaveLength(sharedTargets.length);
        for (const tile of sample.tiles) {
          expect(tile.text, `${tile.label}: em dash text`).toBe(NO_DATA_TEXT);
          expect(
            tile.fontFamily.startsWith(`"${FONT_FAMILY}"`),
            `${tile.label}: Saira Condensed family`,
          ).toBe(true);
          expect(tile.fontWeight, `${tile.label}: Light weight`).toBe(LIGHT_WEIGHT);
          expectPxClose(tile.fontSizePx, valueSize, `${tile.label}: value size`);
          expect(tile.color, `${tile.label}: muted colour`).toBe(MUTED_COLOUR);
          expect(tile.slotBackground, `${tile.label}: muted tile glass fill`).toBe(GLASS_FILL);
          const ratio = contrastOnGlass(tile.color);
          expect(
            ratio,
            `${tile.label}: muted em dash contrast ${ratio.toFixed(2)}:1 on ${tile.slotBackground}`,
          ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
        }

        const { extraPage, recordedErrors } = await openExtraPage(page);
        const harness = await openDeckViewHarness(extraPage);
        await harness.send(lookSnapshot(1, { withVehicle: false }));
        const harnessTiles = [
          { slotIndex: HARNESS_GEAR_INDEX, rootSelector: BUTTON_ROOT_SELECTOR, label: 'gear' },
          { slotIndex: HARNESS_DECOUPLE_INDEX, rootSelector: BUTTON_ROOT_SELECTOR, label: 'decouple' },
          { slotIndex: HARNESS_H2_INDEX, rootSelector: FACE_ROOT_SELECTOR, label: 'H2 fuel' },
          { slotIndex: HARNESS_QT_INDEX, rootSelector: FACE_ROOT_SELECTOR, label: 'QT fuel' },
          { slotIndex: HARNESS_QDRIVE_INDEX, rootSelector: FACE_ROOT_SELECTOR, label: 'QDRIVE' },
        ];
        for (const tile of harnessTiles) {
          const slot = slotAt(extraPage, tile.slotIndex);
          const root = slot.locator(tile.rootSelector);
          await expect(root, tile.label).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
          const values = root.locator(BUTTON_FACE_VALUE_TAG);
          await expect(values, tile.label).toHaveCount(1);
          await expect(values, tile.label).toHaveText(NO_DATA_TEXT);
          const typography = await readTypography(values.nth(0));
          expectValueTypography(typography, valueSize, MUTED_COLOUR, `harness ${tile.label} em dash`);
          const look = await readTileLook(slot);
          expect(look.slotBackground, `${tile.label}: harness tile glass fill`).toBe(GLASS_FILL);
          const ratio = contrastOnGlass(typography.color, { tileOpacity: look.slotOpacity });
          expect(
            ratio,
            `harness ${tile.label} em dash contrast ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
        }
        expect(recordedErrors).toEqual([]);
        await extraPage.close();
      });

      test('AC 5: every tile fits at both viewports', async ({ page }) => {
        await openDeckAt(page, SHARED_DECK_URL);
        await awaitSharedDeckInState(page, BUTTON_SLOT_STATE);
        for (const { index, type } of SHARED_ASSIGNED) {
          const slot = slotAt(page, index);
          const label = `${type} slot ${index}`;
          const rootSelector = rootSelectorForType(type);
          const fit: TileFitReport =
            type === H2_FUEL_TYPE || type === QT_FUEL_TYPE
              ? await pollForValue(
                  page,
                  async () => {
                    const candidate = await readTileFit(slot, rootSelector);
                    return candidate.dial === null ? null : candidate;
                  },
                  `${label}: the fuel dial shows within one demo cycle`,
                )
              : await readTileFit(slot, rootSelector);
          expectContentFits(fit, label);
          expectValuesInsideContent(fit, label);
          expect(
            fit.art !== null || fit.values.length > 0,
            `${label}: the tile shows a value or art`,
          ).toBe(true);
          if (fit.art !== null) {
            expectArtRootBox(fit.art, fit.artTag, fit.content, label);
          }
          if (type === H2_FUEL_TYPE || type === QT_FUEL_TYPE) {
            const dial = requireValue(fit.dial, `${label} fuel dial`);
            expectDialFitsContent(dial, fit.content, `${label} fuel dial`);
            const fuelValue = requireValue(fit.fuelValue, `${label} fuel value`);
            expect(
              isInside(fuelValue, dial, BOX_TOLERANCE_PX),
              `${label}: the fuel value lies inside the dial`,
            ).toBe(true);
          }
          if (type.startsWith(OPERATOR_MODE_TYPE_PREFIX)) {
            const glyph = requireValue(fit.glyph, `${label} operator glyph`);
            expect(glyph.width, `${label}: operator glyph width`).toBeGreaterThan(0);
            expect(glyph.height, `${label}: operator glyph height`).toBeGreaterThan(0);
            expectPxClose(glyph.width, glyph.height, `${label}: operator glyph square`, BOX_TOLERANCE_PX);
            expect(
              isInside(glyph, fit.content, BOX_TOLERANCE_PX),
              `${label}: the operator glyph lies inside the content box`,
            ).toBe(true);
          }
        }

        await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
        await awaitSharedDeckInState(page, OFFLINE_SLOT_STATE);
        const radiusPx = tileRadiusPx(viewport.size);
        for (const tile of SHARED_OFFLINE_TILES) {
          const slot = slotAt(page, tile.slotIndex);
          const label = `${tile.caption} offline banner`;
          const report = await readOfflineBanner(slot);
          expectOfflineBandSpansSlot(report, label);
          expect(
            isInside(report.word, report.band, BOX_TOLERANCE_PX),
            `${label}: the word text lies inside the band`,
          ).toBe(true);
          const wordText = await readWordText(slot);
          expect(wordText.text, `${label}: word text`).toBe(OFFLINE_WORD);
          expect(wordText.lineCount, `${label}: the word fits one line`).toBe(1);
          expect(
            report.word.x,
            `${label}: word left ${report.word.x} clear of the ${radiusPx}px corner radius`,
          ).toBeGreaterThanOrEqual(report.band.x + radiusPx - BOX_TOLERANCE_PX);
          expect(
            report.word.x + report.word.width,
            `${label}: word right ${report.word.x + report.word.width} clear of the ${radiusPx}px corner radius`,
          ).toBeLessThanOrEqual(report.band.x + report.band.width - radiusPx + BOX_TOLERANCE_PX);
        }
      });
    });
  });
}

test('DeckLook User Story 1 AC 6: the same proportions at 2700 x 1224 and 1080 x 490 without scrollbars', async ({
  page,
}) => {
  await openDeck(page);

  await page.setViewportSize(TABLET_VIEWPORT);
  const tabletSample = await measureLayout(page);
  expect(
    { width: tabletSample.innerWidth, height: tabletSample.innerHeight },
    'the tablet sample is taken at 2700 x 1224',
  ).toEqual(TABLET_VIEWPORT);
  await page.setViewportSize(PHONE_VIEWPORT);
  const phoneSample = await measureLayout(page);
  expect(
    { width: phoneSample.innerWidth, height: phoneSample.innerHeight },
    'the phone sample is taken at 1080 x 490',
  ).toEqual(PHONE_VIEWPORT);

  expectLayoutInsideViewport(tabletSample);
  expectLayoutInsideViewport(phoneSample);
  expectNormalisedLayout(tabletSample, TABLET_VIEWPORT, 'tablet layout');
  expectNormalisedLayout(phoneSample, PHONE_VIEWPORT, 'phone layout');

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
