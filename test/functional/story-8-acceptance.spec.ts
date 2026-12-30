import { expect, test as base } from '@playwright/test';
import type { ElementHandle, Locator, Page } from '@playwright/test';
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
  VIEWPORTS,
  boxOf,
  expectSnapshotShape,
  insetBox,
  intersects,
  isInside,
  openDeckAt,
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
  recordActionRequests,
  slotAt,
  slotsWith,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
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
const ACCESSIBLE_NAME_ATTRIBUTE = 'aria-label';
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

const TILE_SELECTORS: OperatorTileSelectors = {
  rootSelector: ROOT_SELECTOR,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  artTag: OPERATOR_ART_TAG,
  glyphTag: OPERATOR_ART_GLYPH_TAG,
  markerTag: OPERATOR_ART_MARKER_TAG,
  typeAttribute: TYPE_ATTRIBUTE,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ACCESSIBLE_NAME_ATTRIBUTE,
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
  });
}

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
      const timer = setInterval(() => {
        samples.push({ activeTiles: readActiveTiles() });
      }, interval);
      if (durationMs > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(() => resolve(), durationMs);
        });
      }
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
