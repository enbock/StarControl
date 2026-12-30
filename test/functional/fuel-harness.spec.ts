import { expect, test as base } from '@playwright/test';
import type { JSHandle, Locator, Page } from '@playwright/test';
import { contrastOnTile, rgbStringOf, type Surface } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  VIEWPORTS,
  insetBox,
  isInside,
  type Box,
} from './support/deckPage.js';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  FIRST_SLOT_INDEX,
  FUEL_ARC_TAG,
  FUEL_ART_TAG,
  FUEL_CRITICAL_STATE,
  FUEL_DIAL_TAG,
  FUEL_END_EMPTY,
  FUEL_END_FULL,
  FUEL_END_TAG,
  FUEL_LOW_STATE,
  FUEL_NORMAL_STATE,
  FUEL_UNAVAILABLE_STATE,
  FUEL_VALUE_TAG,
  H2_FUEL_CAPTION,
  H2_FUEL_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  QT_FUEL_CAPTION,
  QT_FUEL_TYPE,
  SECOND_SLOT_INDEX,
  activeElementInSlot,
  contentWriteCount,
  drainMicrotasks,
  expectTabNeverFocusesSlots,
  mockActionEndpoint,
  observeSnapshotWrites,
  openDeckViewHarness,
  readFuelTile,
  resetProbe,
  rootAttributeNames,
  rootWriteCount,
  sameFrame,
  slotAt,
  slotStateWriteCount,
  slotsWith,
  type MutationProbe,
  type MutationProbeSelectors,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

interface ThresholdRow {
  readonly hydrogenFuel: number;
  readonly state: string;
  readonly valueText: string;
  readonly fill: number;
  readonly sweepDegrees: number;
  readonly arcColour: string;
  readonly accent: string;
}

interface FitCheckpoint {
  readonly name: string;
  readonly hydrogenFuel: number | null;
  readonly state: string;
  readonly valueText: string;
  readonly arcColour: string | null;
}

interface FuelFitReport {
  readonly face: Box;
  readonly caption: Box;
  readonly captionLineCount: number;
  readonly captionColor: string;
  readonly content: Box;
  readonly dial: Box | null;
  readonly arc: Box | null;
  readonly arcThickness: number | null;
  readonly value: Box | null;
  readonly ends: readonly Box[];
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
  readonly surface: Surface;
}

interface FuelFitSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly dialTag: string;
  readonly arcTag: string;
  readonly valueTag: string;
  readonly faceValueTag: string;
  readonly endTag: string;
}

interface FuelBoxes {
  readonly name: string;
  readonly dial: Box;
  readonly arc: Box;
  readonly ends: readonly Box[];
}

const FUEL_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`;
const ROOT_BUTTON_TAG = 'button';
const SETTINGS_BUTTON_NAME = 'Settings';
const NO_DATA_TEXT = '—';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const NORMAL_COLOUR = '#4db8ff';
const LOW_COLOUR = '#e88c28';
const CRITICAL_COLOUR = '#ff5a52';
const UNAVAILABLE_ACCENT = '#2c3947';
const VALUE_COLOUR = '#e8eef5';
const MUTED_VALUE_COLOUR = '#7d8b99';
const VALUE_COLOUR_RGB = rgbStringOf(VALUE_COLOUR);
const MUTED_VALUE_COLOUR_RGB = rgbStringOf(MUTED_VALUE_COLOUR);
const INLINE_FILL_PROPERTY = '--fuel-fill';
const MIN_GRAPHIC_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const FUEL_END_COUNT = 2;
const TAB_PRESSES = 4;

const EXPECTED_ENDS = [
  { end: FUEL_END_EMPTY, text: 'E', ariaHidden: 'true' },
  { end: FUEL_END_FULL, text: 'F', ariaHidden: 'true' },
];

const THRESHOLD_TABLE: readonly ThresholdRow[] = [
  {
    hydrogenFuel: 1,
    state: FUEL_NORMAL_STATE,
    valueText: '100%',
    fill: 1,
    sweepDegrees: 270,
    arcColour: rgbStringOf(NORMAL_COLOUR),
    accent: NORMAL_COLOUR,
  },
  {
    hydrogenFuel: 0.26,
    state: FUEL_NORMAL_STATE,
    valueText: '26%',
    fill: 0.26,
    sweepDegrees: 70.2,
    arcColour: rgbStringOf(NORMAL_COLOUR),
    accent: NORMAL_COLOUR,
  },
  {
    hydrogenFuel: 0.255,
    state: FUEL_NORMAL_STATE,
    valueText: '26%',
    fill: 0.26,
    sweepDegrees: 70.2,
    arcColour: rgbStringOf(NORMAL_COLOUR),
    accent: NORMAL_COLOUR,
  },
  {
    hydrogenFuel: 0.25,
    state: FUEL_LOW_STATE,
    valueText: '25%',
    fill: 0.25,
    sweepDegrees: 67.5,
    arcColour: rgbStringOf(LOW_COLOUR),
    accent: LOW_COLOUR,
  },
  {
    hydrogenFuel: 0.11,
    state: FUEL_LOW_STATE,
    valueText: '11%',
    fill: 0.11,
    sweepDegrees: 29.7,
    arcColour: rgbStringOf(LOW_COLOUR),
    accent: LOW_COLOUR,
  },
  {
    hydrogenFuel: 0.105,
    state: FUEL_LOW_STATE,
    valueText: '11%',
    fill: 0.11,
    sweepDegrees: 29.7,
    arcColour: rgbStringOf(LOW_COLOUR),
    accent: LOW_COLOUR,
  },
  {
    hydrogenFuel: 0.10,
    state: FUEL_CRITICAL_STATE,
    valueText: '10%',
    fill: 0.1,
    sweepDegrees: 27,
    arcColour: rgbStringOf(CRITICAL_COLOUR),
    accent: CRITICAL_COLOUR,
  },
  {
    hydrogenFuel: 0.006,
    state: FUEL_CRITICAL_STATE,
    valueText: '1%',
    fill: 0.01,
    sweepDegrees: 2.7,
    arcColour: rgbStringOf(CRITICAL_COLOUR),
    accent: CRITICAL_COLOUR,
  },
  {
    hydrogenFuel: 0.004,
    state: FUEL_CRITICAL_STATE,
    valueText: '0%',
    fill: 0,
    sweepDegrees: 0,
    arcColour: rgbStringOf(CRITICAL_COLOUR),
    accent: CRITICAL_COLOUR,
  },
  {
    hydrogenFuel: 0,
    state: FUEL_CRITICAL_STATE,
    valueText: '0%',
    fill: 0,
    sweepDegrees: 0,
    arcColour: rgbStringOf(CRITICAL_COLOUR),
    accent: CRITICAL_COLOUR,
  },
];

const FIT_CHECKPOINTS: readonly FitCheckpoint[] = [
  { name: '100%', hydrogenFuel: 1, state: FUEL_NORMAL_STATE, valueText: '100%', arcColour: NORMAL_COLOUR },
  { name: '70%', hydrogenFuel: 0.7, state: FUEL_NORMAL_STATE, valueText: '70%', arcColour: NORMAL_COLOUR },
  { name: '25%', hydrogenFuel: 0.25, state: FUEL_LOW_STATE, valueText: '25%', arcColour: LOW_COLOUR },
  { name: '10%', hydrogenFuel: 0.10, state: FUEL_CRITICAL_STATE, valueText: '10%', arcColour: CRITICAL_COLOUR },
  { name: '0%', hydrogenFuel: 0, state: FUEL_CRITICAL_STATE, valueText: '0%', arcColour: CRITICAL_COLOUR },
  { name: 'no data', hydrogenFuel: null, state: FUEL_UNAVAILABLE_STATE, valueText: NO_DATA_TEXT, arcColour: null },
];

const PROBE_SELECTORS: MutationProbeSelectors = {
  buttonRootSelector: FUEL_ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
};

const FIT_SELECTORS: FuelFitSelectors = {
  rootSelector: FUEL_ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  dialTag: FUEL_DIAL_TAG,
  arcTag: FUEL_ARC_TAG,
  valueTag: FUEL_VALUE_TAG,
  faceValueTag: BUTTON_FACE_VALUE_TAG,
  endTag: FUEL_END_TAG,
};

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

test('shows the H2 and QT fuel readings as E-F arcs with the percentage and the fill sweep', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  const h2Slot = slotAt(page, FIRST_SLOT_INDEX);
  const qtSlot = slotAt(page, SECOND_SLOT_INDEX);
  await expect(h2Slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(qtSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(h2Slot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_NORMAL_STATE,
  );
  await expect(qtSlot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_NORMAL_STATE,
  );

  const h2 = await readFuelTile(h2Slot);
  expect(h2.rootTag).toBe(BUTTON_FACE_TAG);
  expect(h2.state).toBe(FUEL_NORMAL_STATE);
  expect(h2.caption).toBe(H2_FUEL_CAPTION);
  expect(h2.valueText).toBe('70%');
  expect(h2.fill).toBe(0.7);
  expect(h2.sweepDegrees).toBe(189);
  expect(h2.arcColor).toBe(NORMAL_COLOUR);
  expect(h2.accent).toBe(NORMAL_COLOUR);
  expect(h2.valueColor).toBe(VALUE_COLOUR_RGB);
  expect(h2.hasArt).toBe(true);
  expect(h2.endCount).toBe(FUEL_END_COUNT);
  expect(h2.ends).toEqual(EXPECTED_ENDS);
  expect(h2.faceText).toBe(`${H2_FUEL_CAPTION} 70%EF`);
  await expect(h2Slot.locator(FUEL_ART_TAG)).toHaveCount(1);
  await expect(h2Slot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);

  const qt = await readFuelTile(qtSlot);
  expect(qt.rootTag).toBe(BUTTON_FACE_TAG);
  expect(qt.state).toBe(FUEL_NORMAL_STATE);
  expect(qt.caption).toBe(QT_FUEL_CAPTION);
  expect(qt.valueText).toBe('42%');
  expect(qt.fill).toBe(0.42);
  expect(qt.sweepDegrees).toBeCloseTo(113.4, 3);
  expect(qt.arcColor).toBe(NORMAL_COLOUR);
  expect(qt.accent).toBe(NORMAL_COLOUR);
  expect(qt.valueColor).toBe(VALUE_COLOUR_RGB);
  expect(qt.hasArt).toBe(true);
  expect(qt.endCount).toBe(FUEL_END_COUNT);
  expect(qt.ends).toEqual(EXPECTED_ENDS);
  expect(qt.faceText).toBe(`${QT_FUEL_CAPTION} 42%EF`);
  await expect(qtSlot.locator(FUEL_ART_TAG)).toHaveCount(1);
  await expect(qtSlot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);
});

test('drives the hydrogen tile through the level table, with hydrogenFuel 0 the absent hydrogen_fuel layer at 0% critical', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(FUEL_ROOT_SELECTOR);
  let revision = 1;
  for (const row of THRESHOLD_TABLE) {
    const label = `hydrogenFuel ${row.hydrogenFuel}`;
    await harness.send(fuelSnapshot(revision, { hydrogenFuel: row.hydrogenFuel }));
    revision += 1;
    await expect(slot.locator(FUEL_VALUE_TAG), label).toHaveText(row.valueText);
    await expect(root, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, row.state);
    const tile = await readFuelTile(slot);
    expect(tile.state, label).toBe(row.state);
    expect(tile.valueText, label).toBe(row.valueText);
    expect(tile.fill, label).toBe(row.fill);
    expect(tile.sweepDegrees, label).toBeCloseTo(row.sweepDegrees, 3);
    expect(rgbStringOf(tile.arcColor), label).toBe(row.arcColour);
    expect(tile.accent, label).toBe(row.accent);
  }
});

test('shows the em dash for a missing quantum fuel and for the hydrogenFuel null layer without a stale fill', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const h2Slot = slotAt(page, FIRST_SLOT_INDEX);
  const qtSlot = slotAt(page, SECOND_SLOT_INDEX);
  const h2Root = h2Slot.locator(FUEL_ROOT_SELECTOR);
  const qtRoot = qtSlot.locator(FUEL_ROOT_SELECTOR);

  await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.9, quantumFuel: null }));
  await expect(h2Root).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_NORMAL_STATE);
  await expect(qtRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_UNAVAILABLE_STATE);

  const h2 = await readFuelTile(h2Slot);
  expect(h2.state).toBe(FUEL_NORMAL_STATE);
  expect(h2.valueText).toBe('90%');
  expect(h2.hasArt).toBe(true);
  expect(h2.fill).toBe(0.9);

  const qt = await readFuelTile(qtSlot);
  expect(qt.rootTag).toBe(BUTTON_FACE_TAG);
  expect(qt.state).toBe(FUEL_UNAVAILABLE_STATE);
  expect(qt.valueText).toBe(NO_DATA_TEXT);
  expect(qt.hasArt).toBe(false);
  expect(qt.endCount).toBe(0);
  expect(qt.fill).toBeNull();
  expect(qt.sweepDegrees).toBeNull();
  expect(qt.accent).toBe(UNAVAILABLE_ACCENT);
  expect(qt.valueColor).toBe(MUTED_VALUE_COLOUR_RGB);
  expect(qt.faceText).toBe(`${QT_FUEL_CAPTION} ${NO_DATA_TEXT}`);
  await expect(qtSlot.locator(FUEL_ART_TAG)).toHaveCount(0);
  await expect(qtSlot.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
  await expect(qtSlot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(NO_DATA_TEXT);
  expect(await inlineFill(qtSlot)).toBe('');

  await harness.send(fuelSnapshot(2, { withVehicle: false }));
  await expect(h2Root).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_UNAVAILABLE_STATE);
  const h2Unavailable = await readFuelTile(h2Slot);
  expect(h2Unavailable.state).toBe(FUEL_UNAVAILABLE_STATE);
  expect(h2Unavailable.valueText).toBe(NO_DATA_TEXT);
  expect(h2Unavailable.hasArt).toBe(false);
  expect(h2Unavailable.fill).toBeNull();
  expect(await inlineFill(h2Slot)).toBe('');
  const qtNoVehicle = await readFuelTile(qtSlot);
  expect(qtNoVehicle.state).toBe(FUEL_UNAVAILABLE_STATE);
  expect(qtNoVehicle.valueText).toBe(NO_DATA_TEXT);
  expect(qtNoVehicle.hasArt).toBe(false);

  await harness.send(fuelSnapshot(3, { hydrogenFuel: null, quantumFuel: 0.5 }));
  await expect(qtSlot.locator(FUEL_VALUE_TAG)).toHaveText('50%');
  const h2Null = await readFuelTile(h2Slot);
  expect(h2Null.state, 'hydrogenFuel null is the no-vehicle or non-finite layer').toBe(
    FUEL_UNAVAILABLE_STATE,
  );
  expect(h2Null.valueText).toBe(NO_DATA_TEXT);
  expect(h2Null.hasArt).toBe(false);
  expect(await inlineFill(h2Slot)).toBe('');
  const qtReading = await readFuelTile(qtSlot);
  expect(qtReading.state).toBe(FUEL_NORMAL_STATE);
  expect(qtReading.valueText).toBe('50%');
  expect(qtReading.fill).toBe(0.5);
  expect(qtReading.sweepDegrees).toBeCloseTo(135, 3);
  expect(qtReading.hasArt).toBe(true);
});

test('renders the em dash placeholder on a cold start and the art on a further cold start with a reading', async ({
  page,
}) => {
  const coldPage = await page.context().newPage();
  const coldErrors = recordPageErrors(coldPage);
  const coldHarness = await openDeckViewHarness(coldPage);
  await coldHarness.send(fuelSnapshot(1, { withVehicle: false }));
  const coldH2 = slotAt(coldPage, FIRST_SLOT_INDEX);
  const coldQt = slotAt(coldPage, SECOND_SLOT_INDEX);
  for (const [label, slot] of [
    ['H2', coldH2],
    ['QT', coldQt],
  ] as const) {
    await expect(slot.locator(FUEL_ROOT_SELECTOR), label).toHaveAttribute(
      DATA_STATE_ATTRIBUTE,
      FUEL_UNAVAILABLE_STATE,
    );
    const cold = await readFuelTile(slot);
    expect(cold.state, label).toBe(FUEL_UNAVAILABLE_STATE);
    expect(cold.valueText, label).toBe(NO_DATA_TEXT);
    expect(cold.hasArt, label).toBe(false);
    expect(await inlineFill(slot), label).toBe('');
    await expect(slot.locator(BUTTON_FACE_VALUE_TAG), label).toHaveCount(1);
    await expect(slot.locator(FUEL_ART_TAG), label).toHaveCount(0);
  }

  await coldHarness.send(fuelSnapshot(2, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  await expect(coldH2.locator(FUEL_VALUE_TAG)).toHaveText('70%');
  await expect(coldQt.locator(FUEL_VALUE_TAG)).toHaveText('42%');
  await expect(coldH2.locator(FUEL_ART_TAG)).toHaveCount(1);
  await expect(coldQt.locator(FUEL_ART_TAG)).toHaveCount(1);
  await expect(coldH2.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(0);
  expect(coldErrors).toEqual([]);
  await coldPage.close();

  const readingPage = await page.context().newPage();
  const readingErrors = recordPageErrors(readingPage);
  const readingHarness = await openDeckViewHarness(readingPage);
  await readingHarness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  const readingH2 = slotAt(readingPage, FIRST_SLOT_INDEX);
  await expect(readingH2.locator(FUEL_VALUE_TAG)).toHaveText('70%');
  const first = await readFuelTile(readingH2);
  expect(first.state).toBe(FUEL_NORMAL_STATE);
  expect(first.hasArt).toBe(true);
  expect(first.endCount).toBe(FUEL_END_COUNT);
  expect(first.fill).toBe(0.7);
  expect(first.sweepDegrees).toBe(189);
  const readingQt = await readFuelTile(slotAt(readingPage, SECOND_SLOT_INDEX));
  expect(readingQt.state).toBe(FUEL_NORMAL_STATE);
  expect(readingQt.valueText).toBe('42%');
  expect(readingQt.hasArt).toBe(true);
  expect(readingErrors).toEqual([]);
  await readingPage.close();
});

test('skips every DOM write while the fuel display key is unchanged and keeps the art node on a value change', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(FUEL_ROOT_SELECTOR);
  await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_NORMAL_STATE);
  await expect(slot.locator(FUEL_VALUE_TAG)).toHaveText('70%');
  const probe = await observeSnapshotWrites(slot, PROBE_SELECTORS);

  await harness.send(fuelSnapshot(2, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe), 'an identical snapshot writes no root attribute').toBe(0);
  expect(await contentWriteCount(probe), 'an identical snapshot writes no content').toBe(0);

  await resetProbe(probe);
  await harness.send(fuelSnapshot(3, { hydrogenFuel: 0.701, quantumFuel: 0.42 }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe), '0.701 keeps the key normal:70').toBe(0);
  expect(await contentWriteCount(probe), '0.701 keeps the key normal:70').toBe(0);

  await resetProbe(probe);
  await harness.send(fuelSnapshot(4, { hydrogenFuel: 0.704, quantumFuel: 0.42 }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe), '0.704 keeps the key normal:70').toBe(0);
  expect(await contentWriteCount(probe), '0.704 keeps the key normal:70').toBe(0);

  const art = await slot.locator(FUEL_ART_TAG).elementHandle();
  if (art === null) {
    throw new Error('The hydrogen tile has no fuel-art element.');
  }
  await resetProbe(probe);
  await harness.send(fuelSnapshot(5, { hydrogenFuel: 0.72, quantumFuel: 0.42 }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await rootAttributeNames(probe)).toEqual(['data-state', 'style']);
  expect(await contentWriteCount(probe)).toBe(1);
  expect(await art.evaluate((node) => node.isConnected)).toBe(true);
  expect(
    await slot
      .locator(BUTTON_FACE_CONTENT_TAG)
      .evaluate((content, artNode) => content.firstElementChild === artNode, art),
    'the fuel art stays the first content child',
  ).toBe(true);
  await expect(slot.locator(FUEL_VALUE_TAG)).toHaveText('72%');
  const changed = await readFuelTile(slot);
  expect(changed.state).toBe(FUEL_NORMAL_STATE);
  expect(changed.fill).toBe(0.72);
  expect(changed.sweepDegrees).toBeCloseTo(194.4, 3);

  await resetProbe(probe);
  await harness.send(fuelSnapshot(6, { hydrogenFuel: 0.30, quantumFuel: 0.42 }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await contentWriteCount(probe)).toBe(1);
  await expect(slot.locator(FUEL_VALUE_TAG)).toHaveText('30%');

  await resetProbe(probe);
  await harness.send(fuelSnapshot(7, { hydrogenFuel: 0.25, quantumFuel: 0.42 }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await rootAttributeNames(probe)).toEqual(['data-state', 'style']);
  expect(await contentWriteCount(probe)).toBe(1);
  const low = await readFuelTile(slot);
  expect(low.state).toBe(FUEL_LOW_STATE);
  expect(low.valueText).toBe('25%');
  expect(low.fill).toBe(0.25);
  expect(low.sweepDegrees).toBeCloseTo(67.5, 3);
  expect(low.arcColor).toBe(LOW_COLOUR);
  expect(low.accent).toBe(LOW_COLOUR);

  await resetProbe(probe);
  await harness.send(fuelSnapshot(8, { withVehicle: false }));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await rootAttributeNames(probe)).toEqual(['data-state', 'style']);
  expect(await contentWriteCount(probe)).toBe(1);
  await expect(slot.locator(FUEL_ART_TAG)).toHaveCount(0);
  await expect(slot.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
  await expect(slot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(NO_DATA_TEXT);
  const unavailable = await readFuelTile(slot);
  expect(unavailable.state).toBe(FUEL_UNAVAILABLE_STATE);
  expect(unavailable.valueText).toBe(NO_DATA_TEXT);
  expect(unavailable.fill).toBeNull();
  expect(await inlineFill(slot)).toBe('');
});

test('sends no action on a click or tap on the fuel tiles, never focuses them with Tab and leaves no button in the slot', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  const h2Slot = slotAt(page, FIRST_SLOT_INDEX);
  const qtSlot = slotAt(page, SECOND_SLOT_INDEX);
  await expect(h2Slot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_NORMAL_STATE,
  );
  await expect(qtSlot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_NORMAL_STATE,
  );

  await h2Slot.click();
  await qtSlot.tap();
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.requests).toEqual([]);
  expect(endpoint.count()).toBe(0);
  expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
  for (const slot of [h2Slot, qtSlot]) {
    await expect(slot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);
    await expect(slot.locator(ACTION_WARNING_TAG)).toHaveCount(0);
  }

  await expectTabNeverFocusesSlots(page, TAB_PRESSES);

  const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
  await settingsButton.focus();
  await expect(settingsButton).toBeFocused();
  await h2Slot.locator(FUEL_ROOT_SELECTOR).focus();
  expect(await activeElementInSlot(page, FIRST_SLOT_INDEX), 'the H2 face is not focusable').toBe(false);
  await qtSlot.locator(FUEL_ROOT_SELECTOR).focus();
  expect(await activeElementInSlot(page, SECOND_SLOT_INDEX), 'the QT face is not focusable').toBe(false);
  await expect(settingsButton).toBeFocused();
});

for (const viewport of VIEWPORTS) {
  test(`fits the fuel dial, caption and ends with readable contrast at ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport.size);
    const harness = await openDeckViewHarness(page);
    const slot = slotAt(page, FIRST_SLOT_INDEX);
    const root = slot.locator(FUEL_ROOT_SELECTOR);
    const readingBoxes: FuelBoxes[] = [];
    let revision = 1;
    for (const checkpoint of FIT_CHECKPOINTS) {
      const label = `${viewport.name} ${checkpoint.name}`;
      await harness.send(
        fuelSnapshot(revision, { hydrogenFuel: checkpoint.hydrogenFuel, quantumFuel: 0.42 }),
      );
      revision += 1;
      await expect(root, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, checkpoint.state);
      if (checkpoint.hydrogenFuel === null) {
        await expect(slot.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(checkpoint.valueText);
      } else {
        await expect(slot.locator(FUEL_VALUE_TAG), label).toHaveText(checkpoint.valueText);
      }

      const fit = await readFuelFit(slot);
      const tile = await readFuelTile(slot);
      expect(fit.captionLineCount, `${label}: the caption renders on one line`).toBe(1);
      expect(
        isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
        `${label}: the caption lies inside the face`,
      ).toBe(true);
      expect(
        fit.contentScrollWidth,
        `${label}: the content has no horizontal scroll overflow`,
      ).toBeLessThanOrEqual(fit.contentClientWidth);
      expect(
        fit.contentScrollHeight,
        `${label}: the content has no vertical scroll overflow`,
      ).toBeLessThanOrEqual(fit.contentClientHeight);
      const captionRatio = contrastOnTile(fit.captionColor, fit.surface);
      expect(
        captionRatio,
        `${label}: caption contrast ${captionRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);

      const arcColour = checkpoint.arcColour;
      if (arcColour === null) {
        expect(fit.dial, `${label}: no dial for the em dash placeholder`).toBeNull();
        expect(fit.arc, `${label}: no arc for the em dash placeholder`).toBeNull();
        expect(fit.ends, `${label}: no fuel ends for the em dash placeholder`).toEqual([]);
        const placeholder = requireBox(fit.value, `${label}: placeholder value`);
        expect(
          isInside(placeholder, fit.content, BOX_TOLERANCE_PX),
          `${label}: the placeholder value lies inside the content`,
        ).toBe(true);
        expect(tile.valueColor, label).toBe(MUTED_VALUE_COLOUR_RGB);
        const mutedRatio = contrastOnTile(MUTED_VALUE_COLOUR_RGB, fit.surface);
        expect(
          mutedRatio,
          `${label}: unavailable value contrast ${mutedRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        continue;
      }

      const dial = requireBox(fit.dial, `${label}: dial`);
      const arc = requireBox(fit.arc, `${label}: arc`);
      const value = requireBox(fit.value, `${label}: fuel value`);
      expect(dial.width, `${label}: the dial has a non-zero width`).toBeGreaterThan(0);
      expect(dial.height, `${label}: the dial has a non-zero height`).toBeGreaterThan(0);
      expect(
        Math.abs(dial.width - dial.height),
        `${label}: the dial is a square`,
      ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
      expect(
        isInside(dial, fit.content, BOX_TOLERANCE_PX),
        `${label}: the dial lies inside the content box`,
      ).toBe(true);
      expect(sameFrame(arc, dial, BOX_TOLERANCE_PX), `${label}: the arc box equals the dial box`).toBe(
        true,
      );
      const thickness = fit.arcThickness;
      if (thickness === null) {
        throw new Error(`${label}: the arc has no ring thickness.`);
      }
      expect(thickness, `${label}: the ring has a positive thickness`).toBeGreaterThan(0);
      expect(
        isInside(value, insetBox(dial, thickness), BOX_TOLERANCE_PX),
        `${label}: the fuel value lies inside the ring hole`,
      ).toBe(true);
      expect(fit.ends, `${label}: two fuel ends`).toHaveLength(FUEL_END_COUNT);
      for (const [endIndex, endBox] of fit.ends.entries()) {
        expect(
          isInside(endBox, dial, BOX_TOLERANCE_PX),
          `${label}: fuel end ${endIndex} lies inside the dial`,
        ).toBe(true);
      }
      expect(tile.valueColor, label).toBe(VALUE_COLOUR_RGB);
      const valueRatio = contrastOnTile(VALUE_COLOUR_RGB, fit.surface);
      expect(
        valueRatio,
        `${label}: value contrast ${valueRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      const arcRatio = contrastOnTile(rgbStringOf(arcColour), fit.surface);
      expect(
        arcRatio,
        `${label}: arc contrast ${arcRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
      readingBoxes.push({ name: label, dial, arc, ends: fit.ends });
    }

    const first = readingBoxes[0];
    if (first === undefined) {
      throw new Error(`${viewport.name}: no fuel reading box was measured.`);
    }
    for (const reading of readingBoxes.slice(1)) {
      expect(
        sameFrame(reading.dial, first.dial, BOX_TOLERANCE_PX),
        `${reading.name}: the dial box stays the same as at ${first.name}`,
      ).toBe(true);
      expect(
        sameFrame(reading.arc, first.arc, BOX_TOLERANCE_PX),
        `${reading.name}: the arc box stays the same as at ${first.name}`,
      ).toBe(true);
      for (const [endIndex, endBox] of reading.ends.entries()) {
        const firstEnd = first.ends[endIndex];
        expect(
          firstEnd !== undefined && sameFrame(endBox, firstEnd, BOX_TOLERANCE_PX),
          `${reading.name}: fuel end ${endIndex} keeps its box across states`,
        ).toBe(true);
      }
    }
  });
}

test('shows the H2 FUEL and QT FUEL offline banners and a fresh face with the current values after reconnecting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
  const h2Slot = slotAt(page, FIRST_SLOT_INDEX);
  const qtSlot = slotAt(page, SECOND_SLOT_INDEX);
  await expect(h2Slot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_NORMAL_STATE,
  );
  await expect(qtSlot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_NORMAL_STATE,
  );

  await harness.send(offlineStateSnapshot({ revision: 2, slots: fuelSlots() }));
  for (const [label, slot, caption] of [
    ['H2', h2Slot, H2_FUEL_CAPTION],
    ['QT', qtSlot, QT_FUEL_CAPTION],
  ] as const) {
    await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
    const banner = slot.locator(OFFLINE_BANNER_TAG);
    await expect(banner, label).toHaveCount(1);
    await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(caption);
    await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(OFFLINE_BANNER_WORD);
    await expect(slot, label).toHaveText(`${caption} ${OFFLINE_BANNER_WORD}`);
    await expect(slot.locator(DECK_BUTTON_TAG), label).toHaveCount(0);
    await expect(slot.locator(BUTTON_FACE_TAG), label).toHaveCount(0);
  }

  await harness.send(fuelSnapshot(3, { hydrogenFuel: 0.25, quantumFuel: 0.08 }));
  await expect(h2Slot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_LOW_STATE,
  );
  await expect(qtSlot.locator(FUEL_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    FUEL_CRITICAL_STATE,
  );
  await expect(h2Slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  await expect(qtSlot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  const h2 = await readFuelTile(h2Slot);
  expect(h2.state).toBe(FUEL_LOW_STATE);
  expect(h2.caption).toBe(H2_FUEL_CAPTION);
  expect(h2.valueText).toBe('25%');
  expect(h2.fill).toBe(0.25);
  expect(h2.sweepDegrees).toBeCloseTo(67.5, 3);
  expect(h2.arcColor).toBe(LOW_COLOUR);
  expect(h2.accent).toBe(LOW_COLOUR);
  expect(h2.hasArt).toBe(true);
  const qt = await readFuelTile(qtSlot);
  expect(qt.state).toBe(FUEL_CRITICAL_STATE);
  expect(qt.caption).toBe(QT_FUEL_CAPTION);
  expect(qt.valueText).toBe('8%');
  expect(qt.fill).toBe(0.08);
  expect(qt.sweepDegrees).toBeCloseTo(21.6, 3);
  expect(qt.arcColor).toBe(CRITICAL_COLOUR);
  expect(qt.accent).toBe(CRITICAL_COLOUR);
  expect(qt.hasArt).toBe(true);
});

function fuelSlots(): (string | null)[] {
  const slots = slotsWith(FIRST_SLOT_INDEX, H2_FUEL_TYPE);
  slots[SECOND_SLOT_INDEX] = QT_FUEL_TYPE;
  return slots;
}

function fuelSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'> = {},
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: fuelSlots(), ...options });
}

function inlineFill(slot: Locator): Promise<string> {
  return slot
    .locator(FUEL_ROOT_SELECTOR)
    .evaluate((root, property) => root.style.getPropertyValue(property), INLINE_FILL_PROPERTY);
}

function requireBox(box: Box | null, description: string): Box {
  if (box === null) {
    throw new Error(`The fuel tile is missing its ${description}.`);
  }
  return box;
}

async function awaitProcessedSnapshot(page: Page, probe: JSHandle<MutationProbe>): Promise<void> {
  await expect.poll(() => slotStateWriteCount(probe)).toBeGreaterThan(0);
  await drainMicrotasks(page);
}

function readFuelFit(slot: Locator): Promise<FuelFitReport> {
  return slot.evaluate((slotElement, selectors) => {
    const toBox = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    const boxOfQuery = (scope: Element, tag: string): Box | null => {
      const element = scope.querySelector(tag);
      return element === null ? null : toBox(element);
    };
    const root = slotElement.querySelector(selectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The fuel slot has no button-face root.');
    }
    const content = root.querySelector(selectors.contentTag);
    const caption = root.querySelector(selectors.captionTag);
    if (!(content instanceof HTMLElement) || !(caption instanceof HTMLElement)) {
      throw new Error('The fuel tile is missing its content or caption.');
    }
    const range = document.createRange();
    range.selectNodeContents(caption);
    const arc = root.querySelector(selectors.arcTag);
    const maskImage = arc instanceof HTMLElement ? getComputedStyle(arc).maskImage : '';
    const thicknessMatch = /calc\(100% - (\d+(?:\.\d+)?)px\)/.exec(maskImage);
    const slotStyle = getComputedStyle(slotElement);
    return {
      face: toBox(root),
      caption: toBox(caption),
      captionLineCount: range.getClientRects().length,
      captionColor: getComputedStyle(caption).color,
      content: toBox(content),
      dial: boxOfQuery(root, selectors.dialTag),
      arc: arc === null ? null : toBox(arc),
      arcThickness: thicknessMatch === null ? null : Number(thicknessMatch[1]),
      value:
        boxOfQuery(root, selectors.valueTag) ?? boxOfQuery(content, selectors.faceValueTag),
      ends: Array.from(root.querySelectorAll(selectors.endTag)).map(toBox),
      contentScrollWidth: content.scrollWidth,
      contentClientWidth: content.clientWidth,
      contentScrollHeight: content.scrollHeight,
      contentClientHeight: content.clientHeight,
      surface: {
        tileBackground: slotStyle.backgroundColor,
        tileOpacity: Number(slotStyle.opacity),
        pageBackground: getComputedStyle(document.body).backgroundColor,
      },
    };
  }, FIT_SELECTORS);
}
