import { expect, test as base } from '@playwright/test';
import type { ElementHandle, Locator, Page } from '@playwright/test';
import createDeckButtonRegistry from '../../src/Application/Deck/View/Buttons/createDeckButtonRegistry.js';
import operatorModeEntryFor, {
  OPERATOR_MODE_BUTTON_TYPES,
  OPERATOR_MODE_ENTRIES,
} from '../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import type { OperatorMode } from '../../src/Core/Deck/ActorGameState.js';
import { contrastOnTile, rgbStringOf, type Surface } from './support/contrast.js';
import { SHARED_LAYOUT } from './support/deckServers.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_SHARED_DECK_URL,
  SHARED_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  boxListOf,
  boxOf,
  expectSnapshotShape,
  insetBox,
  intersects,
  isInside,
  openDeckAt,
  viewportMetricsOf,
  watchStateSocket,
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
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  DECK_PAGE_TAG,
  DECK_PICKER_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_INDICATOR_TAG,
  EDIT_MODE_ON_VALUE,
  EDIT_MODE_TEXT,
  FIRST_SLOT_INDEX,
  GEAR_ART_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  OPERATOR_ART_GLYPH_TAG,
  OPERATOR_ART_MARKER_TAG,
  OPERATOR_ART_TAG,
  PICKER_CLOSE_ATTRIBUTE,
  PICKER_HEADING_TAG,
  PICKER_ICON_TAG,
  PICKER_OPTIONS_TAG,
  PICKER_SURFACE_TAG,
  QUANTUM_TRAVEL_TYPE,
  SECOND_SLOT_INDEX,
  SLOT_EDIT_BUTTON_ATTRIBUTE,
  enterEditMode,
  leaveEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  recordActionRequests,
  slotAt,
  slotEditButton,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
  type OnlineStateSnapshot,
} from './support/stateSnapshots.js';

interface OperatorTileSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly artTag: string;
  readonly glyphTag: string;
  readonly markerTag: string;
  readonly typeAttribute: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly buttonTypeAttribute: string;
  readonly pressedAttribute: string;
  readonly disabledAttribute: string;
  readonly inertAttribute: string;
  readonly liveAttribute: string;
  readonly accentProperty: string;
}

interface OperatorTileReport {
  readonly rootTag: string;
  readonly rootType: string | null;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly buttonType: string | null;
  readonly ariaPressed: string | null;
  readonly liveRegions: readonly string[];
  readonly disabled: boolean;
  readonly inert: boolean;
  readonly accent: string;
  readonly captionText: string | null;
  readonly captionColor: string;
  readonly captionLineCount: number;
  readonly glyphColor: string;
  readonly glyphMaskImage: string;
  readonly markerColor: string;
  readonly markerVisibility: string;
  readonly slot: Box;
  readonly face: Box;
  readonly caption: Box;
  readonly content: Box;
  readonly glyph: Box;
  readonly marker: Box;
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
  readonly surface: Surface;
}

interface ActiveOperatorTile {
  readonly slotIndex: number;
  readonly buttonType: string;
}

interface OperatorSample {
  readonly activeTiles: readonly ActiveOperatorTile[];
}

interface OutlineReport {
  readonly style: string;
  readonly width: string;
  readonly offset: string;
}

interface ActiveTileSelectors {
  readonly slotTag: string;
  readonly rootSelector: string;
  readonly stateAttribute: string;
  readonly activeState: string;
  readonly typeAttribute: string;
}

interface PickerOptionExpectation {
  readonly type: string | null;
  readonly title: string;
  readonly icon: string | null;
}

interface PickerOptionReport {
  readonly tag: string;
  readonly optionType: string | null;
  readonly htmlType: string | null;
  readonly text: string;
  readonly iconCount: number;
  readonly iconMaskPath: string | null;
  readonly iconAriaHidden: string | null;
}

interface PickerOptionLayout {
  readonly text: string;
  readonly box: Box;
  readonly color: string;
  readonly surface: Surface;
  readonly scrollWidth: number;
  readonly clientWidth: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly labelRects: readonly Box[];
}

interface PickerLayoutReport {
  readonly dialog: Box;
  readonly surface: Box;
  readonly dialogScrollHeight: number;
  readonly dialogClientHeight: number;
  readonly surfaceScrollHeight: number;
  readonly surfaceClientHeight: number;
  readonly surfaceScrollWidth: number;
  readonly surfaceClientWidth: number;
  readonly options: readonly PickerOptionLayout[];
}

interface SlotEditReport {
  readonly editButtonCount: number;
  readonly lastChildIsEditButton: boolean;
  readonly label: string | null;
  readonly buttonType: string | null;
  readonly contentCount: number;
  readonly nonInertContentCount: number;
}

interface SlotChildReport {
  readonly tag: string;
  readonly editButton: boolean;
  readonly inert: boolean;
}

const ACTIVE_STATE = 'active';
const INACTIVE_STATE = 'inactive';
const ACTIVE_WORD = 'ACTIVE';
const INACTIVE_WORD = 'INACTIVE';
const ACTIVE_COLOUR = '#00e6b0';
const ACTIVE_GLYPH_COLOUR = 'rgb(0, 230, 176)';
const INACTIVE_COLOUR = '#9fb0c2';
const INACTIVE_GLYPH_COLOUR = 'rgb(159, 176, 194)';
const MARKER_VISIBLE = 'visible';
const MARKER_HIDDEN = 'hidden';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSED_OUTCOME_BODY = '{"status":"refused","reason":"not-available"}';
const OK_STATUS = 200;
const ROLE_ATTRIBUTE = 'role';
const STATUS_ROLE = 'status';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const PRESSED_ATTRIBUTE = 'aria-pressed';
const LIVE_ATTRIBUTE = 'aria-live';
const DISABLED_ATTRIBUTE = 'disabled';
const INERT_ATTRIBUTE = 'inert';
const TYPE_ATTRIBUTE = 'type';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ACCENT_PROPERTY = '--button-accent';
const ROOT_BUTTON_TAG = 'button';
const ROOT_SELECTOR = `${DECK_BUTTON_TAG} > ${ROOT_BUTTON_TAG}`;
const OUTLINE_STYLE = 'solid';
const OUTLINE_WIDTH = '2px';
const OUTLINE_OFFSET = '-6px';
const OUTLINE_BAND_INSET_PX = 4;
const MIN_GRAPHIC_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;
const CYCLE_TIMEOUT_MS = 8000;
const POLL_INTERVAL_MS = 50;
const OBSERVATION_WINDOW_MS = 8000;
const SAMPLE_INTERVAL_MS = 50;
const INITIAL_REVISION = 1;
const FLIGHT = operatorModeEntryFor('flight');
const COMBAT = operatorModeEntryFor('combat');
const MISSILE = operatorModeEntryFor('missile');
const SALVAGE = operatorModeEntryFor('salvage');
const MISSILE_SLOT_INDEX = OPERATOR_MODE_BUTTON_TYPES.indexOf(MISSILE.type);
const LAST_OPERATOR_SLOT_INDEX = OPERATOR_MODE_ENTRIES.length - 1;
const OPERATOR_ICON_FILES: readonly string[] = OPERATOR_MODE_ENTRIES.map((entry) => entry.icon).sort();
const OFFLINE_OPERATOR_ENTRIES = [FLIGHT, SALVAGE] as const;
const FLIGHT_COMMAND_BODY = JSON.stringify({ command: FLIGHT.type });
const THIRD_SLOT_INDEX = 2;
const FOURTH_SLOT_INDEX = 3;
const FIFTH_SLOT_INDEX = 4;
const DECK_GRID_TAG = 'deck-grid';
const SETTINGS_BUTTON_NAME = 'Settings';
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_TITLE = 'STUB';
const STUB_OTHER_TYPE = 'stub-other';
const STUB_OTHER_TITLE = 'OTHER';
const STUB_DISPLAY_TYPE = 'stub-display';
const STUB_DISPLAY_TITLE = 'DISPLAY';
const STUB_PROBE_COMMAND_BODY = '{"command":"gear-toggle"}';
const EMPTY_OPTION_TEXT = 'Empty';
const QUANTUM_NAVIGATION_TITLE = 'Quantum Navigation';
const GEAR_DEPLOYED_STATE = 'deployed';
const MIN_OPTION_HEIGHT_PX = 44;
const HARNESS_OPTION_COUNT = 20;
const SHARED_OPTION_COUNT = 13;
const DIALOG_EDGE_INSET_PX = 2;
const BACKDROP_CLICK_X = 4;
const BACKDROP_CLICK_Y = 4;
const LAYOUT_PATH = '/layout';
const LAYOUT_GUARD_STATUS = 500;
const LAYOUT_GUARD_BODY = '';

const PRODUCTION_OPTIONS: readonly PickerOptionExpectation[] = [
  { type: QUANTUM_TRAVEL_TYPE, title: 'Quantum Travel', icon: null },
  { type: GEAR_TOGGLE_TYPE, title: 'Gear', icon: null },
  { type: DECOUPLE_TOGGLE_TYPE, title: 'Decouple', icon: null },
  { type: 'operator-mode-flight', title: 'Flight', icon: 'icon_common_mode_scm_fly.svg' },
  { type: 'operator-mode-combat', title: 'Combat', icon: 'icon_common_mode_scm_gun.svg' },
  { type: 'operator-mode-turret', title: 'Turret', icon: 'icon_common_turret.svg' },
  { type: 'operator-mode-missile', title: 'Missile', icon: 'missile_bomb.svg' },
  { type: 'operator-mode-scanning', title: 'Scanning', icon: 'icon_common_mode_sca.svg' },
  { type: 'operator-mode-mining', title: 'Mining', icon: 'icon_common_mode_scm_min.svg' },
  {
    type: 'operator-mode-quantum-navigation',
    title: 'Quantum Navigation',
    icon: 'quantum_travel.svg',
  },
  { type: 'operator-mode-refuel', title: 'Refuel', icon: 'icon_services_ship2ship_refuel.svg' },
  { type: 'operator-mode-salvage', title: 'Salvage', icon: 'icon_common_mode_scm_sal.svg' },
];
const EMPTY_OPTION: PickerOptionExpectation = { type: null, title: EMPTY_OPTION_TEXT, icon: null };
const SHARED_PICKER_OPTIONS: readonly PickerOptionExpectation[] = [...PRODUCTION_OPTIONS, EMPTY_OPTION];
const STUB_OPTIONS: readonly PickerOptionExpectation[] = [
  { type: STUB_PROBE_TYPE, title: STUB_PROBE_TITLE, icon: null },
  { type: STUB_OTHER_TYPE, title: STUB_OTHER_TITLE, icon: null },
  { type: STUB_DISPLAY_TYPE, title: STUB_DISPLAY_TITLE, icon: null },
  { type: 'stub-exposed-host', title: 'EXPOSED', icon: null },
  { type: 'stub-fail-create', title: 'FAILING', icon: null },
  { type: 'stub-fail-update', title: 'FAILING', icon: null },
  { type: 'stub-fail-destroy', title: 'FAILING', icon: null },
];
const SHARED_EDIT_LABELS: readonly string[] = [
  'Assign slot 1: Quantum Travel',
  'Assign slot 2: Gear',
  'Assign slot 3: Decouple',
  'Assign slot 4: Flight',
  'Assign slot 5: Combat',
  'Assign slot 6: Turret',
  'Assign slot 7: Missile',
  'Assign slot 8: Scanning',
  'Assign slot 9: Mining',
  'Assign slot 10: Quantum Navigation',
  'Assign slot 11: Refuel',
  'Assign slot 12: Salvage',
  'Assign slot 13: empty',
  'Assign slot 14: empty',
  'Assign slot 15: empty',
];

const TILE_SELECTORS: OperatorTileSelectors = {
  rootSelector: ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  artTag: OPERATOR_ART_TAG,
  glyphTag: OPERATOR_ART_GLYPH_TAG,
  markerTag: OPERATOR_ART_MARKER_TAG,
  typeAttribute: TYPE_ATTRIBUTE,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ARIA_LABEL_ATTRIBUTE,
  buttonTypeAttribute: BUTTON_TYPE_ATTRIBUTE,
  pressedAttribute: PRESSED_ATTRIBUTE,
  disabledAttribute: DISABLED_ATTRIBUTE,
  inertAttribute: INERT_ATTRIBUTE,
  liveAttribute: LIVE_ATTRIBUTE,
  accentProperty: ACCENT_PROPERTY,
};

const ACTIVE_TILE_SELECTORS: ActiveTileSelectors = {
  slotTag: DECK_SLOT_TAG,
  rootSelector: ROOT_SELECTOR,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  activeState: ACTIVE_STATE,
  typeAttribute: BUTTON_TYPE_ATTRIBUTE,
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

test.beforeEach(async ({ page }) => {
  await mockLayoutEndpoint(page, () => ({ status: LAYOUT_GUARD_STATUS, body: LAYOUT_GUARD_BODY }));
});

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('AC 1: the nine operator mode tiles carry the catalog captions, button types and distinct mask icons', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      expect(harness.servedIcons, 'a fresh harness has served no icon').toEqual([]);
      await harness.send(operatorTilesSnapshot(INITIAL_REVISION, null));
      await expect(
        slotAt(page, LAST_OPERATOR_SLOT_INDEX).locator(ROOT_SELECTOR),
      ).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

      const captions: string[] = [];
      const maskPaths: string[] = [];
      for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
        const slot = slotAt(page, slotIndex);
        const root = slot.locator(ROOT_SELECTOR);
        await expect(root, entry.mode).toHaveCount(1);
        await expect(root, entry.mode).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, entry.type);
        await expect(root, entry.mode).toHaveAttribute(TYPE_ATTRIBUTE, ROOT_BUTTON_TAG);
        await expect(root, entry.mode).toHaveAttribute(
          ARIA_LABEL_ATTRIBUTE,
          `${entry.caption} ${INACTIVE_WORD}`,
        );
        expect(
          await slot.locator(ROOT_BUTTON_TAG).count(),
          `${entry.mode}: one native button root`,
        ).toBe(1);

        const tile = await readOperatorTile(slot);
        expect(tile.rootTag, entry.mode).toBe(ROOT_BUTTON_TAG);
        expect(tile.rootType, entry.mode).toBe(ROOT_BUTTON_TAG);
        expect(tile.state, entry.mode).toBe(INACTIVE_STATE);
        expect(tile.buttonType, entry.mode).toBe(entry.type);
        expect(tile.captionText, entry.mode).toBe(entry.caption);
        expect(tile.accessibleName, entry.mode).toBe(`${entry.caption} ${INACTIVE_WORD}`);
        expect(tile.ariaPressed, `${entry.mode}: no aria-pressed`).toBeNull();
        expect(
          tile.liveRegions,
          `${entry.mode}: no aria-live on the tile or its ancestors`,
        ).toEqual([]);
        const maskPath = maskImagePath(tile.glyphMaskImage);
        expect(maskPath, `${entry.mode}: the glyph mask uses the catalog icon`).toBe(
          `/icons/${entry.icon}`,
        );
        captions.push(tile.captionText ?? '');
        maskPaths.push(maskPath);
      }

      const tileCount = OPERATOR_MODE_ENTRIES.length;
      expect(
        new Set(captions).size,
        `the captions are pairwise distinct: ${captions.join(', ')}`,
      ).toBe(tileCount);
      expect(
        new Set(maskPaths).size,
        `the mask paths are pairwise distinct: ${maskPaths.join(', ')}`,
      ).toBe(tileCount);
      await expect
        .poll(() => [...harness.servedIcons].sort(), {
          message: 'the harness served the nine catalog icon files',
        })
        .toEqual([...OPERATOR_ICON_FILES]);
    });

    test('AC 2 / AC 4: the reported operator mode highlights only its tile and no mode leaves every tile tappable', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(operatorTilesSnapshot(INITIAL_REVISION, 'flight'));
      await expectOperatorHighlight(page, 'flight', 'flight reported');

      await harness.send(operatorTilesSnapshot(INITIAL_REVISION + 1, 'missile'));
      await expectOperatorHighlight(page, 'missile', 'missile reported');
      await expect(
        slotAt(page, MISSILE_SLOT_INDEX).locator(ROOT_SELECTOR),
        'the active operator tile is the missile tile',
      ).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);

      await harness.send(operatorTilesSnapshot(INITIAL_REVISION + 2, null));
      await expectOperatorHighlight(page, null, 'no operator mode');

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await slotAt(page, FIRST_SLOT_INDEX).locator(ROOT_SELECTOR).click();
      await responsePromise;
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: FLIGHT_COMMAND_BODY },
      ]);
      expect(await slotAt(page, FIRST_SLOT_INDEX).locator(ACTION_WARNING_TAG).count()).toBe(0);
      await expectOperatorHighlight(page, null, 'still no operator mode after the tap');
    });

    test('AC 1: the nine operator tiles fit inside the tile with readable contrast and keep the glyph box across active and inactive', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(operatorTilesSnapshot(INITIAL_REVISION, 'flight'));
      await expect(
        slotAt(page, LAST_OPERATOR_SLOT_INDEX).locator(ROOT_SELECTOR),
      ).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

      const glyphBoxes: Box[] = [];
      for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
        const tile = await readOperatorTile(slotAt(page, slotIndex));
        expect(tile.captionLineCount, `${entry.mode}: the caption renders on one line`).toBe(1);
        expect(
          isInside(tile.caption, tile.face, BOX_TOLERANCE_PX),
          `${entry.mode}: the caption lies inside the face`,
        ).toBe(true);
        expect(tile.glyph.width, `${entry.mode}: the glyph has a non-zero width`).toBeGreaterThan(0);
        expect(tile.glyph.height, `${entry.mode}: the glyph has a non-zero height`).toBeGreaterThan(0);
        expect(
          Math.abs(tile.glyph.width - tile.glyph.height),
          `${entry.mode}: the glyph is a square`,
        ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
        expect(
          isInside(tile.glyph, tile.content, BOX_TOLERANCE_PX),
          `${entry.mode}: the glyph lies inside the content box`,
        ).toBe(true);
        expect(
          isInside(tile.marker, tile.slot, BOX_TOLERANCE_PX),
          `${entry.mode}: the marker lies inside the slot`,
        ).toBe(true);
        expect(
          intersects(tile.marker, tile.glyph),
          `${entry.mode}: the marker does not intersect the glyph`,
        ).toBe(false);
        expect(
          tile.contentScrollWidth,
          `${entry.mode}: the content has no horizontal scroll overflow`,
        ).toBeLessThanOrEqual(tile.contentClientWidth);
        expect(
          tile.contentScrollHeight,
          `${entry.mode}: the content has no vertical scroll overflow`,
        ).toBeLessThanOrEqual(tile.contentClientHeight);

        const glyphRatio = contrastOnTile(tile.glyphColor, tile.surface);
        expect(
          glyphRatio,
          `${entry.mode}: glyph contrast ${glyphRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
        const markerRatio = contrastOnTile(tile.markerColor, tile.surface);
        expect(
          markerRatio,
          `${entry.mode}: marker contrast ${markerRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
        const ringRatio = contrastOnTile(rgbStringOf(tile.accent), tile.surface);
        expect(ringRatio, `${entry.mode}: ring contrast ${ringRatio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
          MIN_GRAPHIC_CONTRAST,
        );
        const captionRatio = contrastOnTile(tile.captionColor, tile.surface);
        expect(
          captionRatio,
          `${entry.mode}: caption contrast ${captionRatio.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        glyphBoxes.push(tile.glyph);
      }

      await harness.send(operatorTilesSnapshot(INITIAL_REVISION + 1, null));
      await expect(
        slotAt(page, LAST_OPERATOR_SLOT_INDEX).locator(ROOT_SELECTOR),
      ).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
      for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
        const glyphBox = glyphBoxes[slotIndex];
        if (glyphBox === undefined) {
          throw new Error(`${entry.mode}: the glyph box of the active snapshot was not recorded.`);
        }
        const tile = await readOperatorTile(slotAt(page, slotIndex));
        expect(
          sameFrame(glyphBox, tile.glyph, BOX_TOLERANCE_PX),
          `${entry.mode}: the glyph box stays the same after leaving the active state`,
        ).toBe(true);
      }
    });

    test('AC 2: the accessible name names the state, Tab focuses the tile with the inside ring and Enter and Space send one request each', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(operatorTilesSnapshot(INITIAL_REVISION, 'flight'));

      await expect(
        page.getByRole('button', { name: `${FLIGHT.caption} ${ACTIVE_WORD}` }),
        'the active flight tile is found by its accessible name',
      ).toHaveCount(1);
      await expect(
        page.getByRole('button', { name: `${FLIGHT.caption} ${INACTIVE_WORD}` }),
      ).toHaveCount(0);

      await harness.send(operatorTilesSnapshot(INITIAL_REVISION + 1, 'combat'));
      await expect(
        page.getByRole('button', { name: `${FLIGHT.caption} ${INACTIVE_WORD}` }),
        'the inactive flight tile is found by its accessible name',
      ).toHaveCount(1);
      await expect(
        page.getByRole('button', { name: `${FLIGHT.caption} ${ACTIVE_WORD}` }),
      ).toHaveCount(0);

      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await page.keyboard.press('Tab');
      await expect(root, 'Tab focuses the flight tile first').toBeFocused();

      const outline = await readOutline(root);
      expect(outline.style, 'outline style').toBe(OUTLINE_STYLE);
      expect(outline.width, 'outline width').toBe(OUTLINE_WIDTH);
      expect(outline.offset, 'outline offset').toBe(OUTLINE_OFFSET);
      const slotBox = await boxOf(slot);
      const rootBox = await boxOf(root);
      expect(
        isInside(insetBox(rootBox, OUTLINE_BAND_INSET_PX), slotBox, BOX_TOLERANCE_PX),
        'the outline band lies inside the slot',
      ).toBe(true);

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
        body: FLIGHT_COMMAND_BODY,
      };
      expect(endpoint.requests).toEqual([flightRequest, flightRequest]);
      await expect(root).toBeFocused();

      const focused = await root.elementHandle();
      if (focused === null) {
        throw new Error('The flight tile has no element handle.');
      }
      const steps: readonly (readonly [string, OperatorMode, string])[] = [
        ['still active', 'flight', ACTIVE_STATE],
        ['inactive', 'combat', INACTIVE_STATE],
        ['active again', 'flight', ACTIVE_STATE],
      ];
      let revision = INITIAL_REVISION + 2;
      for (const [label, operatorMode, state] of steps) {
        await harness.send(operatorTilesSnapshot(revision, operatorMode));
        revision += 1;
        await expect(root, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, state);
        expect(await isFocusedAndConnected(focused), label).toBe(true);
      }
    });

    test('AC 3: an accepted tap sends one operator-mode-flight POST and the highlight stays until telemetry moves it', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(flightAndCombatSnapshot(INITIAL_REVISION, 'flight'));
      const flightSlot = slotAt(page, FIRST_SLOT_INDEX);
      const combatSlot = slotAt(page, SECOND_SLOT_INDEX);
      const flightRoot = flightSlot.locator(ROOT_SELECTOR);
      const combatRoot = combatSlot.locator(ROOT_SELECTOR);
      await expect(flightRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      await expect(combatRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await flightRoot.click();
      await responsePromise;
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: FLIGHT_COMMAND_BODY },
      ]);
      expect(await flightSlot.locator(ACTION_WARNING_TAG).count()).toBe(0);
      await expect(flightRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      await expect(flightRoot).toHaveAttribute(
        ARIA_LABEL_ATTRIBUTE,
        `${FLIGHT.caption} ${ACTIVE_WORD}`,
      );
      await expect(combatRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);

      await harness.send(flightAndCombatSnapshot(INITIAL_REVISION + 1, 'combat'));
      await expect(flightRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
      await expect(flightRoot).toHaveAttribute(
        ARIA_LABEL_ATTRIBUTE,
        `${FLIGHT.caption} ${INACTIVE_WORD}`,
      );
      await expect(combatRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      await expect(combatRoot).toHaveAttribute(
        ARIA_LABEL_ATTRIBUTE,
        `${COMBAT.caption} ${ACTIVE_WORD}`,
      );
      expect(endpoint.count(), 'the tap sent exactly one request').toBe(1);
    });

    test('AC 4: a refused tap shows the warning briefly and leaves the highlight unchanged', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: REFUSED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(operatorTilesSnapshot(INITIAL_REVISION, 'flight'));
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const root = slot.locator(ROOT_SELECTOR);
      await expect(root).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      const before = await readOperatorTile(slot);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await root.click();
      await responsePromise;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);

      expect(endpoint.count()).toBe(1);
      const warning = slot.locator(ACTION_WARNING_TAG);
      await expect(warning).toBeVisible();
      await expect(warning).toHaveAttribute(ROLE_ATTRIBUTE, STATUS_ROLE);
      expect(await readOperatorTile(slot)).toEqual(before);

      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(warning).toBeVisible();
      await expect(warning).toHaveCount(0, { timeout: WARNING_GONE_TIMEOUT_MS });
      expect(await readOperatorTile(slot)).toEqual(before);
    });

    test('AC 1-4: the shared deck shows the nine operator tiles and the demo cycle highlights one mode at a time', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);

      const operatorSlotIndexes = OPERATOR_MODE_ENTRIES.map((entry) => layoutSlotIndex(entry.type));
      for (const [entryIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
        const slotIndex = operatorSlotIndexes[entryIndex];
        if (slotIndex === undefined) {
          throw new Error(`The ${entry.mode} operator slot index was not recorded.`);
        }
        const slot = slotAt(page, slotIndex);
        await expect(slot, entry.mode).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(slot.locator(ROOT_SELECTOR), entry.mode).toHaveAttribute(
          BUTTON_TYPE_ATTRIBUTE,
          entry.type,
        );
        await expect(slot.locator(BUTTON_FACE_CAPTION_TAG), entry.mode).toHaveText(entry.caption);
      }

      const samples = await collectOperatorSamples(
        page,
        operatorSlotIndexes,
        OBSERVATION_WINDOW_MS,
        SAMPLE_INTERVAL_MS,
      );
      const activeModes = new Set<OperatorMode>();
      let sawNoActiveMode = false;
      for (const sample of samples) {
        expect(
          sample.activeTiles.length,
          'at most one operator tile is active in every sample',
        ).toBeLessThanOrEqual(1);
        const activeTile = sample.activeTiles[0];
        if (activeTile === undefined) {
          sawNoActiveMode = true;
          continue;
        }
        const entry = OPERATOR_MODE_ENTRIES.find(
          (candidate) => candidate.type === activeTile.buttonType,
        );
        if (entry === undefined) {
          throw new Error(
            `The active operator tile names an unknown button type "${activeTile.buttonType}".`,
          );
        }
        expect(
          activeTile.slotIndex,
          `${entry.mode}: the active tile sits in the slot of the mode it names`,
        ).toBe(layoutSlotIndex(entry.type));
        activeModes.add(entry.mode);
      }
      expect(
        [...activeModes].sort(),
        'each of the nine operator modes is seen active within the observation window',
      ).toEqual(OPERATOR_MODE_ENTRIES.map((entry) => entry.mode).sort());
      expect(
        sawNoActiveMode,
        'the observation window sees the none shape with zero active operator tiles',
      ).toBe(true);

      const target = await waitForActiveOperatorTile(page, operatorSlotIndexes);
      const targetSlot = slotAt(page, target.slotIndex);
      const targetRoot = targetSlot.locator(ROOT_SELECTOR);
      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await targetRoot.click();
      const response = await responsePromise;
      const request = response.request();
      expect(request.method()).toBe('POST');
      expect(request.headers()['content-type']).toBe('application/json');
      expect(request.postData()).toBe(JSON.stringify({ command: target.buttonType }));
      expect(response.status()).toBe(OK_STATUS);
      expect(await response.text()).toBe(ACCEPTED_OUTCOME_BODY);

      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests).toEqual(['POST /action']);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      expect(await targetSlot.locator(ACTION_WARNING_TAG).count()).toBe(0);

      await expect
        .poll(
          async () => {
            const activeTiles = await readActiveOperatorTiles(page, operatorSlotIndexes);
            const activeTile = activeTiles[0];
            return (
              activeTiles.length === 1 &&
              activeTile !== undefined &&
              activeTile.buttonType !== target.buttonType
            );
          },
          {
            timeout: CYCLE_TIMEOUT_MS,
            intervals: [POLL_INTERVAL_MS],
            message: 'The operator highlight moves on to another mode of the demo cycle after the tap',
          },
        )
        .toBe(true);
    });

    test('AC 4: the offline shared deck shows the operator captions on OFFLINE banners without a button', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection).toBe('offline');
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);

      for (const entry of OFFLINE_OPERATOR_ENTRIES) {
        const slot = slotAt(page, layoutSlotIndex(entry.type));
        await expect(slot, entry.mode).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        const banner = slot.locator(OFFLINE_BANNER_TAG);
        await expect(banner, entry.mode).toHaveCount(1);
        await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), entry.mode).toHaveText(entry.caption);
        await expect(banner.locator(BUTTON_FACE_VALUE_TAG), entry.mode).toHaveText(
          OFFLINE_BANNER_WORD,
        );
        await expect(banner, entry.mode).toHaveText(`${entry.caption} ${OFFLINE_BANNER_WORD}`);
        await expect(slot.locator(DECK_BUTTON_TAG), entry.mode).toHaveCount(0);
        await expect(slot.locator(ROOT_BUTTON_TAG), entry.mode).toHaveCount(0);
      }
    });

    test('AC 5: Settings enters edit mode with the EDIT MODE indicator, labelled edit buttons, inert content and unchanged boxes', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = emptySlots();
      slots[FIRST_SLOT_INDEX] = STUB_PROBE_TYPE;
      slots[SECOND_SLOT_INDEX] = STUB_OTHER_TYPE;
      slots[THIRD_SLOT_INDEX] = STUB_DISPLAY_TYPE;
      slots[FOURTH_SLOT_INDEX] = FLIGHT.type;
      await harness.send(onlineStateSnapshot({ revision: INITIAL_REVISION, slots }));
      await expect(slotAt(page, FOURTH_SLOT_INDEX).locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(
        FLIGHT.caption,
      );
      const gridBefore = await boxOf(page.locator(DECK_GRID_TAG));
      const slotsBefore = await boxListOf(page.locator(DECK_SLOT_TAG));

      const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
      await expect(settingsButton).toHaveAttribute(PRESSED_ATTRIBUTE, 'false');
      await settingsButton.click();

      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
      const indicator = page.locator(EDIT_MODE_INDICATOR_TAG);
      await expect(indicator).toBeVisible();
      await expect(indicator).toHaveText(EDIT_MODE_TEXT);
      expect(await indicator.textContent()).toBe(EDIT_MODE_TEXT);
      await expect(settingsButton).toHaveAttribute(PRESSED_ATTRIBUTE, 'true');
      await expect(settingsButton).toHaveAccessibleName(SETTINGS_BUTTON_NAME);

      await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(SLOT_COUNT);
      const expectedLabels = [
        `Assign slot 1: ${STUB_PROBE_TITLE}`,
        `Assign slot 2: ${STUB_OTHER_TITLE}`,
        `Assign slot 3: ${STUB_DISPLAY_TITLE}`,
        `Assign slot 4: ${FLIGHT.title}`,
        ...Array.from(
          { length: SLOT_COUNT - FIFTH_SLOT_INDEX },
          (_unused, offset) => `Assign slot ${FIFTH_SLOT_INDEX + offset + 1}: empty`,
        ),
      ];
      const reports = await readSlotEditReports(page);
      expect(reports).toHaveLength(SLOT_COUNT);
      for (const [slotIndex, report] of reports.entries()) {
        const label = `slot index ${slotIndex}`;
        expect(report.editButtonCount, label).toBe(1);
        expect(report.lastChildIsEditButton, label).toBe(true);
        expect(report.label, label).toBe(expectedLabels[slotIndex]);
        expect(report.buttonType, label).toBe(ROOT_BUTTON_TAG);
        expect(report.nonInertContentCount, `${label}: every content child is inert`).toBe(0);
        expect(report.contentCount, label).toBe(slotIndex < FIFTH_SLOT_INDEX ? 1 : 0);
      }
      await expect(slotEditButton(slotAt(page, FIRST_SLOT_INDEX))).toHaveAccessibleName(
        'Assign slot 1: STUB',
      );
      await expect(slotEditButton(slotAt(page, FIFTH_SLOT_INDEX))).toHaveAccessibleName(
        'Assign slot 5: empty',
      );

      const gridDuring = await boxOf(page.locator(DECK_GRID_TAG));
      const slotsDuring = await boxListOf(page.locator(DECK_SLOT_TAG));
      expect(
        sameFrame(gridBefore, gridDuring, BOX_TOLERANCE_PX),
        'the grid box is unchanged in edit mode',
      ).toBe(true);
      expect(slotsDuring, 'all 15 slot boxes are still there').toHaveLength(SLOT_COUNT);
      for (const [slotIndex, slotBefore] of slotsBefore.entries()) {
        const slotDuring = slotsDuring[slotIndex];
        expect(
          slotDuring !== undefined && sameFrame(slotBefore, slotDuring, BOX_TOLERANCE_PX),
          `slot index ${slotIndex} keeps its box in edit mode`,
        ).toBe(true);
      }
    });

    test('AC 5: in edit mode a button tile sends no action and a stub, empty or offline slot opens the picker', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      await harness.send(onlineStateSnapshot({ revision: INITIAL_REVISION, slots }));
      await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      await enterEditMode(page);

      for (let slotIndex = 0; slotIndex < SLOT_COUNT; slotIndex += 1) {
        expect(
          await editButtonIsHitTarget(page, slotIndex),
          `slot index ${slotIndex}: the edit button covers the slot`,
        ).toBe(true);
      }

      const stubDialog = page.getByRole('dialog', { name: 'Assign slot 1' });
      await slotAt(page, FIRST_SLOT_INDEX).click();
      await expect(stubDialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(stubDialog).toBeHidden();

      const emptyDialog = page.getByRole('dialog', {
        name: `Assign slot ${FIFTH_SLOT_INDEX + 1}`,
      });
      await slotAt(page, FIFTH_SLOT_INDEX).click();
      await expect(emptyDialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(emptyDialog).toBeHidden();

      await harness.send(offlineStateSnapshot({ revision: INITIAL_REVISION + 1, slots }));
      await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        OFFLINE_SLOT_STATE,
      );
      await slotAt(page, FIRST_SLOT_INDEX).click();
      await expect(stubDialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(stubDialog).toBeHidden();

      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(endpoint.count()).toBe(0);
      expect(await page.locator(ACTION_WARNING_TAG).count()).toBe(0);
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
    });

    test('AC 6: the slot edit button opens the assignment picker with the registry options in order and Empty last', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION,
          slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE),
        }),
      );
      await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      await enterEditMode(page);

      await openPickerForSlot(page, FIRST_SLOT_INDEX);

      await expect(page.getByRole('dialog', { name: 'Assign slot 1' })).toBeVisible();
      await expect(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`)).toHaveText(
        'Assign slot 1',
      );
      const registryOptions = createDeckButtonRegistry()
        .plugins()
        .map((plugin) => ({ type: plugin.type, title: plugin.title, icon: plugin.icon }));
      expect(
        registryOptions,
        'the production registry lists the twelve assignable buttons in order',
      ).toEqual(PRODUCTION_OPTIONS);
      const reports = await readPickerOptions(page);
      expect(reports).toHaveLength(HARNESS_OPTION_COUNT);
      expectOptionReports(reports, [...PRODUCTION_OPTIONS, ...STUB_OPTIONS, EMPTY_OPTION]);

      await page.locator(`${DECK_PICKER_TAG} button[${PICKER_CLOSE_ATTRIBUTE}]`).click();

      await expect(pickerDialog(page)).toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
      await expect(page.locator(EDIT_MODE_INDICATOR_TAG)).toHaveText(EDIT_MODE_TEXT);
    });

    test('AC 7: picking gear-toggle saves the new slots with PUT /layout, closes the dialog and carries the latest slots to another pick', async ({
      page,
    }) => {
      const endpoint = await mockLayoutEndpoint(page, (request) => ({ body: request.body }));
      const harness = await openDeckViewHarness(page);
      const initialSlots = slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE);
      initialSlots[SECOND_SLOT_INDEX] = STUB_OTHER_TYPE;
      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION,
          slots: initialSlots,
          gear: GEAR_DEPLOYED_STATE,
        }),
      );
      await expect(slotAt(page, SECOND_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      await enterEditMode(page);

      await openPickerForSlot(page, FIRST_SLOT_INDEX);
      await pickerOption(page, GEAR_TOGGLE_TYPE).click();

      await expect(pickerDialog(page)).toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
      const firstPickSlots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
      firstPickSlots[SECOND_SLOT_INDEX] = STUB_OTHER_TYPE;
      expect(endpoint.requests).toEqual([
        { method: 'PUT', contentType: 'application/json', body: layoutBody(firstPickSlots) },
      ]);

      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION + 1,
          slots: firstPickSlots,
          gear: GEAR_DEPLOYED_STATE,
        }),
      );
      const firstRoot = slotAt(page, FIRST_SLOT_INDEX).locator(ROOT_SELECTOR);
      await expect(firstRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, GEAR_DEPLOYED_STATE);
      await expect(firstRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
      await expect(firstRoot.locator(GEAR_ART_TAG)).toHaveCount(1);
      await expect(slotEditButton(slotAt(page, FIRST_SLOT_INDEX))).toHaveAccessibleName(
        'Assign slot 1: Gear',
      );

      await openPickerForSlot(page, SECOND_SLOT_INDEX);
      const latestSlots = [...firstPickSlots];
      latestSlots[THIRD_SLOT_INDEX] = STUB_DISPLAY_TYPE;
      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION + 2,
          slots: latestSlots,
          gear: GEAR_DEPLOYED_STATE,
        }),
      );
      await expect(slotEditButton(slotAt(page, THIRD_SLOT_INDEX))).toHaveAccessibleName(
        'Assign slot 3: DISPLAY',
      );

      await pickerOption(page, GEAR_TOGGLE_TYPE).click();

      await expect(pickerDialog(page)).toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
      const secondPickSlots = [...latestSlots];
      secondPickSlots[SECOND_SLOT_INDEX] = GEAR_TOGGLE_TYPE;
      expect(endpoint.requests).toEqual([
        { method: 'PUT', contentType: 'application/json', body: layoutBody(firstPickSlots) },
        { method: 'PUT', contentType: 'application/json', body: layoutBody(secondPickSlots) },
      ]);

      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION + 3,
          slots: secondPickSlots,
          gear: GEAR_DEPLOYED_STATE,
        }),
      );
      const secondRoot = slotAt(page, SECOND_SLOT_INDEX).locator(ROOT_SELECTOR);
      await expect(secondRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, GEAR_DEPLOYED_STATE);
      await expect(secondRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(GEAR_CAPTION);
      await expect(secondRoot.locator(GEAR_ART_TAG)).toHaveCount(1);
    });

    test('AC 8: Settings leaves edit mode, clears the indicator, edit buttons and inert so a tile tap sends the action again', async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION,
          slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE),
        }),
      );
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await enterEditMode(page);

      await leaveEditMode(page);

      await expect(page.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
      const indicator = page.locator(EDIT_MODE_INDICATOR_TAG);
      await expect(indicator).toHaveText('');
      expect(await indicator.textContent()).toBe('');
      await expect(page.getByRole('button', { name: SETTINGS_BUTTON_NAME })).toHaveAttribute(
        PRESSED_ATTRIBUTE,
        'false',
      );
      await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
      expect(await readSlotChildren(slot)).toEqual([
        { tag: DECK_BUTTON_TAG, editButton: false, inert: false },
      ]);

      const responsePromise = page.waitForResponse(ACTION_ROUTE);
      await slot.locator(ROOT_SELECTOR).click();
      await responsePromise;
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);

      expect(endpoint.requests).toEqual([
        { method: 'POST', contentType: 'application/json', body: STUB_PROBE_COMMAND_BODY },
      ]);
      expect(await slot.locator(ACTION_WARNING_TAG).count()).toBe(0);
    });

    test('Picker: the assignment list fits this viewport with readable options, focuses the first option and restores focus on Escape', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(
        onlineStateSnapshot({
          revision: INITIAL_REVISION,
          slots: slotsWith(FIRST_SLOT_INDEX, STUB_PROBE_TYPE),
        }),
      );
      await expect(slotAt(page, FIRST_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      await enterEditMode(page);
      const editButton = slotEditButton(slotAt(page, FIRST_SLOT_INDEX));

      await openPickerForSlot(page, FIRST_SLOT_INDEX);

      const dialog = page.getByRole('dialog', { name: 'Assign slot 1' });
      await expect(dialog).toBeVisible();
      await expect(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`)).toHaveText(
        'Assign slot 1',
      );
      const options = page.locator(`${PICKER_OPTIONS_TAG} button`);
      await expect(options).toHaveCount(HARNESS_OPTION_COUNT);
      const firstOption = options.first();
      await expect(firstOption).toBeFocused();
      await expect(firstOption).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, QUANTUM_TRAVEL_TYPE);

      const report = await readPickerLayout(page);
      const metrics = await viewportMetricsOf(page);
      const viewport = { x: 0, y: 0, width: metrics.innerWidth, height: metrics.innerHeight };
      expect(
        isInside(report.dialog, viewport, BOX_TOLERANCE_PX),
        'the dialog is inside the viewport',
      ).toBe(true);
      expect(
        isInside(report.surface, viewport, BOX_TOLERANCE_PX),
        'the surface is inside the viewport',
      ).toBe(true);
      expect(
        isInside(report.surface, report.dialog, BOX_TOLERANCE_PX),
        'the surface is inside the dialog',
      ).toBe(true);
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

      expect(report.options).toHaveLength(HARNESS_OPTION_COUNT);
      for (const option of report.options) {
        const label = `option "${option.text}"`;
        expect(
          option.box.height,
          `${label} is at least ${MIN_OPTION_HEIGHT_PX} px tall`,
        ).toBeGreaterThanOrEqual(MIN_OPTION_HEIGHT_PX);
        expect(
          option.scrollWidth,
          `${label} has no horizontal text overflow`,
        ).toBeLessThanOrEqual(option.clientWidth);
        expect(
          option.scrollHeight,
          `${label} has no vertical text overflow`,
        ).toBeLessThanOrEqual(option.clientHeight);
        expect(option.labelRects.length, `${label} has a rendered label`).toBeGreaterThan(0);
        for (const rect of option.labelRects) {
          expect(
            isInside(rect, option.box, BOX_TOLERANCE_PX),
            `${label} label is inside its button`,
          ).toBe(true);
        }
        expect(
          isInside(option.box, report.surface, BOX_TOLERANCE_PX),
          `${label} is inside the surface`,
        ).toBe(true);
        const contrast = contrastOnTile(option.color, option.surface);
        expect(
          contrast,
          `${label} text contrast ${contrast.toFixed(2)}:1`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }

      const navigation = report.options.find((option) => option.text === QUANTUM_NAVIGATION_TITLE);
      if (navigation === undefined) {
        throw new Error('The Quantum Navigation option is missing from the picker.');
      }
      for (const rect of navigation.labelRects) {
        expect(
          isInside(rect, navigation.box, BOX_TOLERANCE_PX),
          'the Quantum Navigation label is inside its button',
        ).toBe(true);
        expect(
          isInside(rect, viewport, BOX_TOLERANCE_PX),
          'the Quantum Navigation label is inside the viewport',
        ).toBe(true);
      }

      await page.keyboard.press('Escape');

      await expect(dialog).toBeHidden();
      await expect(editButton).toBeFocused();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
    });

    test('AC 5, AC 6, AC 8: on the shared deck edit mode labels every slot, the picker lists the production buttons and closing sends no layout request', async ({
      page,
    }) => {
      const layoutRequests = recordLayoutRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);
      expect(
        SHARED_LAYOUT,
        'the shared layout assigns the twelve production buttons in registry order',
      ).toEqual([...PRODUCTION_OPTIONS.map((option) => option.type), null, null, null]);

      await enterEditMode(page);

      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
      const indicator = page.locator(EDIT_MODE_INDICATOR_TAG);
      await expect(indicator).toBeVisible();
      await expect(indicator).toHaveText(EDIT_MODE_TEXT);
      const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
      await expect(settingsButton).toHaveAttribute(PRESSED_ATTRIBUTE, 'true');
      await expect(settingsButton).toHaveAccessibleName(SETTINGS_BUTTON_NAME);

      await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(SLOT_COUNT);
      const labels = await page
        .locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)
        .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')));
      expect(labels).toEqual(SHARED_EDIT_LABELS);

      const editButton = slotEditButton(slotAt(page, FIRST_SLOT_INDEX));
      await editButton.tap();
      const dialog = page.getByRole('dialog', { name: 'Assign slot 1' });
      await expect(dialog).toBeVisible();
      await expect(page.locator(`${DECK_PICKER_TAG} ${PICKER_HEADING_TAG}`)).toHaveText(
        'Assign slot 1',
      );
      const reports = await readPickerOptions(page);
      expect(reports).toHaveLength(SHARED_OPTION_COUNT);
      expectOptionReports(reports, SHARED_PICKER_OPTIONS);

      await page.locator(`${DECK_PICKER_TAG} button[${PICKER_CLOSE_ATTRIBUTE}]`).click();
      await expect(dialog).toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );

      await editButton.tap();
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );

      await editButton.tap();
      await expect(dialog).toBeVisible();
      const dialogBox = await boxOf(pickerDialog(page));
      await page.mouse.click(dialogBox.x + DIALOG_EDGE_INSET_PX, dialogBox.y + dialogBox.height / 2);
      await expect(dialog).toBeVisible();
      await page.mouse.click(BACKDROP_CLICK_X, BACKDROP_CLICK_Y);
      await expect(dialog).toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
      expect(layoutRequests.requests, 'closing the picker sends no PUT /layout').toEqual([]);

      await leaveEditMode(page);

      await expect(page.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
      await expect(indicator).toHaveText('');
      expect(await indicator.textContent()).toBe('');
      await expect(settingsButton).toHaveAttribute(PRESSED_ATTRIBUTE, 'false');
      await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
      const flightSlotIndex = layoutSlotIndex(FLIGHT.type);
      expect(await readSlotChildren(slotAt(page, flightSlotIndex))).toEqual([
        { tag: DECK_BUTTON_TAG, editButton: false, inert: false },
      ]);
      const flightRoot = slotAt(page, flightSlotIndex).locator(ROOT_SELECTOR);
      await flightRoot.focus();
      await expect(
        flightRoot,
        'the operator tile is focusable again after leaving edit mode',
      ).toBeFocused();
      expect(layoutRequests.requests, 'the shared deck sent no PUT /layout').toEqual([]);
    });
  });
}

test.skip(
  'Given the list is open, then H2 Fuel and QT Fuel appear as entries once Story 9 registers their buttons',
  async () => {},
);

async function expectOperatorHighlight(
  page: Page,
  activeMode: OperatorMode | null,
  label: string,
): Promise<void> {
  for (const [slotIndex, entry] of OPERATOR_MODE_ENTRIES.entries()) {
    const active = activeMode === entry.mode;
    const tileLabel = `${label}: ${entry.mode}`;
    const slot = slotAt(page, slotIndex);
    const root = slot.locator(ROOT_SELECTOR);
    await expect(root, tileLabel).toHaveAttribute(
      DATA_STATE_ATTRIBUTE,
      active ? ACTIVE_STATE : INACTIVE_STATE,
    );
    await expect(root, tileLabel).toHaveAttribute(
      ARIA_LABEL_ATTRIBUTE,
      `${entry.caption} ${active ? ACTIVE_WORD : INACTIVE_WORD}`,
    );
    const tile = await readOperatorTile(slot);
    expect(tile.accent, tileLabel).toBe(active ? ACTIVE_COLOUR : INACTIVE_COLOUR);
    expect(tile.glyphColor, tileLabel).toBe(active ? ACTIVE_GLYPH_COLOUR : INACTIVE_GLYPH_COLOUR);
    expect(tile.markerColor, tileLabel).toBe(active ? ACTIVE_GLYPH_COLOUR : INACTIVE_GLYPH_COLOUR);
    expect(tile.markerVisibility, tileLabel).toBe(active ? MARKER_VISIBLE : MARKER_HIDDEN);
    expect(tile.disabled, `${tileLabel}: not disabled`).toBe(false);
    expect(tile.inert, `${tileLabel}: not inert`).toBe(false);
  }
}

function operatorTilesSnapshot(
  revision: number,
  operatorMode: OperatorMode | null,
): OnlineStateSnapshot {
  const slots = emptySlots();
  for (const [slotIndex, buttonType] of OPERATOR_MODE_BUTTON_TYPES.entries()) {
    slots[slotIndex] = buttonType;
  }
  return onlineStateSnapshot({ revision, slots, operatorMode });
}

function flightAndCombatSnapshot(
  revision: number,
  operatorMode: OperatorMode | null,
): OnlineStateSnapshot {
  const slots = slotsWith(FIRST_SLOT_INDEX, FLIGHT.type);
  slots[SECOND_SLOT_INDEX] = COMBAT.type;
  return onlineStateSnapshot({ revision, slots, operatorMode });
}

function layoutSlotIndex(buttonType: string): number {
  const index = SHARED_LAYOUT.indexOf(buttonType);
  if (index < 0) {
    throw new Error(`The shared deck layout has no ${buttonType} slot.`);
  }
  return index;
}

function readOperatorTile(slot: Locator): Promise<OperatorTileReport> {
  return slot.evaluate((slotElement, selectors) => {
    const toBox = (element: Element): Box => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    const root = slotElement.querySelector(selectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The operator slot has no native button root.');
    }
    const content = root.querySelector(selectors.contentTag);
    const caption = root.querySelector(selectors.captionTag);
    const art = root.querySelector(selectors.artTag);
    const glyph = root.querySelector(selectors.glyphTag);
    const marker = root.querySelector(selectors.markerTag);
    if (
      !(content instanceof HTMLElement) ||
      !(caption instanceof HTMLElement) ||
      art === null ||
      !(glyph instanceof HTMLElement) ||
      !(marker instanceof HTMLElement)
    ) {
      throw new Error('The operator tile is missing its content, caption, art, glyph or marker.');
    }
    const range = document.createRange();
    range.selectNodeContents(caption);
    const glyphStyle = getComputedStyle(glyph);
    const markerStyle = getComputedStyle(marker);
    const slotStyle = getComputedStyle(slotElement);
    const liveRegions: string[] = [];
    let current: Element | null = root;
    while (current !== null) {
      const live = current.getAttribute(selectors.liveAttribute);
      if (live !== null) {
        liveRegions.push(`${current.localName}=${live}`);
      }
      current = current.parentElement;
    }
    return {
      rootTag: root.localName,
      rootType: root.getAttribute(selectors.typeAttribute),
      state: root.getAttribute(selectors.stateAttribute),
      accessibleName: root.getAttribute(selectors.accessibleNameAttribute),
      buttonType: root.getAttribute(selectors.buttonTypeAttribute),
      ariaPressed: root.getAttribute(selectors.pressedAttribute),
      liveRegions,
      disabled: root.hasAttribute(selectors.disabledAttribute),
      inert: root.hasAttribute(selectors.inertAttribute),
      accent: getComputedStyle(root).getPropertyValue(selectors.accentProperty).trim(),
      captionText: caption.textContent,
      captionColor: getComputedStyle(caption).color,
      captionLineCount: range.getClientRects().length,
      glyphColor: glyphStyle.backgroundColor,
      glyphMaskImage: glyphStyle.maskImage,
      markerColor: markerStyle.backgroundColor,
      markerVisibility: markerStyle.visibility,
      slot: toBox(slotElement),
      face: toBox(root),
      caption: toBox(caption),
      content: toBox(content),
      glyph: toBox(glyph),
      marker: toBox(marker),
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
  }, TILE_SELECTORS);
}

function maskImagePath(maskImage: string): string {
  const match = /^url\("?([^")]+)"?\)$/.exec(maskImage);
  const source = match?.[1];
  if (source === undefined) {
    throw new Error(`Unexpected computed mask image: "${maskImage}".`);
  }
  return new URL(source).pathname;
}

function readOutline(root: Locator): Promise<OutlineReport> {
  return root.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset };
  });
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

function collectOperatorSamples(
  page: Page,
  operatorSlotIndexes: readonly number[],
  windowMs: number,
  sampleIntervalMs: number,
): Promise<OperatorSample[]> {
  return page.evaluate(
    async ({ indexes, durationMs, interval, selectors }) => {
      const readActiveTiles = (): { slotIndex: number; buttonType: string }[] => {
        const slots = document.querySelectorAll(selectors.slotTag);
        const activeTiles: { slotIndex: number; buttonType: string }[] = [];
        for (const slotIndex of indexes) {
          const slot = slots[slotIndex];
          const root = slot?.querySelector(selectors.rootSelector) ?? null;
          if (root !== null && root.getAttribute(selectors.stateAttribute) === selectors.activeState) {
            activeTiles.push({
              slotIndex,
              buttonType: root.getAttribute(selectors.typeAttribute) ?? '',
            });
          }
        }
        return activeTiles;
      };
      const samples: { activeTiles: { slotIndex: number; buttonType: string }[] }[] = [
        { activeTiles: readActiveTiles() },
      ];
      if (durationMs <= 0) {
        return samples;
      }
      const timer = setInterval(() => {
        samples.push({ activeTiles: readActiveTiles() });
      }, interval);
      await new Promise<void>((resolve) => {
        setTimeout(() => resolve(), durationMs);
      });
      clearInterval(timer);
      return samples;
    },
    {
      indexes: operatorSlotIndexes,
      durationMs: windowMs,
      interval: sampleIntervalMs,
      selectors: ACTIVE_TILE_SELECTORS,
    },
  );
}

async function readActiveOperatorTiles(
  page: Page,
  operatorSlotIndexes: readonly number[],
): Promise<readonly ActiveOperatorTile[]> {
  const samples = await collectOperatorSamples(page, operatorSlotIndexes, 0, SAMPLE_INTERVAL_MS);
  const firstSample = samples[0];
  return firstSample === undefined ? [] : firstSample.activeTiles;
}

async function waitForActiveOperatorTile(
  page: Page,
  operatorSlotIndexes: readonly number[],
): Promise<ActiveOperatorTile> {
  const deadline = Date.now() + CYCLE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const activeTiles = await readActiveOperatorTiles(page, operatorSlotIndexes);
    const activeTile = activeTiles[0];
    if (activeTile !== undefined) {
      return activeTile;
    }
    await page.waitForTimeout(POLL_INTERVAL_MS);
  }
  throw new Error('No operator mode tile was active within one demo cycle.');
}

function pickerDialog(page: Page): Locator {
  return page.locator(`${DECK_PICKER_TAG} dialog`);
}

function pickerOption(page: Page, buttonType: string): Locator {
  return page.locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${buttonType}"]`);
}

function layoutBody(slots: readonly (string | null)[]): string {
  return JSON.stringify({ slots });
}

function recordLayoutRequests(page: Page): { readonly requests: string[] } {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === LAYOUT_PATH) {
      requests.push(`${request.method()} ${LAYOUT_PATH}`);
    }
  });
  return { requests };
}

function readPickerOptions(page: Page): Promise<PickerOptionReport[]> {
  return page.locator(`${PICKER_OPTIONS_TAG} button`).evaluateAll(
    (buttons, selectors) => {
      const maskPathOf = (maskImage: string): string => {
        const match = /^url\("?(.*?)"?\)$/.exec(maskImage);
        if (match === null) {
          throw new Error(`Unexpected computed mask image: "${maskImage}".`);
        }
        return new URL(match[1] ?? '').pathname;
      };
      return buttons.map((button) => {
        const icon = button.querySelector(selectors.iconTag);
        const maskImage = icon === null ? null : getComputedStyle(icon).maskImage;
        return {
          tag: button.localName,
          optionType: button.getAttribute(selectors.optionTypeAttribute),
          htmlType: button.getAttribute(selectors.typeAttribute),
          text: (button.textContent ?? '').trim(),
          iconCount: icon === null ? 0 : 1,
          iconMaskPath: maskImage === null ? null : maskPathOf(maskImage),
          iconAriaHidden: icon?.getAttribute(selectors.ariaHiddenAttribute) ?? null,
        };
      });
    },
    {
      iconTag: PICKER_ICON_TAG,
      optionTypeAttribute: BUTTON_TYPE_ATTRIBUTE,
      typeAttribute: TYPE_ATTRIBUTE,
      ariaHiddenAttribute: ARIA_HIDDEN_ATTRIBUTE,
    },
  );
}

function expectOptionReports(
  reports: readonly PickerOptionReport[],
  expectedOptions: readonly PickerOptionExpectation[],
): void {
  expect(reports).toEqual(
    expectedOptions.map((option) => ({
      tag: ROOT_BUTTON_TAG,
      optionType: option.type,
      htmlType: ROOT_BUTTON_TAG,
      text: option.title,
      iconCount: option.icon === null ? 0 : 1,
      iconMaskPath: option.icon === null ? null : `/icons/${option.icon}`,
      iconAriaHidden: option.icon === null ? null : 'true',
    })),
  );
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
      const pageBackground = getComputedStyle(document.body).backgroundColor;
      return {
        dialog: toBox(dialog.getBoundingClientRect()),
        surface: toBox(surface.getBoundingClientRect()),
        dialogScrollHeight: dialog.scrollHeight,
        dialogClientHeight: dialog.clientHeight,
        surfaceScrollHeight: surface.scrollHeight,
        surfaceClientHeight: surface.clientHeight,
        surfaceScrollWidth: surface.scrollWidth,
        surfaceClientWidth: surface.clientWidth,
        options: Array.from(document.querySelectorAll(selectors.optionSelector)).map((button) => {
          const style = getComputedStyle(button);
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
          return {
            text: (button.textContent ?? '').trim(),
            box: toBox(button.getBoundingClientRect()),
            color: style.color,
            surface: {
              tileBackground: style.backgroundColor,
              tileOpacity: Number(style.opacity),
              pageBackground,
            },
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

function editButtonIsHitTarget(page: Page, slotIndex: number): Promise<boolean> {
  return page.evaluate(
    (selectors) => {
      const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
      if (slot === undefined) {
        throw new Error(`The deck has no slot at index ${selectors.slotIndex}.`);
      }
      const editButton = slot.querySelector(`:scope > button[${selectors.editAttribute}]`);
      const rect = slot.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit !== null && hit === editButton;
    },
    { slotTag: DECK_SLOT_TAG, editAttribute: SLOT_EDIT_BUTTON_ATTRIBUTE, slotIndex },
  );
}
