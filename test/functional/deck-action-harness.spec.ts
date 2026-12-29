import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  ACTION_ROUTE,
  mockActionEndpoint,
  openDeckViewHarness,
  readProbeCounts,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { VIEWPORTS } from './support/deckPage.js';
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
const STUB_EXPOSED_HOST_TYPE = 'stub-exposed-host';
const FIRST_SLOT_INDEX = 0;
const SECOND_SLOT_INDEX = 1;
const DATA_STATE_ATTRIBUTE = 'data-state';
const BUTTON_SLOT_STATE = 'button';
const OFFLINE_SLOT_STATE = 'offline';
const ACTION_WARNING_TAG = 'deck-action-warning';
const ACTION_WARNING_GLYPH_SELECTOR = 'span[aria-hidden="true"]';
const ACTION_WARNING_TEXT_SELECTOR = 'span.visually-hidden';
const ACTION_WARNING_GLYPH = '!';
const ACTION_WARNING_TEXT = 'Action refused';
const ACTION_WARNING_ROLE = 'status';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const HIGH_HYDROGEN_FUEL = 0.9;
const LOW_HYDROGEN_FUEL = 0.5;
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const INVALID_OUTCOME_BODY = '{not json';
const SERVER_ERROR_STATUS = 500;
const SERVER_ERROR_BODY = 'Internal Server Error';
const RESPONSE_SETTLE_MS = 150;
const NEGATIVE_SETTLE_MS = 200;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;
const WARNING_REFRESH_DELAY_MS = 1400;
const OLD_TIMER_WINDOW_MS = 1100;
const REFRESHED_WARNING_GONE_TIMEOUT_MS = 1300;
const SNAPSHOT_WHILE_WARNING_MS = 600;
const ORIGINAL_TIMER_TIMEOUT_MS = 1500;
const HOST_EDGE_MARGIN_PX = 4;
const EXPECTED_SERVER_ERROR_CONSOLE_ERROR =
  'console error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)';

const test = base.extend<{ pageErrors: string[]; expectedPageErrors: string[] }>({
  expectedPageErrors: [[], { option: true }],
  pageErrors: [
    async ({ page, expectedPageErrors }, use) => {
      const pageErrors = recordPageErrors(page);
      await use(pageErrors);
      expect(pageErrors).toEqual(expectedPageErrors);
    },
    { auto: true },
  ],
});

test.use({ launchOptions: { args: BROWSER_ARGS } });

test('sends one JSON POST per trusted tap and shows no warning on an accepted answer', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE, HIGH_HYDROGEN_FUEL));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const countsBefore = await readProbeCounts(page);

  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);

  expect(endpoint.requests).toEqual([
    { method: 'POST', contentType: 'application/json', body: `{"command":"${STUB_PROBE_COMMAND}"}` },
  ]);
  await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
  expect(await readProbeCounts(page)).toEqual({
    creates: countsBefore.creates,
    updates: countsBefore.updates,
    destroys: countsBefore.destroys,
    clicks: 1,
  });
});

test('sends one POST per tap and does not wait for an earlier tap response', async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  const endpoint = await mockActionEndpoint(page, async () => {
    await gate.promise;
    return { body: ACCEPTED_OUTCOME_BODY };
  });
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const button = slot.locator('button');

  await button.click();
  await button.click();
  await expect.poll(() => endpoint.count()).toBe(2);
  gate.resolve();
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  const expectedRequest = {
    method: 'POST',
    contentType: 'application/json',
    body: `{"command":"${STUB_PROBE_COMMAND}"}`,
  };
  expect(endpoint.requests).toEqual([expectedRequest, expectedRequest]);
  await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
  expect((await readProbeCounts(page)).clicks).toBe(2);
});

test('shows an accessible status warning on a refused action and removes it after about two seconds', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);

  const warning = slot.locator(ACTION_WARNING_TAG);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveAttribute('role', ACTION_WARNING_ROLE);
  await expect(warning.locator(ACTION_WARNING_GLYPH_SELECTOR)).toHaveText(ACTION_WARNING_GLYPH);
  await expect(warning.locator(ACTION_WARNING_TEXT_SELECTOR)).toHaveText(ACTION_WARNING_TEXT);
  await expect(slot).toContainText(ACTION_WARNING_TEXT);
  await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });
  expect(endpoint.count()).toBe(1);
});

test('replaces a visible warning with a fresh one when another refusal arrives', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
  const warning = slot.locator(ACTION_WARNING_TAG);
  await expect(warning).toBeVisible();
  const firstWarning = await warning.elementHandle();
  if (firstWarning === null) {
    throw new Error('The refused slot has no action warning element.');
  }

  await page.waitForTimeout(WARNING_REFRESH_DELAY_MS);
  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);

  await expect.poll(() => firstWarning.evaluate((element) => element.isConnected)).toBe(false);
  await expect(warning).toBeVisible();
  await page.waitForTimeout(OLD_TIMER_WINDOW_MS);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveCount(0, { timeout: REFRESHED_WARNING_GONE_TIMEOUT_MS });
  expect(endpoint.count()).toBe(2);
});

test('keeps a visible warning across an online snapshot and removes it on the original timer', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  await harness.send(
    onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
  const warning = slot.locator(ACTION_WARNING_TAG);
  await expect(warning).toBeVisible();
  const firstWarning = await warning.elementHandle();
  if (firstWarning === null) {
    throw new Error('The refused slot has no action warning element.');
  }

  await page.waitForTimeout(SNAPSHOT_WHILE_WARNING_MS);
  await harness.send(
    onlineStateSnapshot({ revision: 2, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
  );
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(LOW_HYDROGEN_FUEL));
  expect(await firstWarning.evaluate((element) => element.isConnected)).toBe(true);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveCount(0, { timeout: ORIGINAL_TIMER_TIMEOUT_MS });
  expect(endpoint.count()).toBe(1);
});

test('sends the command when the button is activated with the keyboard', async ({ page }) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const button = slot.locator('button');
  await button.focus();
  await expect(button).toBeFocused();

  const response = page.waitForResponse(ACTION_ROUTE);
  await page.keyboard.press('Enter');
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  expect(endpoint.requests).toEqual([
    { method: 'POST', contentType: 'application/json', body: `{"command":"${STUB_PROBE_COMMAND}"}` },
  ]);
  await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
});

test('ignores a synthetic click dispatched from script', async ({ page }) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
  expect(endpoint.count()).toBe(1);

  await page.evaluate(() => {
    const target = document.querySelector('deck-slot button');
    if (!(target instanceof HTMLElement)) {
      throw new Error('The first slot has no stub button.');
    }
    target.click();
  });
  await expect.poll(async () => (await readProbeCounts(page)).clicks).toBe(2);
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.count()).toBe(1);
});

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('ignores a trusted click on the plugin host outside its button', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_EXPOSED_HOST_TYPE));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await clickHostInlineEndEdge(page, FIRST_SLOT_INDEX);
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.count()).toBe(0);
      expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 0, clicks: 0 });
      await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
    });

    test('sends the command for the exposed-host button and for a click inside a compliant face', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      const slots = emptySlots();
      slots[FIRST_SLOT_INDEX] = STUB_EXPOSED_HOST_TYPE;
      slots[SECOND_SLOT_INDEX] = STUB_PROBE_TYPE;
      await harness.send(onlineStateSnapshot({ revision: 1, slots }));
      const exposedSlot = slotAt(page, FIRST_SLOT_INDEX);
      const compliantSlot = slotAt(page, SECOND_SLOT_INDEX);
      await expect(exposedSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(compliantSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
      expect(endpoint.requests).toEqual([stubCommandRequest()]);

      const response = page.waitForResponse(ACTION_ROUTE);
      await clickCompliantHostInlineEndEdge(page, SECOND_SLOT_INDEX);
      await response;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);

      expect(endpoint.requests).toEqual([stubCommandRequest(), stubCommandRequest()]);
      expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 2, destroys: 0, clicks: 2 });
      await expectNoWarning(page.locator(ACTION_WARNING_TAG));
    });
  });
}

test('sends nothing and shows no warning for a display-only button', async ({ page }) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_DISPLAY_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const face = slot.locator('button-face');
  await expect(face).toContainText(STUB_DISPLAY_CAPTION);

  await face.click();
  await expect.poll(async () => (await readProbeCounts(page)).clicks).toBe(1);
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.count()).toBe(0);
  await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
});

test.describe('with the expected server error console line', () => {
  test.use({ expectedPageErrors: [EXPECTED_SERVER_ERROR_CONSOLE_ERROR] });

  test('shows the warning for a 500 answer and for a 200 answer with invalid JSON', async ({
    page,
    pageErrors,
  }) => {
    let requestIndex = 0;
    const endpoint = await mockActionEndpoint(page, () => {
      requestIndex += 1;
      return requestIndex === 1
        ? { status: SERVER_ERROR_STATUS, body: SERVER_ERROR_BODY }
        : { body: INVALID_OUTCOME_BODY };
    });
    const harness = await openDeckViewHarness(page);
    const slots = emptySlots();
    slots[FIRST_SLOT_INDEX] = STUB_PROBE_TYPE;
    slots[SECOND_SLOT_INDEX] = STUB_PROBE_TYPE;
    await harness.send(onlineStateSnapshot({ revision: 1, slots }));
    const firstSlot = slotAt(page, FIRST_SLOT_INDEX);
    const secondSlot = slotAt(page, SECOND_SLOT_INDEX);
    await expect(firstSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
    await expect(secondSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

    await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);
    await expect(firstSlot.locator(ACTION_WARNING_TAG)).toBeVisible();
    await expectNoWarning(secondSlot.locator(ACTION_WARNING_TAG));

    await tapAndAwaitResponse(page, SECOND_SLOT_INDEX);
    await expect(secondSlot.locator(ACTION_WARNING_TAG)).toBeVisible();
    expect(endpoint.requests.map((request) => request.body)).toEqual([
      `{"command":"${STUB_PROBE_COMMAND}"}`,
      `{"command":"${STUB_PROBE_COMMAND}"}`,
    ]);
    await expect
      .poll(() => pageErrors.filter((entry) => entry === EXPECTED_SERVER_ERROR_CONSOLE_ERROR).length)
      .toBe(1);
    expect(pageErrors).toEqual([EXPECTED_SERVER_ERROR_CONSOLE_ERROR]);
  });
});

test('leaves the snapshot-driven value untouched after an accepted action until the next snapshot', async ({
  page,
}) => {
  await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  await harness.send(
    onlineStateSnapshot({ revision: 1, slots, hydrogenFuel: HIGH_HYDROGEN_FUEL }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(HIGH_HYDROGEN_FUEL));

  await tapAndAwaitResponse(page, FIRST_SLOT_INDEX);

  await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(HIGH_HYDROGEN_FUEL));
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 1, destroys: 0, clicks: 1 });

  await harness.send(
    onlineStateSnapshot({ revision: 2, slots, hydrogenFuel: LOW_HYDROGEN_FUEL }),
  );
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText(String(LOW_HYDROGEN_FUEL));
  expect(await readProbeCounts(page)).toEqual({ creates: 1, updates: 2, destroys: 0, clicks: 1 });
});

test('ignores a refusal that arrives after the slot went offline and was mounted again', async ({
  page,
}) => {
  const gate = Promise.withResolvers<void>();
  const endpoint = await mockActionEndpoint(page, async () => {
    await gate.promise;
    return { body: REFUSED_OUTCOME_BODY };
  });
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  await harness.send(onlineStateSnapshot({ revision: 1, slots }));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  const response = page.waitForResponse(ACTION_ROUTE);
  await slot.locator('button').click();
  await expect.poll(() => endpoint.count()).toBe(1);

  await harness.send(offlineStateSnapshot({ revision: 2, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await harness.send(onlineStateSnapshot({ revision: 3, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator('button')).toBeVisible();

  gate.resolve();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  await expectNoWarning(slot.locator(ACTION_WARNING_TAG));
  expect(await readProbeCounts(page)).toEqual({ creates: 2, updates: 2, destroys: 1, clicks: 1 });
});

async function expectNoWarning(warning: Locator): Promise<void> {
  expect(await warning.count()).toBe(0);
}

async function tapAndAwaitResponse(page: Page, slotIndex: number): Promise<void> {
  const response = page.waitForResponse(ACTION_ROUTE);
  await slotAt(page, slotIndex).locator('button').click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
}

async function clickHostInlineEndEdge(page: Page, slotIndex: number): Promise<void> {
  const host = slotAt(page, slotIndex).locator('deck-button');
  const point = await inlineEndEdgePoint(page, slotIndex);
  const hitsHost = await host.evaluate(
    (element, clickPoint) => document.elementFromPoint(clickPoint.x, clickPoint.y) === element,
    point,
  );
  expect(hitsHost).toBe(true);
  await page.mouse.click(point.x, point.y);
}

async function clickCompliantHostInlineEndEdge(page: Page, slotIndex: number): Promise<void> {
  const button = slotAt(page, slotIndex).locator('deck-button > button');
  const point = await inlineEndEdgePoint(page, slotIndex);
  const hitsButton = await button.evaluate(
    (element, clickPoint) => document.elementFromPoint(clickPoint.x, clickPoint.y) === element,
    point,
  );
  expect(hitsButton).toBe(true);
  await page.mouse.click(point.x, point.y);
}

async function inlineEndEdgePoint(page: Page, slotIndex: number): Promise<{ x: number; y: number }> {
  const host = slotAt(page, slotIndex).locator('deck-button');
  const box = await host.boundingBox();
  if (box === null) {
    throw new Error('The stub host has no bounding box.');
  }
  return { x: box.x + box.width - HOST_EDGE_MARGIN_PX, y: box.y + box.height / 2 };
}

function stubCommandRequest(): { method: string; contentType: string; body: string } {
  return {
    method: 'POST',
    contentType: 'application/json',
    body: `{"command":"${STUB_PROBE_COMMAND}"}`,
  };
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
