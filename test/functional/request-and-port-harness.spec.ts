import { expect, test as base } from '@playwright/test';
import type { JSHandle, Locator, Page } from '@playwright/test';
import { contrastOnGlass, rgbStringOf } from './support/contrast.js';
import type { Surface } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  SLOT_COUNT,
  VIEWPORTS,
  expectClose,
  expectLayoutInsideViewport,
  isInside,
  measureLayout,
} from './support/deckPage.js';
import type { Box, Viewport } from './support/deckPage.js';
import { REQUESTS_LAYOUT } from './support/deckServers.js';
import {
  captionLinePx,
  facePaddingPx,
  ringWidthPx,
  tileSizePx,
  valueSizePx,
} from './support/deckLook.js';
import {
  ACTION_ROUTE,
  ACTION_WARNING_TAG,
  ACTION_WARNING_TEXT,
  BROWSER_ARGS,
  anyActiveElementInSlot,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_CONTENT_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  EMPTY_SLOT_STATE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_ART_TAG,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  REQUEST_ART_GLYPH_TAG,
  REQUEST_ART_TAG,
  contentWriteCount,
  drainMicrotasks,
  enterEditMode,
  expectContentFits,
  expectTabNeverFocusesSlots,
  expectValuesInsideContent,
  isDirectChildOfSlot,
  isFocusedAndConnected,
  layoutBody,
  leaveEditMode,
  maskImagePath,
  mockActionEndpoint,
  mockLayoutEndpoint,
  observeSnapshotWrites,
  openDeckViewHarness,
  openPickerForSlot,
  parseRing,
  pickerDialog,
  pickerOption,
  readOfflineArt,
  readPickerOptions,
  readTileFit,
  readTypography,
  recordActionRequests,
  resetProbe,
  rootAttributeNames,
  rootWriteCount,
  sameFrame,
  sitsOutsideTheButton,
  slotAt,
  slotStateWriteCount,
  slotsWith,
} from './support/deckViewPage.js';
import type {
  ActionResponder,
  MutationProbe,
  PickerOptionReport,
  RingReport,
  TileFitReport,
  ValueFit,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import {
  emptySlots,
  offlineStateSnapshot,
  onlineStateSnapshot,
} from './support/stateSnapshots.js';
import type {
  OnlineStateSnapshot,
  OnlineStateSnapshotOptions,
} from './support/stateSnapshots.js';

interface RequestTileSelectors {
  readonly rootSelector: string;
  readonly captionTag: string;
  readonly valueTag: string;
  readonly stateAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly buttonTypeAttribute: string;
  readonly typeAttribute: string;
  readonly disabledAttribute: string;
  readonly pressedAttribute: string;
  readonly liveAttribute: string;
  readonly accentProperty: string;
  readonly artTag: string;
  readonly glyphTag: string;
}

interface RequestTileReport {
  readonly rootTag: string;
  readonly rootType: string | null;
  readonly state: string | null;
  readonly accessibleName: string | null;
  readonly buttonType: string | null;
  readonly accent: string;
  readonly boxShadow: string;
  readonly color: string;
  readonly captionText: string | null;
  readonly captionColour: string;
  readonly values: readonly string[];
  readonly valueColour: string | null;
  readonly valueFontSizePx: number | null;
  readonly disabled: boolean;
  readonly ariaPressed: string | null;
  readonly liveRegions: readonly string[];
  readonly artCount: number;
  readonly artChildTags: readonly string[];
  readonly glyphAriaHidden: string | null;
  readonly glyphMaskImage: string | null;
  readonly glyphColour: string | null;
  readonly surface: Surface;
}

interface CommandTile {
  readonly slotIndex: number;
  readonly caption: string;
  readonly type: string;
  readonly icon: string;
}

interface UnlockStateCase {
  readonly label: string;
  readonly options: SnapshotOptions;
  readonly state: string;
  readonly name: string;
  readonly word: string;
  readonly accent: string;
  readonly colour: string;
}

type SnapshotOptions = Omit<OnlineStateSnapshotOptions, 'revision' | 'slots'>;

const ROOT_SELECTOR = `${DECK_BUTTON_TAG} > button`;
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const ARIA_PRESSED_ATTRIBUTE = 'aria-pressed';
const ARIA_LIVE_ATTRIBUTE = 'aria-live';
const BUTTON_TYPE_ATTRIBUTE = 'data-button-type';
const DISABLED_ATTRIBUTE = 'disabled';
const TYPE_ATTRIBUTE = 'type';
const ROLE_ATTRIBUTE = 'role';
const STATUS_ROLE = 'status';
const ACCENT_PROPERTY = '--button-accent';
const LANDING_SLOT_INDEX = 0;
const DOCKING_SLOT_INDEX = 1;
const UNLOCK_SLOT_INDEX = 2;
const LANDING_CAPTION = 'LANDING';
const DOCKING_CAPTION = 'DOCKING';
const UNLOCK_CAPTION = 'UNLOCK PORTS';
const LANDING_TITLE = 'Request Landing';
const DOCKING_TITLE = 'Request Docking';
const UNLOCK_TITLE = 'Unlock All Ports';
const LANDING_TYPE = 'landing-request';
const DOCKING_TYPE = 'docking-request';
const UNLOCK_TYPE = 'unlock-all-ports';
const LANDING_ICON = 'hud_message_bubble_atc.svg';
const DOCKING_ICON = 'icon_common_mode_scm_doc.svg';
const UNLOCK_ICON = 'icon_common_unlock_action.svg';
const GLYPH_COLOUR = 'rgb(159, 176, 194)';
const OFFLINE_ART_COLOUR = 'rgb(169, 182, 196)';
const GLYPH_SIZE_PINS: Readonly<Record<number, number>> = {
  1080: 75.781,
  2700: 201.063,
};
const UNLOCK_GLYPH_SIZE_PINS: Readonly<Record<number, number>> = {
  1080: 56.813,
  2700: 154.766,
};
const UNLOCK_ART_HEIGHT_PINS: Readonly<Record<number, number>> = {
  1080: 66.844,
  2700: 182.078,
};
const UNLOCK_VALUE_HEIGHT_PINS: Readonly<Record<number, number>> = {
  1080: 19.391,
  2700: 48.469,
};
const UNLOCK_GLYPH_VALUE_GAP_PINS: Readonly<Record<number, number>> = {
  1080: 7.953,
  2700: 19.656,
};
const OFFLINE_ART_BOX_PINS: Readonly<Record<number, { width: number; height: number }>> = {
  1080: { width: 84.017, height: 61.399 },
  2700: { width: 214.798, height: 172.935 },
};
const UNLOCK_ACTIVE_NAME = `${UNLOCK_CAPTION} ACTIVE`;
const UNLOCK_INACTIVE_NAME = `${UNLOCK_CAPTION} INACTIVE`;
const ACTIVE_WORD = 'ACTIVE';
const INACTIVE_WORD = 'INACTIVE';
const ACTIVE_STATE = 'active';
const INACTIVE_STATE = 'inactive';
const ACTIVE_ACCENT = '#00e6b0';
const INACTIVE_ACCENT = '#9fb0c2';
const BASE_ACCENT = '#4db8ff';
const ACTIVE_COLOUR = 'rgb(0, 230, 176)';
const INACTIVE_COLOUR = 'rgb(159, 176, 194)';
const BASE_RING_COLOUR = 'rgb(77, 184, 255)';
const CAPTION_COLOUR = 'rgb(159, 176, 194)';
const ROOT_COLOUR = 'rgb(232, 238, 245)';
const EMPTY_OPTION_TEXT = 'Empty';
const PREVIOUS_OPTION_TYPE = 'qt-fuel';
const OFFLINE_BANNER_WORD = 'OFFLINE';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const REFUSAL_REASONS: readonly string[] = ['rate-limited', 'unknown-action', 'blocked'];
const REFUSED_REQUEST_COUNT = REFUSAL_REASONS.length + 2;
const HARNESS_OPTION_COUNT = 25;
const HARNESS_STUB_COUNT = 7;
const REQUESTS_BUTTON_COUNT = 3;
const INITIAL_REVISION = 1;
const RESPONSE_SETTLE_MS = 150;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_TIMEOUT_MS = 1000;
const TEXT_WIDTH_TOLERANCE_PX = 1;
const MIN_GRAPHIC_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const TAB_PRESSES = 4;
const LANDING_TILE: CommandTile = {
  slotIndex: LANDING_SLOT_INDEX,
  caption: LANDING_CAPTION,
  type: LANDING_TYPE,
  icon: LANDING_ICON,
};
const DOCKING_TILE: CommandTile = {
  slotIndex: DOCKING_SLOT_INDEX,
  caption: DOCKING_CAPTION,
  type: DOCKING_TYPE,
  icon: DOCKING_ICON,
};
const UNLOCK_TILE: CommandTile = {
  slotIndex: UNLOCK_SLOT_INDEX,
  caption: UNLOCK_CAPTION,
  type: UNLOCK_TYPE,
  icon: UNLOCK_ICON,
};
const COMMAND_TILES: readonly CommandTile[] = [LANDING_TILE, DOCKING_TILE, UNLOCK_TILE];
const TRIGGER_TILES: readonly CommandTile[] = [LANDING_TILE, DOCKING_TILE];
const TEXT_WIDTH_PINS: Readonly<Record<number, Readonly<Record<string, number>>>> = {
  2700: {
    LANDING: 54.5,
    DOCKING: 54.375,
    'UNLOCK PORTS': 92.156,
    ACTIVE: 106.328,
    INACTIVE: 139.109,
  },
  1080: {
    LANDING: 32.672,
    DOCKING: 32.594,
    'UNLOCK PORTS': 55.25,
    ACTIVE: 42.578,
    INACTIVE: 55.703,
  },
};
const REQUEST_TILE_SELECTORS: RequestTileSelectors = {
  rootSelector: ROOT_SELECTOR,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  valueTag: BUTTON_FACE_VALUE_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  accessibleNameAttribute: ARIA_LABEL_ATTRIBUTE,
  buttonTypeAttribute: BUTTON_TYPE_ATTRIBUTE,
  typeAttribute: TYPE_ATTRIBUTE,
  disabledAttribute: DISABLED_ATTRIBUTE,
  pressedAttribute: ARIA_PRESSED_ATTRIBUTE,
  liveAttribute: ARIA_LIVE_ATTRIBUTE,
  accentProperty: ACCENT_PROPERTY,
  artTag: REQUEST_ART_TAG,
  glyphTag: REQUEST_ART_GLYPH_TAG,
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

    test('AC 1: assigns the three new buttons through the picker and renders their tiles', async ({
      page,
    }) => {
      const endpoint = await mockLayoutEndpoint(page, (request) => ({ body: request.body }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineStateSnapshot({ revision: INITIAL_REVISION, slots: emptySlots() }));
      await expect(slotAt(page, LANDING_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        EMPTY_SLOT_STATE,
      );
      await enterEditMode(page);
      await openPickerForSlot(page, LANDING_SLOT_INDEX);

      const reports = await readPickerOptions(page);
      expect(reports, 'the harness picker lists 25 options').toHaveLength(HARNESS_OPTION_COUNT);
      const landingIndex = expectNewOption(reports, LANDING_TYPE, LANDING_TITLE, LANDING_ICON);
      const dockingIndex = expectNewOption(reports, DOCKING_TYPE, DOCKING_TITLE, DOCKING_ICON);
      const unlockIndex = expectNewOption(reports, UNLOCK_TYPE, UNLOCK_TITLE, UNLOCK_ICON);
      expect(dockingIndex, 'the docking request follows the landing request').toBe(landingIndex + 1);
      expect(unlockIndex, 'unlock-all-ports follows the docking request').toBe(landingIndex + 2);
      expect(
        reports[landingIndex - 1]?.optionType,
        'the option directly before Request Landing is qt-fuel',
      ).toBe(PREVIOUS_OPTION_TYPE);
      expect(
        reports.slice(unlockIndex + 1, -1),
        'the seven harness stubs follow the three new options',
      ).toHaveLength(HARNESS_STUB_COUNT);
      expect(reports.at(-1), 'Empty is the last of the 25 options').toEqual({
        tag: 'button',
        optionType: null,
        htmlType: 'button',
        text: EMPTY_OPTION_TEXT,
        iconCount: 0,
        iconMaskPath: null,
        iconAriaHidden: null,
      });
      await page.keyboard.press('Escape');
      await expect(pickerDialog(page), 'Escape closes the picker').toBeHidden();
      expect(endpoint.requests, 'closing the picker sends no PUT /layout').toEqual([]);

      for (const tile of COMMAND_TILES) {
        await openPickerForSlot(page, tile.slotIndex);
        await pickerOption(page, tile.type).click();
        await expect(pickerDialog(page), `picking ${tile.type} closes the dialog`).toBeHidden();
        expect(endpoint.requests.at(-1), `the ${tile.type} pick saves its slot`).toEqual({
          method: 'PUT',
          contentType: 'application/json',
          body: layoutBody(slotsWith(tile.slotIndex, tile.type)),
        });
      }
      expect(endpoint.requests, 'each pick sends one PUT /layout').toHaveLength(
        COMMAND_TILES.length,
      );

      expect(requestsSlots(), 'REQUESTS_LAYOUT assigns the three buttons to slots 0-2').toEqual([
        LANDING_TYPE,
        DOCKING_TYPE,
        UNLOCK_TYPE,
        ...new Array<string | null>(SLOT_COUNT - REQUESTS_BUTTON_COUNT).fill(null),
      ]);
      await harness.send(onlineSnapshot(INITIAL_REVISION + 1));

      for (const tile of COMMAND_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const root = slot.locator(ROOT_SELECTOR);
        await expect(slot, tile.caption).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(
          slot.locator(`${ROOT_SELECTOR}[${TYPE_ATTRIBUTE}="button"]`),
          `${tile.caption}: one native button root`,
        ).toHaveCount(1);
        await expect(root.locator(BUTTON_FACE_CAPTION_TAG), tile.caption).toHaveText(
          tile.caption,
        );
        const report = await readRequestTile(slot);
        expect(report.rootTag, tile.caption).toBe('button');
        expect(report.rootType, tile.caption).toBe('button');
        expect(report.buttonType, tile.caption).toBe(tile.type);
        expect(report.captionText, tile.caption).toBe(tile.caption);
        expect(report.disabled, tile.caption).toBe(false);
        expect(report.ariaPressed, tile.caption).toBeNull();
        expect(report.liveRegions, tile.caption).toEqual([]);
      }
      for (const tile of TRIGGER_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const root = slot.locator(ROOT_SELECTOR);
        await expect(root, tile.caption).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, tile.caption);
        await expect(root.locator(BUTTON_FACE_VALUE_TAG), tile.caption).toHaveCount(0);
        const report = await readRequestTile(slot);
        expect(report.artCount, tile.caption).toBe(1);
        expect(report.state, tile.caption).toBeNull();
        expect(report.accessibleName, tile.caption).toBe(tile.caption);
        expect(report.values, tile.caption).toEqual([]);
        expect(report.valueColour, tile.caption).toBeNull();
        expect(report.valueFontSizePx, tile.caption).toBeNull();
      }
      const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
      await expect(unlockRoot, 'the unlock tile is inactive without a door state').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        INACTIVE_STATE,
      );
      await expect(unlockRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, UNLOCK_INACTIVE_NAME);
      await expect(unlockRoot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText([INACTIVE_WORD]);
      const unlock = await readRequestTile(unlockSlot);
      expect(unlock.state).toBe(INACTIVE_STATE);
      expect(unlock.accessibleName).toBe(UNLOCK_INACTIVE_NAME);
      expect(unlock.values).toEqual([INACTIVE_WORD]);
      expect(unlock.artCount, 'the unlock tile shows one request art').toBe(1);
      expect(unlock.artChildTags, 'the unlock art holds the glyph').toEqual([
        REQUEST_ART_GLYPH_TAG,
      ]);
      expect(unlock.glyphAriaHidden, 'the unlock glyph is decorative').toBe('true');
      expect(unlock.glyphColour, 'the unlock glyph colour').toBe(GLYPH_COLOUR);
      expect(
        maskImagePath(unlock.glyphMaskImage ?? ''),
        'the unlock glyph mask uses the unlock icon',
      ).toBe(`/icons/${UNLOCK_ICON}`);
      expect(unlock.disabled).toBe(false);
      expect(unlock.ariaPressed).toBeNull();
      expect(unlock.liveRegions).toEqual([]);
      await leaveEditMode(page);
    });

    test('AC 2: the three tiles show the catalog glyph in the content, decorative and in the state colour', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshot(INITIAL_REVISION));
      await expectTilesMounted(page);
      for (const tile of TRIGGER_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const root = slot.locator(ROOT_SELECTOR);
        const label = `${viewport.name} ${tile.caption}`;
        await expect(root, label).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, tile.type);
        await expect(root, label).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, tile.caption);
        const report = await readRequestTile(slot);
        expect(report.state, `${label}: no data-state`).toBeNull();
        expect(report.artCount, label).toBe(1);
        expect(report.artChildTags, label).toEqual([REQUEST_ART_GLYPH_TAG]);
        expect(report.glyphAriaHidden, label).toBe('true');
        expect(report.values, label).toEqual([]);
        const fit = await readTileFit(slot, ROOT_SELECTOR);
        expect(fit.artTag, label).toBe(REQUEST_ART_TAG);
        const art = requireBox(fit.art, `${label}: the request art`);
        const glyph = requireBox(fit.glyph, `${label}: the request glyph`);
        expect(
          sameFrame(art, fit.content, BOX_TOLERANCE_PX),
          `${label}: the request art fills the content box`,
        ).toBe(true);
        const glyphSize = glyphSizePin(viewport, label);
        expectClose(glyph.width, glyphSize, `${label}: the glyph width`);
        expectClose(glyph.height, glyphSize, `${label}: the glyph height`);
        const glyphCentreX = glyph.x + glyph.width / 2;
        const glyphCentreY = glyph.y + glyph.height / 2;
        expect(
          Math.abs(glyphCentreX - (fit.content.x + fit.content.width / 2)),
          `${label}: glyph centre x ${glyphCentreX}px equals the content centre`,
        ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
        expect(
          Math.abs(glyphCentreY - (fit.content.y + fit.content.height / 2)),
          `${label}: glyph centre y ${glyphCentreY}px equals the content centre`,
        ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
        expect(
          isInside(glyph, fit.content, BOX_TOLERANCE_PX),
          `${label}: the glyph lies inside the content box`,
        ).toBe(true);
        expect(
          maskImagePath(report.glyphMaskImage ?? ''),
          `${label}: the glyph mask uses the catalog icon`,
        ).toBe(`/icons/${tile.icon}`);
        expect(report.glyphColour, `${label}: the neutral glyph colour`).toBe(GLYPH_COLOUR);
        expectContrast(
          report.glyphColour ?? '',
          report.surface,
          MIN_GRAPHIC_CONTRAST,
          true,
          `${label}: the glyph`,
        );
      }
      const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
      const unlockLabel = `${viewport.name} ${UNLOCK_CAPTION}`;
      await expect(unlockRoot, unlockLabel).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, UNLOCK_TYPE);
      await expect(unlockRoot, unlockLabel).toHaveAttribute(DATA_STATE_ATTRIBUTE, INACTIVE_STATE);
      await expect(unlockRoot, unlockLabel).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, UNLOCK_INACTIVE_NAME);
      const unlock = await readRequestTile(unlockSlot);
      const unlockFit = await readTileFit(unlockSlot, ROOT_SELECTOR);
      expect(unlock.values, unlockLabel).toEqual([INACTIVE_WORD]);
      expectUnlockGlyph(unlockFit, unlock, viewport, unlockLabel, GLYPH_COLOUR);

      await harness.send(onlineSnapshot(INITIAL_REVISION + 1, { doorsLocked: true }));
      await expect(unlockRoot, 'the unlock tile is active while locked').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        ACTIVE_STATE,
      );
      await expect(unlockRoot, 'the unlock tile is active while locked').toHaveAttribute(
        ARIA_LABEL_ATTRIBUTE,
        UNLOCK_ACTIVE_NAME,
      );
      const activeLabel = `${viewport.name} ${UNLOCK_CAPTION} active`;
      const activeUnlock = await readRequestTile(unlockSlot);
      const activeUnlockFit = await readTileFit(unlockSlot, ROOT_SELECTOR);
      expect(activeUnlock.values, activeLabel).toEqual([ACTIVE_WORD]);
      expectUnlockGlyph(activeUnlockFit, activeUnlock, viewport, activeLabel, ACTIVE_COLOUR);
      for (const tile of TRIGGER_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const label = `${viewport.name} ${tile.caption} with a locked unlock tile`;
        await expect(slot.locator(ROOT_SELECTOR), `${label}: no data-state`).not.toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          /.*/,
        );
        const report = await readRequestTile(slot);
        expect(report.glyphColour, `${label}: the neutral glyph colour`).toBe(GLYPH_COLOUR);
      }
    });

    test("AC 3: a trusted tap sends the button's command word and shows no warning on acceptance", async ({
      page,
    }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshot(INITIAL_REVISION));
      await expectTilesMounted(page);
      const before = await readTiles(page);

      for (const tile of COMMAND_TILES) {
        await tapRoot(page, tile);
      }
      expect(endpoint.requests, 'each tile sends its command word').toEqual(
        COMMAND_TILES.map((tile) => requestRecord(tile.type)),
      );
      expect(await page.locator(ACTION_WARNING_TAG).count(), 'no warning on the page').toBe(0);
      for (const tile of COMMAND_TILES) {
        expect(
          await slotAt(page, tile.slotIndex).locator(ACTION_WARNING_TAG).count(),
          `${tile.caption}: no warning in the slot`,
        ).toBe(0);
      }
      expect(await readTiles(page), 'the tiles keep their state after the taps').toEqual(before);

      await focusAndPress(page, LANDING_TILE, 'Enter');
      await focusAndPress(page, DOCKING_TILE, 'Space');
      expect(endpoint.requests.slice(COMMAND_TILES.length), 'Enter and Space send once each').toEqual(
        [requestRecord(LANDING_TYPE), requestRecord(DOCKING_TYPE)],
      );
      expect(await page.locator(ACTION_WARNING_TAG).count(), 'no warning after the keys').toBe(0);
      expect(await readTiles(page), 'the tiles keep their state after the keys').toEqual(before);
    });

    test('AC 4: a refused action shows the warning and keeps the tile state', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, refusedOutcomes(REFUSAL_REASONS));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshot(INITIAL_REVISION));
      await expectTilesMounted(page);
      const landingSlot = slotAt(page, LANDING_SLOT_INDEX);
      const beforeLanding = await readRequestTile(landingSlot);

      for (const reason of REFUSAL_REASONS) {
        const warning = await tapRefused(page, landingSlot, reason);
        expect(
          await readRequestTile(landingSlot),
          `${reason}: the landing tile keeps its state`,
        ).toEqual(beforeLanding);
        await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
        await expect(warning, `${reason}: the warning clears after the 2 s duration`).toHaveCount(
          0,
          { timeout: WARNING_GONE_TIMEOUT_MS },
        );
      }

      const frozenWarning = await tapRefused(page, landingSlot, 'freeze frame');
      expect(
        await readRequestTile(landingSlot),
        'freeze frame: the landing tile keeps its state',
      ).toEqual(beforeLanding);
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(frozenWarning, 'the warning is still visible after 1300 ms').toBeVisible();
      await expect(frozenWarning, 'the warning clears within 1000 ms after that').toHaveCount(0, {
        timeout: WARNING_GONE_TIMEOUT_MS,
      });

      await harness.send(onlineSnapshot(INITIAL_REVISION + 1, { doorsLocked: true }));
      const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
      await expect(unlockRoot, 'the unlock tile is active while locked').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        ACTIVE_STATE,
      );
      await expect(unlockRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, UNLOCK_ACTIVE_NAME);
      const beforeUnlock = await readRequestTile(unlockSlot);
      expect(beforeUnlock.state).toBe(ACTIVE_STATE);
      expect(beforeUnlock.accessibleName).toBe(UNLOCK_ACTIVE_NAME);
      expect(beforeUnlock.values).toEqual([ACTIVE_WORD]);
      expect(beforeUnlock.accent).toBe(ACTIVE_ACCENT);
      expect(beforeUnlock.disabled).toBe(false);

      const unlockWarning = await tapRefused(page, unlockSlot, 'active unlock tile');
      expect(
        await readRequestTile(unlockSlot),
        'the active unlock tile keeps its state under refusal',
      ).toEqual(beforeUnlock);
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(unlockWarning, 'the unlock warning clears').toHaveCount(0, {
        timeout: WARNING_GONE_TIMEOUT_MS,
      });
      expect(endpoint.count(), 'every tap sent one refused request').toBe(REFUSED_REQUEST_COUNT);
    });

    test('AC 5: the unlock tile is active when locked and inactive when unlocked or missing', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
      const inactive: Omit<UnlockStateCase, 'label' | 'options'> = {
        state: INACTIVE_STATE,
        name: UNLOCK_INACTIVE_NAME,
        word: INACTIVE_WORD,
        accent: INACTIVE_ACCENT,
        colour: INACTIVE_COLOUR,
      };
      const cases: readonly UnlockStateCase[] = [
        {
          label: 'doors locked',
          options: { doorsLocked: true },
          state: ACTIVE_STATE,
          name: UNLOCK_ACTIVE_NAME,
          word: ACTIVE_WORD,
          accent: ACTIVE_ACCENT,
          colour: ACTIVE_COLOUR,
        },
        { label: 'doors unlocked', options: { doorsLocked: false }, ...inactive },
        { label: 'doors not reported', options: { doorsLocked: null }, ...inactive },
        { label: 'no vehicle', options: { withVehicle: false }, ...inactive },
      ];
      let revision = INITIAL_REVISION;
      for (const entry of cases) {
        await harness.send(onlineSnapshot(revision, entry.options));
        revision += 1;
        await expect(unlockRoot, entry.label).toHaveAttribute(DATA_STATE_ATTRIBUTE, entry.state);
        const tile = await readRequestTile(unlockSlot);
        const ring = await readRing(unlockRoot);
        expect(tile.state, entry.label).toBe(entry.state);
        expect(tile.accessibleName, entry.label).toBe(entry.name);
        expect(tile.values, entry.label).toEqual([entry.word]);
        expect(tile.buttonType, entry.label).toBe(UNLOCK_TYPE);
        expect(tile.artCount, `${entry.label}: one request art`).toBe(1);
        expect(tile.glyphAriaHidden, `${entry.label}: the glyph is decorative`).toBe('true');
        expect(
          maskImagePath(tile.glyphMaskImage ?? ''),
          `${entry.label}: the glyph mask uses the unlock icon`,
        ).toBe(`/icons/${UNLOCK_ICON}`);
        expect(tile.glyphColour, `${entry.label}: the glyph colour`).toBe(entry.colour);
        expect(tile.accent, `${entry.label}: the accent token`).toBe(entry.accent);
        expect(ring.colour, `${entry.label}: the ring colour`).toBe(entry.colour);
        expectClose(
          ring.spreadPx,
          ringWidthPx(viewport.size),
          `${entry.label}: the ring spread equals the ring token`,
        );
        expect(ring.inset, `${entry.label}: the ring is inset`).toBe(true);
        expect(tile.valueColour, `${entry.label}: the value colour`).toBe(entry.colour);
        expect(tile.captionColour, `${entry.label}: the caption colour`).toBe(CAPTION_COLOUR);
        expect(tile.disabled, `${entry.label}: the unlock tile stays enabled`).toBe(false);
        expect(tile.ariaPressed, entry.label).toBeNull();
        expect(tile.liveRegions, entry.label).toEqual([]);
        for (const trigger of TRIGGER_TILES) {
          const triggerTile = await readRequestTile(slotAt(page, trigger.slotIndex));
          expect(triggerTile.state, `${entry.label}: the ${trigger.caption} trigger has no data-state`).toBeNull();
          expect(triggerTile.captionText, `${entry.label}: the ${trigger.caption} trigger keeps its caption`).toBe(
            trigger.caption,
          );
        }
      }

      const transitions: readonly (readonly [boolean | null, string, string, string])[] = [
        [true, ACTIVE_STATE, UNLOCK_ACTIVE_NAME, ACTIVE_WORD],
        [false, INACTIVE_STATE, UNLOCK_INACTIVE_NAME, INACTIVE_WORD],
        [true, ACTIVE_STATE, UNLOCK_ACTIVE_NAME, ACTIVE_WORD],
        [null, INACTIVE_STATE, UNLOCK_INACTIVE_NAME, INACTIVE_WORD],
      ];
      for (const [doorsLocked, state, name, word] of transitions) {
        await harness.send(onlineSnapshot(revision, { doorsLocked }));
        revision += 1;
        await expect(unlockRoot, `doorsLocked ${doorsLocked}`).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          state,
        );
        await expect(unlockRoot, `doorsLocked ${doorsLocked}`).toHaveAttribute(
          ARIA_LABEL_ATTRIBUTE,
          name,
        );
        await expect(
          unlockRoot.locator(BUTTON_FACE_VALUE_TAG),
          `doorsLocked ${doorsLocked}`,
        ).toHaveText([word]);
      }

      await harness.send(onlineSnapshot(revision, { doorsLocked: true }));
      revision += 1;
      await expect(unlockRoot).toHaveAttribute(DATA_STATE_ATTRIBUTE, ACTIVE_STATE);
      const probe = await observeSnapshotWrites(unlockSlot, {
        buttonRootSelector: ROOT_SELECTOR,
        contentTag: BUTTON_FACE_CONTENT_TAG,
        stateAttribute: DATA_STATE_ATTRIBUTE,
      });
      await harness.send(onlineSnapshot(revision, { doorsLocked: true, hydrogenFuel: 0.4 }));
      revision += 1;
      await awaitProcessedSnapshot(page, probe);
      expect(await rootWriteCount(probe), 'an unchanged unlock state writes no root attribute').toBe(
        0,
      );
      expect(await contentWriteCount(probe), 'an unchanged unlock state writes no content').toBe(0);

      await resetProbe(probe);
      await harness.send(onlineSnapshot(revision, { doorsLocked: false }));
      revision += 1;
      await awaitProcessedSnapshot(page, probe);
      expect(await rootWriteCount(probe), 'a state change writes both root attributes').toBe(2);
      expect(await rootAttributeNames(probe), 'the root writes aria-label and data-state').toEqual([
        'aria-label',
        'data-state',
      ]);
      expect(await contentWriteCount(probe), 'a state change writes the value word').toBeGreaterThan(
        0,
      );
      const inactiveTile = await readRequestTile(unlockSlot);
      expect(inactiveTile.state).toBe(INACTIVE_STATE);
      expect(inactiveTile.accessibleName).toBe(UNLOCK_INACTIVE_NAME);
      expect(inactiveTile.values).toEqual([INACTIVE_WORD]);
    });

    test('AC 6: while offline the three tiles keep their glyph in grey and send nothing', async ({
      page,
    }) => {
      const actionEndpoint = recordActionRequests(page);
      const harness = await openDeckViewHarness(page);
      await harness.send(offlineStateSnapshot({ revision: INITIAL_REVISION, slots: requestsSlots() }));

      for (const tile of COMMAND_TILES) {
        await expectOfflineTile(page, tile, viewport);
      }
      for (const tile of COMMAND_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        await slot.tap();
        await slot.click();
        expect(
          await anyActiveElementInSlot(page),
          `${tile.caption}: the offline slot holds no focus`,
        ).toBe(false);
      }
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionEndpoint.requests, 'the offline tiles send no /action request').toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count(), 'no warning appears while offline').toBe(
        0,
      );
      await expectTabNeverFocusesSlots(page, TAB_PRESSES);

      const endpoint = await mockLayoutEndpoint(page, (request) => ({ body: request.body }));
      await enterEditMode(page);
      await openPickerForSlot(page, LANDING_SLOT_INDEX);
      await pickerOption(page, DOCKING_TYPE).click();
      await expect(pickerDialog(page), 'picking Request Docking closes the dialog').toBeHidden();
      const dockedSlots = requestsSlots();
      dockedSlots[LANDING_SLOT_INDEX] = DOCKING_TYPE;
      expect(endpoint.requests, 'the offline docking pick keeps the other slots').toEqual([
        { method: 'PUT', contentType: 'application/json', body: layoutBody(dockedSlots) },
      ]);
      await harness.send(
        offlineStateSnapshot({ revision: INITIAL_REVISION + 1, slots: dockedSlots }),
      );
      const reassignedSlot = slotAt(page, LANDING_SLOT_INDEX);
      await expect(
        reassignedSlot.locator(OFFLINE_BANNER_TAG),
        'slot 0 shows the Request Docking banner',
      ).toHaveText(`${DOCKING_CAPTION} ${OFFLINE_BANNER_WORD}`);
      const dockedArt = await readOfflineArt(reassignedSlot);
      expect(dockedArt.count, 'slot 0 shows one grey glyph after the swap').toBe(1);
      expect(
        maskImagePath(dockedArt.maskImage ?? ''),
        'slot 0 swaps the landing mask for the docking mask',
      ).toBe(`/icons/${DOCKING_ICON}`);
      expect(dockedArt.backgroundColor, 'slot 0 keeps the grey glyph colour').toBe(
        OFFLINE_ART_COLOUR,
      );

      await openPickerForSlot(page, LANDING_SLOT_INDEX);
      await pickerOption(page, QUANTUM_TRAVEL_TYPE).click();
      await expect(pickerDialog(page), 'picking Quantum Travel closes the dialog').toBeHidden();
      const reassigned = requestsSlots();
      reassigned[LANDING_SLOT_INDEX] = QUANTUM_TRAVEL_TYPE;
      expect(endpoint.requests, 'the offline picks keep the other slots').toEqual([
        { method: 'PUT', contentType: 'application/json', body: layoutBody(dockedSlots) },
        { method: 'PUT', contentType: 'application/json', body: layoutBody(reassigned) },
      ]);
      await harness.send(
        offlineStateSnapshot({ revision: INITIAL_REVISION + 2, slots: reassigned }),
      );
      await expect(
        reassignedSlot.locator(OFFLINE_BANNER_TAG),
        'slot 0 shows the Quantum Travel banner',
      ).toHaveText(`${QDRIVE_CAPTION} ${OFFLINE_BANNER_WORD}`);
      expect((await readOfflineArt(reassignedSlot)).count, 'the QDRIVE banner has no art').toBe(0);
      await expect(reassignedSlot.locator(OFFLINE_ART_TAG)).toHaveCount(0);
      for (const tile of COMMAND_TILES.filter((entry) => entry.slotIndex !== LANDING_SLOT_INDEX)) {
        await expect(slotAt(page, tile.slotIndex).locator(OFFLINE_BANNER_TAG), tile.caption).toHaveText(
          `${tile.caption} ${OFFLINE_BANNER_WORD}`,
        );
      }
      await leaveEditMode(page);

      await harness.send(onlineSnapshot(INITIAL_REVISION + 3));
      await expectTilesMounted(page);
      const reconnected = await readTiles(page);
      expect(reconnected[0]?.accessibleName).toBe(LANDING_CAPTION);
      expect(reconnected[1]?.accessibleName).toBe(DOCKING_CAPTION);
      expect(reconnected[2]?.state).toBe(INACTIVE_STATE);
      expect(reconnected[2]?.accessibleName).toBe(UNLOCK_INACTIVE_NAME);
      expect(reconnected[2]?.values).toEqual([INACTIVE_WORD]);
    });

    test('AC 7: captions, values and glyphs fit inside the tile at both viewports', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);

      await harness.send(onlineSnapshot(INITIAL_REVISION, { doorsLocked: true }));
      await expect(unlockRoot, 'the unlock tile is active while locked').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        ACTIVE_STATE,
      );
      for (const tile of COMMAND_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const label = `${viewport.name} ${tile.caption}`;
        await expect(slot.locator(ROOT_SELECTOR), label).toHaveCount(1);
        await expect(slot.locator(`${ROOT_SELECTOR} > ${BUTTON_FACE_CAPTION_TAG}`), label).toHaveText(
          tile.caption,
        );
        const fit = await readTileFit(slot, ROOT_SELECTOR);
        expectContentFits(fit, label);
        expectValuesInsideContent(fit, label);
        expectTileGeometry(fit, viewport, label);
        expectTextWidth(
          fit.captionTextWidth,
          textWidthPin(viewport, tile.caption),
          `${label}: the caption text width`,
        );
        const report = await readRequestTile(slot);
        expect(report.captionColour, `${label}: the caption colour`).toBe(CAPTION_COLOUR);
        expectContrast(
          report.captionColour,
          report.surface,
          MIN_TEXT_CONTRAST,
          true,
          `${label}: the caption`,
        );
        if (tile.slotIndex === UNLOCK_SLOT_INDEX) {
          expectUnlockGlyph(fit, report, viewport, label, ACTIVE_COLOUR);
          const activeValue = requireValue(fit, ACTIVE_WORD, label);
          expectTextWidth(
            activeValue.box.width,
            textWidthPin(viewport, ACTIVE_WORD),
            `${label}: the ACTIVE value width`,
          );
          const typography = await readTypography(unlockRoot.locator(BUTTON_FACE_VALUE_TAG));
          expectClose(
            typography.fontSizePx,
            valueSizePx(viewport.size),
            `${label}: the value font size`,
          );
          expect(report.accent, `${label}: the active accent`).toBe(ACTIVE_ACCENT);
          expect(report.valueColour, `${label}: the active value colour`).toBe(ACTIVE_COLOUR);
          expect(parseRing(report.boxShadow).colour, `${label}: the active ring`).toBe(
            ACTIVE_COLOUR,
          );
          expectContrast(
            report.valueColour ?? '',
            report.surface,
            MIN_TEXT_CONTRAST,
            false,
            `${label}: the ACTIVE value`,
          );
          expectContrast(
            ACTIVE_COLOUR,
            report.surface,
            MIN_GRAPHIC_CONTRAST,
            false,
            `${label}: the green ring`,
          );
        } else {
          expect(fit.artTag, `${label}: the request art`).toBe(REQUEST_ART_TAG);
          const art = requireBox(fit.art, `${label}: the request art`);
          expect(
            sameFrame(art, fit.content, BOX_TOLERANCE_PX),
            `${label}: the request art fills the content box`,
          ).toBe(true);
          const glyph = requireBox(fit.glyph, `${label}: the request glyph`);
          const glyphSize = glyphSizePin(viewport, label);
          expectClose(glyph.width, glyphSize, `${label}: the glyph width`);
          expectClose(glyph.height, glyphSize, `${label}: the glyph height`);
          expect(
            isInside(glyph, fit.content, BOX_TOLERANCE_PX),
            `${label}: the glyph lies inside the content box`,
          ).toBe(true);
          expect(
            maskImagePath(report.glyphMaskImage ?? ''),
            `${label}: the glyph mask uses the catalog icon`,
          ).toBe(`/icons/${tile.icon}`);
          expect(report.glyphColour, `${label}: the neutral glyph colour`).toBe(GLYPH_COLOUR);
          expect(report.state, `${label}: no data-state on a request trigger`).toBeNull();
          expect(report.accent, `${label}: the base accent`).toBe(BASE_ACCENT);
          expect(parseRing(report.boxShadow).colour, `${label}: the base ring`).toBe(
            BASE_RING_COLOUR,
          );
          expect(report.color, `${label}: the root colour`).toBe(ROOT_COLOUR);
          expectContrast(
            ROOT_COLOUR,
            report.surface,
            MIN_TEXT_CONTRAST,
            false,
            `${label}: the tile colour`,
          );
          expectContrast(
            rgbStringOf(report.accent),
            report.surface,
            MIN_GRAPHIC_CONTRAST,
            false,
            `${label}: the cyan ring`,
          );
        }
      }

      await harness.send(onlineSnapshot(INITIAL_REVISION + 1, { doorsLocked: false }));
      await expect(unlockRoot, 'the unlock tile is inactive when unlocked').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        INACTIVE_STATE,
      );
      const inactiveFit = await readTileFit(unlockSlot, ROOT_SELECTOR);
      const inactiveLabel = `${viewport.name} ${UNLOCK_CAPTION} INACTIVE`;
      expectContentFits(inactiveFit, inactiveLabel);
      expectValuesInsideContent(inactiveFit, inactiveLabel);
      expectTileGeometry(inactiveFit, viewport, inactiveLabel);
      expectTextWidth(
        inactiveFit.captionTextWidth,
        textWidthPin(viewport, UNLOCK_CAPTION),
        `${inactiveLabel}: the caption text width`,
      );
      const inactiveValue = requireValue(inactiveFit, INACTIVE_WORD, inactiveLabel);
      expectTextWidth(
        inactiveValue.box.width,
        textWidthPin(viewport, INACTIVE_WORD),
        `${inactiveLabel}: the INACTIVE value width`,
      );
      const inactiveReport = await readRequestTile(unlockSlot);
      expectUnlockGlyph(inactiveFit, inactiveReport, viewport, inactiveLabel, INACTIVE_COLOUR);
      expect(inactiveReport.accent, `${inactiveLabel}: the inactive accent`).toBe(INACTIVE_ACCENT);
      expect(inactiveReport.valueColour, `${inactiveLabel}: the inactive value colour`).toBe(
        INACTIVE_COLOUR,
      );
      expect(parseRing(inactiveReport.boxShadow).colour, `${inactiveLabel}: the inactive ring`).toBe(
        INACTIVE_COLOUR,
      );
      const inactiveTypography = await readTypography(unlockRoot.locator(BUTTON_FACE_VALUE_TAG));
      expectClose(
        inactiveTypography.fontSizePx,
        valueSizePx(viewport.size),
        `${inactiveLabel}: the value font size`,
      );
      expectContrast(
        INACTIVE_COLOUR,
        inactiveReport.surface,
        MIN_TEXT_CONTRAST,
        false,
        `${inactiveLabel}: the INACTIVE value`,
      );
      expectContrast(
        INACTIVE_COLOUR,
        inactiveReport.surface,
        MIN_TEXT_CONTRAST,
        false,
        `${inactiveLabel}: the slate ring`,
      );
      expectLayoutInsideViewport(await measureLayout(page));
    });

    test('AC 7: focus and keyboard behave like the other interactive buttons', async ({ page }) => {
      const endpoint = await mockActionEndpoint(page, () => ({ body: ACCEPTED_OUTCOME_BODY }));
      const harness = await openDeckViewHarness(page);
      await harness.send(onlineSnapshot(INITIAL_REVISION));
      await expectTilesMounted(page);
      const landingRoot = slotAt(page, LANDING_SLOT_INDEX).locator(ROOT_SELECTOR);
      const dockingRoot = slotAt(page, DOCKING_SLOT_INDEX).locator(ROOT_SELECTOR);
      const unlockRoot = slotAt(page, UNLOCK_SLOT_INDEX).locator(ROOT_SELECTOR);

      await expect(page.getByRole('button', { name: LANDING_CAPTION, exact: true })).toHaveCount(1);
      await expect(page.getByRole('button', { name: DOCKING_CAPTION, exact: true })).toHaveCount(1);
      await expect(
        page.getByRole('button', { name: UNLOCK_INACTIVE_NAME, exact: true }),
      ).toHaveCount(1);

      const tabStops: readonly (readonly [Locator, string])[] = [
        [landingRoot, LANDING_CAPTION],
        [dockingRoot, DOCKING_CAPTION],
        [unlockRoot, UNLOCK_CAPTION],
      ];
      for (const [root, label] of tabStops) {
        await page.keyboard.press('Tab');
        await expect(root, `Tab focuses the ${label} tile`).toBeFocused();
      }

      await landingRoot.focus();
      await expect(landingRoot).toBeFocused();
      const enterResponse = page.waitForResponse(ACTION_ROUTE);
      await page.keyboard.press('Enter');
      await enterResponse;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);

      await unlockRoot.focus();
      await expect(unlockRoot).toBeFocused();
      const spaceResponse = page.waitForResponse(ACTION_ROUTE);
      await page.keyboard.press('Space');
      await spaceResponse;
      await page.waitForTimeout(RESPONSE_SETTLE_MS);
      expect(endpoint.requests, 'Enter and Space send one request each').toEqual([
        requestRecord(LANDING_TYPE),
        requestRecord(UNLOCK_TYPE),
      ]);

      const focused = await unlockRoot.elementHandle();
      if (focused === null) {
        throw new Error('The unlock tile has no element handle.');
      }
      const steps: readonly (readonly [boolean | null, string, string])[] = [
        [null, INACTIVE_STATE, UNLOCK_INACTIVE_NAME],
        [true, ACTIVE_STATE, UNLOCK_ACTIVE_NAME],
        [false, INACTIVE_STATE, UNLOCK_INACTIVE_NAME],
        [true, ACTIVE_STATE, UNLOCK_ACTIVE_NAME],
      ];
      let revision = INITIAL_REVISION + 1;
      for (const [doorsLocked, state, name] of steps) {
        await harness.send(onlineSnapshot(revision, { doorsLocked }));
        revision += 1;
        await expect(unlockRoot, `doorsLocked ${doorsLocked}`).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          state,
        );
        await expect(unlockRoot, `doorsLocked ${doorsLocked}`).toHaveAttribute(
          ARIA_LABEL_ATTRIBUTE,
          name,
        );
        expect(
          await isFocusedAndConnected(focused),
          `doorsLocked ${doorsLocked}: focus stays on the unlock tile`,
        ).toBe(true);
      }

      for (const tile of COMMAND_TILES) {
        const report = await readRequestTile(slotAt(page, tile.slotIndex));
        expect(report.ariaPressed, `${tile.caption}: no aria-pressed`).toBeNull();
        expect(report.liveRegions, `${tile.caption}: no aria-live on the tile or its ancestors`).toEqual(
          [],
        );
        expect(report.rootTag, `${tile.caption}: the native button root`).toBe('button');
        expect(report.rootType, `${tile.caption}: the root type attribute`).toBe('button');
      }
    });
  });
}

function requestsSlots(): (string | null)[] {
  return [...REQUESTS_LAYOUT];
}

function onlineSnapshot(
  revision: number,
  options: SnapshotOptions = {},
): OnlineStateSnapshot {
  return onlineStateSnapshot({ revision, slots: requestsSlots(), ...options });
}

function requestCommandBody(type: string): string {
  return JSON.stringify({ command: type });
}

function refusedBody(reason: string): string {
  return JSON.stringify({ status: 'refused', reason });
}

function requestRecord(type: string) {
  return { method: 'POST', contentType: 'application/json', body: requestCommandBody(type) };
}

function refusedOutcomes(reasons: readonly string[]): ActionResponder {
  let index = 0;
  return () => {
    const reason = reasons[index % reasons.length] ?? '';
    index += 1;
    return { body: refusedBody(reason) };
  };
}

function expectNewOption(
  reports: readonly PickerOptionReport[],
  type: string,
  title: string,
  icon: string,
): number {
  const index = reports.findIndex((report) => report.optionType === type);
  if (index < 0) {
    throw new Error(`The picker does not list the ${type} option.`);
  }
  expect(reports[index], `${type} option report`).toEqual({
    tag: 'button',
    optionType: type,
    htmlType: 'button',
    text: title,
    iconCount: 1,
    iconMaskPath: `/icons/${icon}`,
    iconAriaHidden: 'true',
  });
  return index;
}

async function expectTilesMounted(page: Page): Promise<void> {
  for (const tile of COMMAND_TILES) {
    await expect(slotAt(page, tile.slotIndex), tile.caption).toHaveAttribute(
      DATA_STATE_ATTRIBUTE,
      BUTTON_SLOT_STATE,
    );
    await expect(slotAt(page, tile.slotIndex).locator(ROOT_SELECTOR), tile.caption).toHaveCount(1);
  }
  await expect(slotAt(page, UNLOCK_SLOT_INDEX).locator(ROOT_SELECTOR)).toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    INACTIVE_STATE,
  );
}

function readRequestTile(slot: Locator): Promise<RequestTileReport> {
  return slot.evaluate((slotElement, selectors) => {
    const root = slotElement.querySelector(selectors.rootSelector);
    const caption = root?.querySelector(selectors.captionTag) ?? null;
    if (!(root instanceof HTMLElement) || !(caption instanceof HTMLElement)) {
      throw new Error('The request or port slot has no native button root or caption.');
    }
    const slotStyle = getComputedStyle(slotElement);
    const rootStyle = getComputedStyle(root);
    const values = Array.from(root.querySelectorAll(selectors.valueTag));
    const firstValue = values[0] ?? null;
    const arts = Array.from(root.querySelectorAll(selectors.artTag));
    const firstArt = arts[0] ?? null;
    const glyph = firstArt?.querySelector(selectors.glyphTag) ?? null;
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
      accent: rootStyle.getPropertyValue(selectors.accentProperty).trim(),
      boxShadow: rootStyle.boxShadow,
      color: rootStyle.color,
      captionText: caption.textContent,
      captionColour: getComputedStyle(caption).color,
      values: values.map((value) => value.textContent ?? ''),
      valueColour: firstValue instanceof HTMLElement ? getComputedStyle(firstValue).color : null,
      valueFontSizePx:
        firstValue instanceof HTMLElement
          ? Number.parseFloat(getComputedStyle(firstValue).fontSize)
          : null,
      disabled: root.hasAttribute(selectors.disabledAttribute),
      ariaPressed: root.getAttribute(selectors.pressedAttribute),
      liveRegions,
      artCount: arts.length,
      artChildTags:
        firstArt === null ? [] : Array.from(firstArt.children).map((child) => child.localName),
      glyphAriaHidden: glyph?.getAttribute('aria-hidden') ?? null,
      glyphMaskImage: glyph instanceof HTMLElement ? getComputedStyle(glyph).maskImage : null,
      glyphColour: glyph instanceof HTMLElement ? getComputedStyle(glyph).backgroundColor : null,
      surface: {
        tileBackground: slotStyle.backgroundColor,
        tileOpacity: Number(slotStyle.opacity),
        pageBackground: getComputedStyle(document.body).backgroundColor,
      },
    };
  }, REQUEST_TILE_SELECTORS);
}

function readTiles(page: Page): Promise<RequestTileReport[]> {
  return Promise.all(COMMAND_TILES.map((tile) => readRequestTile(slotAt(page, tile.slotIndex))));
}

async function readRing(root: Locator): Promise<RingReport> {
  return parseRing((await readTypography(root)).boxShadow);
}

async function tapRoot(page: Page, tile: CommandTile): Promise<void> {
  const response = page.waitForResponse(ACTION_ROUTE);
  await slotAt(page, tile.slotIndex).locator(ROOT_SELECTOR).click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
}

async function focusAndPress(page: Page, tile: CommandTile, key: string): Promise<void> {
  const root = slotAt(page, tile.slotIndex).locator(ROOT_SELECTOR);
  await root.focus();
  await expect(root, `${tile.caption} holds focus before ${key}`).toBeFocused();
  const response = page.waitForResponse(ACTION_ROUTE);
  await page.keyboard.press(key);
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
}

async function tapRefused(page: Page, slot: Locator, label: string): Promise<Locator> {
  const response = page.waitForResponse(ACTION_ROUTE);
  await slot.locator(ROOT_SELECTOR).click();
  await response;
  await page.waitForTimeout(RESPONSE_SETTLE_MS);
  const warning = slot.locator(ACTION_WARNING_TAG);
  await expect(warning, `${label}: the warning is visible`).toBeVisible();
  await expect(warning, `${label}: the warning is a status region`).toHaveAttribute(
    ROLE_ATTRIBUTE,
    STATUS_ROLE,
  );
  await expect(warning, `${label}: the warning reads Action refused`).toContainText(
    ACTION_WARNING_TEXT,
  );
  expect(await sitsOutsideTheButton(warning), `${label}: the warning sits outside the button`).toBe(
    true,
  );
  expect(await isDirectChildOfSlot(warning), `${label}: the warning is a direct child of the slot`).toBe(
    true,
  );
  return warning;
}

async function expectOfflineTile(
  page: Page,
  tile: CommandTile,
  viewport: Viewport,
): Promise<void> {
  const slot = slotAt(page, tile.slotIndex);
  const label = `${tile.caption} ${OFFLINE_BANNER_WORD}`;
  await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  const banner = slot.locator(OFFLINE_BANNER_TAG);
  await expect(banner, label).toHaveCount(1);
  await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(tile.caption);
  await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(OFFLINE_BANNER_WORD);
  await expect(slot, label).toHaveText(label);
  const art = await readOfflineArt(slot);
  expect(art.count, `${label}: one offline glyph`).toBe(1);
  expect(art.kind, `${label}: the glyph offline art`).toBe('glyph');
  expect(art.ariaHidden, `${label}: the glyph is decorative`).toBe('true');
  expect(art.role, `${label}: no role on the glyph`).toBeNull();
  expect(art.pointerEvents, `${label}: the glyph ignores pointer events`).toBe('none');
  expect(art.backgroundColor, `${label}: the grey glyph colour`).toBe(OFFLINE_ART_COLOUR);
  expect(
    maskImagePath(art.maskImage ?? ''),
    `${label}: the offline glyph mask uses the catalog icon`,
  ).toBe(`/icons/${tile.icon}`);
  expect(art.maskPosition, `${label}: the glyph mask position`).toBe('50% 50%');
  expect(art.maskRepeat, `${label}: the glyph mask repeat`).toBe('no-repeat');
  expect(art.maskSize, `${label}: the glyph mask size`).toBe('contain');
  expect(art.text, `${label}: the glyph has no text`).toBe('');
  expect(art.childTags, `${label}: the glyph has no children`).toEqual([]);
  expect(art.buttonCount, `${label}: no button inside the glyph`).toBe(0);
  expect(art.focusableCount, `${label}: no focusable inside the glyph`).toBe(0);
  const box = requireBox(art.box, `${label}: the offline glyph box`);
  const pin = offlineArtBoxPin(viewport, label);
  expectClose(box.width, pin.width, `${label}: the offline glyph width`);
  expectClose(box.height, pin.height, `${label}: the offline glyph height`);
  await expect(slot.locator(DECK_BUTTON_TAG), label).toHaveCount(0);
  await expect(slot.locator('button'), label).toHaveCount(0);
  await expect(slot.locator(BUTTON_FACE_TAG), label).toHaveCount(0);
}

function requireBox(box: Box | null, label: string): Box {
  if (box === null) {
    throw new Error(`${label} has no box.`);
  }
  return box;
}

interface UnlockGlyphPins {
  readonly glyphSize: number;
  readonly artHeight: number;
  readonly valueHeight: number;
  readonly glyphValueGap: number;
}

function unlockGlyphPins(viewport: Viewport, label: string): UnlockGlyphPins {
  const glyphSize = UNLOCK_GLYPH_SIZE_PINS[viewport.size.width];
  const artHeight = UNLOCK_ART_HEIGHT_PINS[viewport.size.width];
  const valueHeight = UNLOCK_VALUE_HEIGHT_PINS[viewport.size.width];
  const glyphValueGap = UNLOCK_GLYPH_VALUE_GAP_PINS[viewport.size.width];
  if (
    glyphSize === undefined ||
    artHeight === undefined ||
    valueHeight === undefined ||
    glyphValueGap === undefined
  ) {
    throw new Error(`${label}: no probed unlock glyph pins at ${viewport.name}.`);
  }
  return { glyphSize, artHeight, valueHeight, glyphValueGap };
}

function singleValue(fit: TileFitReport, label: string): ValueFit {
  const value = fit.values[0];
  if (fit.values.length !== 1 || value === undefined) {
    throw new Error(`${label}: the unlock tile shows ${fit.values.length} values.`);
  }
  return value;
}

function expectUnlockGlyph(
  fit: TileFitReport,
  report: RequestTileReport,
  viewport: Viewport,
  label: string,
  colour: string,
): void {
  expect(fit.artTag, `${label}: the unlock request art`).toBe(REQUEST_ART_TAG);
  const art = requireBox(fit.art, `${label}: the unlock request art`);
  const glyph = requireBox(fit.glyph, `${label}: the unlock glyph`);
  const pins = unlockGlyphPins(viewport, label);
  expectClose(art.x, fit.content.x, `${label}: the art row starts at the content left`);
  expectClose(art.width, fit.content.width, `${label}: the art row spans the content width`);
  expectClose(art.y, fit.content.y, `${label}: the art row starts at the content top`);
  expectClose(art.height, pins.artHeight, `${label}: the art row height`);
  expectClose(glyph.width, pins.glyphSize, `${label}: the unlock glyph width`);
  expectClose(glyph.height, pins.glyphSize, `${label}: the unlock glyph height`);
  expect(
    Math.abs(glyph.x + glyph.width / 2 - (fit.content.x + fit.content.width / 2)),
    `${label}: the unlock glyph is centred in the content`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(glyph.y + glyph.height / 2 - (art.y + art.height / 2)),
    `${label}: the unlock glyph is centred in the art row`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    isInside(glyph, fit.content, BOX_TOLERANCE_PX),
    `${label}: the unlock glyph lies inside the content box`,
  ).toBe(true);
  const value = singleValue(fit, label);
  expectClose(value.box.height, pins.valueHeight, `${label}: the value box height`);
  expectClose(
    value.box.y,
    glyph.y + glyph.height + pins.glyphValueGap,
    `${label}: the value sits below the unlock glyph with the row gap`,
  );
  expectClose(
    value.box.y + value.box.height,
    fit.content.y + fit.content.height,
    `${label}: the value bottom is flush with the content bottom`,
  );
  expect(report.artCount, `${label}: one request art`).toBe(1);
  expect(report.artChildTags, `${label}: the art holds the glyph`).toEqual([REQUEST_ART_GLYPH_TAG]);
  expect(report.glyphAriaHidden, `${label}: the glyph is decorative`).toBe('true');
  expect(
    maskImagePath(report.glyphMaskImage ?? ''),
    `${label}: the glyph mask uses the unlock icon`,
  ).toBe(`/icons/${UNLOCK_ICON}`);
  expect(report.glyphColour, `${label}: the unlock glyph colour`).toBe(colour);
  expectContrast(
    report.glyphColour ?? '',
    report.surface,
    MIN_GRAPHIC_CONTRAST,
    true,
    `${label}: the unlock glyph`,
  );
}

function glyphSizePin(viewport: Viewport, label: string): number {
  const pin = GLYPH_SIZE_PINS[viewport.size.width];
  if (pin === undefined) {
    throw new Error(`${label}: no probed glyph size at ${viewport.name}.`);
  }
  return pin;
}

function offlineArtBoxPin(viewport: Viewport, label: string): { width: number; height: number } {
  const pin = OFFLINE_ART_BOX_PINS[viewport.size.width];
  if (pin === undefined) {
    throw new Error(`${label}: no probed offline art box at ${viewport.name}.`);
  }
  return pin;
}

function textWidthPin(viewport: Viewport, text: string): number {
  const pins = TEXT_WIDTH_PINS[viewport.size.width];
  const pin = pins?.[text];
  if (pin === undefined) {
    throw new Error(`No probed text width for "${text}" at ${viewport.name}.`);
  }
  return pin;
}

function expectTextWidth(actual: number, expected: number, label: string): void {
  expect(
    Math.abs(actual - expected),
    `${label}: ${actual}px against the probed ${expected}px`,
  ).toBeLessThanOrEqual(TEXT_WIDTH_TOLERANCE_PX);
}

function expectTileGeometry(fit: TileFitReport, viewport: Viewport, label: string): void {
  expectClose(fit.face.width, tileSizePx(viewport.size), `${label}: the face box width`);
  expectClose(
    fit.content.width,
    tileSizePx(viewport.size) - 2 * facePaddingPx(viewport.size),
    `${label}: the content width`,
  );
  expectClose(fit.caption.height, captionLinePx(viewport.size), `${label}: the caption box height`);
}

function requireValue(fit: TileFitReport, word: string, label: string): ValueFit {
  const value = fit.values.find((candidate) => candidate.text === word);
  if (value === undefined) {
    throw new Error(`${label}: the tile shows no "${word}" value.`);
  }
  return value;
}

function expectContrast(
  colour: string,
  surface: Surface,
  threshold: number,
  sheened: boolean,
  label: string,
): void {
  const ratio = contrastOnGlass(colour, { tileOpacity: surface.tileOpacity, sheened });
  expect(ratio, `${label} contrast ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(threshold);
}

async function awaitProcessedSnapshot(
  page: Page,
  probe: JSHandle<MutationProbe>,
): Promise<void> {
  await expect.poll(() => slotStateWriteCount(probe)).toBeGreaterThan(0);
  await drainMicrotasks(page);
}
