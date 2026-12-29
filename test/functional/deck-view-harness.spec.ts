import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { STUB_PLUGIN_FAILURE_MESSAGES } from './fixtures/stubProbePlugin.js';
import { SLOT_COUNT } from './support/deckPage.js';
import { openDeckViewHarness, readProbeCounts } from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { emptySlots, onlineStateSnapshot } from './support/stateSnapshots.js';

const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_CAPTION = 'STUB';
const STUB_OTHER_TYPE = 'stub-other';
const STUB_OTHER_CAPTION = 'OTHER';
const STUB_FAIL_CREATE_TYPE = 'stub-fail-create';
const STUB_FAIL_UPDATE_TYPE = 'stub-fail-update';
const STUB_FAIL_DESTROY_TYPE = 'stub-fail-destroy';
const UNREGISTERED_TYPE = 'not-registered';
const EMPTY_SLOT_STATE = 'empty';
const BUTTON_SLOT_STATE = 'button';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const FIRST_SLOT_INDEX = 0;
const SECOND_SLOT_INDEX = 1;
const MOVED_SLOT_INDEX = 3;
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;

interface SlotShowStateOutcome {
  readonly error: string | null;
  readonly state: string | null;
  readonly hostCount: number;
  readonly bannerCount: number;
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

test('shows 15 empty placeholders before any snapshot', async ({ page }) => {
  await openDeckViewHarness(page);

  await expect(page.locator('deck-slot')).toHaveCount(SLOT_COUNT);
  await expect(page.locator(`deck-slot[data-state="${EMPTY_SLOT_STATE}"]`)).toHaveCount(SLOT_COUNT);
  await expect(page.locator('deck-button')).toHaveCount(0);
  expect(await readProbeCounts(page)).toEqual({ creates: 0, updates: 0, destroys: 0, clicks: 0 });
});

test('mounts the assigned plugin in the online slot and shows its value', async ({ page }) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(
    onlineStateSnapshot({
      revision: 1,
      slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE),
      hydrogenFuel: HIGH_HYDROGEN_FUEL,
    }),
  );

  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute('data-state', BUTTON_SLOT_STATE);
  const host = slot.locator('deck-button');
  await expect(host).toHaveCount(1);
  const button = host.locator('button');
  await expect(button).toHaveAttribute('type', 'button');
  await expect(button).toContainText(STUB_PROBE_CAPTION);
  await expect(button).toContainText('0.9');
  await expectEmptySlots(page, 1, SLOT_COUNT);
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 0, clicks: 0 });
});

test('updates the mounted plugin on the next snapshot without remounting', async ({ page }) => {
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  await harness.send(onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }));

  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');

  await harness.send(onlineStateSnapshot({ revision: 2, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }));
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.5');
  await expect(slot.locator('deck-button')).toHaveCount(1);
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 2, destroys: 0, clicks: 0 });
});

test('destroys the old plugin and mounts the new one when the assignment changes', async ({ page }) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(
    onlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator('button')).toContainText(STUB_PROBE_CAPTION);

  await harness.send(
    onlineStateSnapshot({ revision: 2, slots: slotsWith(FIRST_SLOT_INDEX, STUB_OTHER_TYPE) }),
  );
  await expect(slot.locator('button')).toContainText(STUB_OTHER_CAPTION);
  await expect(slot.locator('button')).not.toContainText(STUB_PROBE_CAPTION);
  await expect(slot.locator('deck-button')).toHaveCount(1);
  expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 2, destroys: 1, clicks: 0 });
});

test('returns the slot to an empty placeholder when the assignment is cleared', async ({ page }) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(
    onlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator('button')).toContainText(STUB_PROBE_CAPTION);

  await harness.send(
    onlineStateSnapshot({ revision: 2, slots: slotsWith(FIRST_SLOT_INDEX, STUB_OTHER_TYPE) }),
  );
  await expect(slot.locator('button')).toContainText(STUB_OTHER_CAPTION);

  await harness.send(onlineStateSnapshot({ revision: 3, slots: slotsWith(FIRST_SLOT_INDEX, null) }));
  await expect(slot).toHaveAttribute('data-state', EMPTY_SLOT_STATE);
  await expect(slot.locator('deck-button')).toHaveCount(0);
  expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 2, destroys: 2, clicks: 0 });
});

test('treats an unregistered type as a placeholder and destroys the mounted plugin', async ({ page }) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(
    onlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator('button')).toContainText(STUB_PROBE_CAPTION);

  await harness.send(
    onlineStateSnapshot({ revision: 2, slots: slotsWith(FIRST_SLOT_INDEX, UNREGISTERED_TYPE) }),
  );
  await expect(slot).toHaveAttribute('data-state', EMPTY_SLOT_STATE);
  await expect(slot.locator('deck-button')).toHaveCount(0);
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 1, clicks: 0 });
});

test('moves the assignment to another slot and destroys the previous mount', async ({ page }) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(
    onlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
  );
  const previousSlot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(previousSlot.locator('button')).toContainText(STUB_PROBE_CAPTION);

  await harness.send(
    onlineStateSnapshot({
      revision: 2,
      slots: slotsWith(MOVED_SLOT_INDEX, STUB_PROBE_TYPE),
      hydrogenFuel: HIGH_HYDROGEN_FUEL,
    }),
  );
  const movedSlot = slotAt(page, MOVED_SLOT_INDEX);
  await expect(movedSlot).toHaveAttribute('data-state', BUTTON_SLOT_STATE);
  await expect(movedSlot.locator('button')).toContainText(STUB_PROBE_CAPTION);
  await expect(movedSlot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');
  await expect(previousSlot).toHaveAttribute('data-state', EMPTY_SLOT_STATE);
  await expect(previousSlot.locator('deck-button')).toHaveCount(0);
  expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 2, destroys: 1, clicks: 0 });
});

test('clears the slot and rethrows when a plugin throws in create or its first update', async ({
  page,
}) => {
  await openDeckViewHarness(page);

  const createOutcome = await showSlotState(page, FIRST_SLOT_INDEX, STUB_FAIL_CREATE_TYPE, 'online');
  expect(createOutcome).toEqual({
    error: STUB_PLUGIN_FAILURE_MESSAGES.create,
    state: EMPTY_SLOT_STATE,
    hostCount: 0,
    bannerCount: 0,
  });
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 0, destroys: 0, clicks: 0 });

  const updateOutcome = await showSlotState(page, SECOND_SLOT_INDEX, STUB_FAIL_UPDATE_TYPE, 'online');
  expect(updateOutcome).toEqual({
    error: STUB_PLUGIN_FAILURE_MESSAGES['first-update'],
    state: EMPTY_SLOT_STATE,
    hostCount: 0,
    bannerCount: 0,
  });
  expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 1, destroys: 1, clicks: 0 });
});

test('clears the slot before destroying a plugin whose destroy throws', async ({ page }) => {
  await openDeckViewHarness(page);

  const mounted = await showSlotState(page, FIRST_SLOT_INDEX, STUB_FAIL_DESTROY_TYPE, 'online');
  expect(mounted).toEqual({
    error: null,
    state: BUTTON_SLOT_STATE,
    hostCount: 1,
    bannerCount: 0,
  });

  const cleared = await showSlotState(page, FIRST_SLOT_INDEX, null, 'online');
  expect(cleared).toEqual({
    error: STUB_PLUGIN_FAILURE_MESSAGES.destroy,
    state: EMPTY_SLOT_STATE,
    hostCount: 0,
    bannerCount: 0,
  });
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 1, clicks: 0 });
});

test('fails fast with named errors for a missing registry, a wrong slot count and a missing grid child', async ({
  page,
}) => {
  await openDeckViewHarness(page);

  const errors = await page.evaluate((slotCount) => {
    type SlotLike = HTMLElement & { showState(state: unknown, slotIndex: number): void };
    type GridOrPageLike = HTMLElement & { showState(state: unknown): void };
    const state = {
      revision: 1,
      slots: new Array<string | null>(slotCount).fill(null),
      game: { connection: 'online', actor: null, vehicle: null },
    };
    const messages: string[] = [];
    const attempt = (run: () => void): void => {
      try {
        run();
      } catch (error) {
        messages.push(error instanceof Error ? error.message : String(error));
      }
    };
    attempt(() => (document.createElement('deck-slot') as SlotLike).showState(state, 0));
    attempt(() => (document.createElement('deck-grid') as GridOrPageLike).showState(state));
    attempt(() => (document.createElement('deck-page') as GridOrPageLike).showState(state));
    return messages;
  }, SLOT_COUNT);

  expect(errors).toEqual([
    'DeckSlotView requires button plugins before showState',
    `<deck-grid> requires exactly ${SLOT_COUNT} <deck-slot> views, found 0`,
    '<deck-page> requires a <deck-grid> DeckGridView child element',
  ]);
});

function showSlotState(
  page: Page,
  slotIndex: number,
  assignment: string | null,
  connection: 'online' | 'offline',
): Promise<SlotShowStateOutcome> {
  return page.evaluate(
    ({ index, slotAssignment, gameConnection, slotCount }) => {
      type SlotLike = HTMLElement & { showState(state: unknown, slotIndex: number): void };
      const slot = document.querySelectorAll('deck-slot')[index];
      if (!(slot instanceof HTMLElement)) {
        throw new Error(`No deck-slot element at index ${index}.`);
      }
      const assignments = new Array<string | null>(slotCount).fill(null);
      assignments[index] = slotAssignment;
      const state = {
        revision: 1,
        slots: assignments,
        game:
          gameConnection === 'online'
            ? { connection: 'online', actor: null, vehicle: null }
            : { connection: 'offline' },
      };
      let error: string | null = null;
      try {
        (slot as SlotLike).showState(state, index);
      } catch (caught) {
        error = caught instanceof Error ? caught.message : String(caught);
      }
      return {
        error,
        state: slot.getAttribute('data-state'),
        hostCount: slot.querySelectorAll('deck-button').length,
        bannerCount: slot.querySelectorAll('deck-offline-banner').length,
      };
    },
    { index: slotIndex, slotAssignment: assignment, gameConnection: connection, slotCount: SLOT_COUNT },
  );
}

function slotsWith(slotIndex: number, assignment: string | null): (string | null)[] {
  const slots = emptySlots();
  slots[slotIndex] = assignment;
  return slots;
}

function slotAt(page: Page, slotIndex: number): Locator {
  return page.locator('deck-slot').nth(slotIndex);
}

async function expectEmptySlots(page: Page, fromIndex: number, toIndex: number): Promise<void> {
  for (let slotIndex = fromIndex; slotIndex < toIndex; slotIndex += 1) {
    const slot = slotAt(page, slotIndex);
    await expect(slot).toHaveAttribute('data-state', EMPTY_SLOT_STATE);
    await expect(slot.locator('deck-button')).toHaveCount(0);
  }
}
