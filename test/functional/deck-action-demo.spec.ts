import { expect, test as base } from '@playwright/test';
import { ACTION_ROUTE, openDeckViewHarness } from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { emptySlots, onlineStateSnapshot } from './support/stateSnapshots.js';

const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_COMMAND = 'gear-toggle';
const FIRST_SLOT_INDEX = 0;
const DATA_STATE_ATTRIBUTE = 'data-state';
const BUTTON_SLOT_STATE = 'button';
const ACTION_WARNING_TAG = 'deck-action-warning';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const EXPECTED_REQUEST_BODY = `{"command":"${STUB_PROBE_COMMAND}"}`;
const OK_STATUS = 200;
const RESPONSE_SETTLE_MS = 150;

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

test('a harness tap reaches the real demo Action endpoint and is accepted without a warning', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX));
  const slot = page.locator('deck-slot').nth(FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  const responsePromise = page.waitForResponse(ACTION_ROUTE);
  await slot.locator('button').tap();
  const response = await responsePromise;

  expect(response.status()).toBe(OK_STATUS);
  expect(await response.text()).toBe(ACCEPTED_OUTCOME_BODY);
  expect(response.request().postData()).toBe(EXPECTED_REQUEST_BODY);
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
});

function onlineSnapshotFor(slotIndex: number) {
  const slots = emptySlots();
  slots[slotIndex] = STUB_PROBE_TYPE;
  return onlineStateSnapshot({ revision: 1, slots });
}
