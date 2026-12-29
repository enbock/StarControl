import { expect, test as base } from '@playwright/test';
import type { ElementHandle, JSHandle, Locator, Page } from '@playwright/test';
import type { GearDeployment } from '../../src/Core/Deck/VehicleGameState.js';
import {
  BOX_TOLERANCE_PX,
  VIEWPORTS,
  boxOf,
  intersects,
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
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  DECK_SLOT_TAG,
  FIRST_SLOT_INDEX,
  GEAR_ART_GLYPH_TAG,
  GEAR_ART_MOTION_TAG,
  GEAR_ART_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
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

interface GearStateShape {
  readonly gear: GearDeployment;
  readonly word: string;
  readonly colour: string;
  readonly glyphFile: string;
  readonly markerPoints: readonly ClipPoint[] | null;
}

type ClipPoint = readonly [number, number];

interface FocusStep {
  readonly name: string;
  readonly gear: GearDeployment | null;
  readonly faceState: string;
}

interface ArtPartReport {
  readonly ariaHidden: string | null;
  readonly display: string;
  readonly backgroundColor: string;
  readonly maskImage: string;
  readonly maskRepeat: string;
  readonly maskPosition: string;
  readonly maskSize: string;
  readonly clipPath: string;
}

interface GearFaceReport {
  readonly rootTag: string;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly accent: string;
  readonly caption: string | null;
  readonly values: readonly string[];
  readonly valueColour: string | null;
  readonly artCount: number;
  readonly artChildCount: number;
  readonly glyph: ArtPartReport | null;
  readonly motion: ArtPartReport | null;
}

interface MutationProbe {
  readonly rootRecords: MutationRecord[];
  readonly contentRecords: MutationRecord[];
  readonly slotStateRecords: MutationRecord[];
  reset(): void;
}

interface GearFaceSelectors {
  readonly buttonRootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly valueTag: string;
  readonly artTag: string;
  readonly glyphTag: string;
  readonly motionTag: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly ariaHiddenAttribute: string;
  readonly accentProperty: string;
}

const BUTTON_ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ROLE_ATTRIBUTE = 'role';
const STATUS_ROLE = 'status';
const ACCENT_PROPERTY = '--button-accent';
const RETRACTED_COLOUR = '#9fb0c2';
const DEPLOYING_COLOUR = '#fac848';
const DEPLOYED_COLOUR = '#00e6b0';
const RETRACTING_COLOUR = '#e88c28';
const SLOT_EDGE_COLOUR = '#2c3947';
const MUTED_VALUE_COLOUR = '#7d8b99';
const RETRACTED_GLYPH_FILE = 'icon_common_landing_gear.svg';
const DEPLOYED_GLYPH_FILE = 'icon_common_landing_gear_down.svg';
const NO_REPEAT = 'no-repeat';
const CENTRE_POSITION = '50% 50%';
const CONTAIN_SIZE = 'contain';
const GLYPH_DISPLAY = 'block';
const MARKER_HIDDEN_DISPLAY = 'none';
const MARKER_SHOWN_DISPLAY = 'block';
const DOWN_CHEVRON_POINTS: readonly ClipPoint[] = [
  [50, 100],
  [0, 0],
  [100, 0],
];
const UP_CHEVRON_POINTS: readonly ClipPoint[] = [
  [50, 0],
  [0, 100],
  [100, 100],
];
const UNKNOWN_STATE_WORD = 'NO DATA';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const OFFLINE_BANNER_TEXT = `${GEAR_CAPTION} ${OFFLINE_BANNER_WORD}`;
const NO_DATA_TEXT = '—';
const GEAR_COMMAND = 'gear-toggle';
const READY_FACE_STATE = 'deployed';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;

const GEAR_STATES: readonly GearStateShape[] = [
  {
    gear: 'retracted',
    word: 'RETRACTED',
    colour: RETRACTED_COLOUR,
    glyphFile: RETRACTED_GLYPH_FILE,
    markerPoints: null,
  },
  {
    gear: 'deploying',
    word: 'DEPLOYING',
    colour: DEPLOYING_COLOUR,
    glyphFile: DEPLOYED_GLYPH_FILE,
    markerPoints: DOWN_CHEVRON_POINTS,
  },
  {
    gear: 'deployed',
    word: 'DEPLOYED',
    colour: DEPLOYED_COLOUR,
    glyphFile: DEPLOYED_GLYPH_FILE,
    markerPoints: null,
  },
  {
    gear: 'retracting',
    word: 'RETRACTING',
    colour: RETRACTING_COLOUR,
    glyphFile: RETRACTED_GLYPH_FILE,
    markerPoints: UP_CHEVRON_POINTS,
  },
];

const UNAVAILABLE_CASES: readonly (readonly [string, OnlineStateSnapshotOptions])[] = [
  ['no gear', { gear: null }],
  ['no vehicle', { withVehicle: false }],
];

const FOCUS_STEPS: readonly FocusStep[] = [
  { name: 'retracting', gear: 'retracting', faceState: 'retracting' },
  { name: 'retracted', gear: 'retracted', faceState: 'retracted' },
  { name: 'deployed', gear: 'deployed', faceState: 'deployed' },
  { name: 'no gear', gear: null, faceState: 'unavailable' },
  { name: 'deployed again', gear: 'deployed', faceState: 'deployed' },
];

const FACE_SELECTORS: GearFaceSelectors = {
  buttonRootSelector: BUTTON_ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  valueTag: BUTTON_FACE_VALUE_TAG,
  artTag: GEAR_ART_TAG,
  glyphTag: GEAR_ART_GLYPH_TAG,
  motionTag: GEAR_ART_MOTION_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ARIA_LABEL_ATTRIBUTE,
  ariaHiddenAttribute: ARIA_HIDDEN_ATTRIBUTE,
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

test('shows the state art, ring colour and accessible name for every gear state', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  let revision = 1;
  for (const shape of GEAR_STATES) {
    await harness.send(gearSnapshot(revision, shape.gear));
    revision += 1;
    await expect(root, shape.gear).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.gear);
    await expect(slot, shape.gear).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
    await expect(root, shape.gear).toHaveAttribute('type', 'button');

    const face = await readGearFace(slot);
    expect(face.rootTag, shape.gear).toBe('button');
    expect(face.caption, shape.gear).toBe(GEAR_CAPTION);
    expect(face.accessibleName, shape.gear).toBe(`${GEAR_CAPTION} ${shape.word}`);
    expect(face.accent, shape.gear).toBe(shape.colour);
    expect(face.values, shape.gear).toEqual([]);

    const glyph = face.glyph;
    const motion = face.motion;
    if (glyph === null || motion === null) {
      throw new Error(`The ${shape.gear} gear art is missing its glyph or motion marker.`);
    }
    expect(glyph.ariaHidden, shape.gear).toBe(ARIA_HIDDEN_VALUE);
    expect(motion.ariaHidden, shape.gear).toBe(ARIA_HIDDEN_VALUE);
    expect(glyph.display, shape.gear).toBe(GLYPH_DISPLAY);
    expect(glyph.backgroundColor, shape.gear).toBe(rgbOf(shape.colour));
    expect(maskImagePath(glyph.maskImage), shape.gear).toBe(`/icons/${shape.glyphFile}`);
    expect(glyph.maskRepeat, shape.gear).toBe(NO_REPEAT);
    expect(glyph.maskPosition, shape.gear).toBe(CENTRE_POSITION);
    expect(glyph.maskSize, shape.gear).toBe(CONTAIN_SIZE);
    if (shape.markerPoints === null) {
      expect(motion.display, shape.gear).toBe(MARKER_HIDDEN_DISPLAY);
    } else {
      expect(motion.display, shape.gear).toBe(MARKER_SHOWN_DISPLAY);
      expect(polygonPoints(motion.clipPath), shape.gear).toEqual(shape.markerPoints);
      expect(motion.backgroundColor, shape.gear).toBe(rgbOf(shape.colour));
    }
  }
});

test('shows the em dash placeholder for a missing gear state and for a missing vehicle', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  let revision = 1;
  for (const [name, options] of UNAVAILABLE_CASES) {
    await harness.send(gearSnapshot(revision, READY_FACE_STATE));
    revision += 1;
    await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);

    await harness.send(onlineSnapshot(revision, options));
    revision += 1;
    await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
    await expect(root, name).toHaveAttribute('type', 'button');

    const face = await readGearFace(slot);
    expect(face.rootTag, name).toBe('button');
    expect(face.accessibleName, name).toBe(`${GEAR_CAPTION} ${UNKNOWN_STATE_WORD}`);
    expect(face.values, name).toEqual([NO_DATA_TEXT]);
    expect(face.artCount, name).toBe(0);
    expect(face.accent, name).toBe(SLOT_EDGE_COLOUR);
    expect(face.valueColour, name).toBe(rgbOf(MUTED_VALUE_COLOUR));
  }
});

test('renders the em dash placeholder from a cold start when the first snapshot has no gear state', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await harness.send(onlineSnapshot(1, { gear: null }));

  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'unavailable');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${GEAR_CAPTION} ${UNKNOWN_STATE_WORD}`);
  const face = await readGearFace(slot);
  expect(face.values).toEqual([NO_DATA_TEXT]);
  expect(face.artCount).toBe(0);
  await expect(root.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
  await expect(root.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(NO_DATA_TEXT);
});

test('lays out the gear art as a definite box at both viewports from a cold start', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(gearSnapshot(1, READY_FACE_STATE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);

  const coldContentBox = await boxOf(root.locator(BUTTON_FACE_CONTENT_TAG));
  const coldArtBox = await boxOf(root.locator(GEAR_ART_TAG));
  expect(coldArtBox.height, 'cold start: gear-art has a non-zero height').toBeGreaterThan(0);
  expect(
    sameSize(coldArtBox, coldContentBox, BOX_TOLERANCE_PX),
    'cold start: gear-art fills the content box',
  ).toBe(true);
  await expect(root.locator(GEAR_ART_GLYPH_TAG)).toHaveCount(1);

  let revision = 2;
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport.size);
    for (const shape of GEAR_STATES) {
      const label = `${viewport.name} ${shape.gear}`;
      await harness.send(gearSnapshot(revision, shape.gear));
      revision += 1;
      await expect(root, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.gear);

      const contentBox = await boxOf(root.locator(BUTTON_FACE_CONTENT_TAG));
      const artBox = await boxOf(root.locator(GEAR_ART_TAG));
      expect(artBox.height, `${label}: gear-art has a non-zero height`).toBeGreaterThan(0);
      expect(sameSize(artBox, contentBox, BOX_TOLERANCE_PX), `${label}: gear-art fills the content box`).toBe(
        true,
      );

      const glyphBox = await boxOf(root.locator(GEAR_ART_GLYPH_TAG));
      expect(glyphBox.width, `${label}: the glyph has a non-zero width`).toBeGreaterThan(0);
      expect(glyphBox.height, `${label}: the glyph has a non-zero height`).toBeGreaterThan(0);
      expect(
        Math.abs(glyphBox.width - glyphBox.height),
        `${label}: the glyph is a square`,
      ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
      expect(isInside(glyphBox, contentBox, BOX_TOLERANCE_PX), `${label}: the glyph lies inside the content box`).toBe(
        true,
      );

      if (shape.markerPoints !== null) {
        const faceBox = await boxOf(root);
        const slotBox = await boxOf(slot);
        const markerBox = await boxOf(root.locator(GEAR_ART_MOTION_TAG));
        expect(isInside(markerBox, slotBox, BOX_TOLERANCE_PX), `${label}: the marker lies inside the slot`).toBe(
          true,
        );
        expect(intersects(markerBox, glyphBox), `${label}: the marker does not intersect the glyph`).toBe(false);
        expect(
          markerBox.y,
          `${label}: the marker starts at or below the face midpoint`,
        ).toBeGreaterThanOrEqual(faceBox.y + faceBox.height / 2);
      }
    }
  }
});

test('skips every DOM write while the gear state is unchanged and writes only on art and placeholder swaps', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(gearSnapshot(1, READY_FACE_STATE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);
  const probe = await observeSnapshotWrites(slot);

  await harness.send(gearSnapshot(2, READY_FACE_STATE));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(0);
  expect(await contentWriteCount(probe)).toBe(0);

  await resetProbe(probe);
  await harness.send(gearSnapshot(3, 'retracting'));
  await awaitProcessedSnapshot(page, probe);
  expect(await rootWriteCount(probe)).toBe(2);
  expect(await contentWriteCount(probe)).toBe(0);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'retracting');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${GEAR_CAPTION} RETRACTING`);

  await resetProbe(probe);
  await harness.send(onlineSnapshot(4, { gear: null }));
  await awaitProcessedSnapshot(page, probe);
  expect(await contentWriteCount(probe)).toBeGreaterThan(0);
  const placeholder = await readGearFace(slot);
  expect(placeholder.values).toEqual([NO_DATA_TEXT]);
  expect(placeholder.artCount).toBe(0);

  await resetProbe(probe);
  await harness.send(gearSnapshot(5, READY_FACE_STATE));
  await awaitProcessedSnapshot(page, probe);
  expect(await contentWriteCount(probe)).toBeGreaterThan(0);
  const art = await readGearFace(slot);
  expect(art.values).toEqual([]);
  expect(art.artCount).toBe(1);
  expect(art.artChildCount).toBe(2);
});

test('sends one gear-toggle POST on a tap, shows no warning and moves the art on the next snapshot', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(gearSnapshot(1, READY_FACE_STATE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);

  const response = page.waitForResponse(ACTION_ROUTE);
  await root.click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);

  expect(endpoint.requests).toEqual([
    { method: 'POST', contentType: 'application/json', body: gearCommandBody() },
  ]);
  expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
  const accepted = await readGearFace(slot);
  expect(accepted.state).toBe(READY_FACE_STATE);
  expect(accepted.accessibleName).toBe(`${GEAR_CAPTION} DEPLOYED`);
  expect(accepted.motion?.display).toBe(MARKER_HIDDEN_DISPLAY);

  await harness.send(gearSnapshot(2, 'retracting'));
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'retracting');
  await expect(root).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, `${GEAR_CAPTION} RETRACTING`);
  const moved = await readGearFace(slot);
  expect(moved.accent).toBe(RETRACTING_COLOUR);
  expect(moved.motion?.display).toBe(MARKER_SHOWN_DISPLAY);
});

test('shows the status warning on a refused tap, keeps the art unchanged and clears the warning', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(gearSnapshot(1, READY_FACE_STATE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);
  const before = await readGearFace(slot);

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

  const refused = await readGearFace(slot);
  expect(refused.state).toBe(READY_FACE_STATE);
  expect(refused.accessibleName).toBe(`${GEAR_CAPTION} DEPLOYED`);
  expect(refused.glyph).toEqual(before.glyph);
  expect(refused.motion).toEqual(before.motion);

  await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
  await expect(warning).toBeVisible();
  await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });
});

test('focuses the gear button with Tab, sends on Enter and Space and keeps the focused button across every state', async ({
  page,
}) => {
  const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
  const harness = await openDeckViewHarness(page);
  await harness.send(gearSnapshot(1, READY_FACE_STATE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);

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

  const gearRequest = {
    method: 'POST',
    contentType: 'application/json',
    body: gearCommandBody(),
  };
  expect(endpoint.requests).toEqual([gearRequest, gearRequest]);
  await expect(root).toBeFocused();

  const focused = await root.elementHandle();
  if (focused === null) {
    throw new Error('The gear button has no element handle.');
  }
  let revision = 2;
  for (const step of FOCUS_STEPS) {
    await harness.send(onlineSnapshot(revision, { gear: step.gear }));
    revision += 1;
    await expect(root, step.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, step.faceState);
    expect(await isFocusedAndConnected(focused), step.name).toBe(true);
  }
});

test('shows the GEAR offline banner while offline and a fresh gear button after reconnecting', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  const slots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
  await harness.send(gearSnapshot(1, READY_FACE_STATE));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot.locator(BUTTON_ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    READY_FACE_STATE,
  );

  await harness.send(offlineStateSnapshot({ revision: 2, slots }));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
  await expect(slot.locator('button')).toHaveCount(0);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner).toHaveCount(1);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
  await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);

  await harness.send(gearSnapshot(3, READY_FACE_STATE));
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
  const root = slot.locator(BUTTON_ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, READY_FACE_STATE);
  const reconnected = await readGearFace(slot);
  expect(reconnected.rootTag).toBe('button');
  expect(reconnected.caption).toBe(GEAR_CAPTION);
  expect(reconnected.accessibleName).toBe(`${GEAR_CAPTION} DEPLOYED`);
  expect(maskImagePath(reconnected.glyph?.maskImage ?? '')).toBe(`/icons/${DEPLOYED_GLYPH_FILE}`);
});

function gearSnapshot(revision: number, gear: GearDeployment | null): OnlineStateSnapshot {
  return onlineSnapshot(revision, { gear });
}

function onlineSnapshot(
  revision: number,
  options: Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>,
): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision,
    slots: slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE),
    ...options,
  });
}

function gearCommandBody(): string {
  return `{"command":"${GEAR_COMMAND}"}`;
}

function rgbOf(hexColour: string): string {
  const red = Number.parseInt(hexColour.slice(1, 3), 16);
  const green = Number.parseInt(hexColour.slice(3, 5), 16);
  const blue = Number.parseInt(hexColour.slice(5, 7), 16);
  return `rgb(${red}, ${green}, ${blue})`;
}

function polygonPoints(clipPath: string): readonly ClipPoint[] {
  const match = /^polygon\((.*)\)$/.exec(clipPath);
  const pointList = match?.[1];
  if (pointList === undefined) {
    throw new Error(`Unexpected computed clip path: "${clipPath}".`);
  }
  return pointList.split(',').map((pointText) => {
    const [horizontal, vertical] = pointText.trim().split(/\s+/);
    const x = Number.parseFloat(horizontal ?? '');
    const y = Number.parseFloat(vertical ?? '');
    if (Number.isNaN(x) || Number.isNaN(y)) {
      throw new Error(`Unexpected computed clip path point: "${pointText}".`);
    }
    const point: ClipPoint = [x, y];
    return point;
  });
}

function maskImagePath(maskImage: string): string {
  const match = /^url\("?([^")]+)"?\)$/.exec(maskImage);
  const source = match?.[1];
  if (source === undefined) {
    throw new Error(`Unexpected computed mask image: "${maskImage}".`);
  }
  return new URL(source).pathname;
}

function readGearFace(slot: Locator): Promise<GearFaceReport> {
  return slot.evaluate((slotElement, selectors) => {
    const readPart = (scope: Element, tag: string): ArtPartReport | null => {
      const part = scope.querySelector(tag);
      if (!(part instanceof HTMLElement)) {
        return null;
      }
      const style = getComputedStyle(part);
      return {
        ariaHidden: part.getAttribute(selectors.ariaHiddenAttribute),
        display: style.display,
        backgroundColor: style.backgroundColor,
        maskImage: style.maskImage,
        maskRepeat: style.maskRepeat,
        maskPosition: style.maskPosition,
        maskSize: style.maskSize,
        clipPath: style.clipPath,
      };
    };
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The gear slot has no native button root.');
    }
    const art = root.querySelector(selectors.artTag);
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
      artCount: root.querySelectorAll(selectors.artTag).length,
      artChildCount: art?.childElementCount ?? 0,
      glyph: art === null ? null : readPart(art, selectors.glyphTag),
      motion: art === null ? null : readPart(art, selectors.motionTag),
    };
  }, FACE_SELECTORS);
}

function observeSnapshotWrites(slot: Locator): Promise<JSHandle<MutationProbe>> {
  return slot.evaluateHandle((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.buttonRootSelector);
    const content = root?.querySelector(selectors.contentTag) ?? null;
    if (!(root instanceof HTMLElement) || content === null) {
      throw new Error('The gear slot has no face root or face content element.');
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
      attributes: true,
      subtree: true,
    });
    const rootObserver = new MutationObserver((batch) => {
      rootRecords.push(...batch);
    });
    rootObserver.observe(root, {
      attributes: true,
      attributeFilter: [selectors.stateAttribute, selectors.accessibleNameAttribute],
    });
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

function isInside(inner: Box, outer: Box, tolerance: number): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.width <= outer.x + outer.width + tolerance &&
    inner.y + inner.height <= outer.y + outer.height + tolerance
  );
}

function sameSize(first: Box, second: Box, tolerance: number): boolean {
  return (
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
