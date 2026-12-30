import { expect, test as base } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { FUEL_ENTRIES } from '../../src/Application/Deck/View/Buttons/Fuel/fuelCatalog.js';
import { OPERATOR_MODE_ENTRIES } from '../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import { contrastOnTile, offlineArtContrast, rgbStringOf } from './support/contrast.js';
import { SHARED_LAYOUT, layoutSlotIndex } from './support/deckServers.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_GEAR_DECK_URL,
  OFFLINE_SHARED_DECK_URL,
  VIEWPORTS,
  expectSnapshotShape,
  measureLayout,
  openDeck,
  openDeckAt,
  slotStatesOf,
  watchStateSocket,
} from './support/deckPage.js';
import {
  CAPTION_LINE_HEIGHT,
  OFFLINE_ART_GAP_MAX_PX,
  OFFLINE_ART_GAP_MIN_PX,
  OFFLINE_ART_GAP_VMIN,
  TILE_ART_SCALE,
  bandPaddingPx,
  captionLinePx,
  facePaddingPx,
  fuelArcThicknessPx,
  labelSizePx,
  offlineArtGapPx,
  tileSizePx,
} from './support/deckLook.js';
import {
  ACTION_WARNING_TAG,
  BROWSER_ARGS,
  BUTTON_FACE_CAPTION_TAG,
  BUTTON_FACE_TAG,
  BUTTON_FACE_VALUE_TAG,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECOUPLE_CAPTION,
  DECOUPLE_TOGGLE_TYPE,
  DECK_BUTTON_TAG,
  DECK_SLOT_TAG,
  EMPTY_SLOT_STATE,
  FIRST_SLOT_INDEX,
  FUEL_ARC_TAG,
  FUEL_VALUE_TAG,
  GEAR_ART_GLYPH_TAG,
  GEAR_CAPTION,
  GEAR_TOGGLE_TYPE,
  H2_FUEL_TYPE,
  NEGATIVE_SETTLE_MS,
  OFFLINE_ART_KIND_ATTRIBUTE,
  OFFLINE_ART_TAG,
  OFFLINE_ARC_TAG,
  OFFLINE_BANNER_TAG,
  OFFLINE_SLOT_STATE,
  QDRIVE_CAPTION,
  QUANTUM_TRAVEL_TYPE,
  SECOND_SLOT_INDEX,
  activeElementInSlot,
  anyActiveElementInSlot,
  editButtonIsHitTarget,
  enterEditMode,
  expectOfflineBandSpansSlot,
  maskImagePath,
  openDeckViewHarness,
  readOfflineArt,
  readOfflineBanner,
  readProbeCounts,
  readSlotChildren,
  readStyleTokens,
  readWordText,
  recordActionRequests,
  scaledArtBox,
  slotAt,
  slotsWith,
  type OfflineArtReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { offlineStateSnapshot, onlineStateSnapshot } from './support/stateSnapshots.js';

interface ArtViewportExpectation {
  readonly width: number;
  readonly height: number;
  readonly square: number;
  readonly topInset: number;
  readonly bottomInset: number;
  readonly sideInset: number;
  readonly gap: number;
  readonly arcThickness: number;
}

type ArtKind = 'glyph' | 'fuel-arc' | 'none';

interface TileExpectation {
  readonly caption: string;
  readonly kind: ArtKind;
  readonly icon: string | null;
}

const OFFLINE_ART_COLOUR = '#a9b6c4';
const OFFLINE_ART_RGB = 'rgb(169, 182, 196)';
const OFFLINE_ART_GAP_TOKEN = 'clamp(2px, 0.6vmin, 6px)';
const OFFLINE_OPACITY = 0.55;
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const OFFLINE_WORD = 'OFFLINE';
const GRAPHIC_MIN_CONTRAST = 3;
const RATIO_TOLERANCE = 0.05;
const SIZE_TOLERANCE_PX = 0.05;
const GEAR_OFFLINE_ICON = 'icon_common_landing_gear.svg';
const GEAR_DEPLOYED_ICON = 'icon_common_landing_gear_down.svg';
const STUB_PROBE_TYPE = 'stub-probe';
const THIRD_SLOT_INDEX = 2;
const OPAQUE_TILE = 'rgb(14, 20, 27)';
const PAGE_BACKGROUND = 'rgb(26, 35, 45)';
const LIVE_FUEL_COLOURS = ['rgb(77, 184, 255)', 'rgb(232, 140, 40)', 'rgb(255, 90, 82)'];
const ARC_THICKNESS_PATTERN = /calc\(100% - (\d+(?:\.\d+)?)px\)/;
const BANNER_FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';

const NORMAL_CONTRAST = 3.2;
const NORMAL_UNSHEENED_CONTRAST = 3.29;
const EDIT_CONTRAST = 3.38;
const EDIT_UNSHEENED_CONTRAST = 3.45;
const FALLBACK_NORMAL_CONTRAST = 3.46;
const FALLBACK_EDIT_CONTRAST = 3.52;

const ART_EXPECTATIONS: Readonly<Record<string, ArtViewportExpectation>> = {
  'phone landscape 1080 x 490': {
    width: 98.85,
    height: 72.23,
    square: 61.4,
    topInset: 19.48,
    bottomInset: 20.86,
    sideInset: 6.86,
    gap: 2.94,
    arcThickness: 6.2475,
  },
  'landscape 2700 x 1224': {
    width: 252.7,
    height: 203.45,
    square: 172.93,
    topInset: 36.56,
    bottomInset: 41.5,
    sideInset: 14.4,
    gap: 6,
    arcThickness: 11.9,
  },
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

    test('the offline art tokens match the model constants and the gap clamp', async ({ page }) => {
      await openDeck(page);
      await expect(slotAt(page, 0)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);

      const tokens = await readStyleTokens(page, [
        '--offline-art-color',
        '--offline-art-gap',
        '--slot-offline-opacity',
        '--tile-art-scale',
      ]);
      expect(tokens['--tile-art-scale'], 'the tile art scale token').toBe(String(TILE_ART_SCALE));
      expect(tokens['--offline-art-color'], 'the resting art colour token').toBe(OFFLINE_ART_COLOUR);
      expect(OFFLINE_ART_COLOUR, 'the spec colour constant').toBe('#a9b6c4');
      expect(rgbStringOf(OFFLINE_ART_COLOUR), 'the resting art colour in rgb form').toBe(
        OFFLINE_ART_RGB,
      );
      expect(tokens['--offline-art-gap'], 'the resting art gap token').toBe(OFFLINE_ART_GAP_TOKEN);
      expect(
        OFFLINE_ART_GAP_TOKEN,
        'the gap token equals the clamp built from the deckLook constants',
      ).toBe(`clamp(${OFFLINE_ART_GAP_MIN_PX}px, ${OFFLINE_ART_GAP_VMIN}vmin, ${OFFLINE_ART_GAP_MAX_PX}px)`);
      expect(tokens['--slot-offline-opacity'], 'the offline opacity token').toBe(
        String(OFFLINE_OPACITY),
      );

      const expected = artExpectationOf(viewport);
      expect(offlineArtGapPx(viewport.size), 'the evaluated gap clamp').toBeCloseTo(expected.gap, 2);
      expect(
        expected.square,
        'the expected visible square equals the art scale times the wrapper square',
      ).toBeCloseTo(TILE_ART_SCALE * Math.min(expected.width, expected.height), 2);
      expect(
        expected.arcThickness,
        'the expected arc thickness follows the scaled ring token',
      ).toBeCloseTo(fuelArcThicknessPx(viewport.size), 4);
      expect(CAPTION_LINE_HEIGHT, 'the caption line-height').toBe(1.1);
    });

    test('every assigned tile on the offline shared deck renders its resting art and keeps CAPTION OFFLINE', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);
      expect(snapshot.state.game.connection, 'the shared offline deck is offline').toBe('offline');

      const assignedCount = SHARED_LAYOUT.filter((entry) => entry !== null).length;
      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(assignedCount);
      const expectations = sharedTileExpectations();

      for (const [slotIndex, assignment] of SHARED_LAYOUT.entries()) {
        const slot = slotAt(page, slotIndex);
        const expectation = expectations.get(slotIndex);
        if (assignment === null || expectation === undefined) {
          await expect(slot, `slot ${slotIndex}: empty placeholder`).toHaveAttribute(
            DATA_STATE_ATTRIBUTE,
            EMPTY_SLOT_STATE,
          );
          await expect(slot.locator(OFFLINE_BANNER_TAG), `slot ${slotIndex}: no banner`).toHaveCount(0);
          await expect(slot.locator(OFFLINE_ART_TAG), `slot ${slotIndex}: no art`).toHaveCount(0);
          continue;
        }
        const label = `slot ${slotIndex} ${assignment}`;
        await expect(slot, label).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
        const banner = slot.locator(OFFLINE_BANNER_TAG);
        await expect(banner, label).toHaveText(`${expectation.caption} ${OFFLINE_WORD}`);
        await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveCount(1);
        await expect(banner.locator(BUTTON_FACE_CAPTION_TAG), label).toHaveText(expectation.caption);
        await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveCount(1);
        await expect(banner.locator(BUTTON_FACE_VALUE_TAG), label).toHaveText(OFFLINE_WORD);
        await expect(slot.locator(DECK_BUTTON_TAG), `${label}: no deck-button`).toHaveCount(0);
        await expect(slot.locator('button'), `${label}: no button`).toHaveCount(0);
        await expect(slot.locator(BUTTON_FACE_TAG), `${label}: no button-face`).toHaveCount(0);

        const art = await readOfflineArt(slot);
        if (expectation.kind === 'none') {
          expect(art.count, `${label}: a button without an image has no resting art`).toBe(0);
          expect(art.kind, `${label}: no art kind`).toBeNull();
          expect(art.box, `${label}: no art box`).toBeNull();
          expect(art.childTags, `${label}: no art children`).toEqual([]);
          continue;
        }
        expectArtContract(art, expectation, label);
      }
    });

    test('the offline gear deck shows the gear-up resting glyph, never the deployed down glyph', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_GEAR_DECK_URL);
      const snapshot = await firstSnapshot;
      expectSnapshotShape(snapshot);

      await expect(page.locator(OFFLINE_BANNER_TAG)).toHaveCount(1);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      await expect(slot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expect(slot.locator(OFFLINE_BANNER_TAG)).toHaveText(`${GEAR_CAPTION} ${OFFLINE_WORD}`);
      await expect(slot.locator(DECK_BUTTON_TAG)).toHaveCount(0);

      const expectation: TileExpectation = {
        caption: GEAR_CAPTION,
        kind: 'glyph',
        icon: GEAR_OFFLINE_ICON,
      };
      const art = await readOfflineArt(slot);
      expectArtContract(art, expectation, 'gear deck');
      const maskPath = maskImagePath(art.maskImage ?? '');
      expect(maskPath, 'the gear resting glyph is the up file').toBe(`/icons/${GEAR_OFFLINE_ICON}`);
      expect(maskPath, 'the gear resting glyph is not the down file').not.toBe(
        `/icons/${GEAR_DEPLOYED_ICON}`,
      );
    });

    test('the resting art box sits between the caption line and the band, square and centred', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      await firstSnapshot;
      const expected = artExpectationOf(viewport);
      const facePadding = facePaddingPx(viewport.size);
      const captionLine = captionLinePx(viewport.size);
      const gap = offlineArtGapPx(viewport.size);
      const labelSize = labelSizePx(viewport.size);
      const bandPadding = bandPaddingPx(viewport.size);
      const expectedHeight =
        tileSizePx(viewport.size) -
        (facePadding + captionLine + gap) -
        (labelSize + 2 * bandPadding + gap);

      const tiles = [
        { index: layoutSlotIndex(GEAR_TOGGLE_TYPE), label: 'glyph tile' },
        { index: layoutSlotIndex(H2_FUEL_TYPE), label: 'fuel tile' },
      ];
      for (const tile of tiles) {
        const slot = slotAt(page, tile.index);
        const banner = await readOfflineBanner(slot);
        expectOfflineBandSpansSlot(banner, tile.label);
        const art = await readOfflineArt(slot);
        const elementBox = art.box;
        if (elementBox === null) {
          throw new Error(`${tile.label}: the offline banner has no resting art.`);
        }
        const wrapper = {
          x: banner.slot.x + facePadding,
          y: banner.slot.y + facePadding + captionLine + gap,
          width: banner.slot.width - 2 * facePadding,
          height: expectedHeight,
        };

        expectCloseTo(
          wrapper.y + wrapper.height,
          banner.slot.y + banner.slot.height - (labelSize + 2 * bandPadding + gap),
          `${tile.label}: wrapper bottom against the band reservation`,
        );
        expectCloseTo(wrapper.x - banner.slot.x, expected.sideInset, `${tile.label}: side inset`);
        expectCloseTo(wrapper.y - banner.slot.y, expected.topInset, `${tile.label}: top inset`);
        expectCloseTo(
          banner.slot.y + banner.slot.height - (wrapper.y + wrapper.height),
          expected.bottomInset,
          `${tile.label}: bottom inset`,
        );
        expectCloseTo(wrapper.width, expected.width, `${tile.label}: width token`);
        expectCloseTo(wrapper.height, expected.height, `${tile.label}: height token`);
        expectSizeCloseTo(banner.caption.height, captionLine, `${tile.label}: caption line height`);
        expect(
          banner.caption.y + banner.caption.height,
          `${tile.label}: the caption line ends above the art area`,
        ).toBeLessThanOrEqual(wrapper.y + BOX_TOLERANCE_PX);
        expect(
          wrapper.y + wrapper.height,
          `${tile.label}: the art area ends above the band`,
        ).toBeLessThanOrEqual(banner.band.y + BOX_TOLERANCE_PX);

        const word = await readWordText(slot);
        expect(word.text, `${tile.label}: band word text`).toBe(OFFLINE_WORD);
        expect(word.lineCount, `${tile.label}: band word lines`).toBe(1);

        if (art.kind === 'glyph') {
          const scaled = scaledArtBox(wrapper, TILE_ART_SCALE);
          expectCloseTo(elementBox.x, scaled.x, `${tile.label}: glyph rect left`);
          expectCloseTo(elementBox.y, scaled.y, `${tile.label}: glyph rect top`);
          expectCloseTo(elementBox.width, scaled.width, `${tile.label}: glyph rect width`);
          expectCloseTo(elementBox.height, scaled.height, `${tile.label}: glyph rect height`);
          expectCloseTo(
            elementBox.x + elementBox.width / 2,
            wrapper.x + wrapper.width / 2,
            `${tile.label}: glyph rect centre x`,
          );
          expectCloseTo(
            elementBox.y + elementBox.height / 2,
            wrapper.y + wrapper.height / 2,
            `${tile.label}: glyph rect centre y`,
          );
          expectSizeCloseTo(
            Math.min(elementBox.width, elementBox.height),
            expected.square,
            `${tile.label}: glyph visible square side`,
          );
          expect(art.maskSize, `${tile.label}: the glyph mask is contained`).toBe('contain');
          expect(art.maskPosition, `${tile.label}: the glyph mask is centred`).toBe('50% 50%');
          continue;
        }
        expectCloseTo(elementBox.x, wrapper.x, `${tile.label}: fuel wrapper left`);
        expectCloseTo(elementBox.y, wrapper.y, `${tile.label}: fuel wrapper top`);
        expectCloseTo(elementBox.width, wrapper.width, `${tile.label}: fuel wrapper width`);
        expectCloseTo(elementBox.height, wrapper.height, `${tile.label}: fuel wrapper height`);
        const arcBox = art.arcBox;
        if (arcBox === null) {
          throw new Error(`${tile.label}: the fuel resting art has no arc.`);
        }
        const arcLayoutWidth = await slot
          .locator(OFFLINE_ARC_TAG)
          .evaluate((element) => Number.parseFloat(getComputedStyle(element).width));
        expectSizeCloseTo(
          arcLayoutWidth,
          expected.square,
          `${tile.label}: the arc element is sized to the scaled square (the ring mask paints at the token thickness)`,
        );
        const square = Math.min(arcBox.width, arcBox.height);
        expectSizeCloseTo(square, expected.square, `${tile.label}: arc visible square side`);
        expectSizeCloseTo(arcBox.width, square, `${tile.label}: arc width`);
        expectSizeCloseTo(arcBox.height, square, `${tile.label}: arc height`);
        expectSizeCloseTo(
          arcBox.x,
          wrapper.x + (wrapper.width - arcBox.width) / 2,
          `${tile.label}: arc centred horizontally`,
        );
        expectSizeCloseTo(
          arcBox.y,
          wrapper.y + (wrapper.height - arcBox.height) / 2,
          `${tile.label}: arc centred vertically`,
        );
        expectSizeCloseTo(
          arcThicknessPx(art.arcMaskImage ?? '', tile.label),
          expected.arcThickness,
          `${tile.label}: arc ring thickness`,
        );
      }

      const layout = await measureLayout(page);
      expect(layout.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(layout.innerWidth);
      expect(layout.scrollHeight, 'no vertical scroll').toBeLessThanOrEqual(layout.innerHeight);
    });

    test('a tap or click on an offline tile with resting art sends nothing, warns nothing and leaves focus outside', async ({
      page,
    }) => {
      const actionRequests = recordActionRequests(page);
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      await firstSnapshot;

      for (const index of [layoutSlotIndex(GEAR_TOGGLE_TYPE), layoutSlotIndex(H2_FUEL_TYPE)]) {
        const slot = slotAt(page, index);
        await slot.tap();
        await slot.click();
        await page.waitForTimeout(NEGATIVE_SETTLE_MS);
        expect(await activeElementInSlot(page, index), `slot ${index}: no focus inside`).toBe(false);
      }
      expect(actionRequests.requests, 'no action request while offline').toEqual([]);
      await expect(page.locator(ACTION_WARNING_TAG), 'no action warning while offline').toHaveCount(0);
      expect(await anyActiveElementInSlot(page), 'no slot holds focus').toBe(false);
    });

    test('the grey resting art clears 3:1 on the glass tile in normal and edit mode and on the opaque fallback', async ({
      page,
    }) => {
      await openDeck(page);
      const tokens = await readStyleTokens(page, ['--offline-art-color']);
      expect(tokens['--offline-art-color'], 'the measured resting art token').toBe(OFFLINE_ART_COLOUR);
      const artColour = rgbStringOf(OFFLINE_ART_COLOUR);

      const normal = offlineArtContrast(artColour, 'normal', true);
      expect(normal, `normal glass contrast ${normal.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(normal - NORMAL_CONTRAST), 'normal glass ratio').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const normalUnsheened = offlineArtContrast(artColour, 'normal', false);
      expect(
        normalUnsheened,
        `normal glass un-sheened contrast ${normalUnsheened.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(GRAPHIC_MIN_CONTRAST);
      expect(Math.abs(normalUnsheened - NORMAL_UNSHEENED_CONTRAST)).toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const edit = offlineArtContrast(artColour, 'edit', true);
      expect(edit, `edit glass contrast ${edit.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(edit - EDIT_CONTRAST), 'edit glass ratio').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const editUnsheened = offlineArtContrast(artColour, 'edit', false);
      expect(
        editUnsheened,
        `edit glass un-sheened contrast ${editUnsheened.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(GRAPHIC_MIN_CONTRAST);
      expect(Math.abs(editUnsheened - EDIT_UNSHEENED_CONTRAST)).toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const fallbackNormal = contrastOnTile(artColour, {
        tileBackground: OPAQUE_TILE,
        tileOpacity: OFFLINE_OPACITY,
        pageBackground: PAGE_BACKGROUND,
      });
      expect(
        fallbackNormal,
        `opaque fallback contrast ${fallbackNormal.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(GRAPHIC_MIN_CONTRAST);
      expect(Math.abs(fallbackNormal - FALLBACK_NORMAL_CONTRAST)).toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const fallbackEdit = contrastOnTile(artColour, {
        tileBackground: OPAQUE_TILE,
        tileOpacity: OFFLINE_OPACITY,
        pageBackground: OPAQUE_TILE,
      });
      expect(
        fallbackEdit,
        `opaque fallback edit contrast ${fallbackEdit.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(GRAPHIC_MIN_CONTRAST);
      expect(Math.abs(fallbackEdit - FALLBACK_EDIT_CONTRAST)).toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
    });

    test('edit mode dims the banner, keeps the resting art inside the inert banner and the art contrast holds', async ({
      page,
    }) => {
      const { firstSnapshot } = watchStateSocket(page);
      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      await firstSnapshot;
      await enterEditMode(page);
      const states = await slotStatesOf(page.locator(DECK_SLOT_TAG));

      const tiles: readonly { readonly index: number; readonly expectation: TileExpectation }[] = [
        {
          index: layoutSlotIndex(GEAR_TOGGLE_TYPE),
          expectation: { caption: GEAR_CAPTION, kind: 'glyph', icon: GEAR_OFFLINE_ICON },
        },
        {
          index: layoutSlotIndex(H2_FUEL_TYPE),
          expectation: { caption: fuelCaptionOf(H2_FUEL_TYPE), kind: 'fuel-arc', icon: null },
        },
      ];
      for (const tile of tiles) {
        const label = `edit mode slot ${tile.index}`;
        const slot = slotAt(page, tile.index);
        expect(states[tile.index]?.opacity, `${label}: slot opacity`).toBe(1);
        const banner = await readOfflineBanner(slot);
        expect(banner.surface.tileOpacity, `${label}: slot opacity`).toBe(1);
        expect(banner.bannerOpacity, `${label}: banner opacity`).toBeCloseTo(OFFLINE_OPACITY, 5);

        const children = await readSlotChildren(slot);
        expect(
          children.map((child) => child.tag),
          `${label}: the banner stays the single content child before the edit button`,
        ).toEqual([OFFLINE_BANNER_TAG, 'button']);
        expect(children[0]?.inert, `${label}: the banner is inert`).toBe(true);
        expect(children[1]?.editButton, `${label}: the edit button is the last child`).toBe(true);
        expect(await editButtonIsHitTarget(page, tile.index), `${label}: edit button hit target`).toBe(
          true,
        );
        expect(
          await slot.evaluate(
            (slotElement, tags) => {
              const bannerElement = slotElement.querySelector(tags.banner);
              const artElement = slotElement.querySelector(tags.art);
              return (
                bannerElement !== null &&
                artElement !== null &&
                bannerElement.contains(artElement)
              );
            },
            { banner: OFFLINE_BANNER_TAG, art: OFFLINE_ART_TAG },
          ),
          `${label}: the art stays inside the banner`,
        ).toBe(true);
        expect(
          await slot.evaluate(
            (slotElement, selectors) =>
              slotElement
                .querySelector(selectors.banner)
                ?.querySelectorAll(selectors.focusable).length ?? 0,
            { banner: OFFLINE_BANNER_TAG, focusable: BANNER_FOCUSABLE_SELECTOR },
          ),
          `${label}: nothing focusable inside the banner`,
        ).toBe(0);

        const art = await readOfflineArt(slot);
        expectArtContract(art, tile.expectation, label);
      }

      const ratio = offlineArtContrast(OFFLINE_ART_RGB, 'edit', true);
      expect(ratio, `edit mode resting art contrast ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(ratio - EDIT_CONTRAST)).toBeLessThanOrEqual(RATIO_TOLERANCE);
    });

    test('an offline reassignment rebuilds the banner with the new caption and art without a stale icon', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slot = slotAt(page, FIRST_SLOT_INDEX);
      const banner = slot.locator(OFFLINE_BANNER_TAG);

      await harness.send(
        offlineStateSnapshot({ revision: 1, slots: slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE) }),
      );
      await expect(banner).toHaveText(`${GEAR_CAPTION} ${OFFLINE_WORD}`);
      const gearArt = await readOfflineArt(slot);
      expectArtContract(
        gearArt,
        { caption: GEAR_CAPTION, kind: 'glyph', icon: GEAR_OFFLINE_ICON },
        'gear offline',
      );
      expect(maskImagePath(gearArt.maskImage ?? '')).toBe(`/icons/${GEAR_OFFLINE_ICON}`);
      expect(await readProbeCounts(page), 'no plugin created offline').toEqual({
        creates: 0,
        updates: 0,
        destroys: 0,
        clicks: 0,
      });

      await harness.send(
        offlineStateSnapshot({
          revision: 2,
          slots: slotsWith(FIRST_SLOT_INDEX, QUANTUM_TRAVEL_TYPE),
        }),
      );
      await expect(banner).toHaveText(`${QDRIVE_CAPTION} ${OFFLINE_WORD}`);
      const withoutArt = await readOfflineArt(slot);
      expect(withoutArt.count, 'the QDRIVE banner has no resting art').toBe(0);
      expect(withoutArt.kind).toBeNull();
      expect(withoutArt.box).toBeNull();
      await expect(slot.locator(`[${OFFLINE_ART_KIND_ATTRIBUTE}]`)).toHaveCount(0);
      expect(await banner.getAttribute('style'), 'no stale icon property on the banner').toBeNull();
      expect(
        await slot.evaluate((slotElement) => slotElement.querySelectorAll('[style]').length),
        'no stale inline style in the slot',
      ).toBe(0);

      await harness.send(
        offlineStateSnapshot({ revision: 3, slots: slotsWith(FIRST_SLOT_INDEX, H2_FUEL_TYPE) }),
      );
      await expect(banner).toHaveText(`${fuelCaptionOf(H2_FUEL_TYPE)} ${OFFLINE_WORD}`);
      const fuelArt = await readOfflineArt(slot);
      expectArtContract(
        fuelArt,
        { caption: fuelCaptionOf(H2_FUEL_TYPE), kind: 'fuel-arc', icon: null },
        'fuel offline',
      );
      expect(await readProbeCounts(page), 'still no plugin created offline').toEqual({
        creates: 0,
        updates: 0,
        destroys: 0,
        clicks: 0,
      });
    });

    test('reconnect replaces the resting art with the live button and the plugin is never created offline', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(FIRST_SLOT_INDEX, GEAR_TOGGLE_TYPE);
      slots[SECOND_SLOT_INDEX] = H2_FUEL_TYPE;
      slots[THIRD_SLOT_INDEX] = STUB_PROBE_TYPE;
      const gearSlot = slotAt(page, FIRST_SLOT_INDEX);
      const fuelSlot = slotAt(page, SECOND_SLOT_INDEX);
      const gearExpectation: TileExpectation = {
        caption: GEAR_CAPTION,
        kind: 'glyph',
        icon: GEAR_OFFLINE_ICON,
      };
      const fuelExpectation: TileExpectation = {
        caption: fuelCaptionOf(H2_FUEL_TYPE),
        kind: 'fuel-arc',
        icon: null,
      };

      await harness.send(offlineStateSnapshot({ revision: 1, slots }));
      await expect(gearSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${GEAR_CAPTION} ${OFFLINE_WORD}`,
      );
      await expect(fuelSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${fuelCaptionOf(H2_FUEL_TYPE)} ${OFFLINE_WORD}`,
      );
      const offlineGearArt = await readOfflineArt(gearSlot);
      expectArtContract(offlineGearArt, gearExpectation, 'offline gear');
      expect(maskImagePath(offlineGearArt.maskImage ?? '')).toBe(`/icons/${GEAR_OFFLINE_ICON}`);
      expectArtContract(await readOfflineArt(fuelSlot), fuelExpectation, 'offline h2 fuel');
      expect(await readProbeCounts(page), 'offline creates no plugin').toEqual({
        creates: 0,
        updates: 0,
        destroys: 0,
        clicks: 0,
      });

      await harness.send(
        onlineStateSnapshot({ revision: 2, slots, gear: 'deployed', hydrogenFuel: 0.9 }),
      );
      await expect(gearSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(gearSlot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      await expect(gearSlot.locator(OFFLINE_ART_TAG)).toHaveCount(0);
      await expect(gearSlot.locator(DECK_BUTTON_TAG)).toHaveCount(1);
      expect(
        maskImagePath(await maskImageOf(gearSlot.locator(GEAR_ART_GLYPH_TAG))),
        'the deployed live gear uses the down glyph',
      ).toBe(`/icons/${GEAR_DEPLOYED_ICON}`);
      await expect(fuelSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(fuelSlot.locator(OFFLINE_BANNER_TAG)).toHaveCount(0);
      await expect(fuelSlot.locator(OFFLINE_ART_TAG)).toHaveCount(0);
      await expect(fuelSlot.locator(FUEL_ARC_TAG)).toHaveCount(1);
      await expect(fuelSlot.locator(FUEL_VALUE_TAG)).toHaveText('90%');
      expect(await readProbeCounts(page), 'the first online snapshot mounts the probe stub once').toEqual({
        creates: 1,
        updates: 1,
        destroys: 0,
        clicks: 0,
      });

      await harness.send(offlineStateSnapshot({ revision: 3, slots }));
      await expect(gearSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${GEAR_CAPTION} ${OFFLINE_WORD}`,
      );
      await expect(fuelSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${fuelCaptionOf(H2_FUEL_TYPE)} ${OFFLINE_WORD}`,
      );
      expectArtContract(await readOfflineArt(gearSlot), gearExpectation, 'gear offline again');
      expectArtContract(await readOfflineArt(fuelSlot), fuelExpectation, 'h2 fuel offline again');
      expect(await readProbeCounts(page), 'going offline destroys the mounted stub, creates nothing').toEqual({
        creates: 1,
        updates: 1,
        destroys: 1,
        clicks: 0,
      });

      await harness.send(
        onlineStateSnapshot({ revision: 4, slots, gear: 'retracted', hydrogenFuel: 0.5 }),
      );
      await expect(gearSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(fuelSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      expect(
        maskImagePath(await maskImageOf(gearSlot.locator(GEAR_ART_GLYPH_TAG))),
        'the retracted live gear uses the up glyph',
      ).toBe(`/icons/${GEAR_OFFLINE_ICON}`);
      await expect(fuelSlot.locator(FUEL_VALUE_TAG)).toHaveText('50%');
      expect(await readProbeCounts(page), 'each reconnect mounts a fresh instance').toEqual({
        creates: 2,
        updates: 2,
        destroys: 1,
        clicks: 0,
      });

      await harness.send(offlineStateSnapshot({ revision: 5, slots }));
      await expect(gearSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${GEAR_CAPTION} ${OFFLINE_WORD}`,
      );
      await expect(fuelSlot.locator(OFFLINE_BANNER_TAG)).toHaveText(
        `${fuelCaptionOf(H2_FUEL_TYPE)} ${OFFLINE_WORD}`,
      );
      expect(await readProbeCounts(page), 'a second offline flip destroys again').toEqual({
        creates: 2,
        updates: 2,
        destroys: 2,
        clicks: 0,
      });
    });
  });
}

function artExpectationOf(viewport: { readonly name: string }): ArtViewportExpectation {
  const expectation = ART_EXPECTATIONS[viewport.name];
  if (expectation === undefined) {
    throw new Error(`No resting art expectation for viewport "${viewport.name}".`);
  }
  return expectation;
}

function sharedTileExpectations(): ReadonlyMap<number, TileExpectation> {
  const expectations = new Map<number, TileExpectation>();
  for (const [index, assignment] of SHARED_LAYOUT.entries()) {
    if (assignment !== null) {
      expectations.set(index, tileExpectationOf(assignment));
    }
  }
  return expectations;
}

function tileExpectationOf(assignment: string): TileExpectation {
  if (assignment === QUANTUM_TRAVEL_TYPE) {
    return { caption: QDRIVE_CAPTION, kind: 'none', icon: null };
  }
  if (assignment === DECOUPLE_TOGGLE_TYPE) {
    return { caption: DECOUPLE_CAPTION, kind: 'none', icon: null };
  }
  if (assignment === GEAR_TOGGLE_TYPE) {
    return { caption: GEAR_CAPTION, kind: 'glyph', icon: GEAR_OFFLINE_ICON };
  }
  const fuel = FUEL_ENTRIES.find((entry) => entry.type === assignment);
  if (fuel !== undefined) {
    return { caption: fuel.caption, kind: 'fuel-arc', icon: null };
  }
  const operator = OPERATOR_MODE_ENTRIES.find((entry) => entry.type === assignment);
  if (operator !== undefined) {
    return { caption: operator.caption, kind: 'glyph', icon: operator.icon };
  }
  throw new Error(`The shared deck layout has an unexpected assignment "${assignment}".`);
}

function fuelCaptionOf(type: string): string {
  const entry = FUEL_ENTRIES.find((candidate) => candidate.type === type);
  if (entry === undefined) {
    throw new Error(`The fuel catalog has no entry for "${type}".`);
  }
  return entry.caption;
}

function expectArtContract(art: OfflineArtReport, expectation: TileExpectation, label: string): void {
  expect(art.count, `${label}: exactly one resting art element`).toBe(1);
  expect(art.ariaHidden, `${label}: the art is decorative`).toBe('true');
  expect(art.role, `${label}: the art has no role`).toBeNull();
  expect(art.pointerEvents, `${label}: the art takes no pointer events`).toBe('none');
  expect(art.text, `${label}: the art carries no text`).toBe('');
  expect(art.buttonCount, `${label}: no button inside the art`).toBe(0);
  expect(art.buttonFaceCount, `${label}: no button face inside the art`).toBe(0);
  expect(art.focusableCount, `${label}: nothing focusable inside the art`).toBe(0);
  expect(art.kind, `${label}: art kind`).toBe(expectation.kind);
  if (expectation.kind === 'glyph') {
    expect(art.childTags, `${label}: a glyph has no children`).toEqual([]);
    expect(art.arcCount, `${label}: a glyph has no arc`).toBe(0);
    expect(art.arcBox, `${label}: a glyph has no arc box`).toBeNull();
    expect(art.backgroundColor, `${label}: glyph fill colour`).toBe(OFFLINE_ART_RGB);
    expect(art.maskImage, `${label}: glyph mask image`).not.toBeNull();
    expect(maskImagePath(art.maskImage ?? ''), `${label}: glyph mask icon`).toBe(
      `/icons/${expectation.icon}`,
    );
    expect(art.maskPosition, `${label}: glyph mask position`).toBe('50% 50%');
    expect(art.maskRepeat, `${label}: glyph mask repeat`).toBe('no-repeat');
    expect(art.maskSize, `${label}: glyph mask size`).toBe('contain');
    return;
  }
  expect(art.childTags, `${label}: the fuel art holds one arc element`).toEqual([OFFLINE_ARC_TAG]);
  expect(art.arcCount, `${label}: one arc element`).toBe(1);
  expect(art.backgroundColor, `${label}: the fuel wrapper paints nothing`).toBe(TRANSPARENT);
  expect(art.maskImage, `${label}: the fuel wrapper has no mask`).toBe('none');
  expect(art.arcBorderRadius, `${label}: the arc is a circle`).toBe('50%');
  const arcBackground = art.arcBackgroundImage ?? '';
  expect(arcBackground, `${label}: the arc is a conic gradient`).toContain('conic-gradient(');
  expect(arcBackground, `${label}: the arc sweep starts at 225deg`).toContain('from 225deg');
  expect(arcBackground, `${label}: the arc paint is the grey token`).toContain(OFFLINE_ART_RGB);
  expect(arcBackground, `${label}: the arc is a 270 degree ring`).toContain('270deg');
  for (const colour of LIVE_FUEL_COLOURS) {
    expect(arcBackground, `${label}: no live fuel colour ${colour}`).not.toContain(colour);
  }
  const arcMask = art.arcMaskImage ?? '';
  expect(arcMask, `${label}: the arc keeps the radial ring mask`).toContain('radial-gradient(');
  expect(arcMask, `${label}: the ring mask is closest-side`).toContain('closest-side');
  const arcBox = art.arcBox;
  if (arcBox === null) {
    throw new Error(`${label}: the fuel art has no arc box.`);
  }
  expect(
    Math.abs(arcBox.width - arcBox.height),
    `${label}: the arc box is square`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

function arcThicknessPx(maskImage: string, label: string): number {
  const value = ARC_THICKNESS_PATTERN.exec(maskImage)?.[1];
  if (value === undefined) {
    throw new Error(`${label}: the offline arc mask has no ring thickness in "${maskImage}".`);
  }
  return Number.parseFloat(value);
}

function expectCloseTo(actual: number, expected: number, message: string): void {
  expect(
    Math.abs(actual - expected),
    `${message}: ${actual}px against ${expected}px`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

function expectSizeCloseTo(actual: number, expected: number, message: string): void {
  expect(
    Math.abs(actual - expected),
    `${message}: ${actual}px against ${expected}px`,
  ).toBeLessThanOrEqual(SIZE_TOLERANCE_PX);
}

function maskImageOf(locator: Locator): Promise<string> {
  return locator.evaluate((element) => getComputedStyle(element).maskImage);
}
