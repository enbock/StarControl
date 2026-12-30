import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { GearDeployment } from '../../src/Core/Deck/VehicleGameState.js';
import { contrastOnTile, rgbStringOf, type Surface } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  GEAR_DECK_URL,
  OFFLINE_GEAR_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  boxOf,
  expectSnapshotShape,
  insetBox,
  intersects,
  isInside,
  openDeckAt,
  watchStateSocket,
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
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_ON_VALUE,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  GEAR_ART_GLYPH_TAG,
  GEAR_ART_MOTION_TAG,
  GEAR_ART_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  PICKER_OPTIONS_TAG,
  activeElementInSlot,
  anyActiveElementInSlot,
  enterEditMode,
  expectTabNeverFocusesSlots,
  leaveEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  recordActionRequests,
  slotAt,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
  type OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

type ClipPoint = readonly [number, number];
type GearFaceState = GearDeployment | 'unavailable';
type SnapshotOptions = Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>;

interface GearStateShape {
  readonly gear: GearDeployment;
  readonly word: string;
  readonly colour: string;
  readonly glyphFile: string;
  readonly marker: readonly ClipPoint[] | null;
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
  readonly rootType: string | null;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly ariaPressed: string | null;
  readonly liveRegions: readonly string[];
  readonly accent: string;
  readonly captionText: string | null;
  readonly captionColor: string | null;
  readonly values: readonly string[];
  readonly valueColor: string | null;
  readonly artCount: number;
  readonly artChildCount: number;
  readonly glyph: ArtPartReport | null;
  readonly motion: ArtPartReport | null;
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
  readonly surface: Surface;
}

interface OfflineBannerReport {
  readonly wordColor: string;
  readonly captionColor: string;
  readonly surface: Surface;
}

interface FaceSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly valueTag: string;
  readonly artTag: string;
  readonly glyphTag: string;
  readonly motionTag: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly pressedAttribute: string;
  readonly liveAttribute: string;
  readonly typeAttribute: string;
  readonly ariaHiddenAttribute: string;
  readonly accentProperty: string;
}

interface FitCheckpoint {
  readonly name: string;
  readonly state: string;
  readonly shape: GearStateShape | null;
  readonly snapshot: (revision: number) => OnlineStateSnapshot;
}

interface NamedState {
  readonly name: string;
  readonly state: string;
  readonly snapshot: (revision: number) => OnlineStateSnapshot;
}

const UP_GLYPH_FILE = 'icon_common_landing_gear.svg';
const DOWN_GLYPH_FILE = 'icon_common_landing_gear_down.svg';
const UP_MARKER_POINTS: readonly ClipPoint[] = [
  [50, 0],
  [0, 100],
  [100, 100],
];
const DOWN_MARKER_POINTS: readonly ClipPoint[] = [
  [50, 100],
  [0, 0],
  [100, 0],
];
const NO_REPEAT = 'no-repeat';
const CENTRE_POSITION = '50% 50%';
const CONTAIN_SIZE = 'contain';
const GLYPH_DISPLAY = 'block';
const MARKER_HIDDEN_DISPLAY = 'none';
const MARKER_SHOWN_DISPLAY = 'block';
const UNKNOWN_STATE_WORD = 'NO DATA';
const NO_DATA_TEXT = '—';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const OFFLINE_BANNER_TEXT = `${GEAR_CAPTION} ${OFFLINE_BANNER_WORD}`;
const UNAVAILABLE_STATE = 'unavailable';
const SLOT_EDGE_COLOUR = 'rgb(44, 57, 71)';
const MUTED_VALUE_COLOUR = 'rgb(125, 139, 153)';
const RETRACTED_COLOUR = 'rgb(159, 176, 194)';
const DEPLOYING_COLOUR = 'rgb(250, 200, 72)';
const DEPLOYED_COLOUR = 'rgb(0, 230, 176)';
const RETRACTING_COLOUR = 'rgb(232, 140, 40)';
const GEAR_COMMAND_BODY = `{"command":${JSON.stringify(GEAR_TOGGLE_TYPE)}}`;
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const OK_STATUS = 200;
const ICON_CONTENT_TYPE = 'image/svg+xml';
const SETTINGS_BUTTON_NAME = 'Settings';
const ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const ACCESSIBLE_NAME_ATTRIBUTE = 'aria-label';
const ARIA_HIDDEN_VALUE = 'true';
const CYCLE_SHAPES: readonly string[] = [
  'retracted',
  'deploying',
  'deployed',
  'retracting',
  UNAVAILABLE_STATE,
];
const GEAR_STATES: readonly GearStateShape[] = [
  {
    gear: 'retracted',
    word: 'RETRACTED',
    colour: RETRACTED_COLOUR,
    glyphFile: UP_GLYPH_FILE,
    marker: null,
  },
  {
    gear: 'deploying',
    word: 'DEPLOYING',
    colour: DEPLOYING_COLOUR,
    glyphFile: DOWN_GLYPH_FILE,
    marker: DOWN_MARKER_POINTS,
  },
  {
    gear: 'deployed',
    word: 'DEPLOYED',
    colour: DEPLOYED_COLOUR,
    glyphFile: DOWN_GLYPH_FILE,
    marker: null,
  },
  {
    gear: 'retracting',
    word: 'RETRACTING',
    colour: RETRACTING_COLOUR,
    glyphFile: UP_GLYPH_FILE,
    marker: UP_MARKER_POINTS,
  },
];
const UNAVAILABLE_CASES: readonly (readonly [string, SnapshotOptions])[] = [
  ['no gear', { gear: null }],
  ['no vehicle', { withVehicle: false }],
];
const FIT_CHECKPOINTS: readonly FitCheckpoint[] = [
  ...GEAR_STATES.map(
    (shape): FitCheckpoint => ({
      name: shape.gear,
      state: shape.gear,
      shape,
      snapshot: (revision) => gearSnapshot(revision, shape.gear),
    }),
  ),
  {
    name: UNAVAILABLE_STATE,
    state: UNAVAILABLE_STATE,
    shape: null,
    snapshot: (revision) => onlineSnapshot(revision, { gear: null }),
  },
];
const NAMED_STATES: readonly NamedState[] = [
  ...GEAR_STATES.map(
    (shape): NamedState => ({
      name: `${GEAR_CAPTION} ${shape.word}`,
      state: shape.gear,
      snapshot: (revision) => gearSnapshot(revision, shape.gear),
    }),
  ),
  {
    name: `${GEAR_CAPTION} ${UNKNOWN_STATE_WORD}`,
    state: UNAVAILABLE_STATE,
    snapshot: (revision) => onlineSnapshot(revision, { gear: null }),
  },
];
const FACE_SELECTORS: FaceSelectors = {
  rootSelector: ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  valueTag: BUTTON_FACE_VALUE_TAG,
  artTag: GEAR_ART_TAG,
  glyphTag: GEAR_ART_GLYPH_TAG,
  motionTag: GEAR_ART_MOTION_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ACCESSIBLE_NAME_ATTRIBUTE,
  pressedAttribute: 'aria-pressed',
  liveAttribute: 'aria-live',
  typeAttribute: 'type',
  ariaHiddenAttribute: 'aria-hidden',
  accentProperty: '--button-accent',
};
const TAB_PRESSES = 15;
const CYCLE_TIMEOUT_MS = 8000;
const VALUE_BUDGET_MS = 1000;
const POLL_INTERVAL_MS = 50;
const MIN_ART_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const OFFLINE_WORD_MIN_CONTRAST = 3;
const SLOT_OFFLINE_OPACITY = 0.55;
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;
const OUTLINE_STYLE = 'solid';
const OUTLINE_WIDTH = '2px';
const OUTLINE_OFFSET = '-6px';
const OUTLINE_BAND_INSET_PX = 4;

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

    test('AC 1: the four gear states show their state art, ring colour and accessible name', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      const signatures: string[] = [];
      let revision = 1;

      for (const shape of GEAR_STATES) {
        await harness.send(gearSnapshot(revision, shape.gear));
        revision += 1;
        await expect(slot, shape.gear).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(root, shape.gear).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.gear);
        await expect(root, shape.gear).toHaveAttribute('type', 'button');

        const face = await readGearFace(slot);
        expect(face.rootTag, shape.gear).toBe('button');
        expect(face.rootType, shape.gear).toBe('button');
        expect(face.state, shape.gear).toBe(shape.gear);
        expect(face.captionText, shape.gear).toBe(GEAR_CAPTION);
        expect(face.accessibleName, shape.gear).toBe(`${GEAR_CAPTION} ${shape.word}`);
        expect(face.values, shape.gear).toEqual([]);
        expect(face.artCount, shape.gear).toBe(1);
        expect(face.artChildCount, shape.gear).toBe(2);
        expect(face.glyph?.ariaHidden, shape.gear).toBe(ARIA_HIDDEN_VALUE);
        expect(face.motion?.ariaHidden, shape.gear).toBe(ARIA_HIDDEN_VALUE);

        const glyph = face.glyph;
        const motion = face.motion;
        if (glyph === null || motion === null) {
          throw new Error(`The ${shape.gear} gear art is missing its glyph or motion marker.`);
        }
        expect(maskImagePath(glyph.maskImage), shape.gear).toBe(`/icons/${shape.glyphFile}`);
        expect(glyph.maskRepeat, shape.gear).toBe(NO_REPEAT);
        expect(glyph.maskPosition, shape.gear).toBe(CENTRE_POSITION);
        expect(glyph.maskSize, shape.gear).toBe(CONTAIN_SIZE);
        expect(glyph.backgroundColor, shape.gear).toBe(shape.colour);
        expect(rgbStringOf(face.accent), shape.gear).toBe(shape.colour);
        if (shape.marker === null) {
          expect(motion.display, shape.gear).toBe(MARKER_HIDDEN_DISPLAY);
        } else {
          expect(motion.display, shape.gear).toBe(MARKER_SHOWN_DISPLAY);
          expect(polygonPoints(motion.clipPath), shape.gear).toEqual(shape.marker);
        }
        signatures.push(
          JSON.stringify([
            face.state,
            maskImagePath(glyph.maskImage),
            glyph.backgroundColor,
            markerSignature(motion),
            face.accessibleName,
          ]),
        );
      }

      expect(
        new Set(signatures).size,
        `the four states are pairwise distinct across state, glyph, colour, marker and label: ${signatures.join(' ; ')}`,
      ).toBe(GEAR_STATES.length);
    });

    test('AC 1: the art, the marker and the face fit inside the tile with readable contrast in every state', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      const slotBox = await boxOf(slot);
      let revision = 1;

      for (const checkpoint of FIT_CHECKPOINTS) {
        await harness.send(checkpoint.snapshot(revision));
        revision += 1;
        await expect(root, checkpoint.name).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          checkpoint.state,
        );

        const face = await readGearFace(slot);
        expect(face.captionText, checkpoint.name).toBe(GEAR_CAPTION);
        expect(
          face.contentScrollWidth,
          `${checkpoint.name}: the face content has no horizontal overflow`,
        ).toBeLessThanOrEqual(face.contentClientWidth);
        expect(
          face.contentScrollHeight,
          `${checkpoint.name}: the face content has no vertical overflow`,
        ).toBeLessThanOrEqual(face.contentClientHeight);
        expectCaptionContrast(face, checkpoint.name);

        const faceBox = await boxOf(root);
        expect(
          isInside(faceBox, slotBox, BOX_TOLERANCE_PX),
          `${checkpoint.name}: the face lies inside the slot`,
        ).toBe(true);

        const shape = checkpoint.shape;
        if (shape === null) {
          expect(face.values, checkpoint.name).toEqual([NO_DATA_TEXT]);
          const valueRatio = contrastOnTile(face.valueColor ?? '', face.surface);
          expect(
            valueRatio,
            `${checkpoint.name}: the value "—" contrast ${valueRatio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
          continue;
        }

        const glyph = face.glyph;
        const motion = face.motion;
        if (glyph === null || motion === null) {
          throw new Error(`${checkpoint.name}: the gear art is missing its glyph or motion marker.`);
        }
        const glyphRatio = contrastOnTile(glyph.backgroundColor, face.surface);
        expect(
          glyphRatio,
          `${checkpoint.name}: the glyph contrast ${glyphRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_ART_CONTRAST);
        const ringRatio = contrastOnTile(rgbStringOf(face.accent), face.surface);
        expect(
          ringRatio,
          `${checkpoint.name}: the ring contrast ${ringRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_ART_CONTRAST);

        const contentBox = await boxOf(root.locator(BUTTON_FACE_CONTENT_TAG));
        const artBox = await boxOf(root.locator(GEAR_ART_TAG));
        const glyphBox = await boxOf(root.locator(GEAR_ART_GLYPH_TAG));
        expect(
          isInside(glyphBox, slotBox, BOX_TOLERANCE_PX),
          `${checkpoint.name}: the glyph lies inside the slot`,
        ).toBe(true);
        expect(
          isInside(artBox, contentBox, BOX_TOLERANCE_PX),
          `${checkpoint.name}: gear-art lies inside the content box`,
        ).toBe(true);
        if (shape.marker !== null) {
          const markerBox = await boxOf(root.locator(GEAR_ART_MOTION_TAG));
          expect(
            isInside(markerBox, slotBox, BOX_TOLERANCE_PX),
            `${checkpoint.name}: the marker lies inside the slot`,
          ).toBe(true);
          expect(
            intersects(markerBox, glyphBox),
            `${checkpoint.name}: the marker does not intersect the glyph`,
          ).toBe(false);
          expect(
            markerBox.y,
            `${checkpoint.name}: the marker lies entirely below the face midpoint`,
          ).toBeGreaterThanOrEqual(faceBox.y + faceBox.height / 2);
        }
      }
    });

    test('AC 2: an accepted tap sends one gear-toggle POST and the art stays until telemetry moves it', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(gearSnapshot(1, 'deployed'));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'deployed');
      await expect(root).toHaveAttribute(ACCESSIBLE_NAME_ATTRIBUTE, `${GEAR_CAPTION} DEPLOYED`);
      const before = await readGearFace(slot);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await responsePromise;
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: GEAR_COMMAND_BODY },
      ]);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'deployed');
      await expect(root).toHaveAttribute(ACCESSIBLE_NAME_ATTRIBUTE, `${GEAR_CAPTION} DEPLOYED`);
      const after = await readGearFace(slot);
      expect(after.accessibleName, 'the accessible name stays GEAR DEPLOYED').toBe(
        `${GEAR_CAPTION} DEPLOYED`,
      );
      expect(after.state, 'the face stays deployed').toBe('deployed');
      expect(after.glyph, 'the glyph stays the deployed art').toEqual(before.glyph);
      expect(after.motion, 'the marker stays hidden').toEqual(before.motion);
      expect(after.accent, 'the ring stays the deployed colour').toBe(before.accent);

      await harness.send(gearSnapshot(2, 'retracting'));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'retracting');
      await expect(root).toHaveAttribute(ACCESSIBLE_NAME_ATTRIBUTE, `${GEAR_CAPTION} RETRACTING`);
      const moved = await readGearFace(slot);
      expect(moved.glyph?.display).toBe(GLYPH_DISPLAY);
      expect(maskImagePath(moved.glyph?.maskImage ?? '')).toBe(`/icons/${UP_GLYPH_FILE}`);
      expect(moved.motion?.display).toBe(MARKER_SHOWN_DISPLAY);
      expect(polygonPoints(moved.motion?.clipPath ?? '')).toEqual(UP_MARKER_POINTS);
    });

    test('AC 2: a refused tap shows the warning briefly and leaves the art unchanged', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(gearSnapshot(1, 'deployed'));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'deployed');
      const before = await readGearFace(slot);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await responsePromise;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);

      expect(endpoint.count()).toBe(1);
      const warning = slot.locator(ACTION_WARNING_TAG);
      await expect(warning).toBeVisible();
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(warning).toBeVisible();
      await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });

      const after = await readGearFace(slot);
      expect(after.state).toBe('deployed');
      expect(after.accessibleName).toBe(`${GEAR_CAPTION} DEPLOYED`);
      expect(after.glyph).toEqual(before.glyph);
      expect(after.motion).toEqual(before.motion);
    });

    test('AC 3: a missing gear state shows the dimmed em dash placeholder and stays a focusable native button', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      let revision = 1;

      for (const [name, options] of UNAVAILABLE_CASES) {
        await harness.send(onlineSnapshot(revision, options));
        revision += 1;
        await expect(root, name).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
        await expect(root, name).toHaveAttribute('type', 'button');
        await expect(
          root.locator(`${BUTTON_FACE_CONTENT_TAG} > ${BUTTON_FACE_VALUE_TAG}`),
          name,
        ).toHaveCount(1);

        const face = await readGearFace(slot);
        expect(face.rootTag, name).toBe('button');
        expect(face.rootType, name).toBe('button');
        expect(face.captionText, name).toBe(GEAR_CAPTION);
        expect(face.accessibleName, name).toBe(`${GEAR_CAPTION} ${UNKNOWN_STATE_WORD}`);
        expect(face.values, name).toEqual([NO_DATA_TEXT]);
        expect(face.artCount, name).toBe(0);
        expect(rgbStringOf(face.accent), name).toBe(SLOT_EDGE_COLOUR);
        expect(face.valueColor, name).toBe(MUTED_VALUE_COLOUR);
      }

      await page.keyboard.press('Tab');
      await expect(root).toBeFocused();
    });

    test('AC 3: the placeholder button sends gear-toggle on a tap and shows a refused answer as a warning', async ({
      page,
    }) => {
      let refuseNext = false;
      const endpoint = await mockActionEndpoint(page, () => ({
        body: refuseNext ? REFUSED_OUTCOME_BODY : ACCEPTED_OUTCOME_BODY,
      }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshot(1, { gear: null }));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);

      const acceptedResponse = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await acceptedResponse;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);
      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: GEAR_COMMAND_BODY },
      ]);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);

      refuseNext = true;
      const refusedResponse = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await refusedResponse;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);
      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: GEAR_COMMAND_BODY },
        { method: 'POST', contentType: 'application/json', body: GEAR_COMMAND_BODY },
      ]);

      const warning = slot.locator(ACTION_WARNING_TAG);
      await expect(warning).toBeVisible();
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(warning).toBeVisible();
      await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });

      const face = await readGearFace(slot);
      expect(face.state).toBe(UNAVAILABLE_STATE);
      expect(face.accessibleName).toBe(`${GEAR_CAPTION} ${UNKNOWN_STATE_WORD}`);
      expect(face.values).toEqual([NO_DATA_TEXT]);
      expect(face.artCount).toBe(0);
    });

    test('AC 4: the caption GEAR is present in every state, in the placeholder and on the offline banner', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      let revision = 1;

      for (const shape of GEAR_STATES) {
        await harness.send(gearSnapshot(revision, shape.gear));
        revision += 1;
        await expect(root, shape.gear).toHaveAttribute(DATA_STATE_ATTRIBUTE, shape.gear);
        await expect(slot.locator(BUTTON_FACE_CAPTION_TAG), shape.gear).toHaveText(GEAR_CAPTION);
      }

      await harness.send(onlineSnapshot(revision, { gear: null }));
      revision += 1;
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, UNAVAILABLE_STATE);
      await expect(slot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);

      const previousRoot = await root.elementHandle();
      await harness.send(
        offlineStateSnapshot({
          revision,
          slots: slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE),
        }),
      );
      revision += 1;
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
      await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
      await expect(slot.locator('button')).toHaveCount(0);
      expect(previousRoot, 'the offline slot had a button root').not.toBeNull();
      expect(
        await previousRoot.evaluate((node) => !node.isConnected),
        'the offline banner replaces the previous button',
      ).toBe(true);

      await harness.send(gearSnapshot(revision, 'deployed'));
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      const fresh = slot.locator(ROOT_SELECTOR);
      await expect(fresh).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'deployed');
      await expect(fresh).toHaveAttribute('type', 'button');
      const face = await readGearFace(slot);
      expect(face.rootTag).toBe('button');
      expect(face.captionText).toBe(GEAR_CAPTION);
      expect(face.accessibleName).toBe(`${GEAR_CAPTION} DEPLOYED`);
      expect(face.glyph?.display).toBe(GLYPH_DISPLAY);
      expect(maskImagePath(face.glyph?.maskImage ?? '')).toBe(`/icons/${DOWN_GLYPH_FILE}`);
    });

    test('Accessibility: each state names its button, the focus ring sits inside the tile and there is no live region', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await harness.send(gearSnapshot(1, 'deployed'));
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'deployed');

      await page.keyboard.press('Tab');
      await expect(root).toBeFocused();
      const slotBox = await boxOf(slot);
      let revision = 2;

      for (const entry of NAMED_STATES) {
        await harness.send(entry.snapshot(revision));
        revision += 1;
        await expect(root, entry.name).toHaveAttribute(DATA_STATE_ATTRIBUTE, entry.state);

        const namedButton = page.getByRole('button', { name: entry.name });
        await expect(namedButton, entry.name).toHaveCount(1);
        await expect(namedButton, entry.name).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          entry.state,
        );
        await expect(namedButton, entry.name).toBeFocused();

        const outline = await readOutline(root);
        expect(outline.style, `${entry.name}: outline style`).not.toBe('none');
        expect(outline.style, `${entry.name}: outline style`).toBe(OUTLINE_STYLE);
        expect(outline.width, `${entry.name}: outline width`).toBe(OUTLINE_WIDTH);
        expect(outline.offset, `${entry.name}: outline offset`).toBe(OUTLINE_OFFSET);
        const rootBox = await boxOf(root);
        expect(
          isInside(insetBox(rootBox, OUTLINE_BAND_INSET_PX), slotBox, BOX_TOLERANCE_PX),
          `${entry.name}: the outline band lies inside the slot`,
        ).toBe(true);

        const face = await readGearFace(slot);
        expect(face.ariaPressed, `${entry.name}: no aria-pressed`).toBeNull();
        expect(face.liveRegions, `${entry.name}: no aria-live on the button or its ancestors`).toEqual(
          [],
        );
      }
    });

    test('Assignment: the real deck seeds gear-toggle in slot 0 and shows the first state art within 1 s', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, GEAR_DECK_URL);
      const snapshot = await firstSnapshot;

      await expect
        .poll(() => isGearTileShowingArt(page), {
          timeout: VALUE_BUDGET_MS,
          intervals: [POLL_INTERVAL_MS],
          message:
            'The real GEAR tile shows slot state button, a demo cycle shape and the caption GEAR within 1000 ms of the first snapshot',
        })
        .toBe(true);

      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots[0]).toBe(GEAR_TOGGLE_TYPE);
      expect(snapshot.state.slots.slice(1)).toEqual(
        new Array<string | null>(SLOT_COUNT - 1).fill(null),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
      const shape = await readGearShape(page);
      expect(isCycleShape(shape), `the real GEAR tile shows a demo cycle shape: "${shape}"`).toBe(
        true,
      );
      await expectEmptySlots(page, FIRST_SLOT_INDEX + 1, SLOT_COUNT);
    });

    test('AC 1-3: the real GEAR tile walks through every shape of the demo cycle', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, GEAR_DECK_URL);
      await firstSnapshot;

      for (const shape of CYCLE_SHAPES) {
        await expect
          .poll(() => readGearShape(page), {
            timeout: CYCLE_TIMEOUT_MS,
            intervals: [POLL_INTERVAL_MS],
            message: `The real GEAR tile shows "${shape}" within one demo cycle`,
          })
          .toBe(shape);
      }
    });

    test('Icons: the server serves both landing gear glyphs as image/svg+xml', async ({ page }) => {
      for (const iconFile of [UP_GLYPH_FILE, DOWN_GLYPH_FILE]) {
        const response = await page.request.get(`${GEAR_DECK_URL}icons/${iconFile}`);
        expect(response.status(), iconFile).toBe(OK_STATUS);
        expect(response.headers()['content-type'], iconFile).toBe(ICON_CONTENT_TYPE);
      }
    });

    test('AC 2: tapping the real GEAR tile sends the gear-toggle POST, shows no warning and the art follows the demo cycle', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, GEAR_DECK_URL);
      await firstSnapshot;
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(root).toBeVisible();

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      const response = await responsePromise;
      const request = response.request();

      expect(request.method()).toBe('POST');
      expect(request.headers()['content-type']).toBe('application/json');
      expect(request.postData()).toBe(GEAR_COMMAND_BODY);
      expect(response.status()).toBe(OK_STATUS);
      expect(await response.text()).toBe(ACCEPTED_OUTCOME_BODY);

      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual(['POST /action']);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      const shapeAfterTap = await readGearShape(page);
      expect(
        isCycleShape(shapeAfterTap),
        `the art still shows a demo cycle shape after the tap: "${shapeAfterTap}"`,
      ).toBe(true);

      await expect
        .poll(
          async () => {
            const shape = await readGearShape(page);
            return shape !== shapeAfterTap && isCycleShape(shape);
          },
          {
            timeout: CYCLE_TIMEOUT_MS,
            intervals: [POLL_INTERVAL_MS],
            message: 'The real GEAR tile moves on to a further demo cycle shape after the tap',
          },
        )
        .toBe(true);
    });

    test('Keyboard order: Tab focuses the GEAR button first and the Settings button next', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, GEAR_DECK_URL);
      await firstSnapshot;
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(root).toBeVisible();

      await page.keyboard.press('Tab');
      await expect(root).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: SETTINGS_BUTTON_NAME })).toBeFocused();
    });

    test('Story 3 AC 1: the real GEAR tile shows GEAR OFFLINE without a button and ignores taps', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_GEAR_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection).toBe('offline');
      expect(snapshot.state.slots[0]).toBe(GEAR_TOGGLE_TYPE);
      expect(snapshot.state.slots.slice(1)).toEqual(
        new Array<string | null>(SLOT_COUNT - 1).fill(null),
      );

      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      const banner = slot.locator(OFFLINE_BANNER_TAG);
      await expect(banner).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveCount(1);
      await expect(banner.locator(BUTTON_FACE_VALUE_TAG)).toHaveText(OFFLINE_BANNER_WORD);
      await expect(slot).toHaveText(OFFLINE_BANNER_TEXT);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);
      await expect(slot.locator('button')).toHaveCount(0);

      const report = await readOfflineBanner(slot);
      expect(report.surface.tileOpacity).toBeCloseTo(SLOT_OFFLINE_OPACITY, 5);
      const wordRatio = contrastOnTile(report.wordColor, report.surface);
      expect(wordRatio, `OFFLINE word contrast ${wordRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        OFFLINE_WORD_MIN_CONTRAST,
      );
      const captionRatio = contrastOnTile(report.captionColor, report.surface);
      expect(captionRatio, `GEAR caption contrast ${captionRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );

      await expectEmptySlots(page, FIRST_SLOT_INDEX + 1, SLOT_COUNT);

      await slot.tap();
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await activeElementInSlot(page, FIRST_SLOT_INDEX)).toBe(false);
      expect(await anyActiveElementInSlot(page)).toBe(false);
      await expectTabNeverFocusesSlots(page, TAB_PRESSES);
    });
  });
}

test('Given the button is assigned: edit mode assigns gear-toggle to slot 0 and the tile shows the deployed gear art', async ({
  page,
}) => {
  const harness = await openDeckViewHarness(page);
  await harness.send(onlineStateSnapshot({ revision: 1, slots: emptySlots() }));
  await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);

  const assignedSlots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
  const expectedBody = JSON.stringify({ slots: assignedSlots });
  const layoutEndpoint = await mockLayoutEndpoint(page, () => ({ body: expectedBody }));
  await enterEditMode(page);
  await openPickerForSlot(page, FIRST_SLOT_INDEX);
  await page
    .locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${GEAR_TOGGLE_TYPE}"]`)
    .click();
  await expect(page.locator(`${DECK_PICKER_TAG} dialog`)).toBeHidden();
  expect(layoutEndpoint.requests).toEqual([
    { method: 'PUT', contentType: 'application/json', body: expectedBody },
  ]);
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);

  await harness.send(onlineStateSnapshot({ revision: 2, slots: assignedSlots, gear: 'deployed' }));
  const slot = slotAt(page, FIRST_SLOT_INDEX);
  await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  const root = slot.locator(ROOT_SELECTOR);
  await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, 'deployed');
  await expect(root.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
  await expect(root.locator(GEAR_ART_TAG)).toHaveCount(1);
  await expect(root.locator(GEAR_ART_GLYPH_TAG)).toHaveCount(1);

  await leaveEditMode(page);
});

function gearSnapshot(revision: number, gear: GearDeployment | null): OnlineStateSnapshot {
  return onlineSnapshot(revision, { gear });
}

function onlineSnapshot(revision: number, options: SnapshotOptions): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision,
    slots: slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE),
    ...options,
  });
}

function isCycleShape(shape: string): shape is GearFaceState {
  return CYCLE_SHAPES.includes(shape);
}

function expectCaptionContrast(face: GearFaceReport, label: string): void {
  const captionRatio = contrastOnTile(face.captionColor ?? '', face.surface);
  expect(
    captionRatio,
    `${label}: caption contrast ${captionRatio.toFixed(2)}:1`,
  ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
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
    return [x, y] as ClipPoint;
  });
}

function markerSignature(motion: ArtPartReport): string {
  if (motion.display === MARKER_HIDDEN_DISPLAY) {
    return MARKER_HIDDEN_DISPLAY;
  }
  const points = polygonPoints(motion.clipPath)
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
  return `${motion.display} ${points}`;
}

function maskImagePath(maskImage: string): string {
  const match = /^url\("?([^")]+)"?\)$/.exec(maskImage);
  const source = match?.[1];
  if (source === undefined) {
    throw new Error(`Unexpected computed mask image: "${maskImage}".`);
  }
  return new URL(source).pathname;
}

function readOutline(root: Locator): Promise<{ style: string; width: string; offset: string }> {
  return root.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset };
  });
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
    const root = slotElement.querySelector(selectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The gear slot has no native button root.');
    }
    const content = root.querySelector(selectors.contentTag);
    if (!(content instanceof HTMLElement)) {
      throw new Error(`The gear face has no <${selectors.contentTag}> element.`);
    }
    const caption = root.querySelector(selectors.captionTag);
    const art = root.querySelector(selectors.artTag);
    const values = Array.from(root.querySelectorAll(selectors.valueTag));
    const firstValue = values[0] ?? null;
    const liveRegions: string[] = [];
    let current: Element | null = root;
    while (current !== null) {
      const live = current.getAttribute(selectors.liveAttribute);
      if (live !== null) {
        liveRegions.push(`${current.localName}=${live}`);
      }
      current = current.parentElement;
    }
    const slotStyle = getComputedStyle(slotElement);
    return {
      rootTag: root.localName,
      rootType: root.getAttribute(selectors.typeAttribute),
      state: root.getAttribute(selectors.stateAttribute),
      accessibleName: root.getAttribute(selectors.accessibleNameAttribute),
      ariaPressed: root.getAttribute(selectors.pressedAttribute),
      liveRegions,
      accent: getComputedStyle(root).getPropertyValue(selectors.accentProperty).trim(),
      captionText: caption?.textContent ?? null,
      captionColor: caption instanceof HTMLElement ? getComputedStyle(caption).color : null,
      values: values.map((value) => value.textContent ?? ''),
      valueColor: firstValue instanceof HTMLElement ? getComputedStyle(firstValue).color : null,
      artCount: root.querySelectorAll(selectors.artTag).length,
      artChildCount: art instanceof HTMLElement ? art.childElementCount : 0,
      glyph: art instanceof HTMLElement ? readPart(art, selectors.glyphTag) : null,
      motion: art instanceof HTMLElement ? readPart(art, selectors.motionTag) : null,
      contentScrollWidth: content.scrollWidth,
      contentClientWidth: content.clientWidth,
      contentScrollHeight: content.scrollHeight,
      contentClientHeight: content.clientHeight,
      surface: {
        tileBackground: slotStyle.backgroundColor,
        tileOpacity: Number(slotStyle.opacity),
        pageBackground: getComputedStyle(document.body).backgroundColor,
      },
    };
  }, FACE_SELECTORS);
}

function readOfflineBanner(slot: Locator): Promise<OfflineBannerReport> {
  return slot.evaluate(
    (slotElement, tags) => {
      const banner = slotElement.querySelector(tags.banner);
      if (!(banner instanceof HTMLElement)) {
        throw new Error(`The slot has no <${tags.banner}> element.`);
      }
      const caption = banner.querySelector(tags.caption);
      const word = banner.querySelector(tags.value);
      if (!(caption instanceof HTMLElement) || !(word instanceof HTMLElement)) {
        throw new Error('The offline banner needs a caption and a value element.');
      }
      const slotStyle = getComputedStyle(slotElement);
      return {
        wordColor: getComputedStyle(word).color,
        captionColor: getComputedStyle(caption).color,
        surface: {
          tileBackground: slotStyle.backgroundColor,
          tileOpacity: Number(slotStyle.opacity),
          pageBackground: getComputedStyle(document.body).backgroundColor,
        },
      };
    },
    { banner: OFFLINE_BANNER_TAG, caption: BUTTON_FACE_CAPTION_TAG, value: BUTTON_FACE_VALUE_TAG },
  );
}

function readGearShape(page: Page): Promise<string> {
  return page.evaluate(
    (selectors) => {
      const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
      const root = slot?.querySelector(selectors.rootSelector);
      return root?.getAttribute(selectors.stateAttribute) ?? 'missing';
    },
    {
      slotIndex: FIRST_SLOT_INDEX,
      slotTag: DECK_SLOT_TAG,
      rootSelector: ROOT_SELECTOR,
      stateAttribute: DATA_STATE_ATTRIBUTE,
    },
  );
}

function isGearTileShowingArt(page: Page): Promise<boolean> {
  return page.evaluate(
    (selectors) => {
      const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
      if (
        slot === undefined ||
        slot.getAttribute(selectors.stateAttribute) !== selectors.buttonSlotState
      ) {
        return false;
      }
      const root = slot.querySelector(selectors.rootSelector);
      if (!(root instanceof HTMLElement)) {
        return false;
      }
      const state = root.getAttribute(selectors.stateAttribute) ?? '';
      const caption = root.querySelector(selectors.captionTag)?.textContent ?? '';
      return selectors.cycleShapes.includes(state) && caption === selectors.captionText;
    },
    {
      slotIndex: FIRST_SLOT_INDEX,
      slotTag: DECK_SLOT_TAG,
      rootSelector: ROOT_SELECTOR,
      stateAttribute: DATA_STATE_ATTRIBUTE,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      buttonSlotState: BUTTON_SLOT_STATE,
      cycleShapes: [...CYCLE_SHAPES],
      captionText: GEAR_CAPTION,
    },
  );
}

async function expectEmptySlots(page: Page, fromIndex: number, toIndex: number): Promise<void> {
  for (let slotIndex = fromIndex; slotIndex < toIndex; slotIndex += 1) {
    const slot = slotAt(page, slotIndex);
    await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    expect(
      await slot.evaluate((element) => element.childElementCount),
      `slot ${slotIndex} stays an empty placeholder`,
    ).toBe(0);
  }
}
