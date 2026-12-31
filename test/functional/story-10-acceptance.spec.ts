import { expect, test as base } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { contrastOnGlass } from './support/contrast.js';
import type { Surface } from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_REQUESTS_DECK_URL,
  REQUESTS_DECK_URL,
  SHARED_DECK_URL,
  SLOT_COUNT,
  VIEWPORTS,
  expectClose,
  expectLayoutInsideViewport,
  expectSnapshotShape,
  isInside,
  measureLayout,
  openDeckAt,
  slotStatesOf,
  watchStateSocket,
} from './support/deckPage.js';
import type { Box, Viewport } from './support/deckPage.js';
import { REQUESTS_LAYOUT, SHARED_LAYOUT } from './support/deckServers.js';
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
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  DECK_PAGE_TAG,
  DECK_SLOT_TAG,
  EDIT_MODE_ATTRIBUTE,
  EDIT_MODE_ON_VALUE,
  EMPTY_SLOT_STATE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  REQUEST_ART_GLYPH_TAG,
  REQUEST_ART_TAG,
  SECOND_SLOT_INDEX,
  anyActiveElementInSlot,
  enterEditMode,
  expectContentFits,
  expectOfflineBandSpansSlot,
  expectTabNeverFocusesSlots,
  expectValuesInsideContent,
  isDirectChildOfSlot,
  leaveEditMode,
  maskImagePath,
  mockActionEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  parseRing,
  pickerDialog,
  readOfflineArt,
  readOfflineBanner,
  readPickerLayout,
  readPickerOptions,
  readTileFit,
  readTypography,
  readWordText,
  recordActionRequests,
  recordLayoutRequests,
  sameFrame,
  sitsOutsideTheButton,
  slotAt,
} from './support/deckViewPage.js';
import type {
  ActionResponder,
  PickerOptionReport,
  TileFitReport,
  ValueFit,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { onlineStateSnapshot } from './support/stateSnapshots.js';
import type { OnlineStateSnapshotOptions } from './support/stateSnapshots.js';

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

interface UnlockCase {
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
const REFUSAL_REASONS: readonly string[] = ['blocked', 'rate-limited', 'unknown-action', 'blocked'];
const OK_STATUS = 200;
const SHARED_OPTION_COUNT = 18;
const SHARED_ASSIGNED_COUNT = 14;
const REQUESTS_BUTTON_COUNT = 3;
const NEW_OPTION_COUNT = 3;
const INITIAL_REVISION = 1;
const RESPONSE_SETTLE_MS = 150;
const WARNING_GONE_TIMEOUT_MS = 2400;
const WARNING_STILL_VISIBLE_MS = 1300;
const WARNING_GONE_AFTER_MS = 1000;
const TEXT_WIDTH_TOLERANCE_PX = 1;
const TAB_PRESSES = 4;
const SLOT_OFFLINE_OPACITY = 0.55;
const MIN_GRAPHIC_CONTRAST = 3;
const MIN_TEXT_CONTRAST = 4.5;
const COMMAND_TILES: readonly CommandTile[] = [
  {
    slotIndex: LANDING_SLOT_INDEX,
    caption: LANDING_CAPTION,
    type: LANDING_TYPE,
    icon: LANDING_ICON,
  },
  {
    slotIndex: DOCKING_SLOT_INDEX,
    caption: DOCKING_CAPTION,
    type: DOCKING_TYPE,
    icon: DOCKING_ICON,
  },
  { slotIndex: UNLOCK_SLOT_INDEX, caption: UNLOCK_CAPTION, type: UNLOCK_TYPE, icon: UNLOCK_ICON },
];
const TRIGGER_TILES: readonly CommandTile[] = COMMAND_TILES.filter(
  (tile) => tile.slotIndex !== UNLOCK_SLOT_INDEX,
);
const NEW_OPTIONS: readonly (readonly [string, string, string])[] = [
  [LANDING_TYPE, LANDING_TITLE, LANDING_ICON],
  [DOCKING_TYPE, DOCKING_TITLE, DOCKING_ICON],
  [UNLOCK_TYPE, UNLOCK_TITLE, UNLOCK_ICON],
];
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

    test('AC 1: the assignment picker lists the landing, docking and unlock-all-ports buttons with their titles and icons', async ({
      page,
    }) => {
      const layoutRequests = recordLayoutRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.slots).toEqual([...SHARED_LAYOUT]);

      await enterEditMode(page);
      await openPickerForSlot(page, SECOND_SLOT_INDEX);
      await expect(page.getByRole('dialog', { name: 'Assign slot 2' })).toBeVisible();

      const reports = await readPickerOptions(page);
      expect(reports, 'the shared picker lists 18 options').toHaveLength(SHARED_OPTION_COUNT);
      expect(reports.at(-1), 'Empty is the last option').toEqual(
        optionReport(null, EMPTY_OPTION_TEXT, null),
      );
      const newReports = reports.slice(SHARED_OPTION_COUNT - NEW_OPTION_COUNT - 1, SHARED_OPTION_COUNT - 1);
      expect(newReports, 'the three new buttons sit in order before Empty with their icons').toEqual(
        NEW_OPTIONS.map(([type, title, icon]) => optionReport(type, title, icon)),
      );
      expect(
        reports[SHARED_OPTION_COUNT - NEW_OPTION_COUNT - 2]?.optionType,
        'the option directly before Request Landing is qt-fuel',
      ).toBe(PREVIOUS_OPTION_TYPE);

      const layout = await readPickerLayout(page);
      expect(isInside(layout.dialog, layout.viewport, BOX_TOLERANCE_PX), 'the dialog lies inside the viewport').toBe(
        true,
      );
      expect(isInside(layout.surface, layout.viewport, BOX_TOLERANCE_PX), 'the surface lies inside the viewport').toBe(
        true,
      );
      expect(isInside(layout.surface, layout.dialog, BOX_TOLERANCE_PX), 'the surface lies inside the dialog').toBe(
        true,
      );
      expect(
        layout.dialogScrollHeight,
        'the dialog shows no inner scroll bar',
      ).toBeLessThanOrEqual(layout.dialogClientHeight);
      expect(
        layout.surfaceScrollHeight,
        'the surface shows no inner vertical scroll bar',
      ).toBeLessThanOrEqual(layout.surfaceClientHeight);
      expect(
        layout.surfaceScrollWidth,
        'the surface shows no inner horizontal scroll bar',
      ).toBeLessThanOrEqual(layout.surfaceClientWidth);
      expect(layout.options, 'every option is measured').toHaveLength(SHARED_OPTION_COUNT);
      for (const option of layout.options) {
        const label = `option "${option.text}"`;
        expect(option.scrollWidth, `${label} has no horizontal text overflow`).toBeLessThanOrEqual(
          option.clientWidth,
        );
        expect(option.scrollHeight, `${label} has no vertical text overflow`).toBeLessThanOrEqual(
          option.clientHeight,
        );
        expect(option.labelRects.length, `${label} has a rendered label`).toBeGreaterThan(0);
        for (const rect of option.labelRects) {
          expect(isInside(rect, option.box, BOX_TOLERANCE_PX), `${label} label lies inside its button`).toBe(
            true,
          );
        }
        expect(isInside(option.box, layout.surface, BOX_TOLERANCE_PX), `${label} lies inside the surface`).toBe(
          true,
        );
      }
      for (const [, title] of NEW_OPTIONS) {
        const option = layout.options.find((candidate) => candidate.text === title);
        if (option === undefined) {
          throw new Error(`The picker shows no "${title}" option.`);
        }
        for (const rect of option.labelRects) {
          expect(
            isInside(rect, layout.viewport, BOX_TOLERANCE_PX),
            `the "${title}" label lies inside the viewport`,
          ).toBe(true);
        }
      }

      await page.keyboard.press('Escape');
      await expect(pickerDialog(page), 'Escape closes the picker').toBeHidden();
      await expect(page.locator(DECK_PAGE_TAG), 'edit mode stays on').toHaveAttribute(
        EDIT_MODE_ATTRIBUTE,
        EDIT_MODE_ON_VALUE,
      );
      expect(layoutRequests.requests, 'the picker was never used to save').toEqual([]);

      await leaveEditMode(page);
      const states = await slotStatesOf(page.locator(DECK_SLOT_TAG));
      const assigned = [...SHARED_LAYOUT].filter((slot) => slot !== null).length;
      expect(assigned, 'the shared layout assigns 14 slots').toBe(SHARED_ASSIGNED_COUNT);
      expect(states).toHaveLength(SLOT_COUNT);
      expect(
        states.filter((slot) => slot.state === BUTTON_SLOT_STATE),
        'the shared deck shows 14 button slots',
      ).toHaveLength(assigned);
      expect(
        states.filter((slot) => slot.state === EMPTY_SLOT_STATE),
        'the shared deck shows 7 empty slots',
      ).toHaveLength(SLOT_COUNT - assigned);
    });

    test('AC 2: the three tiles show the catalog glyph in the content, decorative and in the state colour', async ({
      page,
    }) => {
      await openDeckAt(page, REQUESTS_DECK_URL);
      for (const tile of TRIGGER_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const label = `${viewport.name} ${tile.caption}`;
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        const root = slot.locator(ROOT_SELECTOR);
        await expect(root, label).toHaveAttribute(BUTTON_TYPE_ATTRIBUTE, tile.type);
        await expect(root, label).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, tile.caption);
        const report = await readRequestTile(slot);
        expect(report.state, `${label}: no data-state`).toBeNull();
        expect(report.values, label).toEqual([]);
        expect(report.artCount, label).toBe(1);
        expect(report.artChildTags, label).toEqual([REQUEST_ART_GLYPH_TAG]);
        expect(report.glyphAriaHidden, label).toBe('true');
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
      expectLayoutInsideViewport(await measureLayout(page));
    });

    test('AC 3: tapping the three tiles on the live demo deck sends the three commands and is accepted', async ({
      page,
    }) => {
      const actionRequests = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, REQUESTS_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect([...REQUESTS_LAYOUT], 'REQUESTS_LAYOUT assigns the three buttons to slots 0-2').toEqual([
        LANDING_TYPE,
        DOCKING_TYPE,
        UNLOCK_TYPE,
        ...new Array<string | null>(SLOT_COUNT - REQUESTS_BUTTON_COUNT).fill(null),
      ]);
      expect(snapshot.state.slots).toEqual([...REQUESTS_LAYOUT]);
      expect(snapshot.state.slots[LANDING_SLOT_INDEX]).toBe(LANDING_TYPE);
      expect(snapshot.state.slots[DOCKING_SLOT_INDEX]).toBe(DOCKING_TYPE);
      expect(snapshot.state.slots[UNLOCK_SLOT_INDEX]).toBe(UNLOCK_TYPE);

      const unlockRoot = slotAt(page, UNLOCK_SLOT_INDEX).locator(ROOT_SELECTOR);
      for (const tile of COMMAND_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        await expect(slot, tile.caption).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(slot.locator(ROOT_SELECTOR).locator(BUTTON_FACE_CAPTION_TAG), tile.caption).toHaveText(
          tile.caption,
        );
      }
      await expect(unlockRoot, 'the demo reports no door state').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        INACTIVE_STATE,
      );
      await expect(unlockRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, UNLOCK_INACTIVE_NAME);
      await expect(unlockRoot.locator(BUTTON_FACE_VALUE_TAG)).toHaveText([INACTIVE_WORD]);
      const before = await readTiles(page);

      for (const tile of COMMAND_TILES) {
        const responsePromise = page.waitForResponse(ACTION_ROUTE);
        await slotAt(page, tile.slotIndex).locator(ROOT_SELECTOR).click();
        const response = await responsePromise;
        const request = response.request();
        expect(request.method(), tile.caption).toBe('POST');
        expect(request.headers()['content-type'], tile.caption).toBe('application/json');
        expect(request.postData(), tile.caption).toBe(requestCommandBody(tile.type));
        expect(response.status(), tile.caption).toBe(OK_STATUS);
        expect(await response.text(), tile.caption).toBe(ACCEPTED_OUTCOME_BODY);
      }

      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionRequests.requests, 'each tile sends one POST /action').toEqual(
        COMMAND_TILES.map(() => 'POST /action'),
      );
      expect(await page.locator(ACTION_WARNING_TAG).count(), 'no warning appears on acceptance').toBe(
        0,
      );
      for (const tile of COMMAND_TILES) {
        expect(
          await slotAt(page, tile.slotIndex).locator(ACTION_WARNING_TAG).count(),
          `${tile.caption}: no warning in the slot`,
        ).toBe(0);
      }
      expect(await readTiles(page), 'the tiles keep their state after the taps').toEqual(before);
    });

    test('AC 5: the unlock-all-ports tile is active when the doors are locked and inactive otherwise', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
      const inactive: Omit<UnlockCase, 'label' | 'options'> = {
        state: INACTIVE_STATE,
        name: UNLOCK_INACTIVE_NAME,
        word: INACTIVE_WORD,
        accent: INACTIVE_ACCENT,
        colour: INACTIVE_COLOUR,
      };
      const cases: readonly UnlockCase[] = [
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
        const report = await readRequestTile(unlockSlot);
        const ring = parseRing(report.boxShadow);
        expect(report.state, entry.label).toBe(entry.state);
        expect(report.accessibleName, entry.label).toBe(entry.name);
        expect(report.values, entry.label).toEqual([entry.word]);
        expect(report.buttonType, entry.label).toBe(UNLOCK_TYPE);
        expect(report.artCount, `${entry.label}: one request art`).toBe(1);
        expect(report.glyphAriaHidden, `${entry.label}: the glyph is decorative`).toBe('true');
        expect(
          maskImagePath(report.glyphMaskImage ?? ''),
          `${entry.label}: the glyph mask uses the unlock icon`,
        ).toBe(`/icons/${UNLOCK_ICON}`);
        expect(report.glyphColour, `${entry.label}: the glyph colour`).toBe(entry.colour);
        expect(report.accent, `${entry.label}: the accent token`).toBe(entry.accent);
        expect(report.valueColour, `${entry.label}: the value colour`).toBe(entry.colour);
        expect(ring.colour, `${entry.label}: the ring colour`).toBe(entry.colour);
        expect(report.disabled, `${entry.label}: the unlock tile stays enabled`).toBe(false);
        await expect(
          unlockRoot.locator(BUTTON_FACE_CAPTION_TAG),
          `${entry.label}: the caption`,
        ).toHaveText(UNLOCK_CAPTION);
        for (const trigger of TRIGGER_TILES) {
          const triggerReport = await readRequestTile(slotAt(page, trigger.slotIndex));
          expect(triggerReport.state, `${entry.label}: the ${trigger.caption} trigger has no data-state`).toBeNull();
          expect(triggerReport.captionText, `${entry.label}: the ${trigger.caption} trigger keeps its caption`).toBe(
            trigger.caption,
          );
        }
      }
    });

    test('AC 6: while offline the three tiles keep their glyph in grey and send nothing', async ({
      page,
    }) => {
      const actionRequests = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_REQUESTS_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection, 'the offline server reports an offline connection').toBe(
        'offline',
      );
      expect(snapshot.state.slots).toEqual([...REQUESTS_LAYOUT]);
      expect(Object.hasOwn(snapshot.state.game, 'vehicle'), 'the offline game carries no vehicle').toBe(
        false,
      );

      for (const tile of COMMAND_TILES) {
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
        const box = requireBox(art.box, `${label}: the offline glyph box`);
        const pin = offlineArtBoxPin(viewport, label);
        expectClose(box.width, pin.width, `${label}: the offline glyph width`);
        expectClose(box.height, pin.height, `${label}: the offline glyph height`);
        await expect(slot.locator(DECK_BUTTON_TAG), label).toHaveCount(0);
        await expect(slot.locator('button'), label).toHaveCount(0);
        await expect(slot.locator(BUTTON_FACE_TAG), label).toHaveCount(0);

        const report = await readOfflineBanner(slot);
        expect(report.surface.tileOpacity, `${label}: the offline slot opacity`).toBeCloseTo(
          SLOT_OFFLINE_OPACITY,
          5,
        );
        expectOfflineBandSpansSlot(report, label);
        expect(
          isInside(report.caption, report.slot, BOX_TOLERANCE_PX),
          `${label}: the caption box lies inside the tile`,
        ).toBe(true);
        expect(
          (await readWordText(slot)).lineCount,
          `${label}: the OFFLINE word sits on one line`,
        ).toBe(1);

        await slot.tap();
        expect(
          await anyActiveElementInSlot(page),
          `${label}: the tap moves no focus into a slot`,
        ).toBe(false);
      }
      await page.waitForTimeout(NEGATIVE_SETTLE_MS);
      expect(actionRequests.requests, 'the offline tiles send no /action request').toEqual([]);
      expect(await page.locator(ACTION_WARNING_TAG).count(), 'no warning appears while offline').toBe(
        0,
      );
      for (const tile of COMMAND_TILES) {
        expect(
          await slotAt(page, tile.slotIndex).locator(ACTION_WARNING_TAG).count(),
          `${tile.caption}: no warning in the slot`,
        ).toBe(0);
      }
      await expectTabNeverFocusesSlots(page, TAB_PRESSES);
    });

    test('AC 7: the three captions and the request glyphs fit inside the tile content at both viewports with the deck look and contrast', async ({
      page,
    }) => {
      await openDeckAt(page, REQUESTS_DECK_URL);
      for (const tile of COMMAND_TILES) {
        const slot = slotAt(page, tile.slotIndex);
        const label = `${viewport.name} ${tile.caption}`;
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
        await expect(slot.locator(ROOT_SELECTOR).locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(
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
        const ring = parseRing(report.boxShadow);
        expectClose(ring.spreadPx, ringWidthPx(viewport.size), `${label}: the ring spread`);
        expect(ring.inset, `${label}: the ring is inset`).toBe(true);
        expect(report.captionColour, `${label}: the caption colour`).toBe(CAPTION_COLOUR);
        expectContrast(
          report.captionColour,
          report.surface,
          MIN_TEXT_CONTRAST,
          true,
          `${label}: the caption`,
        );
        if (tile.slotIndex === UNLOCK_SLOT_INDEX) {
          expectUnlockGlyph(fit, report, viewport, label, INACTIVE_COLOUR);
          const inactiveValue = requireValue(fit, INACTIVE_WORD, label);
          expectTextWidth(
            inactiveValue.box.width,
            textWidthPin(viewport, INACTIVE_WORD),
            `${label}: the INACTIVE value width`,
          );
          expect(report.state, `${label}: the inactive state`).toBe(INACTIVE_STATE);
          expect(report.accent, `${label}: the inactive accent`).toBe(INACTIVE_ACCENT);
          expect(ring.colour, `${label}: the slate ring`).toBe(INACTIVE_COLOUR);
          expect(report.valueColour, `${label}: the slate value`).toBe(INACTIVE_COLOUR);
          expectContrast(
            INACTIVE_COLOUR,
            report.surface,
            MIN_TEXT_CONTRAST,
            false,
            `${label}: the slate ring and value`,
          );
          continue;
        }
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
        expect(ring.colour, `${label}: the cyan ring`).toBe(BASE_RING_COLOUR);
        expect(report.color, `${label}: the root colour`).toBe(ROOT_COLOUR);
        expectContrast(
          BASE_RING_COLOUR,
          report.surface,
          MIN_GRAPHIC_CONTRAST,
          false,
          `${label}: the cyan ring`,
        );
        expectContrast(
          ROOT_COLOUR,
          report.surface,
          MIN_TEXT_CONTRAST,
          false,
          `${label}: the tile colour`,
        );
      }
      expectLayoutInsideViewport(await measureLayout(page));

      const extraPage = await page.context().newPage();
      const extraErrors = recordPageErrors(extraPage);
      const harness = await openDeckViewHarness(extraPage);
      await harness.send(onlineSnapshot(INITIAL_REVISION, { doorsLocked: true }));
      for (const tile of COMMAND_TILES) {
        await expect(slotAt(extraPage, tile.slotIndex)).toHaveAttribute(
          DATA_STATE_ATTRIBUTE,
          BUTTON_SLOT_STATE,
        );
        await expect(
          slotAt(extraPage, tile.slotIndex).locator(ROOT_SELECTOR).locator(BUTTON_FACE_CAPTION_TAG),
          `${tile.caption}: the harness caption`,
        ).toHaveText(tile.caption);
      }
      const unlockSlot = slotAt(extraPage, UNLOCK_SLOT_INDEX);
      const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
      await expect(unlockRoot, 'the harness unlock tile is active while locked').toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        ACTIVE_STATE,
      );
      const activeLabel = `${viewport.name} harness ${UNLOCK_ACTIVE_NAME}`;
      const activeFit = await readTileFit(unlockSlot, ROOT_SELECTOR);
      expectContentFits(activeFit, activeLabel);
      expectValuesInsideContent(activeFit, activeLabel);
      expectTileGeometry(activeFit, viewport, activeLabel);
      expectTextWidth(
        activeFit.captionTextWidth,
        textWidthPin(viewport, UNLOCK_CAPTION),
        `${activeLabel}: the caption text width`,
      );
      const activeValue = requireValue(activeFit, ACTIVE_WORD, activeLabel);
      expectTextWidth(
        activeValue.box.width,
        textWidthPin(viewport, ACTIVE_WORD),
        `${activeLabel}: the ACTIVE value width`,
      );
      const activeTypography = await readTypography(unlockRoot.locator(BUTTON_FACE_VALUE_TAG));
      expectClose(
        activeTypography.fontSizePx,
        valueSizePx(viewport.size),
        `${activeLabel}: the value font size`,
      );
      const activeReport = await readRequestTile(unlockSlot);
      expectUnlockGlyph(activeFit, activeReport, viewport, activeLabel, ACTIVE_COLOUR);
      expect(activeReport.valueColour, `${activeLabel}: the active value colour`).toBe(ACTIVE_COLOUR);
      expectContrast(
        ACTIVE_COLOUR,
        activeReport.surface,
        MIN_TEXT_CONTRAST,
        false,
        `${activeLabel}: the active value`,
      );
      expectContrast(
        parseRing(activeReport.boxShadow).colour,
        activeReport.surface,
        MIN_GRAPHIC_CONTRAST,
        false,
        `${activeLabel}: the green ring`,
      );
      expect(activeReport.captionColour, `${activeLabel}: the caption colour`).toBe(CAPTION_COLOUR);
      for (const tile of TRIGGER_TILES) {
        const fit = await readTileFit(slotAt(extraPage, tile.slotIndex), ROOT_SELECTOR);
        expectContentFits(fit, `${viewport.name} harness ${tile.caption}`);
      }
      expect(extraErrors, 'the harness page logs no error').toEqual([]);
    });
  });
}

test('AC 4: a refused action shows the existing feedback and keeps the tile state', async ({
  page,
}) => {
  const layoutRequests = recordLayoutRequests(page);
  const endpoint = await mockActionEndpoint(page, refusedOutcomes(REFUSAL_REASONS));
  await openDeckAt(page, REQUESTS_DECK_URL);
  const landingSlot = slotAt(page, LANDING_SLOT_INDEX);
  const unlockSlot = slotAt(page, UNLOCK_SLOT_INDEX);
  const landingRoot = landingSlot.locator(ROOT_SELECTOR);
  const unlockRoot = unlockSlot.locator(ROOT_SELECTOR);
  await expect(landingSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  await expect(landingRoot.locator(BUTTON_FACE_CAPTION_TAG)).toHaveText(LANDING_CAPTION);
  await expect(unlockRoot, 'the demo reports no door state').toHaveAttribute(
    DATA_STATE_ATTRIBUTE,
    INACTIVE_STATE,
  );
  await expect(unlockRoot).toHaveAttribute(ARIA_LABEL_ATTRIBUTE, UNLOCK_INACTIVE_NAME);
  const beforeLanding = await readRequestTile(landingSlot);
  const beforeUnlock = await readRequestTile(unlockSlot);
  expect(beforeLanding.captionText).toBe(LANDING_CAPTION);
  expect(beforeLanding.state).toBeNull();
  expect(beforeUnlock.accessibleName).toBe(UNLOCK_INACTIVE_NAME);
  expect(beforeUnlock.values).toEqual([INACTIVE_WORD]);

  const landingReasons = REFUSAL_REASONS.slice(0, -1);
  for (const [index, reason] of landingReasons.entries()) {
    const warning = await tapRefused(page, landingSlot, reason);
    expect(
      await readRequestTile(landingSlot),
      `${reason}: the landing tile keeps its state`,
    ).toEqual(beforeLanding);
    if (index === landingReasons.length - 1) {
      await page.waitForTimeout(WARNING_STILL_VISIBLE_MS);
      await expect(warning, `${reason}: the warning is still visible after 1300 ms`).toBeVisible();
      await expect(warning, `${reason}: the warning clears within 1000 ms after that`).toHaveCount(
        0,
        { timeout: WARNING_GONE_AFTER_MS },
      );
      continue;
    }
    await expect(warning, `${reason}: the warning clears after the 2 s duration`).toHaveCount(0, {
      timeout: WARNING_GONE_TIMEOUT_MS,
    });
  }

  const unlockWarning = await tapRefused(page, unlockSlot, 'unlock tap');
  expect(
    await readRequestTile(unlockSlot),
    'the unlock tile keeps its state under refusal',
  ).toEqual(beforeUnlock);
  const afterUnlock = await readRequestTile(unlockSlot);
  expect(afterUnlock.state).toBe(INACTIVE_STATE);
  expect(afterUnlock.accessibleName).toBe(UNLOCK_INACTIVE_NAME);
  expect(afterUnlock.values).toEqual([INACTIVE_WORD]);
  expect(afterUnlock.accent).toBe(INACTIVE_ACCENT);
  expect(afterUnlock.disabled).toBe(false);
  await expect(unlockWarning, 'the unlock warning clears').toHaveCount(0, {
    timeout: WARNING_GONE_TIMEOUT_MS,
  });
  expect(endpoint.count(), 'every tap sent one refused request').toBe(REFUSAL_REASONS.length);
  expect(layoutRequests.requests, 'the demo server never receives a PUT /layout').toEqual([]);
});

function requestsSlots(): (string | null)[] {
  return [...REQUESTS_LAYOUT];
}

function onlineSnapshot(revision: number, options: SnapshotOptions = {}) {
  return onlineStateSnapshot({ revision, slots: requestsSlots(), ...options });
}

function requestCommandBody(type: string): string {
  return JSON.stringify({ command: type });
}

function refusedBody(reason: string): string {
  return JSON.stringify({ status: 'refused', reason });
}

function refusedOutcomes(reasons: readonly string[]): ActionResponder {
  let index = 0;
  return () => {
    const reason = reasons[index % reasons.length] ?? '';
    index += 1;
    return { body: refusedBody(reason) };
  };
}

function optionReport(
  optionType: string | null,
  text: string,
  icon: string | null,
): PickerOptionReport {
  return {
    tag: 'button',
    optionType,
    htmlType: 'button',
    text,
    iconCount: icon === null ? 0 : 1,
    iconMaskPath: icon === null ? null : `/icons/${icon}`,
    iconAriaHidden: icon === null ? null : 'true',
  };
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
