import { expect, test as base } from '@playwright/test';
import type { ElementHandle, JSHandle, Locator, Page } from '@playwright/test';
import { rgbStringOf } from './support/contrast.js';
import {
  ACTION_ROUTE,
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECOUPLE_CAPTION,
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  DECK_SLOT_TAG,
  FIRST_SLOT_INDEX,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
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

interface DecoupleStateShape {
  readonly name: string;
  readonly ifcsCoupled: boolean;
  readonly faceState: string;
  readonly word: string;
  readonly colour: string;
}

interface FocusStep {
  readonly name: string;
  readonly ifcsCoupled: boolean | null;
  readonly faceState: string;
}

interface DecoupleFaceReport {
  readonly rootTag: string;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly accent: string;
  readonly caption: string | null;
  readonly values: readonly string[];
  readonly valueColour: string | null;
}

interface DecoupleFaceSelectors {
  readonly buttonRootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly valueTag: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly accentProperty: string;
}

interface MutationProbe {
  readonly rootRecords: MutationRecord[];
  readonly contentRecords: MutationRecord[];
  readonly slotStateRecords: MutationRecord[];
  reset(): void;
}

const BUTTON_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const ROLE_ATTRIBUTE = 'role';
const STATUS_ROLE = 'status';
const ACCENT_PROPERTY = '--button-accent';
const COUPLED_COLOUR = '#00e6b0';
const DECOUPLED_COLOUR = '#fac848';
const SLOT_EDGE_COLOUR = '#2c3947';
const MUTED_VALUE_COLOUR = '#7d8b99';
const COUPLED_WORD = 'COUPLED';
const DECOUPLED_WORD = 'DECOUPLED';
const NO_DATA_WORD = 'NO DATA';
const NO_DATA_TEXT = '—';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const OFFLINE_BANNER_TEXT = `${DECOUPLE_CAPTION} ${OFFLINE_BANNER_WORD}`;
const DECOUPLE_COMMAND = 'decouple-toggle';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;

const DECOUPLE_STATES: readonly DecoupleStateShape[] = [
  {
    name: 'coupled',
    ifcsCoupled: true,
    faceState: 'coupled',
    word: COUPLED_WORD,
    colour: COUPLED_COLOUR,
  },
  {
    name: 'decoupled',
    ifcsCoupled: false,
    faceState: 'decoupled',
    word: DECOUPLED_WORD,
    colour: DECOUPLED_COLOUR,
  },
];

const UNAVAILABLE_CASES: readonly (readonly [string, OnlineStateSnapshotOptions])[] = [
  ['no coupled setting', { ifcsCoupled: null }],
  ['no vehicle', { withVehicle: false }],
];

const FOCUS_STEPS: readonly FocusStep[] = [
  { name: 'coupled', ifcsCoupled: true, faceState: 'coupled' },
  { name: 'decoupled', ifcsCoupled: false, faceState: 'decoupled' },
  { name: 'no coupled setting', ifcsCoupled: null, faceState: 'unavailable' },
  { name: 'coupled again', ifcsCoupled: true, faceState: 'coupled' },
];

const FACE_SELECTORS: DecoupleFaceSelectors = {
  buttonRootSelector: BUTTON_ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  valueTag: BUTTON_FACE_VALUE_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ARIA_LABEL_ATTRIBUTE,
  accentProperty: ACCENT_PROPERTY,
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

test('shows the state word, ring colour and accessible name for coupled and decoupled', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  let revision = 1;
  for (const shape of DECOUPLE_STATES) {
    await harness.send(decoupleSnapshot(revision, shape.ifcsCoupled));
    revision += 1;
    await expect(slot, shape.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
    await expect(root, shape.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.faceState);
    await expect(root, shape.name).toHaveAttribute('type', 'button');
    await expect(root.locator(BUTTON_FACE_VALUE_TAG), shape.name).toHaveText([shape.word]);

    const face = await readDecoupleFace(slot);
    expect(face.rootTag, shape.name).toBe('button');
    expect(face.caption, shape.name).toBe(DECOUPLE_CAPTION);
    expect(face.values, shape.name).toEqual([shape.word]);
    expect(face.accessibleName, shape.name).toBe(`${DECOUPLE_CAPTION} ${shape.word}`);
    expect(face.accent, shape.name).toBe(shape.colour);
    expect(face.valueColour, shape.name).toBe(rgbStringOf(shape.colour));
  }
});

test('shows the em dash placeholder for a missing coupled setting and for a missing vehicle', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  let revision = 1;
  for (const [name, options] of UNAVAILABLE_CASES) {
    await harness.send(decoupleSnapshot(revision, true));
    revision += 1;
    await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'coupled');

    await harness.send(onlineSnapshot(revision, options));
    revision += 1;
    await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
    await expect(root, name).toHaveAttribute('type', 'button');
    await expect(root.locator(BUTTON_FACE_VALUE_TAG), name).toHaveText([NO_DATA_TEXT]);

    const face = await readDecoupleFace(slot);
    expect(face.rootTag, name).toBe('button');
    expect(face.accessibleName, name).toBe(`${DECOUPLE_CAPTION} ${NO_DATA_WORD}`);
    expect(face.values, name).toEqual([NO_DATA_TEXT]);
    expect(face.accent, name).toBe(SLOT_EDGE_COLOUR);
    expect(face.valueColour, name).toBe(rgbStringOf(MUTED_VALUE_COLOUR));
  }
});

test('renders the em dash placeholder from a cold start when the first snapshot has no coupled setting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await harness.send(onlineSnapshot(1, { ifcsCoupled: null }));

  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
  await expect(root).toHaveAttribute('type', 'button');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${DECOUPLE_CAPTION} ${NO_DATA_WORD}`);
  await expect(root.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
  await expect(root.locator(BUTTON_FACE_VALUE_TAG)).toHaveText([NO_DATA_TEXT]);
  const face = await readDecoupleFace(slot);
  expect(face.values).toEqual([NO_DATA_TEXT]);
});

test('skips every DOM write while the state is unchanged and writes root and content on a state change', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(decoupleSnapshot(1, true));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'coupled');
  const probe = await observeSnapshotWrites(slot);

  await harness.send(decoupleSnapshot(2, true));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(0);
  expect(await contentWriteCount(probe)).toBe(0);

  await resetProbe(probe);
  await harness.send(decoupleSnapshot(3, false));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await contentWriteCount(probe)).toBeGreaterThan(0);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'decoupled');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`);
  const face = await readDecoupleFace(slot);
  expect(face.values).toEqual([DECOUPLED_WORD]);
});

test('sends one decouple-toggle POST on a tap, shows no warning and moves the state on the next snapshot', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(decoupleSnapshot(1, true));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'coupled');

  const response = page.waitForResponse(ACTION_ROUTE);
  await root.click();
  await response;
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.requests).toEqual([
    { method: 'POST', contentType: 'application/json', body: decoupleCommandBody() },
  ]);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
  const accepted = await readDecoupleFace(slot);
  expect(accepted.state).toBe('coupled');
  expect(accepted.values).toEqual([COUPLED_WORD]);
  expect(accepted.accessibleName).toBe(`${DECOUPLE_CAPTION} ${COUPLED_WORD}`);
  expect(accepted.accent).toBe(COUPLED_COLOUR);
  expect(accepted.valueColour).toBe(rgbStringOf(COUPLED_COLOUR));

  await harness.send(decoupleSnapshot(2, false));
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'decoupled');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`);
  const moved = await readDecoupleFace(slot);
  expect(moved.state).toBe('decoupled');
  expect(moved.values).toEqual([DECOUPLED_WORD]);
  expect(moved.accent).toBe(DECOUPLED_COLOUR);
  expect(moved.valueColour).toBe(rgbStringOf(DECOUPLED_COLOUR));
});

test('shows the status warning on a refused tap, keeps the state unchanged and clears the warning', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(decoupleSnapshot(1, true));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'coupled');
  const before = await readDecoupleFace(slot);

  const response = page.waitForResponse(ACTION_ROUTE);
  await root.click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  expect(endpoint.count()).toBe(1);
  const warning = slot.locator(ACTION_WARNING_TAG);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveAttribute(ROLE_ATTRIBUTE, STATUS_ROLE);
  expect(await sitsOutsideTheButton(warning)).toBe(true);
  expect(await isDirectChildOfSlot(warning)).toBe(true);
  expect(await readDecoupleFace(slot)).toEqual(before);

  await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });
});

test('focuses the decouple button with Tab, sends on Enter and Space and keeps the focused button across every state', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(decoupleSnapshot(1, true));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'coupled');

  await page.keyboard.press('Tab');
  await expect(root).toBeFocused();

  const enterResponse = page.waitForResponse(ACTION_ROUTE);
  await page.keyboard.press('Enter');
  await enterResponse;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  const spaceResponse = page.waitForResponse(ACTION_ROUTE);
  await page.keyboard.press('Space');
  await spaceResponse;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  const decoupleRequest = {
    method: 'POST',
    contentType: 'application/json',
    body: decoupleCommandBody(),
  };
  expect(endpoint.requests).toEqual([decoupleRequest, decoupleRequest]);
  await expect(root).toBeFocused();

  const focused = await root.elementHandle();
  if (focused === null) {
    throw new Error('The decouple button has no element handle.');
  }
  let revision = 2;
  for (const step of FOCUS_STEPS) {
    await harness.send(decoupleSnapshot(revision, step.ifcsCoupled));
    revision += 1;
    await expect(root, step.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, step.faceState);
    expect(await isFocusedAndConnected(focused), step.name).toBe(true);
  }
});

test('shows the DECOUPLE offline banner while offline and a fresh decoupled button after reconnecting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE);
  await harness.send(decoupleSnapshot(1, true));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    'coupled',
  );

  await harness.send(offlineStateSnapshot({ revision: 2, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expect(slot.locator('button')).toHaveCount(0);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner).toHaveCount(1);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(DECOUPLE_CAPTION);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);

  await harness.send(decoupleSnapshot(3, false));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'decoupled');
  const reconnected = await readDecoupleFace(slot);
  expect(reconnected.rootTag).toBe('button');
  expect(reconnected.caption).toBe(DECOUPLE_CAPTION);
  expect(reconnected.values).toEqual([DECOUPLED_WORD]);
  expect(reconnected.accessibleName).toBe(`${DECOUPLE_CAPTION} ${DECOUPLED_WORD}`);
  expect(reconnected.accent).toBe(DECOUPLED_COLOUR);
  expect(reconnected.valueColour).toBe(rgbStringOf(DECOUPLED_COLOUR));
});

function decoupleSnapshot(revision: number, ifcsCoupled: boolean | null): OnlineStateSnapshot {
  return onlineSnapshot(revision, { ifcsCoupled });
}

function onlineSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>,
): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision,
    slots: slotsWith(FIRST_SLOT_INDEX, DECOUPLE_TOGGLE_TYPE),
    ...options,
  });
}

function decoupleCommandBody(): string {
  return `{"command":"${DECOUPLE_COMMAND}"}`;
}

function readDecoupleFace(slot: Locator): Promise<DecoupleFaceReport> {
  return slot.evaluate((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The decouple slot has no native button root.');
    }
    const values = Array.from(root.querySelectorAll(selectors.valueTag));
    const firstValue = values[0] ?? null;
    return {
      rootTag: root.localName,
      state: root.getAttribute(selectors.stateAttribute),
      accessibleName: root.getAttribute(selectors.accessibleNameAttribute),
      accent: getComputedStyle(root).getPropertyValue(selectors.accentProperty).trim(),
      caption: root.querySelector(selectors.captionTag)?.textContent ?? null,
      values: values.map((value) => value.textContent ?? ''),
      valueColour: firstValue instanceof HTMLElement ? getComputedStyle(firstValue).color : null,
    };
  }, FACE_SELECTORS);
}

function observeSnapshotWrites(slot: Locator): Promise<JSHandle<MutationProbe>> {
  return slot.evaluateHandle((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    const content = root?.querySelector(selectors.contentTag) ?? null;
    if (!(root instanceof HTMLElement) || content === null) {
      throw new Error('The decouple slot has no face root or face content element.');
    }
    const rootRecords: MutationRecord[] = [];
    const contentRecords: MutationRecord[] = [];
    const slotStateRecords: MutationRecord[] = [];
    const contentObserver = new MutationObserver((batch) => {
      contentRecords.push(...batch);
    });
    contentObserver.observe(content, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    const rootObserver = new MutationObserver((batch) => {
      rootRecords.push(...batch);
    });
    rootObserver.observe(root, { attributes: true });
    const slotObserver = new MutationObserver((batch) => {
      slotStateRecords.push(...batch);
    });
    slotObserver.observe(slotElement, {
      attributes: true,
      attributeFilter: [selectors.stateAttribute],
    });
    return {
      rootRecords,
      contentRecords,
      slotStateRecords,
      reset(): void {
        contentObserver.takeRecords();
        rootObserver.takeRecords();
        slotObserver.takeRecords();
        rootRecords.length = 0;
        contentRecords.length = 0;
        slotStateRecords.length = 0;
      },
    };
  }, FACE_SELECTORS);
}

async function awaitProcessedSnapshot(
  page: Page,
  probe: JSHandle<MutationProbe>,
): Promise<void> {
  await expect.poll(() => slotStateWriteCount(probe)).toBeGreaterThan(0);
  await drainMicrotasks(page);
}

function resetProbe(probe: JSHandle<MutationProbe>): Promise<void> {
  return probe.evaluate((state) => {
    state.reset();
  });
}

function rootWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.rootRecords.length);
}

function contentWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.contentRecords.length);
}

function slotStateWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.slotStateRecords.length);
}

function sitsOutsideTheButton(warning: Locator): Promise<boolean> {
  return warning.evaluate((element) => element.closest('button') === null);
}

function isDirectChildOfSlot(warning: Locator): Promise<boolean> {
  return warning.evaluate(
    (element, slotTag) => element.parentElement?.localName === slotTag,
    DECK_SLOT_TAG,
  );
}

function isFocusedAndConnected(element: ElementHandle): Promise<boolean> {
  return element.evaluate((node) => node.isConnected && node === document.activeElement);
}

async function drainMicrotasks(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 0);
      }),
  );
}
