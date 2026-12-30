import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { compositeOver, contrastRatio, parseRgbColor, withOpacity } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  LAYOUT_DECK_URL,
  OFFLINE_LAYOUT_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  expectSnapshotShape,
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
  BUTTON_TYPE_ATTRIBUTE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_ON_VALUE,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  PICKER_OPTIONS_TAG,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  activeElementInSlot,
  anyActiveElementInSlot,
  enterEditMode,
  expectTabNeverFocusesSlots,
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

type QuantumTravelPhaseKey = 'off' | 'idle' | 'aligning' | 'cooldown';

interface QdriveShape {
  readonly state: string;
  readonly values: readonly string[];
}

interface FaceCheckpoint {
  readonly name: string;
  readonly snapshot: (revision: number) => OnlineStateSnapshot;
  readonly state: string;
  readonly values: readonly string[];
  readonly valueContrast: number;
  readonly captionContrast: number;
}

interface FaceTextMetrics {
  readonly text: string;
  readonly color: string;
  readonly lineCount: number;
  readonly insideFace: boolean;
  readonly scrollWidth: number;
  readonly clientWidth: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
}

interface FaceLayoutReport {
  readonly background: string;
  readonly slotOpacity: number;
  readonly pageBackground: string;
  readonly caption: FaceTextMetrics;
  readonly values: readonly FaceTextMetrics[];
  readonly faceInsideSlot: boolean;
}

interface OfflineBannerReport {
  readonly wordColor: string;
  readonly captionColor: string;
  readonly slotOpacity: number;
  readonly slotBackground: string;
  readonly pageBackground: string;
}

interface FaceSelectors {
  readonly face: string;
  readonly caption: string;
  readonly value: string;
}

interface BannerSelectors {
  readonly banner: string;
  readonly caption: string;
  readonly value: string;
}

const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const OFFLINE_BANNER_TEXT = `${QDRIVE_CAPTION} ${OFFLINE_BANNER_WORD}`;
const NO_DATA_TEXT = '—';
const TAB_PRESSES = 15;
const VALUE_BUDGET_MS = 1000;
const CYCLE_TIMEOUT_MS = 8000;
const POLL_INTERVAL_MS = 50;
const MIN_TEXT_CONTRAST = 4.5;
const MIN_MUTED_CONTRAST = 3;
const OFFLINE_WORD_MIN_CONTRAST = 3;
const OFFLINE_CAPTION_MIN_CONTRAST = 4.5;
const SLOT_OFFLINE_OPACITY = 0.55;

const PHASE_WORDS: readonly (readonly [QuantumTravelPhaseKey, string])[] = [
  ['off', 'OFF'],
  ['idle', 'IDLE'],
  ['aligning', 'ALIGNING'],
  ['cooldown', 'COOLDOWN'],
];

const UNAVAILABLE_CASES: readonly (readonly [string, OnlineStateSnapshotOptions])[] = [
  ['no quantum drive', { quantumTravel: null }],
  ['no vehicle', { withVehicle: false }],
  ['no phase', { quantumTravel: { phase: null, etaSeconds: null, remainingDistanceM: null } }],
  [
    'traveling without eta',
    { quantumTravel: { phase: 'traveling', etaSeconds: null, remainingDistanceM: 8_390_000_000 } },
  ],
];

const CYCLE_SHAPES: readonly QdriveShape[] = [
  { state: 'off', values: ['OFF'] },
  { state: 'idle', values: ['IDLE'] },
  { state: 'aligning', values: ['ALIGNING'] },
  { state: 'traveling', values: ['0:42', '23.50 Mm'] },
  { state: 'traveling', values: ['0:38', '21.00 Mm'] },
  { state: 'cooldown', values: ['COOLDOWN'] },
  { state: 'traveling', values: ['0:27', '15.10 Mm'] },
  { state: 'unavailable', values: [NO_DATA_TEXT] },
];
const CYCLE_SHAPE_TEXTS: readonly string[] = CYCLE_SHAPES.map(shapeText);

const FACE_CHECKPOINTS: readonly FaceCheckpoint[] = [
  {
    name: 'traveling 8.39 Gm',
    snapshot: (revision) => travelingSnapshot(revision, 42, 8_390_000_000),
    state: 'traveling',
    values: ['0:42', '8.39 Gm'],
    valueContrast: MIN_TEXT_CONTRAST,
    captionContrast: MIN_TEXT_CONTRAST,
  },
  {
    name: 'traveling 1:02:05',
    snapshot: (revision) => travelingSnapshot(revision, 3725, 23_500_000),
    state: 'traveling',
    values: ['1:02:05', '23.50 Mm'],
    valueContrast: MIN_TEXT_CONTRAST,
    captionContrast: MIN_TEXT_CONTRAST,
  },
  ...PHASE_WORDS.map(
    ([phase, word]): FaceCheckpoint => ({
      name: `state ${word}`,
      snapshot: (revision) => stateSnapshot(revision, phase),
      state: phase,
      values: [word],
      valueContrast: MIN_TEXT_CONTRAST,
      captionContrast: MIN_TEXT_CONTRAST,
    }),
  ),
  {
    name: 'unavailable',
    snapshot: (revision) => onlineSnapshot(revision, { quantumTravel: null }),
    state: 'unavailable',
    values: [NO_DATA_TEXT],
    valueContrast: MIN_MUTED_CONTRAST,
    captionContrast: MIN_MUTED_CONTRAST,
  },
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

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: traveling shows the ETA as minutes:seconds and the remaining distance in the game units Gm and Mm', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator('button')).toHaveCount(0);
      const face = slot.locator(BUTTON_FACE_TAG);
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
      await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
      await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(2);
      await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:42', '8.39 Gm']);

      await harness.send(travelingSnapshot(2, 3725, 23_500_000));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
      await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['1:02:05', '23.50 Mm']);
    });

    test('AC 2: the quantum drive states OFF, IDLE, ALIGNING and COOLDOWN show their state word', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const face = slotAt(page, FIRST_SLOT_INDEX).locator(BUTTON_FACE_TAG);
      let revision = 1;
      for (const [phase, word] of PHASE_WORDS) {
        await harness.send(stateSnapshot(revision, phase));
        await expect(face, phase).toHaveAttribute(DATA_STATE_ATTRIBUTE, phase);
        await expect(face.locator(BUTTON_FACE_VALUE_TAG), phase).toHaveCount(1);
        await expect(face.locator(BUTTON_FACE_VALUE_TAG), phase).toHaveText([word]);
        revision += 1;
      }
    });

    test('AC 3: a missing vehicle, quantum drive or traveling value shows the em dash placeholder', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const face = slotAt(page, FIRST_SLOT_INDEX).locator(BUTTON_FACE_TAG);
      let revision = 1;
      for (const [name, options] of UNAVAILABLE_CASES) {
        await harness.send(stateSnapshot(revision, 'off'));
        await expect(face, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'off');
        await expect(face.locator(BUTTON_FACE_VALUE_TAG), name).toHaveText(['OFF']);
        revision += 1;

        await harness.send(onlineSnapshot(revision, options));
        await expect(face, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
        await expect(face.locator(BUTTON_FACE_VALUE_TAG), name).toHaveCount(1);
        await expect(face.locator(BUTTON_FACE_VALUE_TAG), name).toHaveText([NO_DATA_TEXT]);
        revision += 1;
      }
    });

    test('AC 4: tapping the QDRIVE tile sends no action and the tile is not focusable', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const face = slot.locator(BUTTON_FACE_TAG);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');

      await face.tap();
      await face.click();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(0);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await slot.locator('button').count()).toBe(0);
      expect(await activeElementInSlot(page, FIRST_SLOT_INDEX)).toBe(false);

      await expectTabNeverFocusesSlots(page, TAB_PRESSES);
    });

    test('AC 5: the caption QDRIVE is present while traveling, in a state, unavailable and offline', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const face = slot.locator(BUTTON_FACE_TAG);

      await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
      await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);

      await harness.send(stateSnapshot(2, 'aligning'));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'aligning');
      await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);

      await harness.send(onlineSnapshot(3, { quantumTravel: null }));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
      await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);

      await harness.send(offlineStateSnapshot({ revision: 4, slots: qdriveSlots() }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
    });

    test('Readable text: the face reads as QDRIVE plus its values with white-space separators and no live region', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const face = slotAt(page, FIRST_SLOT_INDEX).locator(BUTTON_FACE_TAG);

      await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
      expect(await readFaceText(face)).toBe('QDRIVE 0:42 8.39 Gm');
      expect(await liveRegionCarriers(face)).toEqual([]);

      await harness.send(stateSnapshot(2, 'off'));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'off');
      expect(await readFaceText(face)).toBe('QDRIVE OFF');
      expect(await liveRegionCarriers(face)).toEqual([]);

      await harness.send(onlineSnapshot(3, { quantumTravel: null }));
      await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
      expect(await readFaceText(face)).toBe('QDRIVE —');
      expect(await liveRegionCarriers(face)).toEqual([]);
    });

    test('AC 1-3: the QDRIVE face meets the contrast thresholds and fits inside the tile', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const face = slot.locator(BUTTON_FACE_TAG);
      let revision = 1;

      for (const checkpoint of FACE_CHECKPOINTS) {
        await harness.send(checkpoint.snapshot(revision));
        revision += 1;
        await expect(face, checkpoint.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, checkpoint.state);
        await expect(face.locator(BUTTON_FACE_VALUE_TAG), checkpoint.name).toHaveText([
          ...checkpoint.values,
        ]);
        const report = await readFaceLayout(slot, {
          face: BUTTON_FACE_TAG,
          caption: BUTTON_FACE_CAPTION_TAG,
          value: BUTTON_FACE_VALUE_TAG,
        });
        expect(report.caption.text, checkpoint.name).toBe(QDRIVE_CAPTION);
        expect(report.faceInsideSlot, `${checkpoint.name}: face box inside slot box`).toBe(true);

        const captionRatio = faceContrast(report.caption.color, report);
        expect(
          captionRatio,
          `${checkpoint.name}: caption contrast ${captionRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(checkpoint.captionContrast);
        expectTextFit(report.caption, `${checkpoint.name}: caption`);

        expect(report.values.length, checkpoint.name).toBe(checkpoint.values.length);
        for (const value of report.values) {
          const ratio = faceContrast(value.color, report);
          expect(
            ratio,
            `${checkpoint.name}: "${value.text}" contrast ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(checkpoint.valueContrast);
          expectTextFit(value, `${checkpoint.name}: "${value.text}"`);
        }
      }
    });

    test('Story 2 AC 2: the real QDRIVE tile shows its first value within 1 s of the first snapshot', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, LAYOUT_DECK_URL);
      const snapshot = await firstSnapshot;

      await expect
        .poll(async () => CYCLE_SHAPE_TEXTS.includes(await readQdriveShape(page)), {
          timeout: VALUE_BUDGET_MS,
          intervals: [POLL_INTERVAL_MS],
          message: 'The QDRIVE tile shows a cycle value within 1000 ms of the first snapshot',
        })
        .toBe(true);

      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
      expect(CYCLE_SHAPE_TEXTS).toContain(await readQdriveShape(page));
      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots[0]).toBe(QUANTUM_TRAVEL_TYPE);
      await expectEmptySlots(page, FIRST_SLOT_INDEX + 1, SLOT_COUNT);
    });

    test('AC 1-3: the real QDRIVE tile walks through every shape of the demo cycle', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, LAYOUT_DECK_URL);
      await firstSnapshot;

      await expect
        .poll(async () => CYCLE_SHAPE_TEXTS.includes(await readQdriveShape(page)), {
          timeout: CYCLE_TIMEOUT_MS,
          intervals: [POLL_INTERVAL_MS],
          message: 'The QDRIVE tile shows a demo cycle shape',
        })
        .toBe(true);
      const startShape = await readQdriveShape(page);
      const startIndex = CYCLE_SHAPE_TEXTS.indexOf(startShape);
      expect(startIndex, `start shape "${startShape}" is a demo cycle shape`).toBeGreaterThanOrEqual(
        0,
      );
      const followingShapes = CYCLE_SHAPE_TEXTS.slice(startIndex + 1).concat(
        CYCLE_SHAPE_TEXTS.slice(0, startIndex),
      );
      for (const expectedShape of followingShapes) {
        await expect
          .poll(() => readQdriveShape(page), {
            timeout: CYCLE_TIMEOUT_MS,
            intervals: [POLL_INTERVAL_MS],
            message: `The QDRIVE tile shows "${expectedShape}" within one demo cycle`,
          })
          .toBe(expectedShape);
      }
    });

    test('AC 4: tapping the real QDRIVE tile sends no action and leaves the focus order on the Settings button', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, LAYOUT_DECK_URL);
      await firstSnapshot;
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const face = slot.locator(BUTTON_FACE_TAG);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(face).toBeVisible();
      await expect(slot.locator('button')).toHaveCount(0);

      await face.tap();
      await face.click();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(actionEndpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await anyActiveElementInSlot(page)).toBe(false);

      await expectTabNeverFocusesSlots(page, TAB_PRESSES);
    });

    test('Story 3 AC 1: the real QDRIVE tile shows QDRIVE OFFLINE offline, readable at contrast and inert on a tap', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_LAYOUT_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots[0]).toBe(QUANTUM_TRAVEL_TYPE);
      expect(snapshot.state.slots.slice(1)).toEqual(
        new Array<string | null>(SLOT_COUNT - 1).fill(null),
      );

      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
      await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
      await expect(slot.locator(BUTTON_FACE_TAG)).toHaveCount(0);

      const report = await readOfflineBanner(slot, {
        banner: OFFLINE_BANNER_TAG,
        caption: BUTTON_FACE_CAPTION_TAG,
        value: BUTTON_FACE_VALUE_TAG,
      });
      expect(report.slotOpacity).toBeCloseTo(SLOT_OFFLINE_OPACITY, 5);
      const wordRatio = slotOverPageContrast(report.wordColor, report);
      expect(wordRatio, `OFFLINE word contrast ${wordRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        OFFLINE_WORD_MIN_CONTRAST,
      );
      const captionRatio = slotOverPageContrast(report.captionColor, report);
      expect(captionRatio, `QDRIVE caption contrast ${captionRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        OFFLINE_CAPTION_MIN_CONTRAST,
      );

      await expectEmptySlots(page, FIRST_SLOT_INDEX + 1, SLOT_COUNT);

      await slot.tap();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await activeElementInSlot(page, FIRST_SLOT_INDEX)).toBe(false);
    });
  });
}

test('Given the button is assigned: edit mode assigns quantum-travel to slot 0 and the tile shows the travelling values', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineStateSnapshot({ revision: 1, slots: emptySlots() }));
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);

  const assignedSlots = slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE);
  const expectedBody = JSON.stringify({ slots: assignedSlots });
  const layoutEndpoint = await mockLayoutEndpoint(page, () => ({ body: expectedBody }));
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await page
    .locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${QUANTUM_TRAVEL_TYPE}"]`)
    .click();
  await expect(page.locator(`${DECK_PICKER_TAG} dialog`)).toBeHidden();
  expect(layoutEndpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: expectedBody },
  ]);
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);

  await harness.send(
    onlineStateSnapshot({
      revision: 2,
      slots: assignedSlots,
      quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 },
    }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const face = slot.locator(BUTTON_FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:42', '8.39 Gm']);

  await leaveEditMode(page);
});

function qdriveSlots(): (string | null)[] {
  return slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE);
}

function onlineSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>,
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: qdriveSlots(), ...options });
}

function travelingSnapshot(
  revision: number,
  etaSeconds: number | null,
  remainingDistanceM: number | null,
): OnlineStateSnapshot {
  return onlineSnapshot(revision, {
    quantumTravel: { phase: 'traveling', etaSeconds, remainingDistanceM },
  });
}

function stateSnapshot(revision: number, phase: QuantumTravelPhaseKey): OnlineStateSnapshot {
  return onlineSnapshot(revision, {
    quantumTravel: { phase, etaSeconds: null, remainingDistanceM: null },
  });
}

function shapeText(shape: QdriveShape): string {
  return [shape.state, QDRIVE_CAPTION, ...shape.values].join(' ');
}

function readQdriveShape(page: Page): Promise<string> {
  return page.evaluate(
    ({ slotIndex, slotTag, faceTag, stateAttribute, captionTag, valueTag }) => {
      const slot = document.querySelectorAll(slotTag)[slotIndex];
      const face = slot?.querySelector(faceTag);
      if (slot === undefined || !(face instanceof HTMLElement)) {
        return '';
      }
      const state = face.getAttribute(stateAttribute) ?? '';
      const caption = face.querySelector(captionTag)?.textContent ?? '';
      const values = Array.from(face.querySelectorAll(valueTag)).map(
        (value) => value.textContent ?? '',
      );
      return [state, caption, ...values].join(' ');
    },
    {
      slotIndex: FIRST_SLOT_INDEX,
      slotTag: DECK_SLOT_TAG,
      faceTag: BUTTON_FACE_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      valueTag: BUTTON_FACE_VALUE_TAG,
    },
  );
}

function readFaceText(face: Locator): Promise<string> {
  return face.evaluate((element) => element.textContent ?? '');
}

function liveRegionCarriers(face: Locator): Promise<string[]> {
  return face.evaluate((element) => {
    const carriers: string[] = [];
    let current: Element | null = element;
    while (current !== null) {
      const live = current.getAttribute('aria-live');
      if (live !== null) {
        carriers.push(`${current.localName}=${live}`);
      }
      current = current.parentElement;
    }
    return carriers;
  });
}

function readFaceLayout(slot: Locator, tags: FaceSelectors): Promise<FaceLayoutReport> {
  return slot.evaluate(
    (slotElement, { tolerance, tagNames }) => {
      const face = slotElement.querySelector(tagNames.face);
      if (!(face instanceof HTMLElement)) {
        throw new Error(`The slot has no <${tagNames.face}> element.`);
      }
      const faceRect = face.getBoundingClientRect();
      const slotRect = slotElement.getBoundingClientRect();
      const readText = (element: HTMLElement): FaceTextMetrics => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const rects = Array.from(range.getClientRects());
        const elementRect = element.getBoundingClientRect();
        const insideFace =
          rects.length > 0 &&
          rects.every(
            (rect) =>
              rect.left >= faceRect.left - tolerance &&
              rect.right <= faceRect.right + tolerance &&
              rect.top >= faceRect.top - tolerance &&
              rect.bottom <= faceRect.bottom + tolerance,
          ) &&
          elementRect.left >= faceRect.left - tolerance &&
          elementRect.right <= faceRect.right + tolerance &&
          elementRect.top >= faceRect.top - tolerance &&
          elementRect.bottom <= faceRect.bottom + tolerance;
        const style = getComputedStyle(element);
        return {
          text: element.textContent ?? '',
          color: style.color,
          lineCount: rects.length,
          insideFace,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight,
        };
      };
      const caption = face.querySelector(tagNames.caption);
      if (!(caption instanceof HTMLElement)) {
        throw new Error(`The face has no <${tagNames.caption}> element.`);
      }
      const values = Array.from(face.querySelectorAll(tagNames.value)).map((value) => {
        if (!(value instanceof HTMLElement)) {
          throw new Error('The face has a value element that is not an HTML element.');
        }
        return readText(value);
      });
      return {
        background: getComputedStyle(face).backgroundColor,
        slotOpacity: Number(getComputedStyle(slotElement).opacity),
        pageBackground: getComputedStyle(document.body).backgroundColor,
        caption: readText(caption),
        values,
        faceInsideSlot:
          faceRect.left >= slotRect.left - tolerance &&
          faceRect.right <= slotRect.right + tolerance &&
          faceRect.top >= slotRect.top - tolerance &&
          faceRect.bottom <= slotRect.bottom + tolerance,
      };
    },
    { tolerance: BOX_TOLERANCE_PX, tagNames: tags },
  );
}

function faceContrast(color: string, report: FaceLayoutReport): number {
  const pageBackground = parseRgbColor(report.pageBackground);
  const tileOverPage = compositeOver(
    withOpacity(parseRgbColor(report.background), report.slotOpacity),
    pageBackground,
  );
  const textOverTile = compositeOver(
    withOpacity(parseRgbColor(color), report.slotOpacity),
    tileOverPage,
  );
  return contrastRatio(textOverTile, tileOverPage);
}

function expectTextFit(metrics: FaceTextMetrics, label: string): void {
  expect(metrics.insideFace, `${label}: stays inside the face box`).toBe(true);
  expect(metrics.lineCount, `${label}: renders on one line`).toBe(1);
  expect(metrics.scrollWidth, `${label}: scrollWidth within clientWidth`).toBeLessThanOrEqual(
    metrics.clientWidth,
  );
  expect(metrics.scrollHeight, `${label}: scrollHeight within clientHeight`).toBeLessThanOrEqual(
    metrics.clientHeight,
  );
}

function readOfflineBanner(slot: Locator, tags: BannerSelectors): Promise<OfflineBannerReport> {
  return slot.evaluate((slotElement, tagNames) => {
    const banner = slotElement.querySelector(tagNames.banner);
    if (!(banner instanceof HTMLElement)) {
      throw new Error(`The slot has no <${tagNames.banner}> element.`);
    }
    const caption = banner.querySelector(tagNames.caption);
    const word = banner.querySelector(tagNames.value);
    if (!(caption instanceof HTMLElement) || !(word instanceof HTMLElement)) {
      throw new Error('The offline banner needs a caption and a value element.');
    }
    const slotStyle = getComputedStyle(slotElement);
    return {
      wordColor: getComputedStyle(word).color,
      captionColor: getComputedStyle(caption).color,
      slotOpacity: Number(slotStyle.opacity),
      slotBackground: slotStyle.backgroundColor,
      pageBackground: getComputedStyle(document.body).backgroundColor,
    };
  }, tags);
}

function slotOverPageContrast(color: string, report: OfflineBannerReport): number {
  const pageBackground = parseRgbColor(report.pageBackground);
  const tileOverPage = compositeOver(
    withOpacity(parseRgbColor(report.slotBackground), report.slotOpacity),
    pageBackground,
  );
  const textOverTile = compositeOver(
    withOpacity(parseRgbColor(color), report.slotOpacity),
    tileOverPage,
  );
  return contrastRatio(textOverTile, tileOverPage);
}

async function expectEmptySlots(page: Page, fromIndex: number, toIndex: number): Promise<void> {
  for (let slotIndex = fromIndex; slotIndex < toIndex; slotIndex += 1) {
    const slot = slotAt(page, slotIndex);
    await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    expect(
      await slot.evaluate((element) => element.childElementCount),
      `slot ${slotIndex} stays an empty placeholder`,
    ).toBe(0);
  }
}
