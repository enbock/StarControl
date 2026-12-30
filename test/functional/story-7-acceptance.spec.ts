import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import createDeckButtonRegistry from '../../src/Application/Deck/View/Buttons/createDeckButtonRegistry.js';
import { contrastOnTile, rgbStringOf, type Surface } from './support/contrast.js';
import { SHARED_LAYOUT } from './support/deckServers.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_SHARED_DECK_URL,
  SHARED_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  boxOf,
  expectSnapshotShape,
  insetBox,
  isInside,
  openDeckAt,
  watchStateSocket,
  type Box,
} from './support/deckPage.js';
import {
  ACTION_ROUTE,
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  BUTTON_TYPE_ATTRIBUTE,
  DATA_STATE_ATTRIBUTE,
  DECOUPLE_CAPTION,
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_ON_VALUE,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  PICKER_OPTIONS_TAG,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  activeElementInSlot,
  anyActiveElementInSlot,
  enterEditMode,
  leaveEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  recordActionRequests,
  slotAt,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

type SnapshotOptions = Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>;

interface DecoupleStateShape {
  readonly name: string;
  readonly ifcsCoupled: boolean;
  readonly faceState: string;
  readonly word: string;
  readonly accent: string;
  readonly valueColour: string;
}

interface DecoupleFaceReport {
  readonly rootTag: string;
  readonly rootType: string | null;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly ariaPressed: string | null;
  readonly liveRegions: readonly string[];
  readonly accent: string;
  readonly captionText: string | null;
  readonly values: readonly string[];
  readonly valueColor: string | null;
  readonly textContent: string;
  readonly surface: Surface;
}

interface FaceFitReport {
  readonly state: string | null;
  readonly accent: string;
  readonly captionText: string | null;
  readonly captionColor: string | null;
  readonly values: readonly string[];
  readonly valueColor: string | null;
  readonly wordRectCount: number;
  readonly face: Box;
  readonly caption: Box;
  readonly value: Box;
  readonly slot: Box;
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
  readonly surface: Surface;
}

interface FitCheckpoint {
  readonly name: string;
  readonly state: string;
  readonly word: string;
  readonly accent: string;
  readonly valueColour: string;
  readonly ringMinContrast: number | null;
  readonly snapshot: (revision: number) => OnlineStateSnapshot;
}

interface NamedState {
  readonly name: string;
  readonly state: string;
  readonly faceText: string;
  readonly snapshot: (revision: number) => OnlineStateSnapshot;
}

interface OfflineBannerReport {
  readonly wordColor: string;
  readonly captionColor: string;
  readonly surface: Surface;
}

interface OutlineReport {
  readonly style: string;
  readonly width: string;
  readonly offset: string;
}

interface FaceSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly valueTag: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly pressedAttribute: string;
  readonly liveAttribute: string;
  readonly typeAttribute: string;
  readonly accentProperty: string;
}

interface TabStop {
  readonly slotIndex: number;
  readonly caption: string;
}

const COUPLED_STATE = 'coupled';
const DECOUPLED_STATE = 'decoupled';
const UNAVAILABLE_STATE = 'unavailable';
const COUPLED_WORD = 'COUPLED';
const DECOUPLED_WORD = 'DECOUPLED';
const NO_DATA_WORD = 'NO DATA';
const NO_DATA_TEXT = '—';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const OFFLINE_BANNER_TEXT = `${DECOUPLE_CAPTION} ${OFFLINE_BANNER_WORD}`;
const COUPLED_COLOUR = '#00e6b0';
const DECOUPLED_COLOUR = '#fac848';
const UNAVAILABLE_ACCENT = '#2c3947';
const MUTED_VALUE_COLOUR = 'rgb(125, 139, 153)';
const DECOUPLE_COMMAND_BODY = `{"command":${JSON.stringify(DECOUPLE_TOGGLE_TYPE)}}`;
const OK_STATUS = 200;
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const MIN_TEXT_CONTRAST = 4.5;
const MIN_RING_CONTRAST = 3;
const OFFLINE_WORD_MIN_CONTRAST = 3;
const OFFLINE_CAPTION_MIN_CONTRAST = 4.5;
const SLOT_OFFLINE_OPACITY = 0.55;
const CYCLE_TIMEOUT_MS = 8000;
const VALUE_BUDGET_MS = 1000;
const POLL_INTERVAL_MS = 50;
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1200;
const WARNING_GONE_TIMEOUT_MS = 1000;
const OUTLINE_STYLE = 'solid';
const OUTLINE_WIDTH = '2px';
const OUTLINE_OFFSET = '-6px';
const OUTLINE_BAND_INSET_PX = 4;
const SETTINGS_BUTTON_NAME = 'Settings';
const ROOT_BUTTON_TAG = 'button';
const ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${ROOT_BUTTON_TAG}`;
const ACCESSIBLE_NAME_ATTRIBUTE = 'aria-label';
const PRESSED_ATTRIBUTE = 'aria-pressed';
const LIVE_ATTRIBUTE = 'aria-live';
const ROLE_ATTRIBUTE = 'role';
const STATUS_ROLE = 'status';
const TYPE_ATTRIBUTE = 'type';
const ACCENT_PROPERTY = '--button-accent';
const MISSING_SHAPE = 'missing';
const DECOUPLE_SLOT_INDEX = layoutSlotIndex(DECOUPLE_TOGGLE_TYPE);
const QDRIVE_SLOT_INDEX = layoutSlotIndex(QUANTUM_TRAVEL_TYPE);
const GEAR_SLOT_INDEX = layoutSlotIndex(GEAR_TOGGLE_TYPE);
const PLACEHOLDER_SLOT_INDEXES: readonly number[] = SHARED_LAYOUT.map((entry, index) =>
  entry === null ? index : -1,
).filter((index) => index >= 0);
const CYCLE_SHAPES: readonly string[] = [COUPLED_STATE, DECOUPLED_STATE, UNAVAILABLE_STATE];
const INTERACTIVE_PLUGINS = createDeckButtonRegistry()
  .plugins()
  .filter((plugin) => plugin.command !== null);
const SHARED_TAB_CAPTIONS: readonly string[] = INTERACTIVE_PLUGINS.map((plugin) => plugin.caption);
const INTERACTIVE_CAPTION_BY_TYPE: ReadonlyMap<string, string> = new Map(
  INTERACTIVE_PLUGINS.map((plugin) => [plugin.type, plugin.caption]),
);

const STATE_SHAPES: readonly DecoupleStateShape[] = [
  {
    name: COUPLED_STATE,
    ifcsCoupled: true,
    faceState: COUPLED_STATE,
    word: COUPLED_WORD,
    accent: COUPLED_COLOUR,
    valueColour: rgbStringOf(COUPLED_COLOUR),
  },
  {
    name: DECOUPLED_STATE,
    ifcsCoupled: false,
    faceState: DECOUPLED_STATE,
    word: DECOUPLED_WORD,
    accent: DECOUPLED_COLOUR,
    valueColour: rgbStringOf(DECOUPLED_COLOUR),
  },
];

const UNAVAILABLE_CASES: readonly (readonly [string, SnapshotOptions])[] = [
  ['no coupled setting', { ifcsCoupled: null }],
  ['no vehicle', { withVehicle: false }],
];

const FIT_CHECKPOINTS: readonly FitCheckpoint[] = [
  {
    name: COUPLED_STATE,
    state: COUPLED_STATE,
    word: COUPLED_WORD,
    accent: COUPLED_COLOUR,
    valueColour: rgbStringOf(COUPLED_COLOUR),
    ringMinContrast: MIN_RING_CONTRAST,
    snapshot: (revision) => stateSnapshot(revision, true),
  },
  {
    name: DECOUPLED_STATE,
    state: DECOUPLED_STATE,
    word: DECOUPLED_WORD,
    accent: DECOUPLED_COLOUR,
    valueColour: rgbStringOf(DECOUPLED_COLOUR),
    ringMinContrast: MIN_RING_CONTRAST,
    snapshot: (revision) => stateSnapshot(revision, false),
  },
  {
    name: UNAVAILABLE_STATE,
    state: UNAVAILABLE_STATE,
    word: NO_DATA_TEXT,
    accent: UNAVAILABLE_ACCENT,
    valueColour: MUTED_VALUE_COLOUR,
    ringMinContrast: null,
    snapshot: (revision) => onlineSnapshot(revision, { ifcsCoupled: null }),
  },
];

const NAMED_STATES: readonly NamedState[] = [
  {
    name: `${DECOUPLE_CAPTION} ${COUPLED_WORD}`,
    state: COUPLED_STATE,
    faceText: `${DECOUPLE_CAPTION} ${COUPLED_WORD}`,
    snapshot: (revision) => stateSnapshot(revision, true),
  },
  {
    name: `${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`,
    state: DECOUPLED_STATE,
    faceText: `${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`,
    snapshot: (revision) => stateSnapshot(revision, false),
  },
  {
    name: `${DECOUPLE_CAPTION} ${NO_DATA_WORD}`,
    state: UNAVAILABLE_STATE,
    faceText: `${DECOUPLE_CAPTION} ${NO_DATA_TEXT}`,
    snapshot: (revision) => onlineSnapshot(revision, { ifcsCoupled: null }),
  },
];

const FACE_SELECTORS: FaceSelectors = {
  rootSelector: ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  valueTag: BUTTON_FACE_VALUE_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ACCESSIBLE_NAME_ATTRIBUTE,
  pressedAttribute: PRESSED_ATTRIBUTE,
  liveAttribute: LIVE_ATTRIBUTE,
  typeAttribute: TYPE_ATTRIBUTE,
  accentProperty: ACCENT_PROPERTY,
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

    test('AC 1: the coupled and decoupled states show their word, ring colour and accessible name', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      const reports: DecoupleFaceReport[] = [];
      let revision = 1;

      for (const shape of STATE_SHAPES) {
        await harness.send(stateSnapshot(revision, shape.ifcsCoupled));
        revision += 1;
        await expect(slot, shape.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(root, shape.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.faceState);
        await expect(root, shape.name).toHaveAttribute(TYPE_ATTRIBUTE, ROOT_BUTTON_TAG);
        await expect(root.locator(BUTTON_FACE_CAPTION_TAG), shape.name).toHaveText(DECOUPLE_CAPTION);
        await expect(root.locator(BUTTON_FACE_VALUE_TAG), shape.name).toHaveCount(1);
        await expect(root.locator(BUTTON_FACE_VALUE_TAG), shape.name).toHaveText([shape.word]);
        await expect(root, shape.name).toHaveAttribute(
          ACCESSIBLE_NAME_ATTRIBUTE,
          `${DECOUPLE_CAPTION} ${shape.word}`,
        );

        const face = await readDecoupleFace(slot);
        expect(face.rootTag, shape.name).toBe(ROOT_BUTTON_TAG);
        expect(face.rootType, shape.name).toBe(ROOT_BUTTON_TAG);
        expect(face.state, shape.name).toBe(shape.faceState);
        expect(face.captionText, shape.name).toBe(DECOUPLE_CAPTION);
        expect(face.values, shape.name).toEqual([shape.word]);
        expect(face.accessibleName, shape.name).toBe(`${DECOUPLE_CAPTION} ${shape.word}`);
        expect(face.accent, shape.name).toBe(shape.accent);
        expect(face.valueColor, shape.name).toBe(shape.valueColour);
        reports.push(face);
      }

      const [coupled, decoupled] = reports;
      if (coupled === undefined || decoupled === undefined) {
        throw new Error('The coupled and decoupled face reports are incomplete.');
      }
      expect(coupled.state, 'the two states differ on the state key').not.toBe(decoupled.state);
      expect(coupled.values, 'the two states differ on the word').not.toEqual(decoupled.values);
      expect(coupled.accent, 'the two states differ on the accent colour').not.toBe(
        decoupled.accent,
      );
      expect(coupled.valueColor, 'the two states differ on the value colour').not.toBe(
        decoupled.valueColor,
      );
      expect(coupled.accessibleName, 'the two states differ on the accessible name').not.toBe(
        decoupled.accessibleName,
      );
    });

    test('AC 1: the word, the face and the caption fit inside the tile with readable contrast in every state', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      let revision = 1;

      for (const checkpoint of FIT_CHECKPOINTS) {
        await harness.send(checkpoint.snapshot(revision));
        revision += 1;
        await expect(root, checkpoint.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, checkpoint.state);

        const fit = await readFaceFit(slot);
        expect(fit.state, checkpoint.name).toBe(checkpoint.state);
        expect(fit.captionText, checkpoint.name).toBe(DECOUPLE_CAPTION);
        expect(fit.values, checkpoint.name).toEqual([checkpoint.word]);
        expect(fit.accent, `${checkpoint.name}: the ring uses the state colour`).toBe(
          checkpoint.accent,
        );
        expect(fit.valueColor, `${checkpoint.name}: the word uses the state colour`).toBe(
          checkpoint.valueColour,
        );
        expect(fit.wordRectCount, `${checkpoint.name}: the word renders on one line`).toBe(1);
        expect(
          isInside(fit.face, fit.slot, BOX_TOLERANCE_PX),
          `${checkpoint.name}: the face lies inside the slot`,
        ).toBe(true);
        expect(
          isInside(fit.value, fit.slot, BOX_TOLERANCE_PX),
          `${checkpoint.name}: the value lies inside the slot`,
        ).toBe(true);
        expect(
          isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
          `${checkpoint.name}: the caption lies inside the face`,
        ).toBe(true);
        expect(
          fit.contentScrollWidth,
          `${checkpoint.name}: the content has no horizontal overflow`,
        ).toBeLessThanOrEqual(fit.contentClientWidth);
        expect(
          fit.contentScrollHeight,
          `${checkpoint.name}: the content has no vertical overflow`,
        ).toBeLessThanOrEqual(fit.contentClientHeight);

        const wordRatio = contrastOnTile(fit.valueColor ?? '', fit.surface);
        expect(
          wordRatio,
          `${checkpoint.name}: the word "${checkpoint.word}" contrast ${wordRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        const captionRatio = contrastOnTile(fit.captionColor ?? '', fit.surface);
        expect(
          captionRatio,
          `${checkpoint.name}: the caption contrast ${captionRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        if (checkpoint.ringMinContrast !== null) {
          const ringRatio = contrastOnTile(rgbStringOf(fit.accent), fit.surface);
          expect(
            ringRatio,
            `${checkpoint.name}: the ring contrast ${ringRatio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(checkpoint.ringMinContrast);
        }
      }
    });

    test('AC 2: an accepted tap sends one decouple-toggle POST and the word stays until telemetry moves it', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(stateSnapshot(1, true));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, COUPLED_STATE);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await responsePromise;
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: DECOUPLE_COMMAND_BODY },
      ]);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, COUPLED_STATE);
      await expect(root).toHaveAttribute(
        ACCESSIBLE_NAME_ATTRIBUTE,
        `${DECOUPLE_CAPTION} ${COUPLED_WORD}`,
      );
      const accepted = await readDecoupleFace(slot);
      expect(accepted.state, 'the face stays coupled').toBe(COUPLED_STATE);
      expect(accepted.values, 'the word stays COUPLED').toEqual([COUPLED_WORD]);
      expect(accepted.accessibleName, 'the name stays DECOUPLE COUPLED').toBe(
        `${DECOUPLE_CAPTION} ${COUPLED_WORD}`,
      );
      expect(accepted.accent, 'the ring stays coupled').toBe(COUPLED_COLOUR);
      expect(accepted.valueColor, 'the word colour stays coupled').toBe(rgbStringOf(COUPLED_COLOUR));

      await harness.send(stateSnapshot(2, false));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, DECOUPLED_STATE);
      await expect(root).toHaveAttribute(
        ACCESSIBLE_NAME_ATTRIBUTE,
        `${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`,
      );
      const moved = await readDecoupleFace(slot);
      expect(moved.state).toBe(DECOUPLED_STATE);
      expect(moved.values).toEqual([DECOUPLED_WORD]);
      expect(moved.accessibleName).toBe(`${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`);
      expect(moved.accent).toBe(DECOUPLED_COLOUR);
      expect(moved.valueColor).toBe(rgbStringOf(DECOUPLED_COLOUR));
    });

    test('AC 2: a refused tap shows the warning briefly and leaves the state unchanged', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(stateSnapshot(1, true));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, COUPLED_STATE);
      const before = await readDecoupleFace(slot);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await responsePromise;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);

      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: DECOUPLE_COMMAND_BODY },
      ]);
      const warning = slot.locator(ACTION_WARNING_TAG);
      await expect(warning).toBeVisible();
      await expect(warning).toHaveAttribute(ROLE_ATTRIBUTE, STATUS_ROLE);
      expect(
        await sitsInSlotOutsideButton(warning),
        'the warning sits in the slot outside the button',
      ).toBe(true);
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(warning, 'the warning is still visible ~1.5 s after the response').toBeVisible();
      await expect
        .poll(() => warning.count(), {
          timeout: WARNING_GONE_TIMEOUT_MS,
          intervals: [POLL_INTERVAL_MS],
          message: 'The refused warning clears within 1 s after the visible checkpoint',
        })
        .toBe(0);

      const after = await readDecoupleFace(slot);
      expect(after.state, 'the state stays coupled').toBe(before.state);
      expect(after.values, 'the word stays COUPLED').toEqual(before.values);
      expect(after.accent).toBe(before.accent);
      expect(after.valueColor).toBe(before.valueColor);
      expect(after.accessibleName).toBe(before.accessibleName);
    });

    test('AC 3: a missing coupled setting shows the dimmed placeholder and stays a focusable native button', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      let revision = 1;

      for (const [name, options] of UNAVAILABLE_CASES) {
        await harness.send(stateSnapshot(revision, true));
        revision += 1;
        await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, COUPLED_STATE);

        await harness.send(onlineSnapshot(revision, options));
        revision += 1;
        await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
        await expect(root, name).toHaveAttribute(TYPE_ATTRIBUTE, ROOT_BUTTON_TAG);
        await expect(root, name).toHaveAttribute(
          ACCESSIBLE_NAME_ATTRIBUTE,
          `${DECOUPLE_CAPTION} ${NO_DATA_WORD}`,
        );
        await expect(
          root.locator(`${BUTTON_FACE_CONTENT_TAG} > ${BUTTON_FACE_VALUE_TAG}`),
          name,
        ).toHaveCount(1);
        await expect(root.locator(BUTTON_FACE_VALUE_TAG), name).toHaveText([NO_DATA_TEXT]);

        const face = await readDecoupleFace(slot);
        expect(face.rootTag, name).toBe(ROOT_BUTTON_TAG);
        expect(face.rootType, name).toBe(ROOT_BUTTON_TAG);
        expect(face.captionText, name).toBe(DECOUPLE_CAPTION);
        expect(face.values, name).toEqual([NO_DATA_TEXT]);
        expect(face.accessibleName, name).toBe(`${DECOUPLE_CAPTION} ${NO_DATA_WORD}`);
        expect(face.accent, name).toBe(UNAVAILABLE_ACCENT);
        expect(face.valueColor, name).toBe(MUTED_VALUE_COLOUR);
        const valueRatio = contrastOnTile(face.valueColor ?? '', face.surface);
        expect(
          valueRatio,
          `${name}: the placeholder "—" contrast ${valueRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }

      await page.keyboard.press('Tab');
      await expect(root, 'Tab focuses the placeholder button').toBeFocused();

      const freshPage = await page.context().newPage();
      try {
        const freshHarness = await openDeckViewHarness(freshPage);
        await freshHarness.send(onlineSnapshot(1, { ifcsCoupled: null }));
        const freshSlot = slotAt(freshPage, FIRST_SLOT_INDEX);
        const freshRoot = freshSlot.locator(ROOT_SELECTOR);
        await expect(freshSlot, 'cold start: the slot holds its button').toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          BUTTON_SLOT_STATE,
        );
        await expect(
          freshRoot,
          'cold start: the first snapshot renders the placeholder',
        ).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
        await expect(freshRoot).toHaveAttribute(
          ACCESSIBLE_NAME_ATTRIBUTE,
          `${DECOUPLE_CAPTION} ${NO_DATA_WORD}`,
        );
        await expect(freshRoot.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
        await expect(freshRoot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText([NO_DATA_TEXT]);
        const coldFace = await readDecoupleFace(freshSlot);
        expect(coldFace.values, 'cold start: the placeholder is the em dash').toEqual([
          NO_DATA_TEXT,
        ]);
      } finally {
        await freshPage.close();
      }
    });

    test('AC 3: the placeholder button sends decouple-toggle on a tap and shows a refused answer as a warning', async ({
      page,
    }) => {
      let refuseNext = false;
      const endpoint = await mockActionEndpoint(page, () => ({
        body: refuseNext ? REFUSED_OUTCOME_BODY : ACCEPTED_OUTCOME_BODY,
      }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshot(1, { ifcsCoupled: null }));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);

      const acceptedResponse = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await acceptedResponse;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);
      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: DECOUPLE_COMMAND_BODY },
      ]);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);

      refuseNext = true;
      const refusedResponse = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await refusedResponse;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);
      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: DECOUPLE_COMMAND_BODY },
        { method: 'POST', contentType: 'application/json', body: DECOUPLE_COMMAND_BODY },
      ]);

      const warning = slot.locator(ACTION_WARNING_TAG);
      await expect(warning).toBeVisible();
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(warning, 'the warning is still visible ~1.5 s after the response').toBeVisible();
      await expect
        .poll(() => warning.count(), {
          timeout: WARNING_GONE_TIMEOUT_MS,
          intervals: [POLL_INTERVAL_MS],
          message: 'The refused warning on the placeholder clears within 1 s',
        })
        .toBe(0);

      const face = await readDecoupleFace(slot);
      expect(face.state, 'the placeholder stays unavailable').toBe(UNAVAILABLE_STATE);
      expect(face.values).toEqual([NO_DATA_TEXT]);
      expect(face.accessibleName).toBe(`${DECOUPLE_CAPTION} ${NO_DATA_WORD}`);
    });

    test('AC 4: the caption DECOUPLE is present in every state and on the offline banner', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      let revision = 1;

      for (const shape of STATE_SHAPES) {
        await harness.send(stateSnapshot(revision, shape.ifcsCoupled));
        revision += 1;
        await expect(root, shape.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.faceState);
        await expect(slot.locator(BUTTON_FACE_CAPTION_TAG), shape.name).toHaveText(
          DECOUPLE_CAPTION,
        );
      }

      await harness.send(onlineSnapshot(revision, { ifcsCoupled: null }));
      revision += 1;
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
      await expect(slot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(DECOUPLE_CAPTION);

      const previousRoot = await root.elementHandle();
      await harness.send(
        offlineStateSnapshot({
          revision,
          slots: slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE),
        }),
      );
      revision += 1;
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(DECOUPLE_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
      await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
      await expect(slot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);
      expect(previousRoot, 'the offline slot had a button root').not.toBeNull();
      expect(
        await previousRoot.evaluate((node) => !node.isConnected),
        'the offline banner replaces the previous button',
      ).toBe(true);

      await harness.send(stateSnapshot(revision, false));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      const fresh = slot.locator(ROOT_SELECTOR);
      await expect(fresh).toHaveAttribute(DATA_STATE_ATTRIBUTE, DECOUPLED_STATE);
      await expect(fresh).toHaveAttribute(TYPE_ATTRIBUTE, ROOT_BUTTON_TAG);
      const face = await readDecoupleFace(slot);
      expect(face.rootTag).toBe(ROOT_BUTTON_TAG);
      expect(face.captionText).toBe(DECOUPLE_CAPTION);
      expect(face.values).toEqual([DECOUPLED_WORD]);
      expect(face.accessibleName).toBe(`${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`);
    });

    test('Accessibility: each state names its button, the focus ring sits inside the tile and the face reads caption plus word', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await harness.send(stateSnapshot(1, true));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, COUPLED_STATE);

      await page.keyboard.press('Tab');
      await expect(root).toBeFocused();
      const slotBox = await boxOf(slot);
      let revision = 2;

      for (const entry of NAMED_STATES) {
        await harness.send(entry.snapshot(revision));
        revision += 1;
        await expect(root, entry.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, entry.state);

        const namedButton = page.getByRole('button', { name: entry.name });
        await expect(namedButton, entry.name).toHaveCount(1);
        await expect(namedButton, entry.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, entry.state);
        await expect(namedButton, entry.name).toBeFocused();

        const outline = await readOutline(root);
        expect(outline.style, `${entry.name}: outline style`).toBe(OUTLINE_STYLE);
        expect(outline.width, `${entry.name}: outline width`).toBe(OUTLINE_WIDTH);
        expect(outline.offset, `${entry.name}: outline offset`).toBe(OUTLINE_OFFSET);
        const rootBox = await boxOf(root);
        expect(
          isInside(insetBox(rootBox, OUTLINE_BAND_INSET_PX), slotBox, BOX_TOLERANCE_PX),
          `${entry.name}: the outline band lies inside the slot`,
        ).toBe(true);

        const face = await readDecoupleFace(slot);
        expect(face.ariaPressed, `${entry.name}: no aria-pressed`).toBeNull();
        expect(face.liveRegions, `${entry.name}: no aria-live on the button or its ancestors`).toEqual(
          [],
        );
        expect(face.textContent, `${entry.name}: the face text reads caption plus word`).toBe(
          entry.faceText,
        );
      }
    });

    test('Assignment: the shared deck seeds the DECOUPLE, QDRIVE and GEAR tiles and shows a decouple state within 1 s', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      const snapshot = await firstSnapshot;

      await expect
        .poll(() => isDecoupleTileShowingState(page), {
          timeout: VALUE_BUDGET_MS,
          intervals: [POLL_INTERVAL_MS],
          message:
            'The real DECOUPLE tile shows slot state button, the caption DECOUPLE and a coupled, decoupled or unavailable face within 1000 ms of the first snapshot',
        })
        .toBe(true);

      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots).toHaveLength(SLOT_COUNT);
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);

      const decoupleSlot = slotAt(page, DECOUPLE_SLOT_INDEX);
      await expect(decoupleSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(decoupleSlot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(DECOUPLE_CAPTION);
      const shape = await readDecoupleState(page);
      expect(CYCLE_SHAPES, `the real DECOUPLE tile shows a demo cycle shape: "${shape}"`).toContain(
        shape,
      );

      const qdriveSlot = slotAt(page, QDRIVE_SLOT_INDEX);
      await expect(qdriveSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(qdriveSlot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);
      await expect(qdriveSlot.locator(BUTTON_FACE_TAG)).toHaveCount(1);
      await expect(qdriveSlot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);

      const gearSlot = slotAt(page, GEAR_SLOT_INDEX);
      await expect(gearSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      const gearRoot = gearSlot.locator(ROOT_SELECTOR);
      await expect(gearRoot).toHaveCount(1);
      await expect(gearRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);

      await expectEmptyPlaceholders(page);
    });

    test('AC 1-3: the real DECOUPLE tile walks through every shape of the demo cycle', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      await firstSnapshot;

      for (const shape of CYCLE_SHAPES) {
        await expect
          .poll(() => readDecoupleState(page), {
            timeout: CYCLE_TIMEOUT_MS,
            intervals: [POLL_INTERVAL_MS],
            message: `The real DECOUPLE tile shows "${shape}" within one demo cycle`,
          })
          .toBe(shape);
      }
    });

    test('AC 2: tapping the real DECOUPLE tile sends the decouple-toggle POST, shows no warning and the word follows the demo cycle', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      await firstSnapshot;
      const slot = slotAt(page, DECOUPLE_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(root).toBeVisible();

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      const response = await responsePromise;
      const request = response.request();

      expect(request.method()).toBe('POST');
      expect(request.headers()['content-type']).toBe('application/json');
      expect(request.postData()).toBe(DECOUPLE_COMMAND_BODY);
      expect(response.status()).toBe(OK_STATUS);
      expect(await response.text()).toBe(ACCEPTED_OUTCOME_BODY);

      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual(['POST /action']);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      const shapeAfterTap = await readDecoupleState(page);
      expect(
        CYCLE_SHAPES,
        `the word still follows the demo cycle after the tap: "${shapeAfterTap}"`,
      ).toContain(shapeAfterTap);

      await expect
        .poll(
          async () => {
            const shape = await readDecoupleState(page);
            return shape !== shapeAfterTap && CYCLE_SHAPES.includes(shape);
          },
          {
            timeout: CYCLE_TIMEOUT_MS,
            intervals: [POLL_INTERVAL_MS],
            message: 'The real DECOUPLE tile moves on to a further demo cycle shape after the tap',
          },
        )
        .toBe(true);
    });

    test('Keyboard order: Tab walks the assigned slots in layout order and then the Settings button', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      await firstSnapshot;
      await expect(
        slotAt(page, QDRIVE_SLOT_INDEX).locator(BUTTON_FACE_TAG),
        'the display-only QDRIVE tile is mounted and skipped by Tab',
      ).toHaveCount(1);

      const tabStops = expectedTabStops();
      expect(
        tabStops.map((stop) => stop.caption),
        'the shared layout assigns GEAR, DECOUPLE and the nine operator mode tiles',
      ).toEqual(SHARED_TAB_CAPTIONS);
      for (const tabStop of tabStops) {
        const root = slotAt(page, tabStop.slotIndex).locator(ROOT_SELECTOR);
        await expect(root, `slot ${tabStop.slotIndex} holds a button`).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(root, `Tab focuses slot ${tabStop.slotIndex} (${tabStop.caption})`).toBeFocused();
        await expect(root.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(tabStop.caption);
      }
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: SETTINGS_BUTTON_NAME })).toBeFocused();
    });

    test('Story 3 AC 1: the real DECOUPLE tile shows DECOUPLE OFFLINE without a button and ignores taps', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection).toBe('offline');
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);

      const slot = slotAt(page, DECOUPLE_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(DECOUPLE_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
      await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
      await expect(slot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);

      const report = await readOfflineBanner(slot);
      expect(report.surface.tileOpacity).toBeCloseTo(SLOT_OFFLINE_OPACITY, 5);
      const wordRatio = contrastOnTile(report.wordColor, report.surface);
      expect(
        wordRatio,
        `DECOUPLE OFFLINE word contrast ${wordRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(OFFLINE_WORD_MIN_CONTRAST);
      const captionRatio = contrastOnTile(report.captionColor, report.surface);
      expect(
        captionRatio,
        `DECOUPLE caption contrast ${captionRatio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(OFFLINE_CAPTION_MIN_CONTRAST);

      await slot.tap();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await activeElementInSlot(page, DECOUPLE_SLOT_INDEX)).toBe(false);
      expect(await anyActiveElementInSlot(page)).toBe(false);

      const qdriveSlot = slotAt(page, QDRIVE_SLOT_INDEX);
      await expect(qdriveSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(qdriveSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${QDRIVE_CAPTION} ${OFFLINE_BANNER_WORD}`,
      );
      await expect(qdriveSlot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);
      const gearSlot = slotAt(page, GEAR_SLOT_INDEX);
      await expect(gearSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(gearSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${GEAR_CAPTION} ${OFFLINE_BANNER_WORD}`,
      );
      await expect(gearSlot.locator(ROOT_BUTTON_TAG)).toHaveCount(0);

      await expectEmptyPlaceholders(page);
    });
  });
}

test('Given the button is assigned: edit mode assigns decouple-toggle to slot 0 and the tile shows COUPLED', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineStateSnapshot({ revision: 1, slots: emptySlots() }));
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);

  const assignedSlots = slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE);
  const expectedBody = JSON.stringify({ slots: assignedSlots });
  const layoutEndpoint = await mockLayoutEndpoint(page, () => ({ body: expectedBody }));
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await page
    .locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${DECOUPLE_TOGGLE_TYPE}"]`)
    .click();
  await expect(page.locator(`${DECK_PICKER_TAG} dialog`)).toBeHidden();
  expect(layoutEndpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: expectedBody },
  ]);
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);

  await harness.send(
    onlineStateSnapshot({ revision: 2, slots: assignedSlots, ifcsCoupled: true }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const root = slot.locator(ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, COUPLED_STATE);
  await expect(root.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(DECOUPLE_CAPTION);
  await expect(root.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(COUPLED_WORD);

  await leaveEditMode(page);
});

function layoutSlotIndex(buttonType: string): number {
  const index = SHARED_LAYOUT.indexOf(buttonType);
  if (index < 0) {
    throw new Error(`The shared deck layout has no ${buttonType} slot.`);
  }
  return index;
}

function stateSnapshot(revision: number, ifcsCoupled: boolean): OnlineStateSnapshot {
  return onlineSnapshot(revision, { ifcsCoupled });
}

function onlineSnapshot(revision: number, options: SnapshotOptions): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision,
    slots: slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE),
    ...options,
  });
}

function expectedTabStops(): readonly TabStop[] {
  return SHARED_LAYOUT.flatMap((buttonType, slotIndex) => {
    if (buttonType === null) {
      return [];
    }
    const caption = INTERACTIVE_CAPTION_BY_TYPE.get(buttonType);
    return caption === undefined ? [] : [{ slotIndex, caption }];
  });
}

function readOutline(root: Locator): Promise<OutlineReport> {
  return root.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset };
  });
}

function readDecoupleFace(slot: Locator): Promise<DecoupleFaceReport> {
  return slot.evaluate((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The decouple slot has no native button root.');
    }
    const content = root.querySelector(selectors.contentTag);
    if (!(content instanceof HTMLElement)) {
      throw new Error(`The decouple face has no <${selectors.contentTag}> element.`);
    }
    const caption = root.querySelector(selectors.captionTag);
    const values = Array.from(content.querySelectorAll(selectors.valueTag));
    const firstValue = values[0] ?? null;
    const liveRegions: string[] = [];
    let current: Element | null = root;
    while (current !== null) {
      const live = current.getAttribute(selectors.liveAttribute);
      if (live !== null) {
        liveRegions.push(`${current.localName}=${live}`);
      }
      current = current.parentElement;
    }
    const slotStyle = getComputedStyle(slotElement);
    return {
      rootTag: root.localName,
      rootType: root.getAttribute(selectors.typeAttribute),
      state: root.getAttribute(selectors.stateAttribute),
      accessibleName: root.getAttribute(selectors.accessibleNameAttribute),
      ariaPressed: root.getAttribute(selectors.pressedAttribute),
      liveRegions,
      accent: getComputedStyle(root).getPropertyValue(selectors.accentProperty).trim(),
      captionText: caption?.textContent ?? null,
      values: values.map((value) => value.textContent ?? ''),
      valueColor: firstValue instanceof HTMLElement ? getComputedStyle(firstValue).color : null,
      textContent: root.textContent ?? '',
      surface: {
        tileBackground: slotStyle.backgroundColor,
        tileOpacity: Number(slotStyle.opacity),
        pageBackground: getComputedStyle(document.body).backgroundColor,
      },
    };
  }, FACE_SELECTORS);
}

function readFaceFit(slot: Locator): Promise<FaceFitReport> {
  return slot.evaluate((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The decouple slot has no native button root.');
    }
    const content = root.querySelector(selectors.contentTag);
    if (!(content instanceof HTMLElement)) {
      throw new Error(`The decouple face has no <${selectors.contentTag}> element.`);
    }
    const caption = root.querySelector(selectors.captionTag);
    const value = content.querySelector(selectors.valueTag);
    if (!(caption instanceof HTMLElement) || !(value instanceof HTMLElement)) {
      throw new Error('The decouple face needs a caption and a value element.');
    }
    const boxOfElement = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    const wordRange = document.createRange();
    wordRange.selectNodeContents(value);
    const slotStyle = getComputedStyle(slotElement);
    return {
      state: root.getAttribute(selectors.stateAttribute),
      accent: getComputedStyle(root).getPropertyValue(selectors.accentProperty).trim(),
      captionText: caption.textContent,
      captionColor: getComputedStyle(caption).color,
      values: Array.from(content.querySelectorAll(selectors.valueTag)).map(
        (node) => node.textContent ?? '',
      ),
      valueColor: getComputedStyle(value).color,
      wordRectCount: wordRange.getClientRects().length,
      face: boxOfElement(root),
      caption: boxOfElement(caption),
      value: boxOfElement(value),
      slot: boxOfElement(slotElement),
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
  }, FACE_SELECTORS);
}

function readOfflineBanner(slot: Locator): Promise<OfflineBannerReport> {
  return slot.evaluate(
    (slotElement, tags) => {
      const banner = slotElement.querySelector(tags.banner);
      if (!(banner instanceof HTMLElement)) {
        throw new Error(`The slot has no <${tags.banner}> element.`);
      }
      const caption = banner.querySelector(tags.caption);
      const word = banner.querySelector(tags.value);
      if (!(caption instanceof HTMLElement) || !(word instanceof HTMLElement)) {
        throw new Error('The offline banner needs a caption and a value element.');
      }
      const slotStyle = getComputedStyle(slotElement);
      return {
        wordColor: getComputedStyle(word).color,
        captionColor: getComputedStyle(caption).color,
        surface: {
          tileBackground: slotStyle.backgroundColor,
          tileOpacity: Number(slotStyle.opacity),
          pageBackground: getComputedStyle(document.body).backgroundColor,
        },
      };
    },
    { banner: OFFLINE_BANNER_TAG, caption: BUTTON_FACE_CAPTION_TAG, value: BUTTON_FACE_VALUE_TAG },
  );
}

function readDecoupleState(page: Page): Promise<string> {
  return page.evaluate(
    ({ slotIndex, slotTag, rootSelector, captionTag, stateAttribute, caption, missingShape }) => {
      const slot = document.querySelectorAll(slotTag)[slotIndex];
      const root = slot?.querySelector(rootSelector);
      if (!(root instanceof HTMLElement)) {
        return missingShape;
      }
      const rootCaption = root.querySelector(captionTag)?.textContent ?? '';
      if (rootCaption !== caption) {
        return missingShape;
      }
      return root.getAttribute(stateAttribute) ?? missingShape;
    },
    {
      slotIndex: DECOUPLE_SLOT_INDEX,
      slotTag: DECK_SLOT_TAG,
      rootSelector: ROOT_SELECTOR,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
      caption: DECOUPLE_CAPTION,
      missingShape: MISSING_SHAPE,
    },
  );
}

function isDecoupleTileShowingState(page: Page): Promise<boolean> {
  return page.evaluate(
    ({
      slotIndex,
      slotTag,
      rootSelector,
      captionTag,
      stateAttribute,
      caption,
      buttonSlotState,
      cycleShapes,
    }) => {
      const slot = document.querySelectorAll(slotTag)[slotIndex];
      if (slot === undefined || slot.getAttribute(stateAttribute) !== buttonSlotState) {
        return false;
      }
      const root = slot.querySelector(rootSelector);
      if (!(root instanceof HTMLElement)) {
        return false;
      }
      const rootCaption = root.querySelector(captionTag)?.textContent ?? '';
      const state = root.getAttribute(stateAttribute) ?? '';
      return rootCaption === caption && cycleShapes.includes(state);
    },
    {
      slotIndex: DECOUPLE_SLOT_INDEX,
      slotTag: DECK_SLOT_TAG,
      rootSelector: ROOT_SELECTOR,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
      caption: DECOUPLE_CAPTION,
      buttonSlotState: BUTTON_SLOT_STATE,
      cycleShapes: [...CYCLE_SHAPES],
    },
  );
}

function sitsInSlotOutsideButton(warning: Locator): Promise<boolean> {
  return warning.evaluate(
    (element, selectors) =>
      element.closest(selectors.buttonTag) === null &&
      element.parentElement?.localName === selectors.slotTag,
    { buttonTag: ROOT_BUTTON_TAG, slotTag: DECK_SLOT_TAG },
  );
}

async function expectEmptyPlaceholders(page: Page): Promise<void> {
  for (const slotIndex of PLACEHOLDER_SLOT_INDEXES) {
    const slot = slotAt(page, slotIndex);
    await expect(slot, `slot ${slotIndex}`).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    expect(
      await slot.evaluate((element) => element.childElementCount),
      `slot ${slotIndex} stays an empty placeholder`,
    ).toBe(0);
  }
}
