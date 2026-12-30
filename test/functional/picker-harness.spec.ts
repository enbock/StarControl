import { expect, test as base } from '@playwright/test';
import type { Page } from '@playwright/test';
import { OPERATOR_MODE_ENTRIES } from '../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import { BOX_TOLERANCE_PX, VIEWPORTS, boxOf, isInside, type Box } from './support/deckPage.js';
import {
  BROWSER_ARGS,
  BUTTON_SLOT_STATE,
  BUTTON_TYPE_ATTRIBUTE,
  DATA_STATE_ATTRIBUTE,
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_ON_VALUE,
  FIRST_SLOT_INDEX,
  GEAR_ART_TAG,
  GEAR_TOGGLE_TYPE,
  NEGATIVE_SETTLE_MS,
  PICKER_CLOSE_ATTRIBUTE,
  PICKER_EMPTY_ATTRIBUTE,
  PICKER_ERROR_TAG,
  PICKER_HEADING_TAG,
  PICKER_ICON_TAG,
  PICKER_OPTIONS_TAG,
  PICKER_SURFACE_TAG,
  QUANTUM_TRAVEL_TYPE,
  SECOND_SLOT_INDEX,
  enterEditMode,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  slotAt,
  slotEditButton,
  slotsWith,
  type DeckViewHarnessSession,
  type LayoutEndpointMock,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { emptySlots, onlineStateSnapshot } from './support/stateSnapshots.js';

interface OptionExpectation {
  readonly type: string | null;
  readonly title: string;
  readonly icon: string | null;
}

interface OptionReport {
  readonly tag: string;
  readonly type: string | null;
  readonly buttonType: string | null;
  readonly text: string;
  readonly iconCount: number;
  readonly iconMaskImage: string | null;
  readonly iconMaskPath: string | null;
  readonly iconAriaHidden: string | null;
}

interface OptionLayoutReport {
  readonly text: string;
  readonly box: Box;
  readonly scrollWidth: number;
  readonly clientWidth: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly labelRects: readonly Box[];
}

interface PickerLayoutReport {
  readonly viewport: Box;
  readonly dialog: Box;
  readonly surface: Box;
  readonly dialogScrollHeight: number;
  readonly dialogClientHeight: number;
  readonly surfaceScrollHeight: number;
  readonly surfaceClientHeight: number;
  readonly surfaceScrollWidth: number;
  readonly surfaceClientWidth: number;
  readonly options: readonly OptionLayoutReport[];
}

const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_CAPTION = 'STUB';
const STUB_OTHER_TYPE = 'stub-other';
const STUB_DISPLAY_TYPE = 'stub-display';
const STUB_DISPLAY_CAPTION = 'DISPLAY';
const GEAR_CAPTION = 'GEAR';
const EMPTY_OPTION_TEXT = 'Empty';
const ERROR_TEXT = 'Could not save layout. Try again.';
const QUANTUM_NAVIGATION_TITLE = 'Quantum Navigation';
const FIRST_OPTION_TYPE = QUANTUM_TRAVEL_TYPE;
const INITIAL_REVISION = 1;
const NEXT_REVISION = 2;
const OPTION_COUNT = 20;
const MIN_OPTION_HEIGHT_PX = 44;
const SERVER_ERROR_STATUS = 500;
const SERVER_ERROR_BODY = 'Internal server error';
const BACKDROP_CLICK_X = 4;
const BACKDROP_CLICK_Y = 4;
const DIALOG_EDGE_INSET_PX = 2;
const GEAR_SLOT_ZERO_BODY =
  '{"slots":["gear-toggle",null,null,null,null,null,null,null,null,null,null,null,null,null,null]}';
const EXPECTED_SERVER_ERROR_CONSOLE_ERROR =
  'console error: Failed to load resource: the server responded with a status of 500 (Internal Server Error)';

const PRODUCTION_OPTIONS: readonly OptionExpectation[] = [
  { type: QUANTUM_TRAVEL_TYPE, title: 'Quantum Travel', icon: null },
  { type: GEAR_TOGGLE_TYPE, title: 'Gear', icon: null },
  { type: 'decouple-toggle', title: 'Decouple', icon: null },
  ...OPERATOR_MODE_ENTRIES.map((entry) => ({
    type: entry.type,
    title: entry.title,
    icon: entry.icon,
  })),
];

const STUB_OPTIONS: readonly OptionExpectation[] = [
  { type: STUB_PROBE_TYPE, title: STUB_PROBE_CAPTION, icon: null },
  { type: STUB_OTHER_TYPE, title: 'OTHER', icon: null },
  { type: STUB_DISPLAY_TYPE, title: STUB_DISPLAY_CAPTION, icon: null },
  { type: 'stub-exposed-host', title: 'EXPOSED', icon: null },
  { type: 'stub-fail-create', title: 'FAILING', icon: null },
  { type: 'stub-fail-update', title: 'FAILING', icon: null },
  { type: 'stub-fail-destroy', title: 'FAILING', icon: null },
];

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

let layoutGuard: LayoutEndpointMock | undefined;

test.beforeEach(async ({ page }) => {
  layoutGuard = await mockLayoutEndpoint(page, () => ({ status: SERVER_ERROR_STATUS, body: '' }));
});

test('opens the assignment dialog for slot 0 and lists the registry plugins in order with Empty last', async ({
  page,
}) => {
  await openDeckInEditMode(page, defaultSlots());
  await openPickerForSlot(page, FIRST_SLOT_INDEX);

  const dialog = page.getByRole('dialog', { name: 'Assign slot 1' });
  await expect(dialog).toBeVisible();
  await expect(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`)).toHaveText('Assign slot 1');

  const reports = (await readPickerOptions(page)).map((report) => ({
    ...report,
    iconMaskPath: report.iconMaskImage === null ? null : maskPathOf(report.iconMaskImage),
  }));
  const expectedOptions: readonly OptionExpectation[] = [
    ...PRODUCTION_OPTIONS,
    ...STUB_OPTIONS,
    { type: null, title: EMPTY_OPTION_TEXT, icon: null },
  ];
  expect(
    reports.map((report) => ({
      tag: report.tag,
      type: report.type,
      buttonType: report.buttonType,
      text: report.text,
      iconCount: report.iconCount,
      iconMaskPath: report.iconMaskPath,
      iconAriaHidden: report.iconAriaHidden,
    })),
  ).toEqual(
    expectedOptions.map((option) => ({
      tag: 'button',
      type: option.type,
      buttonType: 'button',
      text: option.title,
      iconCount: option.icon === null ? 0 : 1,
      iconMaskPath: option.icon === null ? null : `/icons/${option.icon}`,
      iconAriaHidden: option.icon === null ? null : 'true',
    })),
  );
  expect(reports).toHaveLength(OPTION_COUNT);
});

test('saves the picked Gear type with PUT /layout, closes the dialog and keeps edit mode on', async ({
  page,
}) => {
  const initialSlots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  const endpoint = await mockLayoutEndpoint(page, () => ({ body: GEAR_SLOT_ZERO_BODY }));
  const harness = await openDeckInEditMode(page, initialSlots);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);

  await gearOption(page).click();

  await expect(pickerDialog(page)).toBeHidden();
  expect(endpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: GEAR_SLOT_ZERO_BODY },
  ]);
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);

  await harness.send(
    onlineStateSnapshot({ revision: NEXT_REVISION, slots: slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE) }),
  );
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator('button-face-caption')).toHaveText(GEAR_CAPTION);
  await expect(slot.locator(GEAR_ART_TAG)).toHaveCount(1);
});

test('picks Empty to clear the slot with a null in the saved layout', async ({ page }) => {
  const clearedBody = layoutBody(emptySlots());
  const endpoint = await mockLayoutEndpoint(page, () => ({ body: clearedBody }));
  await openDeckInEditMode(page, slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  await openPickerForSlot(page, FIRST_SLOT_INDEX);

  await page.locator(`${PICKER_OPTIONS_TAG} button[${PICKER_EMPTY_ATTRIBUTE}]`).click();

  await expect(pickerDialog(page)).toBeHidden();
  expect(endpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: clearedBody },
  ]);
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
});

test('opens the picker for slot 1 with heading Assign slot 2 and saves the type at index 1', async ({
  page,
}) => {
  const expectedSlots = defaultSlots();
  expectedSlots[SECOND_SLOT_INDEX] = GEAR_TOGGLE_TYPE;
  const expectedBody = layoutBody(expectedSlots);
  const endpoint = await mockLayoutEndpoint(page, () => ({ body: expectedBody }));
  await openDeckInEditMode(page, defaultSlots());
  await expect(slotEditButton(slotAt(page, SECOND_SLOT_INDEX))).toHaveAccessibleName(
    'Assign slot 2: OTHER',
  );

  await openPickerForSlot(page, SECOND_SLOT_INDEX);
  await expect(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`)).toHaveText('Assign slot 2');

  await gearOption(page).click();

  await expect(pickerDialog(page)).toBeHidden();
  expect(endpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: expectedBody },
  ]);
  const savedSlots = parseLayoutSlots(expectedBody);
  expect(savedSlots[SECOND_SLOT_INDEX]).toBe(GEAR_TOGGLE_TYPE);
  expect(savedSlots[FIRST_SLOT_INDEX]).toBe(STUB_PROBE_TYPE);
});

test('saves the latest mirrored slots when a snapshot arrives while the picker is open', async ({
  page,
}) => {
  const latestSlots = defaultSlots();
  latestSlots[SECOND_SLOT_INDEX] = STUB_DISPLAY_TYPE;
  const expectedSlots = defaultSlots();
  expectedSlots[FIRST_SLOT_INDEX] = GEAR_TOGGLE_TYPE;
  expectedSlots[SECOND_SLOT_INDEX] = STUB_DISPLAY_TYPE;
  const expectedBody = layoutBody(expectedSlots);
  const endpoint = await mockLayoutEndpoint(page, () => ({ body: expectedBody }));
  const harness = await openDeckInEditMode(page, defaultSlots());
  await openPickerForSlot(page, FIRST_SLOT_INDEX);

  await harness.send(
    onlineStateSnapshot({ revision: NEXT_REVISION, slots: latestSlots }),
  );
  await expect(slotEditButton(slotAt(page, SECOND_SLOT_INDEX))).toHaveAccessibleName(
    'Assign slot 2: DISPLAY',
  );

  await gearOption(page).click();

  await expect(pickerDialog(page)).toBeHidden();
  expect(endpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: expectedBody },
  ]);
  const savedSlots = parseLayoutSlots(expectedBody);
  expect(savedSlots[SECOND_SLOT_INDEX]).toBe(STUB_DISPLAY_TYPE);
  expect(savedSlots[FIRST_SLOT_INDEX]).toBe(GEAR_TOGGLE_TYPE);
});

test.describe('with the expected server error console line', () => {
  test.use({ expectedPageErrors: [EXPECTED_SERVER_ERROR_CONSOLE_ERROR] });

  test('keeps the dialog open with an alert on a failed save and closes on a later saved pick', async ({
    page,
    pageErrors,
  }) => {
    const expectedBody = layoutBody(slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE));
    let requestIndex = 0;
    const endpoint = await mockLayoutEndpoint(page, () => {
      requestIndex += 1;
      return requestIndex === 1
        ? { status: SERVER_ERROR_STATUS, body: SERVER_ERROR_BODY }
        : { body: expectedBody };
    });
    await openDeckInEditMode(page, slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
    await openPickerForSlot(page, FIRST_SLOT_INDEX);
    const error = page.locator(`${DECK_PICKER_TAG} ${PICKER_ERROR_TAG}`);
    await expect(error).toBeHidden();

    await gearOption(page).click();

    await expect(pickerDialog(page)).toBeVisible();
    await expect(error).toBeVisible();
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(error).toHaveText(ERROR_TEXT);
    await expectDisabledOptions(page, 0);
    expect(endpoint.requests).toEqual([
      { method: 'PUT', contentType: 'application/json', body: expectedBody },
    ]);

    await gearOption(page).click();

    await expect(pickerDialog(page)).toBeHidden();
    expect(endpoint.count()).toBe(2);
    await expect
      .poll(() => pageErrors.filter((entry) => entry === EXPECTED_SERVER_ERROR_CONSOLE_ERROR).length)
      .toBe(1);

    await openPickerForSlot(page, FIRST_SLOT_INDEX);
    await expect(error).toBeHidden();
  });

  test('ignores a save answer that arrives after Escape closed the dialog', async ({
    page,
    pageErrors,
  }) => {
    const savedRelease = Promise.withResolvers<void>();
    const failedRelease = Promise.withResolvers<void>();
    let requestIndex = 0;
    const endpoint = await mockLayoutEndpoint(page, async () => {
      requestIndex += 1;
      if (requestIndex === 1) {
        await savedRelease.promise;
        return { body: layoutBody(slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE)) };
      }
      await failedRelease.promise;
      return { status: SERVER_ERROR_STATUS, body: SERVER_ERROR_BODY };
    });
    await openDeckInEditMode(page, slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
    const error = page.locator(`${DECK_PICKER_TAG} ${PICKER_ERROR_TAG}`);

    await openPickerForSlot(page, FIRST_SLOT_INDEX);
    await gearOption(page).click();
    await expect.poll(() => endpoint.count()).toBe(1);
    await expectDisabledOptions(page, OPTION_COUNT);
    await page.keyboard.press('Escape');
    await expect(pickerDialog(page)).toBeHidden();

    savedRelease.resolve();
    await page.waitForTimeout(NEGATIVE_SETTLE_MS);

    await expect(pickerDialog(page)).toBeHidden();
    await expect(error).toBeHidden();
    await expect(error).toHaveAttribute('hidden', '');
    await expectDisabledOptions(page, 0);
    await expectEditModeOn(page);
    expect(endpoint.count()).toBe(1);

    await openPickerForSlot(page, FIRST_SLOT_INDEX);
    await gearOption(page).click();
    await expect.poll(() => endpoint.count()).toBe(2);
    await expectDisabledOptions(page, OPTION_COUNT);
    await page.keyboard.press('Escape');
    await expect(pickerDialog(page)).toBeHidden();

    failedRelease.resolve();
    await page.waitForTimeout(NEGATIVE_SETTLE_MS);

    await expect(pickerDialog(page)).toBeHidden();
    await expect(error).toBeHidden();
    await expect(error).toHaveAttribute('hidden', '');
    await expectDisabledOptions(page, 0);
    await expectEditModeOn(page);
    expect(endpoint.count()).toBe(2);
    await expect
      .poll(() => pageErrors.filter((entry) => entry === EXPECTED_SERVER_ERROR_CONSOLE_ERROR).length)
      .toBe(1);
  });
});

test('disables every option while a save is in flight and sends one request for repeated clicks', async ({
  page,
}) => {
  const release = Promise.withResolvers<void>();
  const expectedBody = layoutBody(slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE));
  const endpoint = await mockLayoutEndpoint(page, async () => {
    await release.promise;
    return { body: expectedBody };
  });
  await openDeckInEditMode(page, slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const options = page.locator(`${PICKER_OPTIONS_TAG} button`);
  await expect(options).toHaveCount(OPTION_COUNT);

  await gearOption(page).click();
  await expect.poll(() => endpoint.count()).toBe(1);
  await expectDisabledOptions(page, OPTION_COUNT);

  await options.nth(2).dispatchEvent('click');
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);
  expect(endpoint.count()).toBe(1);

  release.resolve();

  await expect(pickerDialog(page)).toBeHidden();
  await expectDisabledOptions(page, 0);
  expect(endpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: expectedBody },
  ]);
});

test('closes the dialog from Close, Escape and the backdrop without a layout request', async ({
  page,
}) => {
  await openDeckInEditMode(page, defaultSlots());

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await page.locator(`${DECK_PICKER_TAG} button[${PICKER_CLOSE_ATTRIBUTE}]`).click();
  await expect(pickerDialog(page)).toBeHidden();
  await expectEditModeOn(page);

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await page.keyboard.press('Escape');
  await expect(pickerDialog(page)).toBeHidden();
  await expectEditModeOn(page);

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  const dialogBox = await boxOf(pickerDialog(page));
  await page.mouse.click(dialogBox.x + DIALOG_EDGE_INSET_PX, dialogBox.y + dialogBox.height / 2);
  await expect(pickerDialog(page)).toBeVisible();
  await page.mouse.click(BACKDROP_CLICK_X, BACKDROP_CLICK_Y);
  await expect(pickerDialog(page)).toBeHidden();
  await expectEditModeOn(page);

  expect(layoutGuardRequests()).toEqual([]);
});

test('focuses the first option on open and restores focus to the slot edit button on close', async ({
  page,
}) => {
  const endpoint = await mockLayoutEndpoint(page, () => ({
    body: layoutBody(slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE)),
  }));
  await openDeckInEditMode(page, slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE));
  const editButton = slotEditButton(slotAt(page, FIRST_SLOT_INDEX));
  const firstOption = page.locator(`${PICKER_OPTIONS_TAG} button`).first();

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await expect(firstOption).toBeFocused();
  await expect(firstOption).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, FIRST_OPTION_TYPE);

  await page.locator(`${DECK_PICKER_TAG} button[${PICKER_CLOSE_ATTRIBUTE}]`).click();

  await expect(pickerDialog(page)).toBeHidden();
  await expect(editButton).toBeFocused();

  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await expect(firstOption).toBeFocused();

  await gearOption(page).click();

  await expect(pickerDialog(page)).toBeHidden();
  await expect(editButton).toBeFocused();
  expect(endpoint.count()).toBe(1);
});

for (const viewport of VIEWPORTS) {
  test(`keeps the picker inside the viewport with readable options at ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport.size);
    await openDeckInEditMode(page, defaultSlots());
    await openPickerForSlot(page, FIRST_SLOT_INDEX);
    await expect(page.locator(`${PICKER_OPTIONS_TAG} button`)).toHaveCount(OPTION_COUNT);

    const report = await readPickerLayout(page);
    expect(isInside(report.dialog, report.viewport, BOX_TOLERANCE_PX), 'the dialog is inside the viewport').toBe(
      true,
    );
    expect(
      isInside(report.surface, report.viewport, BOX_TOLERANCE_PX),
      'the surface is inside the viewport',
    ).toBe(true);
    expect(isInside(report.surface, report.dialog, BOX_TOLERANCE_PX), 'the surface is inside the dialog').toBe(
      true,
    );
    expect(
      report.dialogScrollHeight,
      'the dialog shows no inner scroll bar',
    ).toBeLessThanOrEqual(report.dialogClientHeight);
    expect(
      report.surfaceScrollHeight,
      'the surface shows no inner vertical scroll bar',
    ).toBeLessThanOrEqual(report.surfaceClientHeight);
    expect(
      report.surfaceScrollWidth,
      'the surface shows no inner horizontal scroll bar',
    ).toBeLessThanOrEqual(report.surfaceClientWidth);

    expect(report.options).toHaveLength(OPTION_COUNT);
    for (const option of report.options) {
      const label = `option "${option.text}"`;
      expect(option.box.height, `${label} is at least ${MIN_OPTION_HEIGHT_PX} px tall`).toBeGreaterThanOrEqual(
        MIN_OPTION_HEIGHT_PX,
      );
      expect(option.scrollWidth, `${label} has no horizontal text overflow`).toBeLessThanOrEqual(
        option.clientWidth,
      );
      expect(option.scrollHeight, `${label} has no vertical text overflow`).toBeLessThanOrEqual(
        option.clientHeight,
      );
      expect(option.labelRects.length, `${label} has a rendered label`).toBeGreaterThan(0);
      for (const rect of option.labelRects) {
        expect(isInside(rect, option.box, BOX_TOLERANCE_PX), `${label} label is inside its button`).toBe(
          true,
        );
      }
      expect(isInside(option.box, report.surface, BOX_TOLERANCE_PX), `${label} is inside the surface`).toBe(
        true,
      );
    }

    const navigation = report.options.find((option) => option.text === QUANTUM_NAVIGATION_TITLE);
    expect(navigation, 'the Quantum Navigation option is present').toBeDefined();
    if (navigation === undefined) {
      throw new Error('The Quantum Navigation option is missing.');
    }
    for (const rect of navigation.labelRects) {
      expect(
        isInside(rect, navigation.box, BOX_TOLERANCE_PX),
        'the Quantum Navigation label is inside its button',
      ).toBe(true);
      expect(
        isInside(rect, report.viewport, BOX_TOLERANCE_PX),
        'the Quantum Navigation label is inside the viewport',
      ).toBe(true);
    }
  });
}

function defaultSlots(): (string | null)[] {
  const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
  slots[SECOND_SLOT_INDEX] = STUB_OTHER_TYPE;
  return slots;
}

function layoutBody(slots: readonly (string | null)[]): string {
  return JSON.stringify({ slots });
}

function parseLayoutSlots(body: string): (string | null)[] {
  return (JSON.parse(body) as { slots: (string | null)[] }).slots;
}

async function openDeckInEditMode(
  page: Page,
  slots: readonly (string | null)[],
): Promise<DeckViewHarnessSession> {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineStateSnapshot({ revision: INITIAL_REVISION, slots }));
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await enterEditMode(page);
  return harness;
}

function pickerDialog(page: Page) {
  return page.locator(`${DECK_PICKER_TAG} dialog`);
}

function gearOption(page: Page) {
  return page.locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${GEAR_TOGGLE_TYPE}"]`);
}

async function expectDisabledOptions(page: Page, expectedCount: number): Promise<void> {
  await expect(page.locator(`${PICKER_OPTIONS_TAG} button:disabled`)).toHaveCount(expectedCount);
}

async function expectEditModeOn(page: Page): Promise<void> {
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
}

function layoutGuardRequests() {
  if (layoutGuard === undefined) {
    throw new Error('The layout guard endpoint was not registered.');
  }
  return layoutGuard.requests;
}

function readPickerOptions(page: Page): Promise<OptionReport[]> {
  return page.locator(`${PICKER_OPTIONS_TAG} button`).evaluateAll(
    (buttons, selectors) =>
      buttons.map((button) => {
        const icon = button.querySelector(selectors.iconTag);
        return {
          tag: button.localName,
          type: button.getAttribute(selectors.typeAttribute),
          buttonType: button.getAttribute('type'),
          text: (button.textContent ?? '').trim(),
          iconCount: icon === null ? 0 : 1,
          iconMaskImage: icon === null ? null : getComputedStyle(icon).maskImage,
          iconMaskPath: null,
          iconAriaHidden: icon?.getAttribute(selectors.ariaHiddenAttribute) ?? null,
        };
      }),
    {
      iconTag: PICKER_ICON_TAG,
      typeAttribute: BUTTON_TYPE_ATTRIBUTE,
      ariaHiddenAttribute: 'aria-hidden',
    },
  );
}

function maskPathOf(maskImage: string): string | null {
  const match = /^url\("?(.*?)"?\)$/.exec(maskImage);
  if (match === null) {
    return null;
  }
  return new URL(match[1] ?? '').pathname;
}

function readPickerLayout(page: Page): Promise<PickerLayoutReport> {
  return page.evaluate(
    (selectors) => {
      const toBox = (rect: DOMRect): Box => ({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      });
      const dialog = document.querySelector(selectors.dialogSelector);
      const surface = document.querySelector(selectors.surfaceTag);
      if (dialog === null || surface === null) {
        throw new Error('The picker dialog or the picker surface is missing.');
      }
      return {
        viewport: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        dialog: toBox(dialog.getBoundingClientRect()),
        surface: toBox(surface.getBoundingClientRect()),
        dialogScrollHeight: dialog.scrollHeight,
        dialogClientHeight: dialog.clientHeight,
        surfaceScrollHeight: surface.scrollHeight,
        surfaceClientHeight: surface.clientHeight,
        surfaceScrollWidth: surface.scrollWidth,
        surfaceClientWidth: surface.clientWidth,
        options: Array.from(document.querySelectorAll(selectors.optionSelector)).map((button) => {
          const labelRects: Box[] = [];
          const range = document.createRange();
          const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
            if ((node.textContent ?? '').trim() === '') {
              continue;
            }
            range.selectNodeContents(node);
            for (const rect of Array.from(range.getClientRects())) {
              labelRects.push(toBox(rect));
            }
          }
          const rect = button.getBoundingClientRect();
          return {
            text: (button.textContent ?? '').trim(),
            box: toBox(rect),
            scrollWidth: button.scrollWidth,
            clientWidth: button.clientWidth,
            scrollHeight: button.scrollHeight,
            clientHeight: button.clientHeight,
            labelRects,
          };
        }),
      };
    },
    {
      dialogSelector: `${DECK_PICKER_TAG} dialog`,
      surfaceTag: PICKER_SURFACE_TAG,
      optionSelector: `${PICKER_OPTIONS_TAG} button`,
    },
  );
}
