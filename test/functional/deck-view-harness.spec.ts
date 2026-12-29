import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { SLOT_COUNT } from './support/deckPage.js';
import { openDeckViewHarness, readProbeCounts, recordPageErrors } from './support/deckViewPage.js';
import { emptySlots, onlineStateSnapshot } from './support/stateSnapshots.js';

const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_CAPTION = 'STUB';
const STUB_OTHER_TYPE = 'stub-other';
const STUB_OTHER_CAPTION = 'OTHER';
const UNREGISTERED_TYPE = 'not-registered';
const EMPTY_SLOT_STATE = 'empty';
const BUTTON_SLOT_STATE = 'button';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const FIRST_SLOT_INDEX = 0;
const MOVED_SLOT_INDEX = 3;
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;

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
