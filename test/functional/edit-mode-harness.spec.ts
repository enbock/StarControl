import { expect, test as base } from '@playwright/test';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import { BOX_TOLERANCE_PX, SLOT_COUNT, VIEWPORTS, type Box } from './support/deckPage.js';
import { contrastOnTile, rgbStringOf, type Surface } from './support/contrast.js';
import {
  ACTION_ROUTE,
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  DECK_PAGE_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_INDICATOR_TAG,
  EDIT_MODE_ON_VALUE,
  EDIT_MODE_TEXT,
  FIRST_SLOT_INDEX,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  SECOND_SLOT_INDEX,
  SLOT_EDIT_BUTTON_ATTRIBUTE,
  enterEditMode,
  leaveEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  onlineSnapshotFor,
  openDeckViewHarness,
  slotAt,
  slotEditButton,
  slotsWith,
  type ActionAnswer,
  type LayoutEndpointMock,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { offlineStateSnapshot, onlineStateSnapshot } from './support/stateSnapshots.js';

interface FocusStop {
  readonly isEditButton: boolean;
  readonly slotIndex: number | null;
  readonly inSettings: boolean;
}

interface SlotChildReport {
  readonly tag: string;
  readonly editButton: boolean;
  readonly inert: boolean;
}

interface SlotEditReport {
  readonly editButtonCount: number;
  readonly lastChildIsEditButton: boolean;
  readonly label: string | null;
  readonly buttonType: string | null;
  readonly contentCount: number;
  readonly nonInertContentCount: number;
}

interface SlotRingReport {
  readonly content: string;
  readonly borderStyle: string;
  readonly borderColor: string;
}

interface DeckBoxes {
  readonly grid: Box;
  readonly settingsRow: Box;
  readonly gear: Box;
  readonly slots: readonly Box[];
}

interface EditModePaint {
  readonly emptyOpacityToken: number;
  readonly offlineOpacityToken: number;
  readonly offlineSlotOpacity: number;
  readonly emptySlotOpacity: number;
  readonly bannerOpacity: number;
  readonly offlineSurface: Surface;
  readonly emptySurface: Surface;
  readonly offlineRingColor: string;
  readonly offlineFocusToken: string;
  readonly emptyRingColor: string;
  readonly emptyFocusToken: string;
}

const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_CAPTION = 'STUB';
const STUB_PROBE_COMMAND = 'gear-toggle';
const STUB_OTHER_TYPE = 'stub-other';
const STUB_DISPLAY_TYPE = 'stub-display';
const UNREGISTERED_TYPE = 'not-registered';
const THIRD_SLOT_INDEX = 2;
const FOURTH_SLOT_INDEX = 3;
const FIFTH_SLOT_INDEX = 4;
const DECK_GRID_TAG = 'deck-grid';
const DECK_SETTINGS_BUTTON_TAG = 'deck-settings-button';
const SETTINGS_BUTTON_NAME = 'Settings';
const STUB_VALUE_SELECTOR = '[data-stub-value]';
const EDIT_BUTTON_TAG = 'button';
const EDIT_RING_COLOUR = 'rgb(250, 200, 72)';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const RESPONSE_SETTLE_MS = 150;
const LAYOUT_GUARD_STATUS = 500;
const EMPTY_GUARD_BODY = '';
const MIN_EDIT_TARGET_CONTRAST = 3;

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

let layoutGuard: LayoutEndpointMock | undefined;

test.beforeEach(async ({ page }) => {
  layoutGuard = await mockLayoutEndpoint(page, () => ({ status: LAYOUT_GUARD_STATUS, body: EMPTY_GUARD_BODY }));
});

test('Settings toggles edit mode with the EDIT MODE indicator and aria-pressed', async ({ page }) => {
  await openDeckViewHarness(page);
  const deckPage = page.locator(DECK_PAGE_TAG);
  const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
  const indicator = page.locator(EDIT_MODE_INDICATOR_TAG);
  await expect(deckPage).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
  await expect(indicator).toHaveCount(1);
  expect(await indicator.textContent()).toBe('');
  expect(await readSettingsTextNodes(page)).toEqual([]);
  await expect(settingsButton).toHaveAttribute('aria-pressed', 'false');
  await expect(settingsButton).toHaveAccessibleName(SETTINGS_BUTTON_NAME);

  await settingsButton.click();

  await expect(deckPage).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
  await expect(indicator).toHaveText(EDIT_MODE_TEXT);
  expect(await indicator.textContent()).toBe(EDIT_MODE_TEXT);
  expect(await readSettingsTextNodes(page)).toEqual([EDIT_MODE_TEXT]);
  await expect(settingsButton).toHaveAttribute('aria-pressed', 'true');
  await expect(settingsButton).toHaveAccessibleName(SETTINGS_BUTTON_NAME);

  await settingsButton.click();

  await expect(deckPage).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
  await expect(indicator).toHaveCount(1);
  expect(await indicator.textContent()).toBe('');
  expect(await readSettingsTextNodes(page)).toEqual([]);
  await expect(settingsButton).toHaveAttribute('aria-pressed', 'false');
  await expect(settingsButton).toHaveAccessibleName(SETTINGS_BUTTON_NAME);
});

test('keeps the grid box, every slot box and the gear button box unchanged across the edit mode toggle at both viewports', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport.size);
    const before = await readDeckBoxes(page);
    await enterEditMode(page);
    const during = await readDeckBoxes(page);
    await leaveEditMode(page);
    const after = await readDeckBoxes(page);
    expectDeckBoxesMatch(before, during, `${viewport.name} in edit mode`);
    expectDeckBoxesMatch(before, after, `${viewport.name} after edit mode`);
  }
});

test('gives every slot one edit button labelled with the slot title and makes the content inert', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  slots[SECOND_SLOT_INDEX] = STUB_OTHER_TYPE;
  slots[THIRD_SLOT_INDEX] = STUB_DISPLAY_TYPE;
  slots[FOURTH_SLOT_INDEX] = UNREGISTERED_TYPE;
  await harness.send(onlineStateSnapshot({ revision: 1, slots }));
  await expect(slotAt(page, THIRD_SLOT_INDEX).locator('button-face')).toHaveCount(1);

  await enterEditMode(page);

  const expectedLabels = [
    `Assign slot 1: ${STUB_PROBE_CAPTION}`,
    'Assign slot 2: OTHER',
    'Assign slot 3: DISPLAY',
    `Assign slot ${FOURTH_SLOT_INDEX + 1}: empty`,
    ...Array.from(
      { length: SLOT_COUNT - FIFTH_SLOT_INDEX },
      (_unused, offset) => `Assign slot ${FIFTH_SLOT_INDEX + offset + 1}: empty`,
    ),
  ];
  const reports = await readSlotEditReports(page);
  expect(reports).toHaveLength(SLOT_COUNT);
  for (const [slotIndex, report] of reports.entries()) {
    const label = `${expectedLabels[slotIndex]} (slot index ${slotIndex})`;
    expect(report.editButtonCount, label).toBe(1);
    expect(report.lastChildIsEditButton, label).toBe(true);
    expect(report.label, label).toBe(expectedLabels[slotIndex]);
    expect(report.buttonType, label).toBe('button');
    expect(report.nonInertContentCount, label).toBe(0);
    const expectedContentCount = slotIndex < FOURTH_SLOT_INDEX ? 1 : 0;
    expect(report.contentCount, label).toBe(expectedContentCount);
  }
  await expect(slotEditButton(slotAt(page, FIRST_SLOT_INDEX))).toHaveAccessibleName(expectedLabels[0] ?? '');
  await expect(slotEditButton(slotAt(page, FOURTH_SLOT_INDEX))).toHaveAccessibleName(expectedLabels[3] ?? '');

  for (const slotIndex of [FIRST_SLOT_INDEX, FIFTH_SLOT_INDEX]) {
    expect(
      await editButtonIsHitTarget(page, slotIndex),
      `slot index ${slotIndex}: the edit button is the hit target at the tile centre`,
    ).toBe(true);
  }
});

test('keeps the Tab order to the 15 edit buttons in slot order and then the Settings button', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  slots[SECOND_SLOT_INDEX] = STUB_OTHER_TYPE;
  await harness.send(onlineStateSnapshot({ revision: 1, slots }));
  await expect(slotAt(page, SECOND_SLOT_INDEX).locator(DECK_BUTTON_TAG)).toHaveCount(1);

  await enterEditMode(page);
  await page.getByRole('button', { name: SETTINGS_BUTTON_NAME }).focus();

  const stops: FocusStop[] = [];
  for (let press = 0; press < SLOT_COUNT + 2; press += 1) {
    await page.keyboard.press('Tab');
    stops.push(await readFocusStop(page));
  }
  const expectedStops: readonly FocusStop[] = [
    { isEditButton: false, slotIndex: null, inSettings: false },
    ...Array.from({ length: SLOT_COUNT }, (_unused, slotIndex) => ({
      isEditButton: true,
      slotIndex,
      inSettings: false,
    })),
    { isEditButton: false, slotIndex: null, inSettings: true },
  ];
  expect(stops).toEqual(expectedStops);
});

test('opens the picker without sending an action or showing a warning for a slot tap in edit mode, and sends the action again after leaving', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await enterEditMode(page);

  const slotBox = await slot.boundingBox();
  if (slotBox === null) {
    throw new Error('The first slot has no bounding box.');
  }
  const centre = { x: slotBox.x + slotBox.width / 2, y: slotBox.y + slotBox.height / 2 };
  await page.mouse.click(centre.x, centre.y);

  const dialog = page.getByRole('dialog', { name: 'Assign slot 1' });
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(slotEditButton(slot)).toBeFocused();
  await slotEditButton(slot).blur();

  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(endpoint.count()).toBe(0);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);

  const pluginButton = slot.locator(`${DECK_BUTTON_TAG} > button`);
  await pluginButton.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(endpoint.count()).toBe(0);
  expect(await pluginButton.evaluate((button) => button === document.activeElement)).toBe(false);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);

  await leaveEditMode(page);
  const response = page.waitForResponse(ACTION_ROUTE);
  await page.mouse.click(centre.x, centre.y);
  await response;
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.requests).toEqual([
    {
      method: 'POST',
      contentType: 'application/json',
      body: `{"command":"${STUB_PROBE_COMMAND}"}`,
    },
  ]);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
  expect(layoutGuardRequests()).toEqual([]);
});

test('keeps the edit button node, its label and focus across snapshots, a type change and an offline flip', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE, 0.9));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.9');

  await enterEditMode(page);
  const editButton = slotEditButton(slot);
  await editButton.focus();
  await expect(editButton).toBeFocused();
  await expect(editButton).toHaveAccessibleName('Assign slot 1: STUB');
  const editButtonHandle = await editButton.elementHandle();
  if (editButtonHandle === null) {
    throw new Error('The first slot has no edit button element.');
  }

  await harness.send(
    onlineStateSnapshot({
      revision: 2,
      slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE),
      hydrogenFuel: 0.5,
    }),
  );
  await expect(slot.locator(STUB_VALUE_SELECTOR)).toHaveText('0.5');
  await expect(editButton).toHaveAccessibleName('Assign slot 1: STUB');
  expect(await isFocusedAndConnected(editButtonHandle)).toBe(true);
  expect(await readSlotChildren(slot)).toEqual([
    { tag: DECK_BUTTON_TAG, editButton: false, inert: true },
    { tag: EDIT_BUTTON_TAG, editButton: true, inert: false },
  ]);

  await harness.send(onlineStateSnapshot({ revision: 3, slots: slotsWith(FIRST_SLOT_INDEX, STUB_DISPLAY_TYPE) }));
  await expect(slot.locator('button-face')).toHaveCount(1);
  await expect(editButton).toHaveAccessibleName('Assign slot 1: DISPLAY');
  expect(await isFocusedAndConnected(editButtonHandle)).toBe(true);
  expect(await readSlotChildren(slot)).toEqual([
    { tag: DECK_BUTTON_TAG, editButton: false, inert: true },
    { tag: EDIT_BUTTON_TAG, editButton: true, inert: false },
  ]);

  await harness.send(
    offlineStateSnapshot({ revision: 4, slots: slotsWith(FIRST_SLOT_INDEX, STUB_DISPLAY_TYPE) }),
  );
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await expect(editButton).toHaveAccessibleName('Assign slot 1: DISPLAY');
  expect(await isFocusedAndConnected(editButtonHandle)).toBe(true);
  expect(await readSlotChildren(slot)).toEqual([
    { tag: OFFLINE_BANNER_TAG, editButton: false, inert: true },
    { tag: EDIT_BUTTON_TAG, editButton: true, inert: false },
  ]);
  expect(await editButtonIsHitTarget(page, FIRST_SLOT_INDEX)).toBe(true);
});

test('removes the edit buttons and clears inert when leaving edit mode so plugin buttons are focusable and tappable again', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const pluginButton = slot.locator(`${DECK_BUTTON_TAG} > button`);
  await expect(pluginButton).toBeVisible();

  await enterEditMode(page);
  await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(SLOT_COUNT);

  await leaveEditMode(page);

  await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
  expect(await readSlotChildren(slot)).toEqual([
    { tag: DECK_BUTTON_TAG, editButton: false, inert: false },
  ]);

  await page.getByRole('button', { name: SETTINGS_BUTTON_NAME }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await readFocusStop(page)).toEqual({
    isEditButton: false,
    slotIndex: FIRST_SLOT_INDEX,
    inSettings: false,
  });
  await expect(pluginButton).toBeFocused();

  const response = page.waitForResponse(ACTION_ROUTE);
  await pluginButton.click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  expect(endpoint.requests).toEqual([
    {
      method: 'POST',
      contentType: 'application/json',
      body: `{"command":"${STUB_PROBE_COMMAND}"}`,
    },
  ]);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
});

test('clears a visible action warning on entering edit mode and keeps it gone', async ({ page }) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const pluginButton = slot.locator(`${DECK_BUTTON_TAG} > button`);
  await expect(pluginButton).toBeVisible();

  const response = page.waitForResponse(ACTION_ROUTE);
  await pluginButton.click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
  const warning = slot.locator(ACTION_WARNING_TAG);
  await expect(warning).toBeVisible();

  await enterEditMode(page);

  expect(await warning.count()).toBe(0);
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(await warning.count()).toBe(0);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(await warning.count()).toBe(0);
  expect(endpoint.count()).toBe(1);
});

test('draws a dashed caution ring around the slots in edit mode only', async ({ page }) => {
  await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  expect((await readSlotRing(slot)).content).toBe('none');

  await enterEditMode(page);

  const during = await readSlotRing(slot);
  expect(during.content).not.toBe('none');
  expect(during.borderStyle).toBe('dashed');
  expect(during.borderColor).toBe(EDIT_RING_COLOUR);

  await leaveEditMode(page);

  expect((await readSlotRing(slot)).content).toBe('none');
});

test('renders the edit ring, edit button and focus outline at full opacity on empty and offline slots in edit mode', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(
    offlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE) }),
  );
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);

  const before = await readEditModePaint(page);
  expect(before.emptyOpacityToken).toBeGreaterThan(0);
  expect(before.emptyOpacityToken).toBeLessThan(1);
  expect(before.offlineOpacityToken).toBeGreaterThan(0);
  expect(before.offlineOpacityToken).toBeLessThan(1);
  expect(before.offlineSlotOpacity).toBeCloseTo(before.offlineOpacityToken, 3);
  expect(before.emptySlotOpacity).toBeCloseTo(before.emptyOpacityToken, 3);
  expect(before.bannerOpacity).toBeCloseTo(1, 3);

  await enterEditMode(page);

  const during = await readEditModePaint(page);
  expect(during.offlineSlotOpacity).toBe(1);
  expect(during.emptySlotOpacity).toBe(1);
  expect(during.bannerOpacity).toBeCloseTo(during.offlineOpacityToken, 3);
  for (const report of [
    {
      label: 'offline slot',
      surface: during.offlineSurface,
      ring: during.offlineRingColor,
      focusToken: during.offlineFocusToken,
    },
    {
      label: 'empty slot',
      surface: during.emptySurface,
      ring: during.emptyRingColor,
      focusToken: during.emptyFocusToken,
    },
  ]) {
    expect(
      report.surface.tileOpacity,
      `${report.label}: the tile renders at full opacity in edit mode`,
    ).toBe(1);
    const ringRatio = contrastOnTile(report.ring, report.surface);
    expect(
      ringRatio,
      `${report.label}: the edit ring contrast is ${ringRatio.toFixed(2)}:1`,
    ).toBeGreaterThanOrEqual(MIN_EDIT_TARGET_CONTRAST);
    const focusRatio = contrastOnTile(rgbStringOf(report.focusToken), report.surface);
    expect(
      focusRatio,
      `${report.label}: the focus outline contrast is ${focusRatio.toFixed(2)}:1`,
    ).toBeGreaterThanOrEqual(MIN_EDIT_TARGET_CONTRAST);
  }

  await leaveEditMode(page);

  const after = await readEditModePaint(page);
  expect(after.offlineSlotOpacity).toBeCloseTo(after.offlineOpacityToken, 3);
  expect(after.emptySlotOpacity).toBeCloseTo(after.emptyOpacityToken, 3);
  expect(after.bannerOpacity).toBeCloseTo(1, 3);
});

test('shows no warning and keeps the edit button last when a refused action resolves after entering edit mode', async ({
  page,
}) => {
  const answer = Promise.withResolvers<ActionAnswer>();
  const endpoint = await mockActionEndpoint(page, () => answer.promise);
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineSnapshotFor(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const pluginButton = slot.locator(`${DECK_BUTTON_TAG} > button`);
  await expect(pluginButton).toBeVisible();

  const response = page.waitForResponse(ACTION_ROUTE);
  await pluginButton.click();
  await expect.poll(() => endpoint.count()).toBe(1);
  await enterEditMode(page);
  answer.resolve({ body: REFUSED_OUTCOME_BODY });
  await response;
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
  expect(await readSlotChildren(slot)).toEqual([
    { tag: DECK_BUTTON_TAG, editButton: false, inert: true },
    { tag: EDIT_BUTTON_TAG, editButton: true, inert: false },
  ]);
});

function layoutGuardRequests() {
  if (layoutGuard === undefined) {
    throw new Error('The layout guard endpoint was not registered.');
  }
  return layoutGuard.requests;
}

function readEditModePaint(page: Page): Promise<EditModePaint> {
  return page.evaluate(
    (selectors) => {
      const slots = document.querySelectorAll(selectors.slotTag);
      const offlineSlot = slots[selectors.offlineIndex];
      const emptySlot = slots[selectors.emptyIndex];
      if (offlineSlot === undefined || emptySlot === undefined) {
        throw new Error('The deck is missing the offline or the empty slot.');
      }
      const banner = offlineSlot.querySelector(selectors.bannerTag);
      if (banner === null) {
        throw new Error('The offline slot has no offline banner.');
      }
      const surfaceOf = (slot: Element) => ({
        tileBackground: getComputedStyle(slot).backgroundColor,
        tileOpacity: Number(getComputedStyle(slot).opacity),
        pageBackground: getComputedStyle(document.body).backgroundColor,
      });
      const ringColorOf = (slot: Element): string => getComputedStyle(slot, '::after').borderTopColor;
      const focusTokenOf = (slot: Element): string =>
        getComputedStyle(slot).getPropertyValue(selectors.focusToken).trim();
      return {
        emptyOpacityToken: Number(
          getComputedStyle(emptySlot).getPropertyValue(selectors.emptyOpacityToken).trim(),
        ),
        offlineOpacityToken: Number(
          getComputedStyle(offlineSlot).getPropertyValue(selectors.offlineOpacityToken).trim(),
        ),
        offlineSlotOpacity: Number(getComputedStyle(offlineSlot).opacity),
        emptySlotOpacity: Number(getComputedStyle(emptySlot).opacity),
        bannerOpacity: Number(getComputedStyle(banner).opacity),
        offlineSurface: surfaceOf(offlineSlot),
        emptySurface: surfaceOf(emptySlot),
        offlineRingColor: ringColorOf(offlineSlot),
        offlineFocusToken: focusTokenOf(offlineSlot),
        emptyRingColor: ringColorOf(emptySlot),
        emptyFocusToken: focusTokenOf(emptySlot),
      };
    },
    {
      slotTag: DECK_SLOT_TAG,
      offlineIndex: FIRST_SLOT_INDEX,
      emptyIndex: SECOND_SLOT_INDEX,
      bannerTag: OFFLINE_BANNER_TAG,
      emptyOpacityToken: '--slot-empty-opacity',
      offlineOpacityToken: '--slot-offline-opacity',
      focusToken: '--focus-color',
    },
  );
}

function readDeckBoxes(page: Page): Promise<DeckBoxes> {
  return page.evaluate(
    (selectors) => {
      const boxOfElement = (element: Element): Box => {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      };
      const grid = document.querySelector(selectors.gridTag);
      const settingsRow = document.querySelector(selectors.settingsTag);
      if (grid === null || settingsRow === null) {
        throw new Error('The deck page has no grid or settings row element.');
      }
      const gearButton = settingsRow.querySelector(selectors.gearSelector);
      if (gearButton === null) {
        throw new Error('The settings row has no gear button element.');
      }
      return {
        grid: boxOfElement(grid),
        settingsRow: boxOfElement(settingsRow),
        gear: boxOfElement(gearButton),
        slots: Array.from(document.querySelectorAll(selectors.slotTag)).map(boxOfElement),
      };
    },
    {
      gridTag: DECK_GRID_TAG,
      settingsTag: DECK_SETTINGS_BUTTON_TAG,
      gearSelector: 'button',
      slotTag: DECK_SLOT_TAG,
    },
  );
}

function expectDeckBoxesMatch(expected: DeckBoxes, actual: DeckBoxes, label: string): void {
  expect(sameFrame(expected.grid, actual.grid), `${label}: the grid box is unchanged`).toBe(true);
  expect(
    sameFrame(expected.settingsRow, actual.settingsRow),
    `${label}: the settings row box is unchanged`,
  ).toBe(true);
  expect(sameFrame(expected.gear, actual.gear), `${label}: the gear button box is unchanged`).toBe(true);
  expect(actual.slots, `${label}: the slot count is unchanged`).toHaveLength(expected.slots.length);
  for (const [slotIndex, slotBox] of expected.slots.entries()) {
    const actualSlotBox = actual.slots[slotIndex];
    expect(
      actualSlotBox !== undefined && sameFrame(slotBox, actualSlotBox),
      `${label}: slot index ${slotIndex} is unchanged`,
    ).toBe(true);
  }
}

function readSettingsTextNodes(page: Page): Promise<string[]> {
  return page.evaluate((settingsTag) => {
    const settings = document.querySelector(settingsTag);
    if (settings === null) {
      throw new Error('The deck page has no settings button row element.');
    }
    const walker = document.createTreeWalker(settings, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      texts.push(node.textContent ?? '');
    }
    return texts;
  }, DECK_SETTINGS_BUTTON_TAG);
}

function sameFrame(first: Box, second: Box): boolean {
  return (
    Math.abs(first.x - second.x) <= BOX_TOLERANCE_PX &&
    Math.abs(first.y - second.y) <= BOX_TOLERANCE_PX &&
    Math.abs(first.width - second.width) <= BOX_TOLERANCE_PX &&
    Math.abs(first.height - second.height) <= BOX_TOLERANCE_PX
  );
}

function readSlotEditReports(page: Page): Promise<SlotEditReport[]> {
  return page.locator(DECK_SLOT_TAG).evaluateAll(
    (slotElements, editAttribute) =>
      slotElements.map((slotElement) => {
        const children = Array.from(slotElement.children);
        const lastChild = children.at(-1) ?? null;
        const isEditButton = (child: Element): boolean =>
          child.localName === 'button' && child.hasAttribute(editAttribute);
        const contentChildren = children.slice(0, -1);
        return {
          editButtonCount: children.filter(isEditButton).length,
          lastChildIsEditButton: lastChild !== null && isEditButton(lastChild),
          label: lastChild?.getAttribute('aria-label') ?? null,
          buttonType: lastChild?.getAttribute('type') ?? null,
          contentCount: contentChildren.length,
          nonInertContentCount: contentChildren.filter(
            (child) => !(child instanceof HTMLElement) || !child.inert,
          ).length,
        };
      }),
    SLOT_EDIT_BUTTON_ATTRIBUTE,
  );
}

function editButtonIsHitTarget(page: Page, slotIndex: number): Promise<boolean> {
  return page.evaluate(
    (selectors) => {
      const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
      if (slot === undefined) {
        throw new Error(`The deck has no slot at index ${selectors.slotIndex}.`);
      }
      const editButton = slot.querySelector(
        `:scope > button[${selectors.editAttribute}]`,
      );
      const rect = slot.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit !== null && hit === editButton;
    },
    {
      slotTag: DECK_SLOT_TAG,
      editAttribute: SLOT_EDIT_BUTTON_ATTRIBUTE,
      slotIndex,
    },
  );
}

function readFocusStop(page: Page): Promise<FocusStop> {
  return page.evaluate(
    (selectors) => {
      const active = document.activeElement;
      if (active === null) {
        return { isEditButton: false, slotIndex: null, inSettings: false };
      }
      const slotIndex = Array.from(document.querySelectorAll(selectors.slotTag)).findIndex((slot) =>
        slot.contains(active),
      );
      return {
        isEditButton: active.localName === 'button' && active.hasAttribute(selectors.editAttribute),
        slotIndex: slotIndex === -1 ? null : slotIndex,
        inSettings: active.closest(selectors.settingsTag) !== null,
      };
    },
    {
      slotTag: DECK_SLOT_TAG,
      editAttribute: SLOT_EDIT_BUTTON_ATTRIBUTE,
      settingsTag: DECK_SETTINGS_BUTTON_TAG,
    },
  );
}

function readSlotChildren(slot: Locator): Promise<SlotChildReport[]> {
  return slot.evaluate(
    (slotElement, editAttribute) =>
      Array.from(slotElement.children).map((child) => ({
        tag: child.localName,
        editButton: child.localName === 'button' && child.hasAttribute(editAttribute),
        inert: child instanceof HTMLElement && child.inert,
      })),
    SLOT_EDIT_BUTTON_ATTRIBUTE,
  );
}

function readSlotRing(slot: Locator): Promise<SlotRingReport> {
  return slot.evaluate((slotElement) => {
    const style = getComputedStyle(slotElement, '::after');
    return {
      content: style.content,
      borderStyle: style.borderTopStyle,
      borderColor: style.borderTopColor,
    };
  });
}

function isFocusedAndConnected(element: ElementHandle): Promise<boolean> {
  return element.evaluate((node) => node.isConnected && node === document.activeElement);
}
