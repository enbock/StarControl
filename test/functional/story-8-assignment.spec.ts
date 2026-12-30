import { rm } from 'node:fs/promises';
import { expect, test as base } from '@playwright/test';
import type { APIRequestContext, Locator, Page } from '@playwright/test';
import {
  EDIT_DECK_URL,
  OFFLINE_EDIT_DECK_URL,
  expectSnapshotShape,
  openDeckAt,
  watchStateSocket,
  type StateSnapshot,
} from './support/deckPage.js';
import { PLAYWRIGHT_LAYOUT_DIRECTORY } from './support/deckServers.js';
import {
  ACTION_ROUTE,
  ACTION_WARNING_TAG,
  BUTTON_FACE_CAPTION_TAG,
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
  EDIT_MODE_INDICATOR_TAG,
  EDIT_MODE_ON_VALUE,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  GEAR_ART_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  LAYOUT_ROUTE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  PICKER_EMPTY_ATTRIBUTE,
  PICKER_OPTIONS_TAG,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  SECOND_SLOT_INDEX,
  SLOT_EDIT_BUTTON_ATTRIBUTE,
  anyActiveElementInSlot,
  enterEditMode,
  leaveEditMode,
  openPickerForSlot,
  recordActionRequests,
  slotAt,
  slotEditButton,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { emptySlots } from './support/stateSnapshots.js';

interface SlotReport {
  readonly slotState: string | null;
  readonly rootTag: string | null;
  readonly rootState: string | null;
  readonly caption: string | null;
  readonly artCount: number;
  readonly bannerCaption: string | null;
  readonly bannerValue: string | null;
  readonly editButtonCount: number;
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

test.describe.configure({ mode: 'serial' });

const OK_STATUS = 200;
const VALUE_BUDGET_MS = 1000;
const POLL_INTERVAL_MS = 50;
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const EDIT_LAYOUT_URLS: readonly string[] = [`${EDIT_DECK_URL}layout`, `${OFFLINE_EDIT_DECK_URL}layout`];
const ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const FACE_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button, ${DECK_BUTTON_TAG} > button-face`;
const OFFLINE_BANNER_WORD = 'OFFLINE';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const GEAR_COMMAND_BODY = '{"command":"gear-toggle"}';
const GEAR_STATE_VALUES: readonly string[] = [
  'retracted',
  'deploying',
  'deployed',
  'retracting',
  'unavailable',
];
const DECOUPLE_STATE_VALUES: readonly string[] = ['coupled', 'decoupled', 'unavailable'];

test.beforeEach(async ({ request }) => {
  await resetEditableLayouts(request);
});

test.afterEach(async ({ request }) => {
  await resetEditableLayouts(request);
});

test.afterAll(async ({ request }) => {
  await resetEditableLayouts(request);
  await rm(PLAYWRIGHT_LAYOUT_DIRECTORY, { recursive: true, force: true });
});

test('AC 7 / AC 10: a picked Gear type is saved through PUT /layout, broadcast back and shown as the GEAR tile', async ({
  page,
}) => {
  const snapshot = await openEditableDeck(page, EDIT_DECK_URL);
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slotEditButton(slot)).toHaveAccessibleName('Assign slot 1: empty');

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const savedSlots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
  await expectPickSaved(page, pickerOption(page, GEAR_TOGGLE_TYPE), layoutBody(savedSlots));

  await expect
    .poll(() => isGearTileShowing(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'slot 0 shows the GEAR face of the saved layout within 1000 ms',
    })
    .toBe(true);
  const report = await readSlotReport(page, FIRST_SLOT_INDEX);
  expect(report.caption).toBe(GEAR_CAPTION);
  expect(report.artCount).toBe(1);
  expect(
    report.rootState !== null && GEAR_STATE_VALUES.includes(report.rootState),
    `the GEAR tile shows a telemetry state: "${report.rootState ?? 'none'}"`,
  ).toBe(true);
  await expect(slotEditButton(slot)).toHaveAccessibleName('Assign slot 1: Gear');
});

test('AC 10: an assignment on one page appears on a second connected page without a reload', async ({
  page,
}) => {
  const secondPage = await page.context().newPage();
  const secondPageErrors = recordPageErrors(secondPage);
  const secondPageSockets: string[] = [];
  secondPage.on('websocket', (socket) => {
    secondPageSockets.push(new URL(socket.url()).pathname);
  });
  const secondWatch = watchStateSocket(secondPage);
  await openDeckAt(secondPage, EDIT_DECK_URL);
  await secondWatch.firstSnapshot;

  const snapshot = await openEditableDeck(page, EDIT_DECK_URL);
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const savedSlots = slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE);
  await expectPickSaved(page, pickerOption(page, DECOUPLE_TOGGLE_TYPE), layoutBody(savedSlots));

  await expect
    .poll(() => isDecoupleTileShowing(secondPage, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'the second page shows the DECOUPLE tile in slot 0 within 1000 ms without a reload',
    })
    .toBe(true);
  const report = await readSlotReport(secondPage, FIRST_SLOT_INDEX);
  expect(report.caption).toBe(DECOUPLE_CAPTION);
  expect(
    report.rootState !== null && DECOUPLE_STATE_VALUES.includes(report.rootState),
    `the DECOUPLE tile shows a telemetry state: "${report.rootState ?? 'none'}"`,
  ).toBe(true);
  expect(
    secondPageSockets,
    'the second page kept its single /state socket (no reload)',
  ).toEqual(['/state']);
  await expect(secondPage.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
  expect(secondPageErrors).toEqual([]);
});

test('AC 10: a reload starts in normal mode with the saved slots and the assigned tile', async ({
  page,
}) => {
  const snapshot = await openEditableDeck(page, EDIT_DECK_URL);
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const savedSlots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
  await expectPickSaved(page, pickerOption(page, GEAR_TOGGLE_TYPE), layoutBody(savedSlots));

  const reloaded = watchStateSocket(page);
  await page.reload();
  const reloadedSnapshot = await reloaded.firstSnapshot;
  expectSnapshotShape(reloadedSnapshot);
  expect(reloadedSnapshot.state.slots).toEqual(savedSlots);

  await expect
    .poll(() => isGearTileShowing(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'the reloaded page shows the GEAR tile within 1000 ms',
    })
    .toBe(true);
  await expect(page.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
  await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
  expect(await page.locator(EDIT_MODE_INDICATOR_TAG).textContent()).toBe('');
  const report = await readSlotReport(page, FIRST_SLOT_INDEX);
  expect(report.caption).toBe(GEAR_CAPTION);
  expect(report.artCount).toBe(1);
});

test('AC 9: assigning Decouple to slots 0 and 1 in one edit-mode session shows the tile in both and saves both', async ({
  page,
}) => {
  const snapshot = await openEditableDeck(page, EDIT_DECK_URL);
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  const decoupleOnce = slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE);
  const decoupleTwice = slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE);
  decoupleTwice[SECOND_SLOT_INDEX] = DECOUPLE_TOGGLE_TYPE;

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await expectPickSaved(page, pickerOption(page, DECOUPLE_TOGGLE_TYPE), layoutBody(decoupleOnce));
  await expect(slotEditButton(slotAt(page, FIRST_SLOT_INDEX))).toHaveAccessibleName(
    'Assign slot 1: Decouple',
  );

  await openPickerForSlot(page, SECOND_SLOT_INDEX);
  await expectPickSaved(page, pickerOption(page, DECOUPLE_TOGGLE_TYPE), layoutBody(decoupleTwice));
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
    EDIT_MODE_ATTRIBUTE,
    EDIT_MODE_ON_VALUE,
  );

  for (const slotIndex of [FIRST_SLOT_INDEX, SECOND_SLOT_INDEX]) {
    await expect
      .poll(() => isDecoupleTileShowing(page, slotIndex), {
        timeout: VALUE_BUDGET_MS,
        intervals: [POLL_INTERVAL_MS],
        message: `slot ${slotIndex} shows the DECOUPLE tile within 1000 ms`,
      })
      .toBe(true);
    const report = await readSlotReport(page, slotIndex);
    expect(report.caption, `slot index ${slotIndex}`).toBe(DECOUPLE_CAPTION);
    expect(
      report.rootState !== null && DECOUPLE_STATE_VALUES.includes(report.rootState),
      `slot index ${slotIndex}: the DECOUPLE tile shows a telemetry state: "${report.rootState ?? 'none'}"`,
    ).toBe(true);
    await expect(slotEditButton(slotAt(page, slotIndex))).toHaveAccessibleName(
      `Assign slot ${slotIndex + 1}: Decouple`,
    );
  }
});

test('AC 6 / AC 7: picking Empty clears the slot back to an empty placeholder and saves null at that index', async ({
  page,
}) => {
  const snapshot = await openEditableDeck(page, EDIT_DECK_URL);
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const withGear = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
  await expectPickSaved(page, pickerOption(page, GEAR_TOGGLE_TYPE), layoutBody(withGear));

  await expect
    .poll(() => isGearTileShowing(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'slot 0 shows the GEAR tile before it is cleared',
    })
    .toBe(true);
  await expect(slotEditButton(slotAt(page, FIRST_SLOT_INDEX))).toHaveAccessibleName(
    'Assign slot 1: Gear',
  );

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await expectPickSaved(page, emptyOption(page), layoutBody(emptySlots()));

  await expect
    .poll(() => isEmptyPlaceholder(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'slot 0 is an empty placeholder again within 1000 ms of the save',
    })
    .toBe(true);
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    EMPTY_SLOT_STATE,
  );
  await expect(slotAt(page, FIRST_SLOT_INDEX).locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expect(slotEditButton(slotAt(page, FIRST_SLOT_INDEX))).toHaveAccessibleName(
    'Assign slot 1: empty',
  );
});

test('AC 8: after leaving edit mode the real GEAR tile sends gear-toggle and shows no warning', async ({
  page,
}) => {
  const actionRequests = recordActionRequests(page);
  const snapshot = await openEditableDeck(page, EDIT_DECK_URL);
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const withGear = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
  await expectPickSaved(page, pickerOption(page, GEAR_TOGGLE_TYPE), layoutBody(withGear));
  await expect
    .poll(() => isGearTileShowing(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'slot 0 shows the GEAR tile before edit mode ends',
    })
    .toBe(true);

  await leaveEditMode(page);
  await expect(page.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
  await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
  const root = slotAt(page, FIRST_SLOT_INDEX).locator(ROOT_SELECTOR);
  await expect(root).toBeVisible();

  const responsePromise = page.waitForResponse(ACTION_ROUTE);
  await root.tap();
  const response = await responsePromise;
  const request = response.request();
  expect(request.method()).toBe('POST');
  expect(request.headers()['content-type']).toBe('application/json');
  expect(request.postData()).toBe(GEAR_COMMAND_BODY);
  expect(response.status()).toBe(OK_STATUS);
  expect(await response.text()).toBe(ACCEPTED_OUTCOME_BODY);

  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(actionRequests.requests).toEqual(['POST /action']);
  expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
});

test('AC 11: the offline server saves an assignment and keeps the QDRIVE OFFLINE banner across a reload', async ({
  page,
}) => {
  const actionRequests = recordActionRequests(page);
  const snapshot = await openEditableDeck(page, OFFLINE_EDIT_DECK_URL);
  expect(snapshot.state.game.connection).toBe('offline');
  expect(snapshot.state.slots).toEqual(emptySlots());
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const savedSlots = slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE);
  await expectPickSaved(page, pickerOption(page, QUANTUM_TRAVEL_TYPE), layoutBody(savedSlots));

  await expect
    .poll(() => isQdriveOfflineShowing(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'slot 0 shows the QDRIVE OFFLINE banner within 1000 ms of the save',
    })
    .toBe(true);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(banner).toHaveText(`${QDRIVE_CAPTION} ${OFFLINE_BANNER_WORD}`);

  const reloaded = watchStateSocket(page);
  await page.reload();
  const reloadedSnapshot = await reloaded.firstSnapshot;
  expectSnapshotShape(reloadedSnapshot);
  expect(reloadedSnapshot.state.game.connection).toBe('offline');
  expect(reloadedSnapshot.state.slots).toEqual(savedSlots);
  await expect(page.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
  await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
  await expect
    .poll(() => isQdriveOfflineShowing(page, FIRST_SLOT_INDEX), {
      timeout: VALUE_BUDGET_MS,
      intervals: [POLL_INTERVAL_MS],
      message: 'the reloaded offline page shows the QDRIVE OFFLINE banner within 1000 ms',
    })
    .toBe(true);
  const reloadedSlot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(reloadedSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  const reloadedBanner = reloadedSlot.locator(OFFLINE_BANNER_TAG);
  await expect(reloadedBanner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(QDRIVE_CAPTION);
  await expect(reloadedBanner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(reloadedBanner).toHaveText(`${QDRIVE_CAPTION} ${OFFLINE_BANNER_WORD}`);
  await expect(reloadedSlot.locator(DECK_BUTTON_TAG)).toHaveCount(0);

  await reloadedSlot.tap();
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(actionRequests.requests).toEqual([]);
  expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
  expect(await anyActiveElementInSlot(page)).toBe(false);
});

async function resetEditableLayouts(request: APIRequestContext): Promise<void> {
  for (const layoutUrl of EDIT_LAYOUT_URLS) {
    const response = await request.put(layoutUrl, {
      headers: JSON_HEADERS,
      data: { slots: emptySlots() },
    });
    expect(response.status(), `PUT ${layoutUrl} resets the editable layout`).toBe(OK_STATUS);
  }
}

async function openEditableDeck(page: Page, url: string): Promise<StateSnapshot> {
  await exposeLayoutResponseBodies(page);
  const { firstSnapshot } = watchStateSocket(page);
  await openDeckAt(page, url);
  const snapshot = await firstSnapshot;
  expectSnapshotShape(snapshot);
  return snapshot;
}

async function exposeLayoutResponseBodies(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await originalFetch(input, init);
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (new URL(url, location.href).pathname === '/layout') {
        void response.clone().text();
      }
      return response;
    };
  });
}

function pickerDialog(page: Page): Locator {
  return page.locator(`${DECK_PICKER_TAG} dialog`);
}

function pickerOption(page: Page, buttonType: string): Locator {
  return page.locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${buttonType}"]`);
}

function emptyOption(page: Page): Locator {
  return page.locator(`${PICKER_OPTIONS_TAG} button[${PICKER_EMPTY_ATTRIBUTE}]`);
}

function layoutBody(slots: readonly (string | null)[]): string {
  return JSON.stringify({ slots });
}

async function expectPickSaved(
  page: Page,
  option: Locator,
  expectedBody: string,
): Promise<void> {
  const responsePromise = page.waitForResponse(LAYOUT_ROUTE);
  await option.click();
  const response = await responsePromise;
  const request = response.request();
  expect(request.method()).toBe('PUT');
  expect(request.headers()['content-type']).toBe('application/json');
  expect(request.postData()).toBe(expectedBody);
  expect(response.status()).toBe(OK_STATUS);
  expect(response.headers()['content-type']).toBe('application/json; charset=utf-8');
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(await response.text()).toBe(expectedBody);
  await expect(pickerDialog(page)).toBeHidden();
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
    EDIT_MODE_ATTRIBUTE,
    EDIT_MODE_ON_VALUE,
  );
}

function readSlotReport(page: Page, slotIndex: number): Promise<SlotReport> {
  return page.evaluate(
    (selectors) => {
      const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
      if (slot === undefined) {
        throw new Error(`The deck has no slot at index ${selectors.slotIndex}.`);
      }
      const root = slot.querySelector(selectors.rootSelector);
      const banner = slot.querySelector(selectors.bannerTag);
      return {
        slotState: slot.getAttribute(selectors.stateAttribute),
        rootTag: root?.localName ?? null,
        rootState: root?.getAttribute(selectors.stateAttribute) ?? null,
        caption: root?.querySelector(selectors.captionTag)?.textContent ?? null,
        artCount: root?.querySelectorAll(selectors.artTag).length ?? 0,
        bannerCaption: banner?.querySelector(selectors.captionTag)?.textContent ?? null,
        bannerValue: banner?.querySelector(selectors.valueTag)?.textContent ?? null,
        editButtonCount: slot.querySelectorAll(selectors.editButtonSelector).length,
      };
    },
    {
      slotTag: DECK_SLOT_TAG,
      slotIndex,
      rootSelector: FACE_ROOT_SELECTOR,
      bannerTag: OFFLINE_BANNER_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      valueTag: BUTTON_FACE_VALUE_TAG,
      artTag: GEAR_ART_TAG,
      editButtonSelector: `:scope > button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`,
    },
  );
}

async function isGearTileShowing(page: Page, slotIndex: number): Promise<boolean> {
  const report = await readSlotReport(page, slotIndex);
  return (
    report.slotState === BUTTON_SLOT_STATE &&
    report.rootTag === 'button' &&
    report.rootState !== null &&
    GEAR_STATE_VALUES.includes(report.rootState) &&
    report.caption === GEAR_CAPTION &&
    report.artCount === 1
  );
}

async function isDecoupleTileShowing(page: Page, slotIndex: number): Promise<boolean> {
  const report = await readSlotReport(page, slotIndex);
  return (
    report.slotState === BUTTON_SLOT_STATE &&
    report.rootTag === 'button' &&
    report.rootState !== null &&
    DECOUPLE_STATE_VALUES.includes(report.rootState) &&
    report.caption === DECOUPLE_CAPTION
  );
}

async function isQdriveOfflineShowing(page: Page, slotIndex: number): Promise<boolean> {
  const report = await readSlotReport(page, slotIndex);
  return (
    report.slotState === OFFLINE_SLOT_STATE &&
    report.bannerCaption === QDRIVE_CAPTION &&
    report.bannerValue === OFFLINE_BANNER_WORD
  );
}

async function isEmptyPlaceholder(page: Page, slotIndex: number): Promise<boolean> {
  const report = await readSlotReport(page, slotIndex);
  return (
    report.slotState === EMPTY_SLOT_STATE &&
    report.rootTag === null &&
    report.bannerCaption === null &&
    report.editButtonCount === 1
  );
}
