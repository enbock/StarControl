import { expect, test as base } from '@playwright/test';
import type { ElementHandle, JSHandle, Locator, Page } from '@playwright/test';
import operatorModeEntryFor, {
  OPERATOR_MODE_ENTRIES,
} from '../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import type { OperatorMode } from '../../src/Core/Deck/ActorGameState.js';
import { rgbStringOf } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  VIEWPORTS,
  intersects,
  isInside,
  type Box,
} from './support/deckPage.js';
import {
  ACTION_ROUTE,
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  BUTTON_TYPE_ATTRIBUTE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  DECK_SLOT_TAG,
  FIRST_SLOT_INDEX,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  OPERATOR_ART_GLYPH_TAG,
  OPERATOR_ART_MARKER_TAG,
  OPERATOR_ART_TAG,
  SECOND_SLOT_INDEX,
  mockActionEndpoint,
  openDeckViewHarness,
  operatorModeTypeOf,
  slotAt,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
} from './support/stateSnapshots.js';

interface OperatorArtPartReport {
  readonly ariaHidden: string | null;
  readonly backgroundColor: string;
  readonly maskImage: string;
  readonly maskRepeat: string;
  readonly maskPosition: string;
  readonly maskSize: string;
  readonly visibility: string;
}

interface OperatorFaceReport {
  readonly rootTag: string;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly buttonType: string | null;
  readonly accent: string;
  readonly caption: string | null;
  readonly disabled: boolean;
  readonly inert: boolean;
  readonly ariaPressed: string | null;
  readonly artCount: number;
  readonly artChildCount: number;
  readonly glyph: OperatorArtPartReport | null;
  readonly marker: OperatorArtPartReport | null;
}

interface OperatorFaceSelectors {
  readonly buttonRootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly artTag: string;
  readonly glyphTag: string;
  readonly markerTag: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly buttonTypeAttribute: string;
  readonly ariaHiddenAttribute: string;
  readonly disabledAttribute: string;
  readonly inertAttribute: string;
  readonly pressedAttribute: string;
  readonly accentProperty: string;
}

interface OperatorFitReport {
  readonly slot: Box;
  readonly face: Box;
  readonly caption: Box;
  readonly captionLineCount: number;
  readonly content: Box;
  readonly glyph: Box;
  readonly marker: Box;
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
}

interface FocusStep {
  readonly name: string;
  readonly operatorMode: OperatorMode | null;
  readonly faceState: string;
}

interface MutationProbe {
  readonly rootRecords: MutationRecord[];
  readonly contentRecords: MutationRecord[];
  readonly slotStateRecords: MutationRecord[];
  reset(): void;
}

const BUTTON_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ROLE_ATTRIBUTE = 'role';
const STATUS_ROLE = 'status';
const ACCENT_PROPERTY = '--button-accent';
const DISABLED_ATTRIBUTE = 'disabled';
const INERT_ATTRIBUTE = 'inert';
const PRESSED_ATTRIBUTE = 'aria-pressed';
const ACTIVE_STATE = 'active';
const INACTIVE_STATE = 'inactive';
const ACTIVE_WORD = 'ACTIVE';
const INACTIVE_WORD = 'INACTIVE';
const ACTIVE_COLOUR = '#00e6b0';
const INACTIVE_COLOUR = '#9fb0c2';
const NO_REPEAT = 'no-repeat';
const CENTRE_POSITION = '50% 50%';
const CONTAIN_SIZE = 'contain';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;

const FLIGHT = operatorModeEntryFor('flight');
const COMBAT = operatorModeEntryFor('combat');

const FOCUS_STEPS: readonly FocusStep[] = [
  { name: 'inactive', operatorMode: 'combat', faceState: INACTIVE_STATE },
  { name: 'active again', operatorMode: 'flight', faceState: ACTIVE_STATE },
];

const FACE_SELECTORS: OperatorFaceSelectors = {
  buttonRootSelector: BUTTON_ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  artTag: OPERATOR_ART_TAG,
  glyphTag: OPERATOR_ART_GLYPH_TAG,
  markerTag: OPERATOR_ART_MARKER_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ARIA_LABEL_ATTRIBUTE,
  buttonTypeAttribute: BUTTON_TYPE_ATTRIBUTE,
  ariaHiddenAttribute: ARIA_HIDDEN_ATTRIBUTE,
  disabledAttribute: DISABLED_ATTRIBUTE,
  inertAttribute: INERT_ATTRIBUTE,
  pressedAttribute: PRESSED_ATTRIBUTE,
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

test('shows the active state for the reported mode and the inactive state for another mode or none', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await harness.send(flightSnapshot(1, 'flight'));

  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  await expect(root).toHaveAttribute('type', 'button');
  await expect(root).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, FLIGHT.type);
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${FLIGHT.caption} ${ACTIVE_WORD}`);

  const active = await readOperatorFace(slot);
  expect(active.rootTag).toBe('button');
  expect(active.caption).toBe(FLIGHT.caption);
  expect(active.buttonType).toBe(FLIGHT.type);
  expect(active.accent).toBe(ACTIVE_COLOUR);
  expect(active.artCount).toBe(1);
  expect(active.artChildCount).toBe(2);
  expect(active.disabled).toBe(false);
  expect(active.inert).toBe(false);
  expect(active.ariaPressed).toBeNull();
  const activeGlyph = requirePart(active, 'glyph');
  const activeMarker = requirePart(active, 'marker');
  expect(activeGlyph.ariaHidden).toBe(ARIA_HIDDEN_VALUE);
  expect(activeMarker.ariaHidden).toBe(ARIA_HIDDEN_VALUE);
  expect(activeGlyph.backgroundColor).toBe(rgbStringOf(ACTIVE_COLOUR));
  expect(activeGlyph.visibility).toBe('visible');
  expect(activeMarker.backgroundColor).toBe(rgbStringOf(ACTIVE_COLOUR));
  expect(activeMarker.visibility).toBe('visible');

  const inactiveCases: readonly (readonly [string, OperatorMode | null])[] = [
    ['another mode', 'combat'],
    ['no operator mode', null],
  ];
  let revision = 2;
  for (const [label, operatorMode] of inactiveCases) {
    await harness.send(flightSnapshot(revision, operatorMode));
    revision += 1;
    await expect(root, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
    await expect(root, label).toHaveAttribute('type', 'button');
    await expect(root, label).toHaveAttribute(
      ARIA_LABEL_ATTRIBUTE,
      `${FLIGHT.caption} ${INACTIVE_WORD}`,
    );

    const inactive = await readOperatorFace(slot);
    expect(inactive.accent, label).toBe(INACTIVE_COLOUR);
    expect(inactive.disabled, label).toBe(false);
    expect(inactive.inert, label).toBe(false);
    expect(inactive.ariaPressed, label).toBeNull();
    const inactiveGlyph = requirePart(inactive, 'glyph');
    const inactiveMarker = requirePart(inactive, 'marker');
    expect(inactiveGlyph.backgroundColor, label).toBe(rgbStringOf(INACTIVE_COLOUR));
    expect(inactiveGlyph.backgroundColor, label).toBe('rgb(159, 176, 194)');
    expect(inactiveMarker.backgroundColor, label).toBe(rgbStringOf(INACTIVE_COLOUR));
    expect(inactiveGlyph.visibility, label).toBe('visible');
    expect(inactiveMarker.visibility, label).toBe('hidden');
  }
});

test('renders the nine operator mode tiles with catalog captions, button types and distinct mask icons', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  expect(harness.servedIcons, 'a fresh harness has served no icon').toEqual([]);
  await harness.send(operatorTilesSnapshot(1));
  await expect(
    slotAt(page, OPERATOR_MODE_ENTRIES.length - 1).locator(BUTTON_ROOT_SELECTOR),
  ).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

  const captions: string[] = [];
  const maskPaths: string[] = [];
  for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
    const slot = slotAt(page, slotIndex);
    const root = slot.locator(BUTTON_ROOT_SELECTOR);
    await expect(root, entry.mode).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, entry.type);
    const face = await readOperatorFace(slot);
    expect(face.rootTag, entry.mode).toBe('button');
    expect(face.buttonType, entry.mode).toBe(entry.type);
    expect(face.caption, entry.mode).toBe(entry.caption);
    const glyph = requirePart(face, 'glyph');
    expect(glyph.ariaHidden, entry.mode).toBe(ARIA_HIDDEN_VALUE);
    expect(glyph.maskRepeat, entry.mode).toBe(NO_REPEAT);
    expect(glyph.maskPosition, entry.mode).toBe(CENTRE_POSITION);
    expect(glyph.maskSize, entry.mode).toBe(CONTAIN_SIZE);
    const maskPath = maskImagePath(glyph.maskImage);
    expect(maskPath, entry.mode).toBe(`/icons/${entry.icon}`);
    captions.push(face.caption ?? '');
    maskPaths.push(maskPath);
  }

  const tileCount = OPERATOR_MODE_ENTRIES.length;
  expect(new Set(captions).size, `the captions are pairwise distinct: ${captions.join(', ')}`).toBe(
    tileCount,
  );
  expect(
    new Set(maskPaths).size,
    `the mask paths are pairwise distinct: ${maskPaths.join(', ')}`,
  ).toBe(tileCount);
  const expectedIcons = OPERATOR_MODE_ENTRIES.map((entry) => entry.icon).sort();
  await expect.poll(() => [...harness.servedIcons].sort()).toEqual(expectedIcons);
});

test('fits the nine operator tiles at both viewports and keeps the glyph box across active and inactive', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  let revision = 1;
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport.size);
    await harness.send(operatorTilesSnapshot(revision, 'quantum-navigation'));
    revision += 1;
    await expect(
      slotAt(page, OPERATOR_MODE_ENTRIES.length - 1).locator(BUTTON_ROOT_SELECTOR),
      viewport.name,
    ).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

    const activeGlyphBoxes: Box[] = [];
    for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
      const label = `${viewport.name} ${entry.mode}`;
      const fit = await readOperatorFit(slotAt(page, slotIndex));
      expect(fit.captionLineCount, `${label}: the caption renders on one line`).toBe(1);
      expect(
        isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
        `${label}: the caption lies inside the face`,
      ).toBe(true);
      expect(fit.glyph.width, `${label}: the glyph has a non-zero width`).toBeGreaterThan(0);
      expect(fit.glyph.height, `${label}: the glyph has a non-zero height`).toBeGreaterThan(0);
      expect(
        Math.abs(fit.glyph.width - fit.glyph.height),
        `${label}: the glyph is a square`,
      ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
      expect(
        isInside(fit.glyph, fit.content, BOX_TOLERANCE_PX),
        `${label}: the glyph lies inside the content box`,
      ).toBe(true);
      expect(
        isInside(fit.marker, fit.slot, BOX_TOLERANCE_PX),
        `${label}: the marker lies inside the slot`,
      ).toBe(true);
      expect(
        intersects(fit.marker, fit.glyph),
        `${label}: the marker does not intersect the glyph`,
      ).toBe(false);
      expect(
        fit.contentScrollWidth,
        `${label}: the content has no horizontal scroll overflow`,
      ).toBeLessThanOrEqual(fit.contentClientWidth);
      expect(
        fit.contentScrollHeight,
        `${label}: the content has no vertical scroll overflow`,
      ).toBeLessThanOrEqual(fit.contentClientHeight);
      activeGlyphBoxes.push(fit.glyph);
    }

    await harness.send(operatorTilesSnapshot(revision, null));
    revision += 1;
    await expect(
      slotAt(page, OPERATOR_MODE_ENTRIES.length - 1).locator(BUTTON_ROOT_SELECTOR),
      viewport.name,
    ).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
    for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
      const label = `${viewport.name} ${entry.mode} after leaving the active state`;
      const activeGlyphBox = activeGlyphBoxes[slotIndex];
      if (activeGlyphBox === undefined) {
        throw new Error(`${label}: the glyph box of the active snapshot was not recorded.`);
      }
      const fit = await readOperatorFit(slotAt(page, slotIndex));
      expect(
        sameFrame(activeGlyphBox, fit.glyph, BOX_TOLERANCE_PX),
        `${label}: the glyph box does not move or resize`,
      ).toBe(true);
    }
  }
});

test('skips every DOM write while the operator mode is unchanged and writes root attributes only on a mode change', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(flightSnapshot(1, 'flight'));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  const probe = await observeSnapshotWrites(slot);

  await harness.send(flightSnapshot(2, 'flight'));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(0);
  expect(await contentWriteCount(probe)).toBe(0);

  await resetProbe(probe);
  await harness.send(flightSnapshot(3, 'combat'));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await rootAttributeNames(probe)).toEqual([ARIA_LABEL_ATTRIBUTE, DATA_STATE_ATTRIBUTE]);
  expect(await contentWriteCount(probe)).toBe(0);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${FLIGHT.caption} ${INACTIVE_WORD}`);
});

test('sends one operator-mode-flight POST on a tap, shows no warning and keeps the highlight until the next snapshot', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(flightAndCombatSnapshot(1, 'flight'));
  const flightSlot = slotAt(page, FIRST_SLOT_INDEX);
  const combatSlot = slotAt(page, SECOND_SLOT_INDEX);
  const flightRoot = flightSlot.locator(BUTTON_ROOT_SELECTOR);
  const combatRoot = combatSlot.locator(BUTTON_ROOT_SELECTOR);
  await expect(flightRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  await expect(combatRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

  const response = page.waitForResponse(ACTION_ROUTE);
  await flightRoot.click();
  await response;
  await page.waitForTimeout(NEGATIVE_SETTLE_MS);

  expect(endpoint.requests).toEqual([
    { method: 'POST', contentType: 'application/json', body: flightCommandBody() },
  ]);
  expect(await flightSlot.locator(ACTION_WARNING_TAG).count()).toBe(0);
  await expect(flightRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  await expect(flightRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${FLIGHT.caption} ${ACTIVE_WORD}`);
  await expect(combatRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

  await harness.send(flightAndCombatSnapshot(2, 'combat'));
  await expect(flightRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
  await expect(flightRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${FLIGHT.caption} ${INACTIVE_WORD}`);
  await expect(combatRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  await expect(combatRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${COMBAT.caption} ${ACTIVE_WORD}`);
  const flightMoved = await readOperatorFace(flightSlot);
  const combatMoved = await readOperatorFace(combatSlot);
  expect(flightMoved.accent).toBe(INACTIVE_COLOUR);
  expect(combatMoved.accent).toBe(ACTIVE_COLOUR);
});

test('shows the status warning on a refused tap, keeps the state unchanged and clears the warning', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(flightSnapshot(1, 'flight'));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  const before = await readOperatorFace(slot);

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
  expect(await readOperatorFace(slot)).toEqual(before);

  await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });
});

test('focuses the first operator button with Tab, sends on Enter and Space and keeps the focused node across state changes', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(flightSnapshot(1, 'flight'));
  const root = slotAt(page, FIRST_SLOT_INDEX).locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);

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

  const flightRequest = {
    method: 'POST',
    contentType: 'application/json',
    body: flightCommandBody(),
  };
  expect(endpoint.requests).toEqual([flightRequest, flightRequest]);
  await expect(root).toBeFocused();

  const focused = await root.elementHandle();
  if (focused === null) {
    throw new Error('The operator mode button has no element handle.');
  }
  let revision = 2;
  for (const step of FOCUS_STEPS) {
    await harness.send(flightSnapshot(revision, step.operatorMode));
    revision += 1;
    await expect(root, step.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, step.faceState);
    expect(await isFocusedAndConnected(focused), step.name).toBe(true);
  }
});

test('renders inactive from a cold start, shows the flight offline banner and a fresh active button after reconnecting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  const slots = slotsWith(FIRST_SLOT_INDEX, FLIGHT.type);

  await harness.send(flightSnapshot(1, null));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
  await expect(root).toHaveAttribute('type', 'button');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${FLIGHT.caption} ${INACTIVE_WORD}`);
  const cold = await readOperatorFace(slot);
  expect(cold.caption).toBe(FLIGHT.caption);
  expect(cold.buttonType).toBe(FLIGHT.type);
  expect(cold.accent).toBe(INACTIVE_COLOUR);
  const coldGlyph = requirePart(cold, 'glyph');
  expect(maskImagePath(coldGlyph.maskImage)).toBe(`/icons/${FLIGHT.icon}`);
  expect(coldGlyph.backgroundColor).toBe(rgbStringOf(INACTIVE_COLOUR));
  expect(requirePart(cold, 'marker').visibility).toBe('hidden');
  const coldRoot = await root.elementHandle();
  if (coldRoot === null) {
    throw new Error('The cold start operator button has no element handle.');
  }

  await harness.send(offlineStateSnapshot({ revision: 2, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expect(slot.locator('button')).toHaveCount(0);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner).toHaveCount(1);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(FLIGHT.caption);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(slot).toHaveText(`${FLIGHT.caption} ${OFFLINE_BANNER_WORD}`);
  expect(await coldRoot.evaluate((node) => node.isConnected)).toBe(false);

  await harness.send(flightSnapshot(3, 'flight'));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
  await expect(root).toHaveAttribute('type', 'button');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${FLIGHT.caption} ${ACTIVE_WORD}`);
  const reconnected = await readOperatorFace(slot);
  expect(reconnected.caption).toBe(FLIGHT.caption);
  expect(reconnected.buttonType).toBe(FLIGHT.type);
  expect(reconnected.accent).toBe(ACTIVE_COLOUR);
  expect(requirePart(reconnected, 'glyph').backgroundColor).toBe(rgbStringOf(ACTIVE_COLOUR));
  expect(requirePart(reconnected, 'marker').visibility).toBe('visible');
  expect(requirePart(reconnected, 'glyph').maskImage).toBe(coldGlyph.maskImage);
});

function flightSnapshot(revision: number, operatorMode: OperatorMode | null): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision,
    slots: slotsWith(FIRST_SLOT_INDEX, FLIGHT.type),
    operatorMode,
  });
}

function flightAndCombatSnapshot(
  revision: number,
  operatorMode: OperatorMode | null,
): OnlineStateSnapshot {
  const slots = slotsWith(FIRST_SLOT_INDEX, FLIGHT.type);
  slots[SECOND_SLOT_INDEX] = COMBAT.type;
  return onlineStateSnapshot({ revision, slots, operatorMode });
}

function operatorTilesSnapshot(
  revision: number,
  operatorMode: OperatorMode | null = null,
): OnlineStateSnapshot {
  const slots = emptySlots();
  for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
    slots[slotIndex] = entry.type;
  }
  return onlineStateSnapshot({ revision, slots, operatorMode });
}

function flightCommandBody(): string {
  return JSON.stringify({ command: operatorModeTypeOf('flight') });
}

function requirePart(face: OperatorFaceReport, part: 'glyph' | 'marker'): OperatorArtPartReport {
  const report = face[part];
  if (report === null) {
    throw new Error(`The operator mode face is missing its ${part}.`);
  }
  return report;
}

function maskImagePath(maskImage: string): string {
  const match = /^url\("?([^")]+)"?\)$/.exec(maskImage);
  const source = match?.[1];
  if (source === undefined) {
    throw new Error(`Unexpected computed mask image: "${maskImage}".`);
  }
  return new URL(source).pathname;
}

function readOperatorFace(slot: Locator): Promise<OperatorFaceReport> {
  return slot.evaluate((slotElement, selectors) => {
    const readPart = (scope: Element, tag: string): OperatorArtPartReport | null => {
      const part = scope.querySelector(tag);
      if (!(part instanceof HTMLElement)) {
        return null;
      }
      const style = getComputedStyle(part);
      return {
        ariaHidden: part.getAttribute(selectors.ariaHiddenAttribute),
        backgroundColor: style.backgroundColor,
        maskImage: style.maskImage,
        maskRepeat: style.maskRepeat,
        maskPosition: style.maskPosition,
        maskSize: style.maskSize,
        visibility: style.visibility,
      };
    };
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The operator slot has no native button root.');
    }
    const art = root.querySelector(selectors.artTag);
    const caption = root.querySelector(selectors.captionTag);
    return {
      rootTag: root.localName,
      state: root.getAttribute(selectors.stateAttribute),
      accessibleName: root.getAttribute(selectors.accessibleNameAttribute),
      buttonType: root.getAttribute(selectors.buttonTypeAttribute),
      accent: getComputedStyle(root).getPropertyValue(selectors.accentProperty).trim(),
      caption: caption?.textContent ?? null,
      disabled: root.hasAttribute(selectors.disabledAttribute),
      inert: root.hasAttribute(selectors.inertAttribute),
      ariaPressed: root.getAttribute(selectors.pressedAttribute),
      artCount: root.querySelectorAll(selectors.artTag).length,
      artChildCount: art === null ? 0 : art.childElementCount,
      glyph: art === null ? null : readPart(art, selectors.glyphTag),
      marker: art === null ? null : readPart(art, selectors.markerTag),
    };
  }, FACE_SELECTORS);
}

function readOperatorFit(slot: Locator): Promise<OperatorFitReport> {
  return slot.evaluate((slotElement, selectors) => {
    const boxOfElement = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    const content = root?.querySelector(selectors.contentTag) ?? null;
    const caption = root?.querySelector(selectors.captionTag) ?? null;
    const glyph = root?.querySelector(selectors.glyphTag) ?? null;
    const marker = root?.querySelector(selectors.markerTag) ?? null;
    if (
      !(root instanceof HTMLElement) ||
      !(content instanceof HTMLElement) ||
      !(caption instanceof HTMLElement) ||
      !(glyph instanceof HTMLElement) ||
      !(marker instanceof HTMLElement)
    ) {
      throw new Error('The operator tile is missing its face, content, caption, glyph or marker.');
    }
    const range = document.createRange();
    range.selectNodeContents(caption);
    return {
      slot: boxOfElement(slotElement),
      face: boxOfElement(root),
      caption: boxOfElement(caption),
      captionLineCount: range.getClientRects().length,
      content: boxOfElement(content),
      glyph: boxOfElement(glyph),
      marker: boxOfElement(marker),
      contentScrollWidth: content.scrollWidth,
      contentClientWidth: content.clientWidth,
      contentScrollHeight: content.scrollHeight,
      contentClientHeight: content.clientHeight,
    };
  }, FACE_SELECTORS);
}

function observeSnapshotWrites(slot: Locator): Promise<JSHandle<MutationProbe>> {
  return slot.evaluateHandle((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    const content = root?.querySelector(selectors.contentTag) ?? null;
    if (!(root instanceof HTMLElement) || content === null) {
      throw new Error('The operator slot has no face root or face content element.');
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

function rootAttributeNames(probe: JSHandle<MutationProbe>): Promise<string[]> {
  return probe.evaluate((state) =>
    state.rootRecords.map((record) => record.attributeName ?? '').sort(),
  );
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

function sameFrame(first: Box, second: Box, tolerance: number): boolean {
  return (
    Math.abs(first.x - second.x) <= tolerance &&
    Math.abs(first.y - second.y) <= tolerance &&
    Math.abs(first.width - second.width) <= tolerance &&
    Math.abs(first.height - second.height) <= tolerance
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
