import { expect, test as base } from '@playwright/test';
import type { Locator } from '@playwright/test';
import operatorModeEntryFor from '../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import type { QuantumTravelPhase, QuantumTravelState } from '../../src/Core/Deck/VehicleGameState.js';
import { rgbStringOf } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  VIEWPORTS,
  boxOf,
  insetBox,
  isInside,
  type Box,
} from './support/deckPage.js';
import {
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_TYPE_ATTRIBUTE,
  DATA_STATE_ATTRIBUTE,
  DECOUPLE_CAPTION,
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  EMPTY_SLOT_STATE,
  FUEL_ARC_TAG,
  FUEL_ART_TAG,
  FUEL_CRITICAL_STATE,
  FUEL_DIAL_TAG,
  FUEL_END_TAG,
  FUEL_LOW_STATE,
  FUEL_NORMAL_STATE,
  FUEL_VALUE_TAG,
  GEAR_ART_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  H2_FUEL_CAPTION,
  H2_FUEL_TYPE,
  OPERATOR_ART_GLYPH_TAG,
  OPERATOR_ART_MARKER_TAG,
  OPERATOR_ART_TAG,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  operatorModeTypeOf,
  openDeckViewHarness,
  readFuelFit,
  readFuelTile,
  readTypography,
  slotAt,
  type FuelFitReport,
  type FuelFitSelectors,
  type TypographyReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

interface ValueFit {
  readonly text: string;
  readonly box: Box;
  readonly lineCount: number;
}

interface TileFitReport {
  readonly face: Box;
  readonly content: Box;
  readonly caption: Box;
  readonly captionLineCount: number;
  readonly captionTextWidth: number;
  readonly values: readonly ValueFit[];
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
}

interface TileFitSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly valueTag: string;
}

interface OperatorPartStyle {
  readonly backgroundColor: string;
  readonly visibility: string;
}

const FACE_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`;
const BUTTON_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const FONT_FAMILY = 'Saira Condensed';
const LIGHT_WEIGHT = '300';
const BOLD_WEIGHT = '700';
const VALUE_COLOUR = 'rgb(232, 238, 245)';
const MUTED_COLOUR = 'rgb(125, 139, 153)';
const CYAN_COLOUR = 'rgb(77, 184, 255)';
const NOMINAL_COLOUR = 'rgb(0, 230, 176)';
const DECOUPLED_COLOUR = 'rgb(250, 200, 72)';
const LOW_FUEL_ACCENT = '#e88c28';
const CRITICAL_FUEL_ACCENT = '#ff5a52';
const LOW_FUEL_COLOUR = 'rgb(232, 140, 40)';
const CRITICAL_FUEL_COLOUR = 'rgb(255, 90, 82)';
const NO_DATA_TEXT = '—';
const ETA_TEXT = '0:42';
const DISTANCE_TEXT = '23.50 Mm';
const COUPLED_WORD = 'COUPLED';
const DECOUPLED_WORD = 'DECOUPLED';
const TRAVELING_STATE = 'traveling';
const UNAVAILABLE_STATE = 'unavailable';
const COUPLED_STATE = 'coupled';
const DECOUPLED_STATE = 'decoupled';
const GEAR_DEPLOYED_STATE = 'deployed';
const ACTIVE_STATE = 'active';
const INACTIVE_STATE = 'inactive';
const VISIBLE = 'visible';
const ROOT_FONT_SIZE_PX = 16;
const VALUE_SIZE_MIN_PX = 1 * ROOT_FONT_SIZE_PX;
const VALUE_SIZE_VMIN = 3.6;
const VALUE_SIZE_MAX_PX = 3.2 * ROOT_FONT_SIZE_PX;
const SECONDARY_SIZE_MIN_PX = 0.85 * ROOT_FONT_SIZE_PX;
const SECONDARY_SIZE_VMIN = 2.4;
const SECONDARY_SIZE_MAX_PX = 2 * ROOT_FONT_SIZE_PX;
const LABEL_SIZE_MIN_PX = 0.62 * ROOT_FONT_SIZE_PX;
const LABEL_SIZE_VMIN = 1.5;
const LABEL_SIZE_MAX_PX = 1.15 * ROOT_FONT_SIZE_PX;
const SIZE_TOLERANCE_PX = 0.05;
const QDRIVE_SLOT_INDEX = 0;
const DECOUPLE_SLOT_INDEX = 1;
const GEAR_SLOT_INDEX = 2;
const OPERATOR_SLOT_INDEX = 3;
const FUEL_SLOT_INDEX = 4;
const EMPTY_SLOT_INDEX = 5;

const PHASE_WORDS: readonly (readonly [QuantumTravelPhase, string])[] = [
  ['off', 'OFF'],
  ['idle', 'IDLE'],
  ['aligning', 'ALIGNING'],
  ['cooldown', 'COOLDOWN'],
];

const TRAVELING_QUANTUM_TRAVEL: QuantumTravelState = {
  phase: TRAVELING_STATE,
  etaSeconds: 42,
  remainingDistanceM: 23_500_000,
};

const TILE_FIT_SELECTORS: Omit<TileFitSelectors, 'rootSelector'> = {
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  valueTag: BUTTON_FACE_VALUE_TAG,
};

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

const DECOUPLE_STEPS: readonly {
  readonly label: string;
  readonly ifcsCoupled: boolean | null;
  readonly faceState: string;
  readonly word: string;
  readonly colour: string;
}[] = [
  { label: 'coupled', ifcsCoupled: true, faceState: COUPLED_STATE, word: COUPLED_WORD, colour: NOMINAL_COLOUR },
  { label: 'decoupled', ifcsCoupled: false, faceState: DECOUPLED_STATE, word: DECOUPLED_WORD, colour: DECOUPLED_COLOUR },
  { label: 'missing coupled', ifcsCoupled: null, faceState: UNAVAILABLE_STATE, word: NO_DATA_TEXT, colour: MUTED_COLOUR },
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

function vminOf(viewportSize: ViewportSize): number {
  return Math.min(viewportSize.width, viewportSize.height) / 100;
}

function clampPx(minimumPx: number, preferredPx: number, maximumPx: number): number {
  return Math.min(Math.max(preferredPx, minimumPx), maximumPx);
}

function valueSizePx(viewportSize: ViewportSize): number {
  return clampPx(VALUE_SIZE_MIN_PX, VALUE_SIZE_VMIN * vminOf(viewportSize), VALUE_SIZE_MAX_PX);
}

function secondarySizePx(viewportSize: ViewportSize): number {
  return clampPx(
    SECONDARY_SIZE_MIN_PX,
    SECONDARY_SIZE_VMIN * vminOf(viewportSize),
    SECONDARY_SIZE_MAX_PX,
  );
}

function labelSizePx(viewportSize: ViewportSize): number {
  return clampPx(LABEL_SIZE_MIN_PX, LABEL_SIZE_VMIN * vminOf(viewportSize), LABEL_SIZE_MAX_PX);
}

function harnessSlots(operatorType: string): (string | null)[] {
  const slots = emptySlots();
  slots[QDRIVE_SLOT_INDEX] = QUANTUM_TRAVEL_TYPE;
  slots[DECOUPLE_SLOT_INDEX] = DECOUPLE_TOGGLE_TYPE;
  slots[GEAR_SLOT_INDEX] = GEAR_TOGGLE_TYPE;
  slots[OPERATOR_SLOT_INDEX] = operatorType;
  slots[FUEL_SLOT_INDEX] = H2_FUEL_TYPE;
  return slots;
}

function variantsSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'> = {},
  operatorType: string = operatorModeTypeOf('flight'),
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: harnessSlots(operatorType), ...options });
}

function expectPxClose(actual: number, expected: number, message: string): void {
  expect(
    Math.abs(actual - expected),
    `${message}: ${actual}px against ${expected}px`,
  ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
}

function expectSaira(report: TypographyReport, label: string): void {
  expect(report.fontFamily.startsWith(`"${FONT_FAMILY}"`), `${label}: Saira Condensed family`).toBe(
    true,
  );
}

function expectValueStyle(
  report: TypographyReport,
  expectedSizePx: number,
  expectedColour: string,
  label: string,
): void {
  expectSaira(report, label);
  expect(report.fontWeight, `${label}: Light weight`).toBe(LIGHT_WEIGHT);
  expectPxClose(report.fontSizePx, expectedSizePx, `${label}: value size`);
  expect(report.color, `${label}: colour`).toBe(expectedColour);
}

function ringColourOf(boxShadow: string, label: string): string {
  const colour = /rgba?\([^)]*\)/.exec(boxShadow)?.[0];
  if (colour === undefined) {
    throw new Error(`${label}: unexpected computed box-shadow "${boxShadow}".`);
  }
  return colour;
}

function readTileFit(slot: Locator, rootSelector: string): Promise<TileFitReport> {
  return slot.evaluate(
    (slotElement, selectors) => {
      const toBox = (element: Element): Box => {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      };
      const root = slotElement.querySelector(selectors.rootSelector);
      const content = root?.querySelector(selectors.contentTag) ?? null;
      const caption = root?.querySelector(selectors.captionTag) ?? null;
      if (
        !(root instanceof HTMLElement) ||
        !(content instanceof HTMLElement) ||
        !(caption instanceof HTMLElement)
      ) {
        throw new Error('The tile is missing its face root, content or caption.');
      }
      const captionRange = document.createRange();
      captionRange.selectNodeContents(caption);
      const captionRects = Array.from(captionRange.getClientRects());
      return {
        face: toBox(root),
        content: toBox(content),
        caption: toBox(caption),
        captionLineCount: captionRects.length,
        captionTextWidth: captionRects.reduce((widest, rect) => Math.max(widest, rect.width), 0),
        values: Array.from(content.querySelectorAll(selectors.valueTag)).map((element) => {
          const valueRange = document.createRange();
          valueRange.selectNodeContents(element);
          return {
            text: element.textContent ?? '',
            box: toBox(element),
            lineCount: valueRange.getClientRects().length,
          };
        }),
        contentScrollWidth: content.scrollWidth,
        contentClientWidth: content.clientWidth,
        contentScrollHeight: content.scrollHeight,
        contentClientHeight: content.clientHeight,
      };
    },
    { rootSelector, ...TILE_FIT_SELECTORS },
  );
}

function readPartStyle(locator: Locator): Promise<OperatorPartStyle> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return { backgroundColor: style.backgroundColor, visibility: style.visibility };
  });
}

function expectContentFits(fit: TileFitReport, label: string): void {
  expect(fit.captionLineCount, `${label}: the caption renders on one line`).toBe(1);
  expect(
    fit.captionTextWidth,
    `${label}: caption text ${fit.captionTextWidth}px fits the ${fit.content.width}px content box`,
  ).toBeLessThanOrEqual(fit.content.width + BOX_TOLERANCE_PX);
  expect(
    isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
    `${label}: the caption box lies inside the face`,
  ).toBe(true);
  expect(
    fit.contentScrollWidth,
    `${label}: the content has no horizontal scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientWidth);
  expect(
    fit.contentScrollHeight,
    `${label}: the content has no vertical scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientHeight);
}

function expectValuesInsideContent(fit: TileFitReport, label: string): void {
  for (const [index, value] of fit.values.entries()) {
    expect(value.lineCount, `${label}: value ${index} "${value.text}" renders on one line`).toBe(1);
    expect(
      isInside(value.box, fit.content, BOX_TOLERANCE_PX),
      `${label}: value ${index} "${value.text}" lies inside the content box`,
    ).toBe(true);
  }
}

function expectFuelDialFits(fit: FuelFitReport, label: string): void {
  expect(fit.captionLineCount, `${label}: the caption renders on one line`).toBe(1);
  expect(
    isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
    `${label}: the caption box lies inside the face`,
  ).toBe(true);
  expect(
    fit.contentScrollWidth,
    `${label}: the content has no horizontal scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientWidth);
  expect(
    fit.contentScrollHeight,
    `${label}: the content has no vertical scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientHeight);
  const dial = fit.dial;
  if (dial === null) {
    throw new Error(`${label}: the fuel tile has no dial.`);
  }
  const thickness = fit.arcThickness;
  if (thickness === null) {
    throw new Error(`${label}: the fuel arc has no ring thickness.`);
  }
  expect(dial.width, `${label}: the dial has a positive width`).toBeGreaterThan(0);
  expect(dial.height, `${label}: the dial has a positive height`).toBeGreaterThan(0);
  expect(
    Math.abs(dial.width - fit.content.width),
    `${label}: dial width ${dial.width}px equals the ${fit.content.width}px content width`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(dial.width - dial.height),
    `${label}: the dial is a square`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    isInside(dial, fit.content, BOX_TOLERANCE_PX),
    `${label}: the dial lies inside the content box`,
  ).toBe(true);
  const value = fit.value;
  if (value === null) {
    throw new Error(`${label}: the fuel tile has no value.`);
  }
  expect(
    isInside(value, insetBox(dial, thickness), BOX_TOLERANCE_PX),
    `${label}: the fuel value lies inside the ring hole`,
  ).toBe(true);
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 4.1 QDRIVE traveling shows the ETA in the value style and the distance smaller on its own line', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(variantsSnapshot(1, { quantumTravel: TRAVELING_QUANTUM_TRAVEL }));
      const slot = slotAt(page, QDRIVE_SLOT_INDEX);
      const face = slot.locator(FACE_ROOT_SELECTOR);
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, TRAVELING_STATE);
      await expect(slotAt(page, EMPTY_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        EMPTY_SLOT_STATE,
      );
      await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
      const values = face.locator(BUTTON_FACE_VALUE_TAG);
      await expect(values).toHaveCount(2);
      await expect(values).toHaveText([ETA_TEXT, DISTANCE_TEXT]);

      const eta = await readTypography(values.nth(0));
      const distance = await readTypography(values.nth(1));
      expectValueStyle(eta, valueSizePx(viewport.size), VALUE_COLOUR, 'QDRIVE traveling ETA');
      expectValueStyle(
        distance,
        secondarySizePx(viewport.size),
        VALUE_COLOUR,
        'QDRIVE traveling distance',
      );
      expect(
        distance.fontSizePx,
        `the distance ${distance.fontSizePx}px is smaller than the ETA ${eta.fontSizePx}px`,
      ).toBeLessThan(eta.fontSizePx);

      const fit = await readTileFit(slot, FACE_ROOT_SELECTOR);
      expect(fit.values.map((value) => value.text), 'the two value lines').toEqual([
        ETA_TEXT,
        DISTANCE_TEXT,
      ]);
      expectContentFits(fit, 'QDRIVE traveling');
      expectValuesInsideContent(fit, 'QDRIVE traveling');
      for (const value of fit.values) {
        expect(
          isInside(value.box, fit.face, BOX_TOLERANCE_PX),
          `value "${value.text}" lies inside the face`,
        ).toBe(true);
      }
    });

    test('AC 4.1 QDRIVE state words take the label style and the unavailable face keeps the muted em dash in the value style', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, QDRIVE_SLOT_INDEX);
      const face = slot.locator(FACE_ROOT_SELECTOR);
      let revision = 1;
      for (const [phase, word] of PHASE_WORDS) {
        const label = `QDRIVE ${phase}`;
        await harness.send(
          variantsSnapshot(revision, {
            quantumTravel: { phase, etaSeconds: null, remainingDistanceM: null },
          }),
        );
        revision += 1;
        await expect(face, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, phase);
        const values = face.locator(BUTTON_FACE_VALUE_TAG);
        await expect(values, label).toHaveCount(1);
        await expect(values, label).toHaveText([word]);
        const wordStyle = await readTypography(values.nth(0));
        expectSaira(wordStyle, label);
        expect(wordStyle.fontWeight, `${label}: Bold weight`).toBe(BOLD_WEIGHT);
        expectPxClose(wordStyle.fontSizePx, labelSizePx(viewport.size), `${label}: label size`);
        expect(wordStyle.letterSpacingPx, `${label}: positive letter spacing`).toBeGreaterThan(0);
        expect(wordStyle.color, `${label}: accent colour`).toBe(CYAN_COLOUR);
      }

      const unavailableLabel = 'QDRIVE unavailable';
      await harness.send(variantsSnapshot(revision, { withVehicle: false }));
      await expect(face, unavailableLabel).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
      const unavailableValues = face.locator(BUTTON_FACE_VALUE_TAG);
      await expect(unavailableValues, unavailableLabel).toHaveCount(1);
      await expect(unavailableValues, unavailableLabel).toHaveText([NO_DATA_TEXT]);
      expectValueStyle(
        await readTypography(unavailableValues.nth(0)),
        valueSizePx(viewport.size),
        MUTED_COLOUR,
        unavailableLabel,
      );
    });

    test('AC 4.3 decouple shows the state word in the value style in its state colour and the muted em dash when unavailable', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, DECOUPLE_SLOT_INDEX);
      const root = slot.locator(BUTTON_ROOT_SELECTOR);
      let revision = 1;
      for (const step of DECOUPLE_STEPS) {
        const label = `decouple ${step.label}`;
        await harness.send(variantsSnapshot(revision, { ifcsCoupled: step.ifcsCoupled }));
        revision += 1;
        await expect(root, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, step.faceState);
        await expect(root.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(DECOUPLE_CAPTION);
        const values = root.locator(BUTTON_FACE_VALUE_TAG);
        await expect(values, label).toHaveCount(1);
        await expect(values, label).toHaveText([step.word]);
        expectValueStyle(
          await readTypography(values.nth(0)),
          valueSizePx(viewport.size),
          step.colour,
          label,
        );
      }
    });

    test('AC 4.3 gear and operator keep the state ring and caption, with the active operator glyph and marker in the active colour', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const flight = operatorModeEntryFor('flight');
      await harness.send(variantsSnapshot(1, { gear: GEAR_DEPLOYED_STATE, operatorMode: 'flight' }));

      const gearSlot = slotAt(page, GEAR_SLOT_INDEX);
      const gearRoot = gearSlot.locator(BUTTON_ROOT_SELECTOR);
      await expect(gearRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, GEAR_DEPLOYED_STATE);
      await expect(gearSlot.locator(GEAR_ART_TAG)).toHaveCount(1);
      await expect(gearRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
      expect(
        ringColourOf((await readTypography(gearRoot)).boxShadow, 'gear deployed ring'),
        'gear deployed ring colour',
      ).toBe(NOMINAL_COLOUR);
      const gearCaption = await readTypography(gearRoot.locator(BUTTON_FACE_CAPTION_TAG));
      expect(gearCaption.fontWeight, 'gear caption weight').toBe(BOLD_WEIGHT);
      const gearFit = await readTileFit(gearSlot, BUTTON_ROOT_SELECTOR);
      expect(
        isInside(gearFit.caption, gearFit.face, BOX_TOLERANCE_PX),
        'the gear caption box lies inside the face',
      ).toBe(true);

      const operatorSlot = slotAt(page, OPERATOR_SLOT_INDEX);
      const operatorRoot = operatorSlot.locator(BUTTON_ROOT_SELECTOR);
      await expect(operatorRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      await expect(operatorRoot).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, flight.type);
      await expect(operatorSlot.locator(OPERATOR_ART_TAG)).toHaveCount(1);
      const glyph = await readPartStyle(operatorSlot.locator(OPERATOR_ART_GLYPH_TAG));
      const marker = await readPartStyle(operatorSlot.locator(OPERATOR_ART_MARKER_TAG));
      expect(glyph.backgroundColor, 'active operator glyph colour').toBe(NOMINAL_COLOUR);
      expect(marker.backgroundColor, 'active operator marker colour').toBe(NOMINAL_COLOUR);
      expect(marker.visibility, 'active operator marker visibility').toBe(VISIBLE);
      expect(
        ringColourOf((await readTypography(operatorRoot)).boxShadow, 'active operator ring'),
        'active operator ring colour',
      ).toBe(NOMINAL_COLOUR);
      await expect(operatorRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(flight.caption);
      const operatorCaption = await readTypography(
        operatorRoot.locator(BUTTON_FACE_CAPTION_TAG),
      );
      expect(operatorCaption.fontWeight, 'operator caption weight').toBe(BOLD_WEIGHT);
      const operatorFit = await readTileFit(operatorSlot, BUTTON_ROOT_SELECTOR);
      expect(
        isInside(operatorFit.caption, operatorFit.face, BOX_TOLERANCE_PX),
        'the operator caption box lies inside the face',
      ).toBe(true);
    });

    test('AC 4.2 fuel keeps the arc, the Light value and the Bold ends, with the low and critical colours unchanged', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FUEL_SLOT_INDEX);
      const root = slot.locator(FACE_ROOT_SELECTOR);
      await harness.send(variantsSnapshot(1, { hydrogenFuel: 0.7 }));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_NORMAL_STATE);
      await expect(slot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(H2_FUEL_CAPTION);
      await expect(slot.locator(FUEL_ART_TAG)).toHaveCount(1);
      await expect(slot.locator(FUEL_ARC_TAG)).toHaveCount(1);
      await expect(slot.locator(FUEL_VALUE_TAG)).toHaveText('70%');
      const value = await readTypography(slot.locator(FUEL_VALUE_TAG));
      expectSaira(value, 'fuel value');
      expect(value.fontWeight, 'fuel value weight').toBe(LIGHT_WEIGHT);
      expect(value.color, 'fuel value colour').toBe(VALUE_COLOUR);

      const ends = slot.locator(FUEL_END_TAG);
      await expect(ends).toHaveCount(2);
      await expect(ends).toHaveText(['E', 'F']);
      for (const [index, text] of ['E', 'F'].entries()) {
        const endStyle = await readTypography(ends.nth(index));
        expect(endStyle.fontWeight, `fuel end ${text} weight`).toBe(BOLD_WEIGHT);
      }

      await harness.send(variantsSnapshot(2, { hydrogenFuel: 0.22 }));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_LOW_STATE);
      const low = await readFuelTile(slot);
      expect(low.state, 'low fuel state').toBe(FUEL_LOW_STATE);
      expect(low.valueText, 'low fuel value').toBe('22%');
      expect(low.accent, 'low fuel accent').toBe(LOW_FUEL_ACCENT);
      expect(rgbStringOf(low.arcColor), 'low fuel arc colour').toBe(LOW_FUEL_COLOUR);

      await harness.send(variantsSnapshot(3, { hydrogenFuel: 0.08 }));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, FUEL_CRITICAL_STATE);
      const critical = await readFuelTile(slot);
      expect(critical.state, 'critical fuel state').toBe(FUEL_CRITICAL_STATE);
      expect(critical.valueText, 'critical fuel value').toBe('8%');
      expect(critical.accent, 'critical fuel accent').toBe(CRITICAL_FUEL_ACCENT);
      expect(rgbStringOf(critical.arcColor), 'critical fuel arc colour').toBe(CRITICAL_FUEL_COLOUR);
    });

    test('AC 4.4 the gear placeholder shows one muted em dash in the value style without art', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(variantsSnapshot(1, { gear: null }));
      const slot = slotAt(page, GEAR_SLOT_INDEX);
      const root = slot.locator(BUTTON_ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
      const values = root.locator(BUTTON_FACE_VALUE_TAG);
      await expect(values).toHaveCount(1);
      await expect(values).toHaveText([NO_DATA_TEXT]);
      expectValueStyle(
        await readTypography(values.nth(0)),
        valueSizePx(viewport.size),
        MUTED_COLOUR,
        'gear placeholder',
      );
      await expect(slot.locator(GEAR_ART_TAG)).toHaveCount(0);
    });

    test('AC 4.5 every display variant fits its tile without clipping or overflow', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const quantumNavigation = operatorModeEntryFor('quantum-navigation');

      await harness.send(
        variantsSnapshot(1, {
          quantumTravel: TRAVELING_QUANTUM_TRAVEL,
          gear: GEAR_DEPLOYED_STATE,
          operatorMode: 'flight',
          hydrogenFuel: 0.7,
        }),
      );

      const qdriveSlot = slotAt(page, QDRIVE_SLOT_INDEX);
      await expect(qdriveSlot.locator(FACE_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        TRAVELING_STATE,
      );
      const qdriveFit = await readTileFit(qdriveSlot, FACE_ROOT_SELECTOR);
      expect(qdriveFit.values, 'QDRIVE traveling shows two value lines').toHaveLength(2);
      expectContentFits(qdriveFit, 'QDRIVE traveling');
      expectValuesInsideContent(qdriveFit, 'QDRIVE traveling');

      const decoupleSlot = slotAt(page, DECOUPLE_SLOT_INDEX);
      await expect(decoupleSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        COUPLED_STATE,
      );
      const decoupleFit = await readTileFit(decoupleSlot, BUTTON_ROOT_SELECTOR);
      expect(decoupleFit.values.map((value) => value.text)).toEqual([COUPLED_WORD]);
      expectContentFits(decoupleFit, 'decouple coupled');
      expectValuesInsideContent(decoupleFit, 'decouple coupled');

      const gearSlot = slotAt(page, GEAR_SLOT_INDEX);
      await expect(gearSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        GEAR_DEPLOYED_STATE,
      );
      const gearFit = await readTileFit(gearSlot, BUTTON_ROOT_SELECTOR);
      expect(gearFit.values, 'gear deployed shows the state art instead of a value').toHaveLength(0);
      expectContentFits(gearFit, 'gear deployed');

      const operatorSlot = slotAt(page, OPERATOR_SLOT_INDEX);
      await expect(operatorSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        ACTIVE_STATE,
      );
      const operatorFit = await readTileFit(operatorSlot, BUTTON_ROOT_SELECTOR);
      expectContentFits(operatorFit, 'operator flight');
      const glyphBox = await boxOf(operatorSlot.locator(OPERATOR_ART_GLYPH_TAG));
      expect(glyphBox.width, 'operator glyph width').toBeGreaterThan(0);
      expect(glyphBox.height, 'operator glyph height').toBeGreaterThan(0);
      expect(
        Math.abs(glyphBox.width - glyphBox.height),
        'the operator glyph is a square',
      ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
      expect(
        isInside(glyphBox, operatorFit.content, BOX_TOLERANCE_PX),
        'the operator glyph lies inside the content box',
      ).toBe(true);

      const fuelSlot = slotAt(page, FUEL_SLOT_INDEX);
      await expect(fuelSlot.locator(FACE_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        FUEL_NORMAL_STATE,
      );
      await expect(fuelSlot.locator(FUEL_VALUE_TAG)).toHaveText('70%');
      expectFuelDialFits(await readFuelFit(fuelSlot, FUEL_FIT_SELECTORS), 'fuel 70%');

      await harness.send(
        variantsSnapshot(2, {
          quantumTravel: { phase: 'off', etaSeconds: null, remainingDistanceM: null },
          ifcsCoupled: false,
          gear: null,
          operatorMode: null,
          hydrogenFuel: 1,
        }),
      );

      await expect(qdriveSlot.locator(FACE_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        'off',
      );
      const stateWordFit = await readTileFit(qdriveSlot, FACE_ROOT_SELECTOR);
      expect(stateWordFit.values.map((value) => value.text)).toEqual(['OFF']);
      expectContentFits(stateWordFit, 'QDRIVE off');
      expectValuesInsideContent(stateWordFit, 'QDRIVE off');

      await expect(decoupleSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        DECOUPLED_STATE,
      );
      const decoupledFit = await readTileFit(decoupleSlot, BUTTON_ROOT_SELECTOR);
      expect(decoupledFit.values.map((value) => value.text)).toEqual([DECOUPLED_WORD]);
      expectContentFits(decoupledFit, 'decouple decoupled');
      expectValuesInsideContent(decoupledFit, 'decouple decoupled');

      await expect(gearSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        UNAVAILABLE_STATE,
      );
      const placeholderFit = await readTileFit(gearSlot, BUTTON_ROOT_SELECTOR);
      expect(placeholderFit.values.map((value) => value.text)).toEqual([NO_DATA_TEXT]);
      expectContentFits(placeholderFit, 'gear placeholder');
      expectValuesInsideContent(placeholderFit, 'gear placeholder');

      await expect(operatorSlot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        INACTIVE_STATE,
      );
      expectContentFits(await readTileFit(operatorSlot, BUTTON_ROOT_SELECTOR), 'operator inactive');

      await expect(fuelSlot.locator(FUEL_VALUE_TAG)).toHaveText('100%');
      expectFuelDialFits(await readFuelFit(fuelSlot, FUEL_FIT_SELECTORS), 'fuel 100%');

      await harness.send(
        variantsSnapshot(3, { operatorMode: 'quantum-navigation' }, quantumNavigation.type),
      );
      const navigationSlot = slotAt(page, OPERATOR_SLOT_INDEX);
      const navigationRoot = navigationSlot.locator(BUTTON_ROOT_SELECTOR);
      await expect(navigationRoot).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, quantumNavigation.type);
      await expect(navigationRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      await expect(navigationRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(
        quantumNavigation.caption,
      );
      const navigationFit = await readTileFit(navigationSlot, BUTTON_ROOT_SELECTOR);
      expectContentFits(navigationFit, 'operator QUANTUM NAVIGATION');
    });
  });
}
