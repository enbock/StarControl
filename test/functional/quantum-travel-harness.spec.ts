import { expect, test as base } from '@playwright/test';
import type { JSHandle, Locator, Page } from '@playwright/test';
import { mockActionEndpoint, openDeckViewHarness } from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
const QUANTUM_TRAVEL_TYPE = 'quantum-travel';
const FIRST_SLOT_INDEX = 0;
const DATA_STATE_ATTRIBUTE = 'data-state';
const BUTTON_SLOT_STATE = 'button';
const OFFLINE_SLOT_STATE = 'offline';
const DECK_BUTTON_TAG = 'deck-button';
const FACE_TAG = 'button-face';
const FACE_CAPTION_TAG = 'button-face-caption';
const FACE_CONTENT_TAG = 'button-face-content';
const FACE_VALUE_TAG = 'button-face-value';
const OFFLINE_BANNER_TAG = 'deck-offline-banner';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const ACTION_WARNING_TAG = 'deck-action-warning';
const QDRIVE_CAPTION = 'QDRIVE';
const NO_DATA_TEXT = '—';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const NEGATIVE_SETTLE_MS = 200;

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
  readonly records: MutationRecord[];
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
  const slot = slotAt(page);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(1);
  await expect(slot.locator(`${DECK_BUTTON_TAG} > ${FACE_TAG}`)).toHaveCount(1);
  await expect(slot.locator('button')).toHaveCount(0);

  const face = slot.locator(FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(face.locator(FACE_VALUE_TAG)).toHaveCount(2);
  await expect(face.locator(FACE_VALUE_TAG)).toHaveText(['0:42', '8.39 Gm']);
});

test('shows the state word and the face state for OFF, IDLE, ALIGNING and COOLDOWN', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const face = slotAt(page).locator(FACE_TAG);
  let revision = 1;
  for (const [phase, word] of PHASE_WORDS) {
    await harness.send(stateSnapshot(revision, phase));
    await expect(face, phase).toHaveAttribute(DATA_STATE_ATTRIBUTE, phase);
    await expect(face.locator(FACE_VALUE_TAG), phase).toHaveCount(1);
    await expect(face.locator(FACE_VALUE_TAG), phase).toHaveText([word]);
    revision += 1;
  }
});

test('shows the unavailable face with an em dash for every missing quantum travel shape', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const face = slotAt(page).locator(FACE_TAG);
  let revision = 1;
  for (const [name, options] of UNAVAILABLE_CASES) {
    await harness.send(stateSnapshot(revision, 'off'));
    await expect(face, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'off');
    await expect(face.locator(FACE_VALUE_TAG), name).toHaveText(['OFF']);
    revision += 1;

    await harness.send(onlineSnapshot(revision, options));
    await expect(face, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
    await expect(face.locator(FACE_VALUE_TAG), name).toHaveCount(1);
    await expect(face.locator(FACE_VALUE_TAG), name).toHaveText([NO_DATA_TEXT]);
    revision += 1;
  }
});

test('skips DOM writes while the formatted display is unchanged and writes on the next formatted change', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(travelingSnapshot(1, 42, 23_500_000));
  const slot = slotAt(page);
  const face = slot.locator(FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(FACE_VALUE_TAG)).toHaveText(['0:42', '23.50 Mm']);
  const probe = await observeFaceContent(page);

  await harness.send(travelingSnapshot(2, 41.2, 23_500_000));
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  await drainMicrotasks(page);
  expect(await mutationRecordCount(probe)).toBe(0);
  await expect(face.locator(FACE_VALUE_TAG)).toHaveText(['0:42', '23.50 Mm']);

  await harness.send(travelingSnapshot(3, 42.1, 23_500_000));
  await expect(face.locator(FACE_VALUE_TAG)).toHaveText(['0:43', '23.50 Mm']);
  await expect.poll(() => mutationRecordCount(probe)).toBeGreaterThan(0);

  await harness.send(stateSnapshot(4, 'off'));
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'off');
  await expect(face.locator(FACE_VALUE_TAG)).toHaveCount(1);
  await expect(face.locator(FACE_VALUE_TAG)).toHaveText(['OFF']);
});

test('shows the QDRIVE offline banner while offline and a fresh traveling face after reconnecting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slots = quantumTravelSlots();
  await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
  const slot = slotAt(page);
  await expect(slot.locator(FACE_VALUE_TAG)).toHaveText(['0:42', '8.39 Gm']);

  await harness.send(offlineStateSnapshot({ revision: 2, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expect(slot.locator(FACE_VALUE_TAG)).toHaveCount(1);
  await expect(slot.locator(FACE_VALUE_TAG)).toHaveText([OFFLINE_BANNER_WORD]);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner).toHaveCount(1);
  await expect(banner.locator(FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(banner.locator(FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(slot).not.toContainText('0:42');
  await expect(slot).not.toContainText('8.39 Gm');

  await harness.send(travelingSnapshot(3, 10, 23_500_000));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  const face = slot.locator(FACE_TAG);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(face.locator(FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(face.locator(FACE_VALUE_TAG)).toHaveText(['0:10', '23.50 Mm']);
});

test('a tap or click on the tile sends no action, shows no warning and leaves no focus inside the slot', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(travelingSnapshot(1, 42, 8_390_000_000));
  const slot = slotAt(page);
  const face = slot.locator(FACE_TAG);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(face).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'traveling');
  await expect(slot.locator('button')).toHaveCount(0);

  await face.tap();
  await face.click();
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.count()).toBe(0);
  expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
  expect(await slot.locator('button').count()).toBe(0);
  expect(await activeElementInSlot(page)).toBe(false);
});

async function observeFaceContent(page: Page): Promise<JSHandle<MutationProbe>> {
  return page.evaluateHandle((contentTag) => {
    const content = document.querySelector(`deck-slot ${contentTag}`);
    if (content === null) {
      throw new Error('The first slot has no face content element.');
    }
    const probe: MutationProbe = { records: [] };
    const observer = new MutationObserver((batch) => {
      probe.records.push(...batch);
    });
    observer.observe(content, { childList: true, characterData: true, subtree: true });
    return probe;
  }, FACE_CONTENT_TAG);
}

function mutationRecordCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.records.length);
}

async function drainMicrotasks(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 0);
      }),
  );
}

function activeElementInSlot(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const slot = document.querySelector('deck-slot');
    return slot !== null && slot.contains(document.activeElement);
  });
}

function onlineSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>,
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: quantumTravelSlots(), ...options });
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

function quantumTravelSlots(): (string | null)[] {
  const slots = emptySlots();
  slots[FIRST_SLOT_INDEX] = QUANTUM_TRAVEL_TYPE;
  return slots;
}

function slotAt(page: Page): Locator {
  return page.locator('deck-slot').nth(FIRST_SLOT_INDEX);
}
