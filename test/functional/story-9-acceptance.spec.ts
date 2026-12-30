import { expect, test as base } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  contrastOnGlass,
  contrastOnGlassBandWord,
  contrastOnGlassOfflineCaption,
  rgbStringOf,
} from './support/contrast.js';
import { SHARED_LAYOUT, layoutSlotIndex } from './support/deckServers.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_SHARED_DECK_URL,
  SHARED_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  expectSnapshotShape,
  insetBox,
  isInside,
  openDeckAt,
  watchStateSocket,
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
  DECK_SLOT_TAG,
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
  expectTabNeverFocusesSlots,
  mockActionEndpoint,
  openDeckViewHarness,
  readFuelFit,
  readFuelTile,
  readOfflineBanner,
  recordActionRequests,
  sameFrame,
  slotAt,
  slotsWith,
  wordMinimumContrast,
  type FuelFitSelectors,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

type FuelSnapshotOptions = Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>;

interface ThresholdRow {
  readonly target: 'hydrogen' | 'quantum';
  readonly fuel: number;
  readonly percent: number;
  readonly state: string;
  readonly colour: string;
}

interface FitCheckpoint {
  readonly name: string;
  readonly fuel: number | null;
  readonly state: string;
  readonly valueText: string;
  readonly arcColour: string | null;
}

interface ReadingBoxes {
  readonly name: string;
  readonly dial: Box;
  readonly arc: Box;
  readonly ends: readonly Box[];
}

interface FuelTick {
  readonly state: string | null;
  readonly valueText: string;
  readonly fill: number | null;
  readonly hasArt: boolean;
}

interface FuelSample {
  readonly h2: FuelTick;
  readonly qt: FuelTick;
}

const H2_SLOT_INDEX = 0;
const QT_SLOT_INDEX = 1;
const SHARED_H2_SLOT_INDEX = layoutSlotIndex(H2_FUEL_TYPE);
const SHARED_QT_SLOT_INDEX = layoutSlotIndex(QT_FUEL_TYPE);
const ROOT_BUTTON_TAG = 'button';
const ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`;
const CAPTION_SELECTOR = `${ROOT_SELECTOR} > ${BUTTON_FACE_CAPTION_TAG}`;
const ART_SELECTOR = `${BUTTON_FACE_CONTENT_TAG} > ${FUEL_ART_TAG}`;
const ARC_SELECTOR = `${FUEL_DIAL_TAG} > ${FUEL_ARC_TAG}`;
const VALUE_SELECTOR = `${FUEL_DIAL_TAG} > ${FUEL_VALUE_TAG}`;
const END_SELECTOR = `${FUEL_DIAL_TAG} > ${FUEL_END_TAG}`;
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
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const FUEL_FILL_PROPERTY = '--fuel-fill';
const FUEL_END_COUNT = 2;
const CRITICAL_MAX_PERCENT = 10;
const LOW_MAX_PERCENT = 25;
const SWEEP_DEGREES_PER_PERCENT = 2.7;
const VALUE_TEXT_PATTERN = /^(—|\d{1,3}%)$/;
const FOCUSABLE_ELEMENT_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';
const MIN_GRAPHIC_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const OFFLINE_CAPTION_MIN_CONTRAST = 4.5;
const SLOT_OFFLINE_OPACITY = 0.55;
const TAB_PRESSES = 4;
const VALUE_BUDGET_MS = 1000;
const OBSERVATION_WINDOW_MS = 8000;
const SAMPLE_INTERVAL_MS = 50;
const MIN_SAMPLE_COUNT = 100;
const FUEL_LIVE_STATES: readonly string[] = [
  FUEL_NORMAL_STATE,
  FUEL_LOW_STATE,
  FUEL_CRITICAL_STATE,
  FUEL_UNAVAILABLE_STATE,
];
const EXPECTED_ENDS = [
  { end: FUEL_END_EMPTY, text: 'E', ariaHidden: ARIA_HIDDEN_VALUE },
  { end: FUEL_END_FULL, text: 'F', ariaHidden: ARIA_HIDDEN_VALUE },
];

const THRESHOLD_TABLE: readonly ThresholdRow[] = [
  { target: 'hydrogen', fuel: 1, percent: 100, state: FUEL_NORMAL_STATE, colour: NORMAL_COLOUR },
  { target: 'hydrogen', fuel: 0.26, percent: 26, state: FUEL_NORMAL_STATE, colour: NORMAL_COLOUR },
  { target: 'hydrogen', fuel: 0.255, percent: 26, state: FUEL_NORMAL_STATE, colour: NORMAL_COLOUR },
  { target: 'hydrogen', fuel: 0.254, percent: 25, state: FUEL_LOW_STATE, colour: LOW_COLOUR },
  { target: 'hydrogen', fuel: 0.25, percent: 25, state: FUEL_LOW_STATE, colour: LOW_COLOUR },
  { target: 'hydrogen', fuel: 0.11, percent: 11, state: FUEL_LOW_STATE, colour: LOW_COLOUR },
  { target: 'hydrogen', fuel: 0.105, percent: 11, state: FUEL_LOW_STATE, colour: LOW_COLOUR },
  { target: 'hydrogen', fuel: 0.104, percent: 10, state: FUEL_CRITICAL_STATE, colour: CRITICAL_COLOUR },
  { target: 'hydrogen', fuel: 0.1, percent: 10, state: FUEL_CRITICAL_STATE, colour: CRITICAL_COLOUR },
  { target: 'hydrogen', fuel: 0.006, percent: 1, state: FUEL_CRITICAL_STATE, colour: CRITICAL_COLOUR },
  { target: 'hydrogen', fuel: 0, percent: 0, state: FUEL_CRITICAL_STATE, colour: CRITICAL_COLOUR },
  { target: 'quantum', fuel: 0.25, percent: 25, state: FUEL_LOW_STATE, colour: LOW_COLOUR },
];

const FIT_CHECKPOINTS: readonly FitCheckpoint[] = [
  { name: '100%', fuel: 1, state: FUEL_NORMAL_STATE, valueText: '100%', arcColour: NORMAL_COLOUR },
  { name: '70%', fuel: 0.7, state: FUEL_NORMAL_STATE, valueText: '70%', arcColour: NORMAL_COLOUR },
  { name: '25%', fuel: 0.25, state: FUEL_LOW_STATE, valueText: '25%', arcColour: LOW_COLOUR },
  { name: '10%', fuel: 0.1, state: FUEL_CRITICAL_STATE, valueText: '10%', arcColour: CRITICAL_COLOUR },
  { name: '0%', fuel: 0, state: FUEL_CRITICAL_STATE, valueText: '0%', arcColour: CRITICAL_COLOUR },
  {
    name: 'no data',
    fuel: null,
    state: FUEL_UNAVAILABLE_STATE,
    valueText: NO_DATA_TEXT,
    arcColour: null,
  },
];

const FIT_SELECTORS: FuelFitSelectors = {
  rootSelector: ROOT_SELECTOR,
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

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1 and AC 2: both fuel tiles show their level as an E-F arc and the percentage as a number', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
      const tiles = [
        {
          label: 'H2',
          slot: slotAt(page, H2_SLOT_INDEX),
          caption: H2_FUEL_CAPTION,
          valueText: '70%',
          fill: 0.7,
          sweepDegrees: 189,
        },
        {
          label: 'QT',
          slot: slotAt(page, QT_SLOT_INDEX),
          caption: QT_FUEL_CAPTION,
          valueText: '42%',
          fill: 0.42,
          sweepDegrees: 113.4,
        },
      ];

      for (const tile of tiles) {
        const root = tile.slot.locator(ROOT_SELECTOR);
        await expect(tile.slot, tile.label).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(root, tile.label).toHaveCount(1);
        await expect(root, tile.label).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_NORMAL_STATE);
        await expect(tile.slot.locator(ROOT_BUTTON_TAG), tile.label).toHaveCount(0);
        await expect(root.locator(BUTTON_FACE_CAPTION_TAG), tile.label).toHaveText(tile.caption);

        const art = root.locator(ART_SELECTOR);
        await expect(art, tile.label).toHaveCount(1);
        await expect(art.locator(FUEL_DIAL_TAG), tile.label).toHaveCount(1);
        await expect(art.locator(ARC_SELECTOR), tile.label).toHaveCount(1);
        await expect(art.locator(ARC_SELECTOR), tile.label).toHaveAttribute(
          ARIA_HIDDEN_ATTRIBUTE,
          ARIA_HIDDEN_VALUE,
        );
        await expect(art.locator(VALUE_SELECTOR), tile.label).toHaveText(tile.valueText);
        await expect(art.locator(END_SELECTOR), tile.label).toHaveCount(FUEL_END_COUNT);
        await expect(art.locator(`${END_SELECTOR}[data-end="${FUEL_END_EMPTY}"]`), tile.label).toHaveText(
          'E',
        );
        await expect(art.locator(`${END_SELECTOR}[data-end="${FUEL_END_FULL}"]`), tile.label).toHaveText(
          'F',
        );

        const report = await readFuelTile(tile.slot);
        expect(report.rootTag, tile.label).toBe(BUTTON_FACE_TAG);
        expect(report.state, tile.label).toBe(FUEL_NORMAL_STATE);
        expect(report.caption, tile.label).toBe(tile.caption);
        expect(report.valueText, tile.label).toBe(tile.valueText);
        expect(report.fill, tile.label).toBe(tile.fill);
        expect(report.sweepDegrees, tile.label).toBeCloseTo(tile.sweepDegrees, 3);
        expect(report.arcColor, tile.label).toBe(NORMAL_COLOUR);
        expect(report.accent, tile.label).toBe(NORMAL_COLOUR);
        expect(report.valueColor, tile.label).toBe(VALUE_COLOUR_RGB);
        expect(report.hasArt, tile.label).toBe(true);
        expect(report.endCount, tile.label).toBe(FUEL_END_COUNT);
        expect(report.ends, tile.label).toEqual(EXPECTED_ENDS);
        expect(report.arcAriaHidden, tile.label).toBe(ARIA_HIDDEN_VALUE);
        expect(report.accessibleText, tile.label).toBe(`${tile.caption} ${tile.valueText}`);
        expect(report.faceText, tile.label).toBe(`${tile.caption} ${tile.valueText}EF`);
        expect(report.ariaPressed, tile.label).toBeNull();
        expect(report.ariaLabel, tile.label).toBeNull();
        expect(report.liveRegions, tile.label).toEqual([]);
      }
      expect(
        await focusableElementsInSlots(page, [H2_SLOT_INDEX, QT_SLOT_INDEX]),
        'the display-only fuel tiles hold no focusable element',
      ).toEqual([]);
    });

    test('AC 3: the low and critical thresholds change the arc colour at the printed percentage', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      let revision = 1;
      for (const row of THRESHOLD_TABLE) {
        const label = `${row.target} fuel ${row.fuel} shows ${row.percent}% ${row.state}`;
        const slotIndex = row.target === 'hydrogen' ? H2_SLOT_INDEX : QT_SLOT_INDEX;
        const options: FuelSnapshotOptions =
          row.target === 'hydrogen' ? { hydrogenFuel: row.fuel } : { quantumFuel: row.fuel };
        await harness.send(fuelSnapshot(revision, options));
        revision += 1;

        const slot = slotAt(page, slotIndex);
        await expect(slot.locator(ROOT_SELECTOR), label).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          row.state,
        );
        const tile = await readFuelTile(slot);
        expect(tile.state, label).toBe(row.state);
        expect(tile.valueText, label).toBe(`${row.percent}%`);
        const printedPercent = Number.parseInt(tile.valueText ?? '', 10);
        expect(
          tile.state,
          `${label}: the level matches the printed percent`,
        ).toBe(levelOfPercent(printedPercent));
        expect(tile.fill, label).toBe(row.percent / 100);
        expect(tile.sweepDegrees, label).toBeCloseTo(
          row.percent * SWEEP_DEGREES_PER_PERCENT,
          3,
        );
        expect(tile.arcColor, `${label}: the arc colour`).toBe(row.colour);
        expect(tile.accent, `${label}: the ring accent follows the level`).toBe(row.colour);
        expect(tile.valueColor, `${label}: the value stays readable white`).toBe(VALUE_COLOUR_RGB);
      }
    });

    test('AC 4: a vehicle without quantum fuel shows the em dash on QT only, with the muted value colour and the edge ring', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.9, quantumFuel: null }));

      const qtSlot = slotAt(page, QT_SLOT_INDEX);
      const qtRoot = qtSlot.locator(ROOT_SELECTOR);
      await expect(qtSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(qtRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_UNAVAILABLE_STATE);
      await expect(qtSlot.locator(FUEL_ART_TAG)).toHaveCount(0);
      await expect(qtSlot.locator(`${BUTTON_FACE_CONTENT_TAG} > ${BUTTON_FACE_VALUE_TAG}`)).toHaveCount(
        1,
      );
      await expect(qtSlot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(NO_DATA_TEXT);

      const qt = await readFuelTile(qtSlot);
      expect(qt.rootTag).toBe(BUTTON_FACE_TAG);
      expect(qt.state).toBe(FUEL_UNAVAILABLE_STATE);
      expect(qt.caption).toBe(QT_FUEL_CAPTION);
      expect(qt.valueText).toBe(NO_DATA_TEXT);
      expect(qt.hasArt).toBe(false);
      expect(qt.endCount).toBe(0);
      expect(qt.fill).toBeNull();
      expect(qt.sweepDegrees).toBeNull();
      expect(qt.arcAriaHidden).toBeNull();
      expect(qt.accent).toBe(UNAVAILABLE_ACCENT);
      expect(qt.valueColor).toBe(MUTED_VALUE_COLOUR_RGB);
      expect(qt.accessibleText).toBe(`${QT_FUEL_CAPTION} ${NO_DATA_TEXT}`);
      expect(qt.ariaPressed).toBeNull();
      expect(qt.ariaLabel).toBeNull();
      expect(qt.liveRegions).toEqual([]);
      const qtFit = await readFuelFit(qtSlot, FIT_SELECTORS);
      const mutedRatio = contrastOnGlass(MUTED_VALUE_COLOUR_RGB, {
        tileOpacity: qtFit.surface.tileOpacity,
      });
      expect(
        mutedRatio,
        `the QT em dash contrast ${mutedRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);

      const h2Slot = slotAt(page, H2_SLOT_INDEX);
      await expect(h2Slot.locator(ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        FUEL_NORMAL_STATE,
      );
      const h2 = await readFuelTile(h2Slot);
      expect(h2.state).toBe(FUEL_NORMAL_STATE);
      expect(h2.caption).toBe(H2_FUEL_CAPTION);
      expect(h2.valueText).toBe('90%');
      expect(h2.fill).toBe(0.9);
      expect(h2.sweepDegrees).toBeCloseTo(243, 3);
      expect(h2.hasArt).toBe(true);
      expect(h2.accessibleText).toBe(`${H2_FUEL_CAPTION} 90%`);
    });

    test('AC 5: no vehicle data shows the em dash on both tiles, with hydrogenFuel null the no-vehicle layer and hydrogenFuel 0 the absent hydrogen_fuel layer', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const h2Slot = slotAt(page, H2_SLOT_INDEX);
      const qtSlot = slotAt(page, QT_SLOT_INDEX);

      await harness.send(fuelSnapshot(1, { withVehicle: false }));
      for (const [label, slot, caption] of [
        ['H2', h2Slot, H2_FUEL_CAPTION],
        ['QT', qtSlot, QT_FUEL_CAPTION],
      ] as const) {
        await expect(slot.locator(ROOT_SELECTOR), label).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          FUEL_UNAVAILABLE_STATE,
        );
        await expect(slot.locator(FUEL_ART_TAG), label).toHaveCount(0);
        await expect(slot.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(NO_DATA_TEXT);
        const tile = await readFuelTile(slot);
        expect(tile.state, label).toBe(FUEL_UNAVAILABLE_STATE);
        expect(tile.caption, label).toBe(caption);
        expect(tile.valueText, label).toBe(NO_DATA_TEXT);
        expect(tile.hasArt, label).toBe(false);
        expect(tile.endCount, label).toBe(0);
        expect(tile.fill, label).toBeNull();
        expect(tile.accent, label).toBe(UNAVAILABLE_ACCENT);
        expect(tile.accessibleText, label).toBe(`${caption} ${NO_DATA_TEXT}`);
        const fit = await readFuelFit(slot, FIT_SELECTORS);
        const ratio = contrastOnGlass(tile.valueColor ?? '', {
          tileOpacity: fit.surface.tileOpacity,
        });
        expect(
          ratio,
          `${label} em dash contrast ${ratio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }

      await harness.send(fuelSnapshot(2, { hydrogenFuel: null, quantumFuel: 0.5 }));
      await expect(h2Slot.locator(ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        FUEL_UNAVAILABLE_STATE,
      );
      await expect(qtSlot.locator(VALUE_SELECTOR)).toHaveText('50%');
      const h2Null = await readFuelTile(h2Slot);
      expect(h2Null.state, 'hydrogenFuel null is the no-vehicle or non-finite layer').toBe(
        FUEL_UNAVAILABLE_STATE,
      );
      expect(h2Null.valueText).toBe(NO_DATA_TEXT);
      expect(h2Null.hasArt).toBe(false);
      const qtReading = await readFuelTile(qtSlot);
      expect(qtReading.state).toBe(FUEL_NORMAL_STATE);
      expect(qtReading.valueText).toBe('50%');
      expect(qtReading.fill).toBe(0.5);
      expect(qtReading.sweepDegrees).toBeCloseTo(135, 3);
      expect(qtReading.hasArt).toBe(true);
      expect(qtReading.accessibleText).toBe(`${QT_FUEL_CAPTION} 50%`);

      await harness.send(fuelSnapshot(3, { hydrogenFuel: 0, quantumFuel: 0.5 }));
      await expect(h2Slot.locator(ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        FUEL_CRITICAL_STATE,
      );
      await expect(h2Slot.locator(VALUE_SELECTOR)).toHaveText('0%');
      const h2Absent = await readFuelTile(h2Slot);
      expect(
        h2Absent.state,
        'hydrogenFuel 0 is the absent hydrogen_fuel in a present instruments message layer, pinned in TelemetryFrameMapper.test.ts',
      ).toBe(FUEL_CRITICAL_STATE);
      expect(h2Absent.caption).toBe(H2_FUEL_CAPTION);
      expect(h2Absent.valueText).toBe('0%');
      expect(h2Absent.hasArt).toBe(true);
      expect(h2Absent.endCount).toBe(FUEL_END_COUNT);
      expect(h2Absent.fill).toBe(0);
      expect(h2Absent.sweepDegrees).toBeCloseTo(0, 3);
      expect(h2Absent.arcColor).toBe(CRITICAL_COLOUR);
      expect(h2Absent.accent).toBe(CRITICAL_COLOUR);
      expect(h2Absent.accessibleText).toBe(`${H2_FUEL_CAPTION} 0%`);
      const qtStill = await readFuelTile(qtSlot);
      expect(qtStill.state).toBe(FUEL_NORMAL_STATE);
      expect(qtStill.valueText).toBe('50%');
    });

    test('AC 6: a fuel tap sends no action, shows no warning and Tab never focuses a fuel tile', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(fuelSnapshot(1, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
      const h2Slot = slotAt(page, H2_SLOT_INDEX);
      const qtSlot = slotAt(page, QT_SLOT_INDEX);
      await expect(h2Slot.locator(ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        FUEL_NORMAL_STATE,
      );
      await expect(qtSlot.locator(ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        FUEL_NORMAL_STATE,
      );

      await h2Slot.click();
      await qtSlot.tap();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      for (const [label, slot] of [
        ['H2', h2Slot],
        ['QT', qtSlot],
      ] as const) {
        await expect(slot.locator(ACTION_WARNING_TAG), label).toHaveCount(0);
        await expect(slot.locator(ROOT_BUTTON_TAG), label).toHaveCount(0);
      }
      await expectTabNeverFocusesSlots(page, TAB_PRESSES);
      expect(
        await focusableElementsInSlots(page, [H2_SLOT_INDEX, QT_SLOT_INDEX]),
        'the fuel slots hold no focusable element',
      ).toEqual([]);
    });

    test('AC 7: the captions H2 FUEL and QT FUEL show in the reading states, in unavailable and on the offline banner', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const steps = [
        {
          name: 'normal',
          options: { hydrogenFuel: 0.7, quantumFuel: 0.42 },
          states: [FUEL_NORMAL_STATE, FUEL_NORMAL_STATE],
        },
        {
          name: 'low',
          options: { hydrogenFuel: 0.25, quantumFuel: 0.2 },
          states: [FUEL_LOW_STATE, FUEL_LOW_STATE],
        },
        {
          name: 'critical',
          options: { hydrogenFuel: 0.1, quantumFuel: 0.08 },
          states: [FUEL_CRITICAL_STATE, FUEL_CRITICAL_STATE],
        },
        {
          name: 'unavailable',
          options: { hydrogenFuel: null, quantumFuel: null },
          states: [FUEL_UNAVAILABLE_STATE, FUEL_UNAVAILABLE_STATE],
        },
      ];
      const tiles = [
        { label: 'H2', slot: slotAt(page, H2_SLOT_INDEX), caption: H2_FUEL_CAPTION },
        { label: 'QT', slot: slotAt(page, QT_SLOT_INDEX), caption: QT_FUEL_CAPTION },
      ];
      let revision = 1;
      for (const step of steps) {
        await harness.send(fuelSnapshot(revision, step.options));
        revision += 1;
        for (const [tileIndex, tile] of tiles.entries()) {
          const name = `${tile.label} ${step.name}`;
          const expectedState = step.states[tileIndex] ?? '';
          await expect(tile.slot.locator(ROOT_SELECTOR), name).toHaveAttribute(
            DATA_STATE_ATTRIBUTE,
            expectedState,
          );
          await expect(tile.slot.locator(CAPTION_SELECTOR), name).toHaveText(tile.caption);
          const report = await readFuelTile(tile.slot);
          expect(report.state, name).toBe(expectedState);
          expect(report.caption, name).toBe(tile.caption);
        }
      }

      await harness.send(offlineStateSnapshot({ revision, slots: fuelSlots() }));
      revision += 1;
      for (const tile of tiles) {
        await expect(tile.slot, tile.label).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          OFFLINE_SLOT_STATE,
        );
        const banner = tile.slot.locator(OFFLINE_BANNER_TAG);
        await expect(banner, tile.label).toHaveCount(1);
        await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), tile.label).toHaveText(tile.caption);
        await expect(banner.locator(BUTTON_FACE_VALUE_TAG), tile.label).toHaveText(
          OFFLINE_BANNER_WORD,
        );
        await expect(tile.slot, tile.label).toHaveText(`${tile.caption} ${OFFLINE_BANNER_WORD}`);
        await expect(tile.slot.locator(BUTTON_FACE_TAG), tile.label).toHaveCount(0);
        await expect(tile.slot.locator(DECK_BUTTON_TAG), tile.label).toHaveCount(0);
      }

      await harness.send(fuelSnapshot(revision, { hydrogenFuel: 0.7, quantumFuel: 0.42 }));
      for (const tile of tiles) {
        await expect(tile.slot.locator(CAPTION_SELECTOR), tile.label).toHaveText(tile.caption);
        const report = await readFuelTile(tile.slot);
        expect(report.state, tile.label).toBe(FUEL_NORMAL_STATE);
        expect(report.caption, tile.label).toBe(tile.caption);
      }
    });

    test('Fit, geometry and contrast at this viewport', async ({ page }) => {
      const harness = await openDeckViewHarness(page);
      const tiles = [
        { label: H2_FUEL_CAPTION, slot: slotAt(page, H2_SLOT_INDEX) },
        { label: QT_FUEL_CAPTION, slot: slotAt(page, QT_SLOT_INDEX) },
      ];
      const readingBoxes = new Map<string, ReadingBoxes[]>();
      let revision = 1;
      for (const checkpoint of FIT_CHECKPOINTS) {
        await harness.send(
          fuelSnapshot(revision, { hydrogenFuel: checkpoint.fuel, quantumFuel: checkpoint.fuel }),
        );
        revision += 1;
        for (const tile of tiles) {
          const label = `${viewport.name} ${tile.label} ${checkpoint.name}`;
          await expect(tile.slot.locator(ROOT_SELECTOR), label).toHaveAttribute(
            DATA_STATE_ATTRIBUTE,
            checkpoint.state,
          );
          const fit = await readFuelFit(tile.slot, FIT_SELECTORS);
          const report = await readFuelTile(tile.slot);
          expect(report.caption, label).toBe(tile.label);
          expect(report.valueText, label).toBe(checkpoint.valueText);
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
          const captionRatio = contrastOnGlass(fit.captionColor, {
            tileOpacity: fit.surface.tileOpacity,
            sheened: true,
          });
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
            expect(report.valueColor, label).toBe(MUTED_VALUE_COLOUR_RGB);
            const mutedRatio = contrastOnGlass(MUTED_VALUE_COLOUR_RGB, {
              tileOpacity: fit.surface.tileOpacity,
            });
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
          expect(
            sameFrame(arc, dial, BOX_TOLERANCE_PX),
            `${label}: the arc box equals the dial box`,
          ).toBe(true);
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
          expect(report.valueColor, label).toBe(VALUE_COLOUR_RGB);
          const valueRatio = contrastOnGlass(VALUE_COLOUR_RGB, {
            tileOpacity: fit.surface.tileOpacity,
          });
          expect(
            valueRatio,
            `${label}: value contrast ${valueRatio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
          const arcRatio = contrastOnGlass(rgbStringOf(arcColour), {
            tileOpacity: fit.surface.tileOpacity,
          });
          expect(
            arcRatio,
            `${label}: arc contrast ${arcRatio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);

          const collected = readingBoxes.get(tile.label) ?? [];
          collected.push({ name: label, dial, arc, ends: fit.ends });
          readingBoxes.set(tile.label, collected);
        }
      }

      for (const tile of tiles) {
        const boxes = readingBoxes.get(tile.label) ?? [];
        const first = boxes[0];
        if (first === undefined) {
          throw new Error(`${viewport.name} ${tile.label}: no fuel reading box was measured.`);
        }
        for (const reading of boxes.slice(1)) {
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
      }
    });

    test('AC 1-3 and AC 5-7: the shared demo shows both fuel tiles and the demo cycle covers every level it emits', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots).toHaveLength(SLOT_COUNT);
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);
      expect(snapshot.state.slots[SHARED_H2_SLOT_INDEX]).toBe(H2_FUEL_TYPE);
      expect(snapshot.state.slots[SHARED_QT_SLOT_INDEX]).toBe(QT_FUEL_TYPE);

      const h2Slot = slotAt(page, SHARED_H2_SLOT_INDEX);
      const qtSlot = slotAt(page, SHARED_QT_SLOT_INDEX);
      await expect(h2Slot.locator(CAPTION_SELECTOR)).toHaveText(H2_FUEL_CAPTION);
      await expect(qtSlot.locator(CAPTION_SELECTOR)).toHaveText(QT_FUEL_CAPTION);

      await expect
        .poll(() => fuelTilesShowingValues(page, [SHARED_H2_SLOT_INDEX, SHARED_QT_SLOT_INDEX]), {
          timeout: VALUE_BUDGET_MS,
          intervals: [SAMPLE_INTERVAL_MS],
          message:
            'Both fuel tiles leave the empty slot state and show a level or the em dash with a value text',
        })
        .toBe(true);

      const samples = await collectFuelSamples(
        page,
        SHARED_H2_SLOT_INDEX,
        SHARED_QT_SLOT_INDEX,
        OBSERVATION_WINDOW_MS,
        SAMPLE_INTERVAL_MS,
      );
      expect(
        samples.length,
        'the observation loop takes at least 100 samples',
      ).toBeGreaterThanOrEqual(MIN_SAMPLE_COUNT);
      for (const [sampleIndex, sample] of samples.entries()) {
        for (const [label, tick] of [
          ['H2', sample.h2],
          ['QT', sample.qt],
        ] as const) {
          const where = `${label} sample ${sampleIndex}: ${JSON.stringify(tick)}`;
          expect(tick.valueText, where).toMatch(VALUE_TEXT_PATTERN);
          if (tick.valueText === NO_DATA_TEXT) {
            expect(tick.state, `${where}: the em dash shows the unavailable state`).toBe(
              FUEL_UNAVAILABLE_STATE,
            );
            expect(tick.hasArt, `${where}: the em dash shows no art`).toBe(false);
            expect(tick.fill, `${where}: the em dash keeps no fill`).toBeNull();
            continue;
          }
          const percent = Number.parseInt(tick.valueText, 10);
          expect(tick.state, `${where}: the level matches the printed percent`).toBe(
            levelOfPercent(percent),
          );
          expect(tick.fill, `${where}: the fill equals the printed percent over 100`).toBe(
            percent / 100,
          );
          expect(tick.hasArt, `${where}: a reading shows the art`).toBe(true);
        }
      }
      expect(
        samples.some((sample) => sample.h2.state === FUEL_NORMAL_STATE),
        'the H2 tile shows a normal reading within the observation window',
      ).toBe(true);
      expect(
        samples.some((sample) => sample.h2.valueText === '22%' && sample.h2.state === FUEL_LOW_STATE),
        'the H2 tile shows 22% low within the observation window',
      ).toBe(true);
      expect(
        samples.some((sample) => sample.h2.valueText === NO_DATA_TEXT),
        'the H2 tile shows the em dash within the observation window',
      ).toBe(true);
      expect(
        samples.some((sample) => sample.qt.state === FUEL_NORMAL_STATE),
        'the QT tile shows a normal reading within the observation window',
      ).toBe(true);
      expect(
        samples.some((sample) => sample.qt.valueText === '8%' && sample.qt.state === FUEL_CRITICAL_STATE),
        'the QT tile shows 8% critical within the observation window',
      ).toBe(true);
      expect(
        samples.some((sample) => sample.qt.valueText === NO_DATA_TEXT),
        'the QT tile shows the em dash within the observation window',
      ).toBe(true);

      await h2Slot.click();
      await qtSlot.tap();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(
        await focusableElementsInSlots(page, [SHARED_H2_SLOT_INDEX, SHARED_QT_SLOT_INDEX]),
        'the shared fuel slots hold no focusable element',
      ).toEqual([]);
    });

    test('AC 7: the shared offline page shows H2 FUEL OFFLINE and QT FUEL OFFLINE without a button', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection).toBe('offline');
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);
      expect(snapshot.state.slots[SHARED_H2_SLOT_INDEX]).toBe(H2_FUEL_TYPE);
      expect(snapshot.state.slots[SHARED_QT_SLOT_INDEX]).toBe(QT_FUEL_TYPE);

      for (const [label, slotIndex, caption] of [
        ['H2', SHARED_H2_SLOT_INDEX, H2_FUEL_CAPTION],
        ['QT', SHARED_QT_SLOT_INDEX, QT_FUEL_CAPTION],
      ] as const) {
        const slot = slotAt(page, slotIndex);
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        const banner = slot.locator(OFFLINE_BANNER_TAG);
        await expect(banner, label).toHaveCount(1);
        await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(caption);
        await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(OFFLINE_BANNER_WORD);
        await expect(slot, label).toHaveText(`${caption} ${OFFLINE_BANNER_WORD}`);
        await expect(slot.locator(DECK_BUTTON_TAG), label).toHaveCount(0);
        await expect(slot.locator(BUTTON_FACE_TAG), label).toHaveCount(0);
        const report = await readOfflineBanner(slot);
        expect(report.surface.tileOpacity, label).toBeCloseTo(SLOT_OFFLINE_OPACITY, 5);
        const wordRatio = contrastOnGlassBandWord(report.wordColor, report.wordBackground, {
          tileOpacity: report.surface.tileOpacity,
          bannerOpacity: report.bannerOpacity,
        });
        expect(
          wordRatio,
          `${caption} OFFLINE word contrast ${wordRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(wordMinimumContrast(report.wordFontSizePx, report.wordFontWeight));
        const captionRatio = contrastOnGlassOfflineCaption(report.captionColor, {
          tileOpacity: report.surface.tileOpacity,
          bannerOpacity: report.bannerOpacity,
        });
        expect(
          captionRatio,
          `${caption} OFFLINE caption contrast ${captionRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(OFFLINE_CAPTION_MIN_CONTRAST);
        await slot.tap();
      }
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(
        await focusableElementsInSlots(page, [SHARED_H2_SLOT_INDEX, SHARED_QT_SLOT_INDEX]),
        'the offline fuel slots hold no focusable element',
      ).toEqual([]);
      await expectTabNeverFocusesSlots(page, TAB_PRESSES);
    });
  });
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

function fuelSlots(): (string | null)[] {
  const slots = slotsWith(H2_SLOT_INDEX, H2_FUEL_TYPE);
  slots[QT_SLOT_INDEX] = QT_FUEL_TYPE;
  return slots;
}

function fuelSnapshot(
  revision: number,
  options: FuelSnapshotOptions = {},
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: fuelSlots(), ...options });
}

function requireBox(box: Box | null, description: string): Box {
  if (box === null) {
    throw new Error(`The fuel tile is missing its ${description}.`);
  }
  return box;
}

function focusableElementsInSlots(page: Page, slotIndexes: readonly number[]): Promise<string[]> {
  return page.evaluate(
    ({ indexes, slotTag, focusableSelector }) =>
      indexes.flatMap((slotIndex) => {
        const slot = document.querySelectorAll(slotTag)[slotIndex];
        if (slot === undefined) {
          throw new Error(`The deck has no slot at index ${slotIndex}.`);
        }
        return Array.from(slot.querySelectorAll(focusableSelector)).map((element) => {
          const attributes = Array.from(element.attributes)
            .map((attribute) => attribute.name)
            .join(',');
          return `${element.localName}[${attributes}]`;
        });
      }),
    {
      indexes: [...slotIndexes],
      slotTag: DECK_SLOT_TAG,
      focusableSelector: FOCUSABLE_ELEMENT_SELECTOR,
    },
  );
}

function fuelTilesShowingValues(page: Page, slotIndexes: readonly number[]): Promise<boolean> {
  return page.evaluate(
    ({ indexes, selectors }) =>
      indexes.every((slotIndex) => {
        const slot = document.querySelectorAll(selectors.slotTag)[slotIndex];
        if (
          slot === undefined ||
          slot.getAttribute(selectors.stateAttribute) !== selectors.buttonSlotState
        ) {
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
        const value =
          root.querySelector(selectors.valueTag) ?? root.querySelector(selectors.faceValueTag);
        return (value?.textContent ?? '').trim() !== '';
      }),
    {
      indexes: [...slotIndexes],
      selectors: {
        slotTag: DECK_SLOT_TAG,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        buttonSlotState: BUTTON_SLOT_STATE,
        rootSelector: ROOT_SELECTOR,
        valueTag: FUEL_VALUE_TAG,
        faceValueTag: BUTTON_FACE_VALUE_TAG,
        liveStates: [...FUEL_LIVE_STATES],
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
      const readTick = (slotIndex: number) => {
        const slot = document.querySelectorAll(selectors.slotTag)[slotIndex];
        const root = slot?.querySelector(selectors.rootSelector) ?? null;
        if (!(root instanceof HTMLElement)) {
          return { state: null, valueText: '', fill: null, hasArt: false };
        }
        const value =
          root.querySelector(selectors.valueTag) ?? root.querySelector(selectors.faceValueTag);
        const fillText = getComputedStyle(root).getPropertyValue(selectors.fillProperty).trim();
        return {
          state: root.getAttribute(selectors.stateAttribute),
          valueText: (value?.textContent ?? '').trim(),
          fill: fillText === '' ? null : Number(fillText),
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
        rootSelector: ROOT_SELECTOR,
        stateAttribute: DATA_STATE_ATTRIBUTE,
        valueTag: FUEL_VALUE_TAG,
        faceValueTag: BUTTON_FACE_VALUE_TAG,
        fillProperty: FUEL_FILL_PROPERTY,
        artTag: FUEL_ART_TAG,
      },
    },
  );
}
