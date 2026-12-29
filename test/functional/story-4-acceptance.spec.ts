import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openDeck, SLOT_COUNT, VIEWPORTS, watchStateSocket } from './support/deckPage.js';
import {
  ACTION_ROUTE,
  mockActionEndpoint,
  openDeckViewHarness,
  readProbeCounts,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
} from './support/stateSnapshots.js';

const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_COMMAND = 'gear-toggle';
const STUB_DISPLAY_TYPE = 'stub-display';
const STUB_DISPLAY_CAPTION = 'DISPLAY';
const FIRST_SLOT_INDEX = 0;
const SECOND_SLOT_INDEX = 1;
const DATA_STATE_ATTRIBUTE = 'data-state';
const BUTTON_SLOT_STATE = 'button';
const OFFLINE_SLOT_STATE = 'offline';
const OFFLINE_BANNER_TAG = 'deck-offline-banner';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const ACTION_WARNING_TAG = 'deck-action-warning';
const ACTION_WARNING_ROLE = 'status';
const ACTION_WARNING_GLYPH_SELECTOR = 'span[aria-hidden="true"]';
const ACTION_WARNING_TEXT_SELECTOR = 'span.visually-hidden';
const ACTION_WARNING_GLYPH = '!';
const ACTION_WARNING_TEXT = 'Action refused';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const CONTENT_TYPE_JSON = 'application/json';
const ACTION_PATH = '/action';
const REFUSAL_REASONS = ['unknown-action', 'not-available', 'blocked', 'rate-limited'];
const HIGH_HYDROGEN_FUEL = 0.9;
const MID_HYDROGEN_FUEL = 0.7;
const LOW_HYDROGEN_FUEL = 0.5;
const LOWER_HYDROGEN_FUEL = 0.3;
const RESPONSE_SETTLE_MS = 150;
const NEGATIVE_SETTLE_MS = 200;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;
const EXPECTED_REQUEST = {
  method: 'POST',
  contentType: CONTENT_TYPE_JSON,
  body: `{"command":"${STUB_PROBE_COMMAND}"}`,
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

    test("AC 1: a tap sends the button's command word to the Action endpoint", async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE, HIGH_HYDROGEN_FUEL));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([EXPECTED_REQUEST]);
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
    });

    test('AC 2: each tap sends one POST to the Action endpoint', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(endpoint.count()).toBe(1);

      await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(endpoint.requests).toEqual([EXPECTED_REQUEST, EXPECTED_REQUEST]);
    });

    for (const reason of REFUSAL_REASONS) {
      test(`AC 3: a refused action (${reason}) shows a short warning sign`, async ({ page }) => {
        const endpoint = await mockActionEndpoint(page, () => ({ body: refusedBody(reason) }));
        const harness = await openDeckViewHarness(page);
        await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
        const slot = slotAt(page, FIRST_SLOT_INDEX);
        await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

        await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);

        const warning = slot.locator(ACTION_WARNING_TAG);
        await expect(warning).toBeVisible();
        await expect(warning).toHaveAttribute('role', ACTION_WARNING_ROLE);
        await expect(warning.locator(ACTION_WARNING_GLYPH_SELECTOR)).toHaveAttribute(
          ARIA_HIDDEN_ATTRIBUTE,
          'true',
        );
        await expect(warning.locator(ACTION_WARNING_GLYPH_SELECTOR)).toHaveText(
          ACTION_WARNING_GLYPH,
        );
        await expect(warning.locator(ACTION_WARNING_TEXT_SELECTOR)).toHaveText(ACTION_WARNING_TEXT);
        await expect(slot).toContainText(ACTION_WARNING_TEXT);
        await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
        await expect(warning).toBeVisible();
        await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });
        expect(endpoint.count()).toBe(1);
      });
    }

    test('AC 3: an accepted action shows no warning', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(1);
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
    });

    test("AC 4: an accepted action does not change the button's own state", async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(
        onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(HIGH_HYDROGEN_FUEL));
      const countsBefore = await readProbeCounts(page);
      const snapshotsBefore = harness.sentMessages.length;

      await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);

      expect(endpoint.requests).toEqual([EXPECTED_REQUEST]);
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(HIGH_HYDROGEN_FUEL));
      expect(await readProbeCounts(page)).toEqual({
        creates: countsBefore.creates,
        updates: countsBefore.updates,
        destroys: countsBefore.destroys,
        clicks: countsBefore.clicks + 1,
      });
      expect(harness.sentMessages).toHaveLength(snapshotsBefore);

      await harness.send(
        onlineStateSnapshot({ revision: 2, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
      );
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(LOW_HYDROGEN_FUEL));
      expect(await readProbeCounts(page)).toEqual({
        creates: 1,
        updates: 2,
        destroys: 0,
        clicks: 1,
      });
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
    });

    test('AC 5: tapping an offline slot sends no action', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(onlineStateSnapshot({ revision: 1, slots }));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
      await expect(slot.locator('button')).toHaveCount(0);

      await slot.tap();
      await slot.click();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(0);
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
      expect((await readProbeCounts(page)).clicks).toBe(0);
    });

    test('AC 6: a display-only button sends no action', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshotFor(SECOND_SLOT_INDEX, STUB_DISPLAY_TYPE));
      const slot = slotAt(page, SECOND_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator('button-face')).toContainText(STUB_DISPLAY_CAPTION);
      const countsBefore = await readProbeCounts(page);

      await slot.locator('button-face').tap();
      await expect.poll(async () => (await readProbeCounts(page)).clicks).toBe(1);
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(0);
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
      expect(await readProbeCounts(page)).toEqual({
        creates: countsBefore.creates,
        updates: countsBefore.updates,
        destroys: countsBefore.destroys,
        clicks: 1,
      });
    });

    test('AC 7: snapshots changing without a tap send no action', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await harness.send(
        onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
      );
      await harness.send(
        onlineStateSnapshot({ revision: 2, slots, hydrogenFuel: MID_HYDROGEN_FUEL }),
      );
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(MID_HYDROGEN_FUEL));
      await harness.send(
        onlineStateSnapshot({ revision: 3, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
      );
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(LOW_HYDROGEN_FUEL));
      await harness.send(offlineStateSnapshot({ revision: 4, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await harness.send(
        onlineStateSnapshot({ revision: 5, slots, hydrogenFuel: LOWER_HYDROGEN_FUEL }),
      );
      await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(LOWER_HYDROGEN_FUEL));

      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(0);
      await expectNoWarning(page.locator(ACTION_WARNING_TAG));
    });

    test('Edge: a late refusal after a re-mount is ignored', async ({ page }) => {
      const gate = Promise.withResolvers<void>();
      const endpoint = await mockActionEndpoint(page, async () => {
        await gate.promise;
        return { body: refusedBody('not-available') };
      });
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(onlineStateSnapshot({ revision: 1, slots }));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      const response = page.waitForResponse(ACTION_ROUTE);
      await slot.locator('button').tap();
      await expect.poll(() => endpoint.count()).toBe(1);

      await harness.send(offlineStateSnapshot({ revision: 2, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await harness.send(onlineStateSnapshot({ revision: 3, slots }));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator('button')).toBeVisible();

      gate.resolve();
      await response;
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
      expect(await readProbeCounts(page)).toEqual({
        creates: 2,
        updates: 2,
        destroys: 1,
        clicks: 1,
      });
    });
  });
}

test.skip('AC 1 / AC 5: in edit mode a tap sends no action (Story 8)', async () => {});

test('AC 7: the real deck page sends no action for taps on placeholder slots', async ({ page }) => {
  const actionRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === ACTION_PATH) {
      actionRequests.push(`${request.method()} ${request.url()}`);
    }
  });
  const { firstSnapshot } = watchStateSocket(page);
  await openDeck(page);
  await firstSnapshot;

  for (let index = 0; index < SLOT_COUNT; index += 1) {
    await slotAt(page, index).tap();
  }
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(actionRequests).toEqual([]);
  await expectNoWarning(page.locator(ACTION_WARNING_TAG));
});

async function tapAndAwaitResponse(page: Page, slotIndex: number): Promise<void> {
  const response = page.waitForResponse(ACTION_ROUTE);
  await slotAt(page, slotIndex).locator('button').tap();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
}

async function expectNoWarning(warning: Locator): Promise<void> {
  expect(await warning.count()).toBe(0);
}

function refusedBody(reason: string): string {
  return JSON.stringify({ status: 'refused', reason });
}

function onlineSnapshotFor(
  slotIndex: number,
  assignment: string,
  hydrogenFuel?: number,
): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision: 1,
    slots: slotsWith(slotIndex, assignment),
    hydrogenFuel,
  });
}

function slotsWith(slotIndex: number, assignment: string | null): (string | null)[] {
  const slots = emptySlots();
  slots[slotIndex] = assignment;
  return slots;
}

function slotAt(page: Page, slotIndex: number): Locator {
  return page.locator('deck-slot').nth(slotIndex);
}
