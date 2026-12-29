import { expect, test as base } from '@playwright/test';
import type { JSHandle, Page } from '@playwright/test';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_SLOT_TAG,
  FIRST_SLOT_INDEX,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  activeElementInSlot,
  mockActionEndpoint,
  openDeckViewHarness,
  slotAt,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

const DECK_BUTTON_TAG = 'deck-button';
const FACE_CONTENT_TAG = 'button-face-content';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const NO_DATA_TEXT = '—';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';

type StatePhase = 'off' | 'idle' | 'aligning' | 'cooldown';

const PHASE_WORDS: readonly (readonly [StatePhase, string])[] = [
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
    { quantumTravel: { phase: 'traveling', etaSeconds: null, remainingDistanceM: 1000 } },
  ],
  [
    'traveling without distance',
    { quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: null } },
  ],
];

interface MutationProbe {
  readonly contentRecords: MutationRecord[];
  readonly slotStateRecords: MutationRecord[];
}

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

test('shows the traveling ETA in minutes and seconds and the remaining distance in game units', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(1);
  await expect(slot.locator(`${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`)).toHaveCount(1);
  await expect(slot.locator('button')).toHaveCount(0);

  const face = slot.locator(BUTTON_FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(2);
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:42', '8.39 Gm']);
});

test('shows the state word and the face state for OFF, IDLE, ALIGNING and COOLDOWN', async ({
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

test('shows the unavailable face with an em dash for every missing quantum travel shape', async ({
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

test('skips DOM writes while the formatted display is unchanged and writes on the next formatted change', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(travelingSnapshot(1, 42, 23_500_000));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const face = slot.locator(BUTTON_FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:42', '23.50 Mm']);
  const probe = await observeSnapshotWrites(page);

  await harness.send(travelingSnapshot(2, 41.2, 23_500_000));
  await expect.poll(() => slotStateWriteCount(probe)).toBeGreaterThan(0);
  await drainMicrotasks(page);
  expect(await contentWriteCount(probe)).toBe(0);
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:42', '23.50 Mm']);

  await harness.send(travelingSnapshot(3, 42.1, 23_500_000));
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:43', '23.50 Mm']);
  await expect.poll(() => contentWriteCount(probe)).toBeGreaterThan(0);

  await harness.send(stateSnapshot(4, 'off'));
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'off');
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['OFF']);
});

test('shows the QDRIVE offline banner while offline and a fresh traveling face after reconnecting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE);
  await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:42', '8.39 Gm']);

  await harness.send(offlineStateSnapshot({ revision: 2, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expect(slot.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
  await expect(slot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText([OFFLINE_BANNER_WORD]);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner).toHaveCount(1);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(slot).not.toContainText('0:42');
  await expect(slot).not.toContainText('8.39 Gm');

  await harness.send(travelingSnapshot(3, 10, 23_500_000));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  const face = slot.locator(BUTTON_FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(face.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(['0:10', '23.50 Mm']);
});

test('a tap or click on the tile sends no action, shows no warning and leaves no focus inside the slot', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const face = slot.locator(BUTTON_FACE_TAG);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(slot.locator('button')).toHaveCount(0);

  await observeSlotClicks(page);
  await face.tap();
  await face.click();
  expect(await slotClickCount(page)).toBe(2);
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.count()).toBe(0);
  expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
  expect(await slot.locator('button').count()).toBe(0);
  expect(await activeElementInSlot(page, FIRST_SLOT_INDEX)).toBe(false);
});

function onlineSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>,
): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision,
    slots: slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE),
    ...options,
  });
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

function stateSnapshot(revision: number, phase: StatePhase): OnlineStateSnapshot {
  return onlineSnapshot(revision, {
    quantumTravel: { phase, etaSeconds: null, remainingDistanceM: null },
  });
}

async function observeSnapshotWrites(page: Page): Promise<JSHandle<MutationProbe>> {
  return page.evaluateHandle(
    ({ slotIndex, slotTag, contentTag, stateAttribute }) => {
      const slot = document.querySelectorAll(slotTag)[slotIndex];
      const content = slot?.querySelector(contentTag) ?? null;
      if (slot === undefined || content === null) {
        throw new Error(`The slot at index ${slotIndex} has no face content element.`);
      }
      const probe: MutationProbe = { contentRecords: [], slotStateRecords: [] };
      const contentObserver = new MutationObserver((batch) => {
        probe.contentRecords.push(...batch);
      });
      contentObserver.observe(content, { childList: true, characterData: true, subtree: true });
      const slotObserver = new MutationObserver((batch) => {
        probe.slotStateRecords.push(...batch);
      });
      slotObserver.observe(slot, { attributes: true, attributeFilter: [stateAttribute] });
      return probe;
    },
    {
      slotIndex: FIRST_SLOT_INDEX,
      slotTag: DECK_SLOT_TAG,
      contentTag: FACE_CONTENT_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
    },
  );
}

function contentWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.contentRecords.length);
}

function slotStateWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.slotStateRecords.length);
}

function observeSlotClicks(page: Page): Promise<void> {
  return page.evaluate(
    ({ slotIndex, slotTag }) => {
      const slot = document.querySelectorAll(slotTag)[slotIndex];
      if (slot === undefined) {
        throw new Error(`The slot at index ${slotIndex} is missing.`);
      }
      const windowWithClicks = window as Window & { __slotClickCount?: number };
      windowWithClicks.__slotClickCount = 0;
      slot.addEventListener('click', () => {
        windowWithClicks.__slotClickCount = (windowWithClicks.__slotClickCount ?? 0) + 1;
      });
    },
    { slotIndex: FIRST_SLOT_INDEX, slotTag: DECK_SLOT_TAG },
  );
}

function slotClickCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as Window & { __slotClickCount?: number }).__slotClickCount ?? 0,
  );
}

async function drainMicrotasks(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 0);
      }),
  );
}
