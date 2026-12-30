import { readFileSync } from 'node:fs';
import { expect, test as base } from '@playwright/test';
import type { Locator, Page, WebSocketRoute } from '@playwright/test';
import {
  GLASS_DIALOG_FILL,
  GLASS_DIALOG_WORST_BACKDROP,
  GLASS_FILL,
  GLASS_OPTION_FILL,
  GLASS_SHEEN_ALPHA,
  GLASS_SHEEN_COLOUR,
  GLASS_WORST_BACKDROP,
  compositeOver,
  contrastOnGlass,
  contrastOnGlassBandWord,
  contrastOnGlassDialog,
  contrastOnGlassOfflineCaption,
  contrastOnGlassOption,
  contrastOnTile,
  contrastRatio,
  glassDialogSurface,
  parseRgbColor,
  rgbStringOf,
  withOpacity,
} from './support/contrast.js';
import {
  BOX_TOLERANCE_PX,
  OFFLINE_SHARED_DECK_URL,
  SHARED_DECK_URL,
  VIEWPORTS,
  awaitFontsReady,
  boxOf,
  expectClose,
  insetBox,
  isInside,
  measureLayout,
  openDeck,
  openDeckAt,
  readPageStructure,
  type LayoutSample,
  type Viewport,
} from './support/deckPage.js';
import {
  OUTLINE_COLOUR,
  OUTLINE_STYLE,
  OUTLINE_WIDTH_PX,
  expectInsideOutlineOffset,
  freeColumnWidthPx,
  gridTopPx,
  outlineOffsetMagnitudePx,
  ringWidthPx,
  settingsSizePx,
  tileRadiusPx,
  tileSizePx,
} from './support/deckLook.js';
import { SHARED_LAYOUT, layoutSlotIndex } from './support/deckServers.js';
import {
  BROWSER_ARGS,
  BUTTON_SLOT_STATE,
  DATA_STATE_ATTRIBUTE,
  DECK_BUTTON_TAG,
  DECK_PICKER_TAG,
  EMPTY_SLOT_STATE,
  GEAR_TOGGLE_TYPE,
  OFFLINE_SLOT_STATE,
  PICKER_CLOSE_ATTRIBUTE,
  QUANTUM_TRAVEL_TYPE,
  SLOT_EDIT_BUTTON_ATTRIBUTE,
  enterEditMode,
  editButtonIsHitTarget,
  layoutBody,
  leaveEditMode,
  mockActionEndpoint,
  mockLayoutEndpoint,
  openDeckViewHarness,
  openPickerForSlot,
  parseRing,
  pickerDialog,
  pickerOption,
  readBannerRing,
  readOfflineBanner,
  readOutline,
  readPickerLayout,
  readPickerSurfaces,
  readSlotAfter,
  readStyleTokens,
  readTileLook,
  slotAt,
  slotsWith,
  type PickerLayoutReport,
} from './support/deckViewPage.js';
import { recordPageErrors } from './support/pageErrors.js';
import { onlineStateSnapshot, stateMessageText } from './support/stateSnapshots.js';

interface SurfacePaint {
  readonly backgroundColor: string;
  readonly backgroundImage: string;
  readonly backdropFilter: string;
  readonly boxShadow: string;
}

interface InnerEdgePaint {
  readonly content: string;
  readonly top: string;
  readonly left: string;
  readonly radiusPx: number;
  readonly boxShadow: string;
  readonly pointerEvents: string;
}

interface BorderPaint {
  readonly colour: string;
  readonly radiusPx: number;
}

interface GlassCheckpoint {
  readonly name: string;
  readonly token: string;
  readonly hex: string;
  readonly minimum: number | null;
  readonly ratio: number;
  readonly sheenedRatio: number;
}

interface OpaqueCheckpoint {
  readonly name: string;
  readonly hex: string;
  readonly expected: number;
}

interface BoxEdge {
  readonly insetPx: number;
  readonly radiusPx: number;
  readonly blurPx: number;
}

const DECK_STYLESHEET_PATH = 'dist/site/deck.css';
const DECK_STYLESHEET_ROUTE = '**/deck.css';
const STATE_SOCKET_ROUTE = '**/state';
const GLASS_TOKEN_NAMES = [
  '--glass-fill',
  '--glass-dialog-fill',
  '--glass-option-fill',
  '--glass-blur',
  '--glass-saturate',
  '--glass-sheen-alpha',
  '--glass-edge',
] as const;
const GLASS_TOKEN_VALUES: Readonly<Record<string, string>> = {
  '--glass-fill': 'rgb(14 20 27 / 0.75)',
  '--glass-dialog-fill': 'rgb(14 20 27 / 0.86)',
  '--glass-option-fill': 'rgb(26 35 45 / 0.75)',
  '--glass-blur': 'clamp(8px, 2.4vmin, 28px)',
  '--glass-saturate': '1.4',
  '--glass-sheen-alpha': '0.02',
  '--glass-edge': 'rgb(255 255 255 / 0.12)',
};
const DECK_SHEEN_IMAGE =
  'linear-gradient(rgba(255, 255, 255, 0.02) 0%, rgba(255, 255, 255, 0) 32%)';
const GLASS_EDGE_COLOUR = 'rgba(255, 255, 255, 0.12)';
const GLASS_EDGE_SHADOW = 'rgba(255, 255, 255, 0.12) 0px 0px 0px 1px inset';
const GLASS_SATURATE = 1.4;
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const OPAQUE_TILE = 'rgb(14, 20, 27)';
const OPAQUE_PAGE = 'rgb(26, 35, 45)';
const OPAQUE_OPTION = 'rgb(26, 35, 45)';
const OPAQUE_EDGE = 'rgb(44, 57, 71)';
const OPAQUE_OPTION_SHADOW = 'rgb(44, 57, 71) 0px 0px 0px 1px inset';
const EMPTY_OPACITY = 0.4;
const OFFLINE_OPACITY = 0.55;
const BANNER_OPACITY = 0.55;
const TEXT_MIN_CONTRAST = 4.5;
const GRAPHIC_MIN_CONTRAST = 3;
const MUTED_UPPER_BOUND = 3;
const RATIO_TOLERANCE = 0.05;
const EDGE_TOLERANCE_PX = 0.01;
const EDGE_THICKNESS_PX = 1;
const MIN_OPTION_HEIGHT_PX = 44;
const SHARED_PLACEHOLDER_INDEX = SHARED_LAYOUT.findIndex((entry) => entry === null);
const OFFLINE_SLOT_INDEX = layoutSlotIndex(QUANTUM_TRAVEL_TYPE);
const GEAR_SLOT_INDEX = layoutSlotIndex(GEAR_TOGGLE_TYPE);
const OPTION_TEXT_COLOUR = '#e8eef5';
const PICKER_ERROR_COLOUR = '#fac848';
const PICKER_ICON_COLOUR = '#9fb0c2';
const OFFLINE_CAPTION_COLOUR = '#dfe7ef';
const OFFLINE_BAND_COLOUR = '#070b10';
const OFFLINE_BAND_WORD_COLOUR = '#d5e0ea';
const FOCUS_COLOUR = '#4db8ff';
const CAUTION_COLOUR = '#fac848';
const ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}';
const GEAR_COMMAND_BODY = '{"command":"gear-toggle"}';

const VIEWPORT_EDGES: Readonly<Record<string, BoxEdge>> = {
  'phone landscape 1080 x 490': { insetPx: 3.695, radiusPx: 9.045, blurPx: 11.76 },
  'landscape 2700 x 1224': { insetPx: 7.732, radiusPx: 24.092, blurPx: 28 },
};

const GEAR_RING_COLOURS: Readonly<Record<string, string>> = {
  retracted: rgbStringOf('#9fb0c2'),
  deploying: rgbStringOf('#fac848'),
  deployed: rgbStringOf('#00e6b0'),
  retracting: rgbStringOf('#e88c28'),
  unavailable: rgbStringOf('#2c3947'),
};

const GLASS_CHECKPOINTS: readonly GlassCheckpoint[] = [
  { name: 'value', token: '--button-value-color', hex: '#e8eef5', minimum: 4.5, ratio: 14.81, sheenedRatio: 14.10 },
  { name: 'caption', token: '--button-caption-color', hex: '#9fb0c2', minimum: 4.5, ratio: 7.80, sheenedRatio: 7.42 },
  { name: 'muted', token: '--button-muted-color', hex: '#7d8b99', minimum: 4.5, ratio: 4.96, sheenedRatio: 4.72 },
  { name: 'cyan', token: '--button-accent', hex: '#4db8ff', minimum: 4.5, ratio: 7.92, sheenedRatio: 7.54 },
  { name: 'green', token: '--state-nominal-color', hex: '#00e6b0', minimum: 3, ratio: 10.67, sheenedRatio: 10.15 },
  { name: 'amber', token: '--state-caution-color', hex: '#fac848', minimum: 3, ratio: 11.06, sheenedRatio: 10.52 },
  { name: 'orange', token: '--state-caution-deep-color', hex: '#e88c28', minimum: 3, ratio: 6.77, sheenedRatio: 6.44 },
  { name: 'red', token: '--state-critical-color', hex: '#ff5a52', minimum: 3, ratio: 5.63, sheenedRatio: 5.36 },
  { name: 'edge', token: '--slot-edge', hex: '#2c3947', minimum: null, ratio: 1.47, sheenedRatio: 1.40 },
  { name: 'focus', token: '--focus-color', hex: '#4db8ff', minimum: 3, ratio: 7.92, sheenedRatio: 7.54 },
];

const OPAQUE_CHECKPOINTS: readonly OpaqueCheckpoint[] = [
  { name: 'value', hex: '#e8eef5', expected: 15.85 },
  { name: 'caption', hex: '#9fb0c2', expected: 8.34 },
  { name: 'muted', hex: '#7d8b99', expected: 5.31 },
  { name: 'cyan', hex: '#4db8ff', expected: 8.48 },
  { name: 'green', hex: '#00e6b0', expected: 11.41 },
  { name: 'amber', hex: '#fac848', expected: 11.83 },
  { name: 'orange', hex: '#e88c28', expected: 7.24 },
  { name: 'red', hex: '#ff5a52', expected: 6.03 },
];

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

function viewportEdgeOf(viewport: Viewport): BoxEdge {
  const edge = VIEWPORT_EDGES[viewport.name];
  if (edge === undefined) {
    throw new Error(`No glass edge expectation for viewport "${viewport.name}".`);
  }
  return edge;
}

function backdropFilterOf(viewport: Viewport): string {
  return `blur(${viewportEdgeOf(viewport).blurPx}px) saturate(${GLASS_SATURATE})`;
}

function rgbaOfRgbToken(tokenValue: string): string {
  const match = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(tokenValue);
  if (match === null) {
    throw new Error(`Unexpected rgb() token colour: "${tokenValue}".`);
  }
  return `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${match[4]})`;
}

function readSurfacePaint(locator: Locator): Promise<SurfacePaint> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      backdropFilter: style.backdropFilter,
      boxShadow: style.boxShadow,
    };
  });
}

function readInnerEdgePaint(slot: Locator): Promise<InnerEdgePaint> {
  return slot.evaluate((element) => {
    const edge = getComputedStyle(element, '::before');
    return {
      content: edge.content,
      top: edge.top,
      left: edge.left,
      radiusPx: Number.parseFloat(edge.borderTopLeftRadius),
      boxShadow: edge.boxShadow,
      pointerEvents: edge.pointerEvents,
    };
  });
}

function readBorderPaint(locator: Locator): Promise<BorderPaint> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      colour: style.borderTopColor,
      radiusPx: Number.parseFloat(style.borderTopLeftRadius),
    };
  });
}

function expectPxClose(actual: number, expected: number, message: string): void {
  expect(Math.abs(actual - expected), `${message}: ${actual}px against ${expected}px`).toBeLessThanOrEqual(
    EDGE_TOLERANCE_PX,
  );
}

async function expectGlassSlots(slot: Locator, viewport: Viewport, label: string): Promise<void> {
  const glass = await readSurfacePaint(slot);
  expect(glass.backgroundColor, `${label}: background colour`).toBe(GLASS_FILL);
  expect(glass.backgroundImage, `${label}: sheen`).toBe(DECK_SHEEN_IMAGE);
  expect(glass.backdropFilter, `${label}: backdrop filter`).toBe(backdropFilterOf(viewport));
  const edge = await readInnerEdgePaint(slot);
  expect(edge.content, `${label}: inner edge content`).toBe('""');
  expect(edge.boxShadow, `${label}: inner edge shadow`).toBe(GLASS_EDGE_SHADOW);
  expect(edge.pointerEvents, `${label}: inner edge pointer events`).toBe('none');
  expectPxClose(Number.parseFloat(edge.top), viewportEdgeOf(viewport).insetPx, `${label}: inner edge top`);
  expectPxClose(Number.parseFloat(edge.left), viewportEdgeOf(viewport).insetPx, `${label}: inner edge left`);
  expectPxClose(edge.radiusPx, viewportEdgeOf(viewport).radiusPx, `${label}: inner edge radius`);
}

function expectSameBox(actual: { x: number; y: number; width: number; height: number }, expected: { x: number; y: number; width: number; height: number }, label: string): void {
  expectClose(actual.x, expected.x, `${label}: x`);
  expectClose(actual.y, expected.y, `${label}: y`);
  expectClose(actual.width, expected.width, `${label}: width`);
  expectClose(actual.height, expected.height, `${label}: height`);
}

function expectSameLayout(first: LayoutSample, second: LayoutSample, label: string): void {
  expect(second.scrollWidth, `${label}: scroll width`).toBe(first.scrollWidth);
  expect(second.scrollHeight, `${label}: scroll height`).toBe(first.scrollHeight);
  expectSameBox(second.tileBox, first.tileBox, `${label}: tile box`);
  expectSameBox(second.gridBox, first.gridBox, `${label}: grid box`);
  expectSameBox(second.settingsBox, first.settingsBox, `${label}: settings box`);
  expect(second.slotBoxes).toHaveLength(first.slotBoxes.length);
  for (const [index, slotBox] of second.slotBoxes.entries()) {
    const firstBox = first.slotBoxes[index];
    if (firstBox === undefined) {
      throw new Error(`${label}: the first layout has no slot box at index ${index}.`);
    }
    expectSameBox(slotBox, firstBox, `${label}: slot ${index} box`);
  }
}

function expectSamePickerLayout(first: PickerLayoutReport, second: PickerLayoutReport, label: string): void {
  expectSameBox(second.dialog, first.dialog, `${label}: dialog box`);
  expectSameBox(second.surface, first.surface, `${label}: surface box`);
  expect(second.options).toHaveLength(first.options.length);
  for (const [index, option] of second.options.entries()) {
    const firstOption = first.options[index];
    if (firstOption === undefined) {
      throw new Error(`${label}: the first picker layout has no option at index ${index}.`);
    }
    expectSameBox(option.box, firstOption.box, `${label}: option ${index} box`);
  }
}

function matchingBraceIndex(css: string, openBraceIndex: number): number {
  let depth = 0;
  for (let index = openBraceIndex; index < css.length; index += 1) {
    const character = css[index];
    if (character === '{') {
      depth += 1;
    } else if (character === '}') {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  throw new Error('An @supports block has no closing brace.');
}

function withoutBackdropFilterSupports(css: string): string {
  const atSupports = '@supports';
  let kept = '';
  let cursor = 0;
  let removed = 0;
  for (;;) {
    const start = css.indexOf(atSupports, cursor);
    if (start < 0) {
      kept += css.slice(cursor);
      break;
    }
    const preludeEnd = css.indexOf('{', start);
    if (preludeEnd < 0) {
      throw new Error('An @supports block has no opening brace.');
    }
    const blockEnd = matchingBraceIndex(css, preludeEnd);
    const prelude = css.slice(start, preludeEnd);
    if (prelude.includes('backdrop-filter')) {
      removed += 1;
      kept += css.slice(cursor, start);
    } else {
      kept += css.slice(cursor, blockEnd + 1);
    }
    cursor = blockEnd + 1;
  }
  if (removed === 0) {
    throw new Error('No @supports block with backdrop-filter was found in deck.css.');
  }
  return kept;
}

async function focusFirstTile(page: Page): Promise<Locator> {
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  });
  await page.keyboard.press('Tab');
  const root = slotAt(page, GEAR_SLOT_INDEX).locator(`${DECK_BUTTON_TAG} > button`);
  await expect(root).toBeFocused();
  return root;
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    test.use({ viewport: viewport.size });

    test('the glass tokens equal the model constants and the tile computes the sheen, fill, blur and inner edge', async ({
      page,
    }) => {
      await openDeck(page);
      await expect(slotAt(page, 0)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);

      const tokens = await readStyleTokens(page, GLASS_TOKEN_NAMES);
      expect(tokens).toEqual(GLASS_TOKEN_VALUES);
      expect(rgbaOfRgbToken(tokens['--glass-fill'] ?? ''), 'fill token equals GLASS_FILL').toBe(
        GLASS_FILL,
      );
      expect(
        rgbaOfRgbToken(tokens['--glass-dialog-fill'] ?? ''),
        'dialog fill token equals GLASS_DIALOG_FILL',
      ).toBe(GLASS_DIALOG_FILL);
      expect(
        rgbaOfRgbToken(tokens['--glass-option-fill'] ?? ''),
        'option fill token equals GLASS_OPTION_FILL',
      ).toBe(GLASS_OPTION_FILL);
      expect(tokens['--glass-sheen-alpha'], 'sheen alpha token equals GLASS_SHEEN_ALPHA').toBe(
        String(GLASS_SHEEN_ALPHA),
      );
      expect(rgbaOfRgbToken(tokens['--glass-edge'] ?? ''), 'edge token colour').toBe(
        GLASS_EDGE_COLOUR,
      );
      expect(GLASS_SHEEN_COLOUR, 'sheen colour constant').toBe('rgb(255, 255, 255)');
      expect(GLASS_WORST_BACKDROP, 'tile worst-case backdrop constant').toBe('#26313d');
      expect(GLASS_DIALOG_WORST_BACKDROP, 'dialog worst-case backdrop constant').toBe('#e8eef5');
      const backdropTokens = await readStyleTokens(page, [
        '--page-contour',
        '--button-value-color',
      ]);
      expect(backdropTokens['--page-contour'], 'tile worst-case backdrop token').toBe(
        GLASS_WORST_BACKDROP,
      );
      expect(backdropTokens['--button-value-color'], 'dialog worst-case backdrop token').toBe(
        GLASS_DIALOG_WORST_BACKDROP,
      );

      const placeholder = slotAt(page, 0);
      await expectGlassSlots(placeholder, viewport, 'empty placeholder');
      const glass = await readSurfacePaint(placeholder);
      expect(glass.backdropFilter, 'blur scales with the viewport').toBe(
        `blur(${viewportEdgeOf(viewport).blurPx}px) saturate(1.4)`,
      );
      const edge = await readInnerEdgePaint(placeholder);
      expectPxClose(Number.parseFloat(edge.top), viewportEdgeOf(viewport).insetPx, 'inner edge inset');
      expectPxClose(edge.radiusPx, viewportEdgeOf(viewport).radiusPx, 'inner edge radius');
      expect(
        Number.parseFloat(edge.top),
        'the inner edge sits one pixel inside the state ring',
      ).toBeGreaterThan(ringWidthPx(viewport.size) - EDGE_TOLERANCE_PX);
    });

    test('every tile state carries the glass fill, sheen and blur', async ({ page }) => {
      await openDeckAt(page, SHARED_DECK_URL);
      await expect(slotAt(page, GEAR_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );

      const gearSlot = slotAt(page, GEAR_SLOT_INDEX);
      await expectGlassSlots(gearSlot, viewport, 'assigned gear tile');
      const gearRoot = gearSlot.locator(`${DECK_BUTTON_TAG} > button`);
      const gearFace = await readSurfacePaint(gearRoot);
      expect(gearFace.backgroundColor, 'assigned face root background').toBe(TRANSPARENT);
      const gearState =
        (await gearRoot.getAttribute(DATA_STATE_ATTRIBUTE)) ?? 'missing gear state';
      const ring = parseRing(gearFace.boxShadow);
      expect(ring.inset, 'assigned ring is inset').toBe(true);
      expect(ring.spreadPx, 'assigned ring width').toBeCloseTo(ringWidthPx(viewport.size), 2);
      expect(ring.colour, `assigned ring colour in state ${gearState}`).toBe(
        GEAR_RING_COLOURS[gearState],
      );

      const placeholder = slotAt(page, SHARED_PLACEHOLDER_INDEX);
      await expect(placeholder).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
      await expectGlassSlots(placeholder, viewport, 'empty placeholder');
      const placeholderLook = await readTileLook(placeholder);
      expect(placeholderLook.slotBackground, 'placeholder glass fill').toBe(GLASS_FILL);
      expect(placeholderLook.slotOpacity, 'placeholder opacity').toBeCloseTo(EMPTY_OPACITY, 3);
      const placeholderRing = parseRing(
        (await readSurfacePaint(placeholder)).boxShadow,
      );
      expect(placeholderRing.inset, 'placeholder ring is inset').toBe(true);
      expect(placeholderRing.colour, 'placeholder ring colour').toBe(OPAQUE_EDGE);
      expect(placeholderRing.spreadPx, 'placeholder ring width').toBeCloseTo(
        ringWidthPx(viewport.size),
        2,
      );

      await enterEditMode(page);
      const editPlaceholder = slotAt(page, SHARED_PLACEHOLDER_INDEX);
      await expectGlassSlots(editPlaceholder, viewport, 'edit-mode empty placeholder');
      const editPlaceholderLook = await readTileLook(editPlaceholder);
      expect(editPlaceholderLook.slotOpacity, 'edit-mode placeholder opacity').toBe(1);
      const editOverlay = await readSlotAfter(editPlaceholder);
      expect(editOverlay.content, 'edit-mode ring content').not.toBe('none');
      expect(editOverlay.borderStyle, 'edit-mode ring style').toBe('dashed');
      expect(editOverlay.radiusPx, 'edit-mode ring radius').toBeCloseTo(
        tileRadiusPx(viewport.size),
        2,
      );

      await openDeckAt(page, OFFLINE_SHARED_DECK_URL);
      const offlineSlot = slotAt(page, OFFLINE_SLOT_INDEX);
      await expect(offlineSlot).toHaveAttribute(DATA_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
      await expectGlassSlots(offlineSlot, viewport, 'offline tile');
      const offlineLook = await readTileLook(offlineSlot);
      expect(offlineLook.slotBackground, 'offline glass fill').toBe(GLASS_FILL);
      expect(offlineLook.slotOpacity, 'offline opacity').toBeCloseTo(OFFLINE_OPACITY, 3);
      expect(
        (await readSurfacePaint(offlineSlot)).boxShadow,
        'the offline slot draws no slot ring',
      ).toBe('none');
      const offlineRing = await readBannerRing(offlineSlot);
      const bannerRing = parseRing(offlineRing.boxShadow);
      expect(offlineRing.content, 'offline banner ring content').not.toBe('none');
      expect(bannerRing.inset, 'offline banner ring is inset').toBe(true);
      expect(bannerRing.colour, 'offline banner ring colour').toBe(OPAQUE_EDGE);
      expect(bannerRing.spreadPx, 'offline banner ring width').toBeCloseTo(
        ringWidthPx(viewport.size),
        2,
      );
      expect(offlineRing.pointerEvents, 'offline banner ring pointer events').toBe('none');

      await enterEditMode(page);
      const editOffline = slotAt(page, OFFLINE_SLOT_INDEX);
      await expectGlassSlots(editOffline, viewport, 'edit-mode offline tile');
      const editBanner = await readOfflineBanner(editOffline);
      expect(editBanner.surface.tileOpacity, 'edit-mode offline tile opacity').toBe(1);
      expect(editBanner.bannerOpacity, 'edit-mode banner opacity').toBeCloseTo(
        BANNER_OPACITY,
        3,
      );
      const editBannerRing = await readBannerRing(editOffline);
      expect(editBannerRing.content, 'edit-mode banner ring content').not.toBe('none');
      expect(parseRing(editBannerRing.boxShadow).colour, 'edit-mode banner ring colour').toBe(
        OPAQUE_EDGE,
      );
    });

    test('the picker dialog, its options and the Close button carry the glass layers', async ({
      page,
    }) => {
      const answer = Promise.withResolvers<{ readonly body: string }>();
      const layoutEndpoint = await mockLayoutEndpoint(page, () => answer.promise);
      await openDeckAt(page, SHARED_DECK_URL);
      await expect(slotAt(page, 0)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);

      await enterEditMode(page);
      await openPickerForSlot(page, 0);
      const dialog = pickerDialog(page);

      const dialogPaint = await readSurfacePaint(dialog);
      expect(dialogPaint.backgroundColor, 'dialog glass fill').toBe(GLASS_DIALOG_FILL);
      expect(dialogPaint.backgroundImage, 'dialog sheen').toBe(DECK_SHEEN_IMAGE);
      expect(dialogPaint.backdropFilter, 'dialog blur').toBe(backdropFilterOf(viewport));
      const dialogBorder = await readBorderPaint(dialog);
      expect(dialogBorder.colour, 'dialog border colour').toBe(GLASS_EDGE_COLOUR);
      expect(dialogBorder.radiusPx, 'dialog radius').toBeCloseTo(tileRadiusPx(viewport.size), 2);

      const surfaces = await readPickerSurfaces(page);
      expect(surfaces.dialogBackground, 'picker dialog surface').toBe(GLASS_DIALOG_FILL);
      expect(surfaces.optionBackground, 'picker option surface').toBe(GLASS_OPTION_FILL);

      const option = pickerOption(page, QUANTUM_TRAVEL_TYPE);
      const optionPaint = await readSurfacePaint(option);
      expect(optionPaint.backgroundColor, 'option glass fill').toBe(GLASS_OPTION_FILL);
      expect(optionPaint.backgroundImage, 'option sheen').toBe(DECK_SHEEN_IMAGE);
      expect(optionPaint.backdropFilter, 'option backdrop filter').toBe('none');
      expect(optionPaint.boxShadow, 'option inner edge').toBe(GLASS_EDGE_SHADOW);

      const closeButton = page.locator(`${DECK_PICKER_TAG} button[${PICKER_CLOSE_ATTRIBUTE}]`);
      const closePaint = await readSurfacePaint(closeButton);
      expect(closePaint.backgroundColor, 'Close button glass fill').toBe(GLASS_OPTION_FILL);
      expect(closePaint.backgroundImage, 'Close button sheen').toBe(DECK_SHEEN_IMAGE);
      expect(closePaint.backdropFilter, 'Close button backdrop filter').toBe('none');
      expect(closePaint.boxShadow, 'Close button inner edge').toBe(GLASS_EDGE_SHADOW);

      await option.click();
      await expect.poll(() => layoutEndpoint.count()).toBe(1);
      const disabledOption = pickerOption(page, GEAR_TOGGLE_TYPE);
      await expect(disabledOption).toBeDisabled();
      const disabledPaint = await readSurfacePaint(disabledOption);
      expect(disabledPaint.backgroundColor, 'disabled option glass fill').toBe(GLASS_OPTION_FILL);
      expect(disabledPaint.backgroundImage, 'disabled option sheen').toBe(DECK_SHEEN_IMAGE);
      expect(disabledPaint.backdropFilter, 'disabled option backdrop filter').toBe('none');
      expect(disabledPaint.boxShadow, 'disabled option inner edge').toBe(GLASS_EDGE_SHADOW);
      const disabledOpacity = await disabledOption.evaluate((element) =>
        Number(getComputedStyle(element).opacity),
      );
      expect(disabledOpacity, 'disabled option opacity').toBeCloseTo(OFFLINE_OPACITY, 3);

      answer.resolve({ body: layoutBody(SHARED_LAYOUT) });
      await expect(dialog).toBeHidden();
    });

    test('the worst-case contrast checkpoints clear their thresholds and match the architecture table', async ({
      page,
    }) => {
      await openDeck(page);
      await expect(slotAt(page, 0)).toHaveAttribute(DATA_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
      const tokens = await readStyleTokens(
        page,
        GLASS_CHECKPOINTS.map((entry) => entry.token),
      );

      for (const entry of GLASS_CHECKPOINTS) {
        const measured = tokens[entry.token] ?? '';
        expect(measured, `${entry.name}: measured ${entry.token}`).toBe(entry.hex);
        const ratio = contrastOnGlass(rgbStringOf(measured));
        const sheenedRatio = contrastOnGlass(rgbStringOf(measured), { sheened: true });
        if (entry.minimum === null) {
          expect(ratio, `${entry.name} stays muted at ${ratio.toFixed(2)}:1`).toBeLessThan(
            MUTED_UPPER_BOUND,
          );
        } else {
          expect(
            ratio,
            `${entry.name} ${measured} contrast on the glass tile is ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(entry.minimum);
          expect(
            sheenedRatio,
            `${entry.name} ${measured} sheened contrast is ${sheenedRatio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(entry.minimum);
        }
        expect(
          Math.abs(ratio - entry.ratio),
          `${entry.name} ${measured} contrast ${ratio.toFixed(2)}:1 against ${entry.ratio}:1`,
        ).toBeLessThanOrEqual(RATIO_TOLERANCE);
        expect(
          Math.abs(sheenedRatio - entry.sheenedRatio),
          `${entry.name} ${measured} sheened contrast ${sheenedRatio.toFixed(2)}:1 against ${entry.sheenedRatio}:1`,
        ).toBeLessThanOrEqual(RATIO_TOLERANCE);
      }

      const offlineCaption = rgbStringOf(OFFLINE_CAPTION_COLOUR);
      const offlineBandWord = rgbStringOf(OFFLINE_BAND_WORD_COLOUR);
      const offlineBand = rgbStringOf(OFFLINE_BAND_COLOUR);
      const normalCaption = contrastOnGlassOfflineCaption(offlineCaption, {
        tileOpacity: OFFLINE_OPACITY,
      });
      expect(normalCaption, `normal offline caption ${normalCaption.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(normalCaption - 4.62), 'normal offline caption against 4.62:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const sheenedCaption = contrastOnGlass(offlineCaption, {
        tileOpacity: OFFLINE_OPACITY,
        sheened: true,
      });
      expect(Math.abs(sheenedCaption - normalCaption), 'caption helper matches contrastOnGlass').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const unsheenedCaption = contrastOnGlass(offlineCaption, {
        tileOpacity: OFFLINE_OPACITY,
      });
      expect(Math.abs(unsheenedCaption - 4.77), 'un-sheened offline caption against 4.77:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const normalBandWord = contrastOnGlassBandWord(offlineBandWord, offlineBand, {
        tileOpacity: OFFLINE_OPACITY,
      });
      expect(normalBandWord, `normal band word ${normalBandWord.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(normalBandWord - 4.85), 'normal band word against 4.85:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const editCaption = contrastOnGlassOfflineCaption(offlineCaption, {
        tileOpacity: 1,
        bannerOpacity: BANNER_OPACITY,
      });
      expect(editCaption, `edit-mode caption ${editCaption.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(editCaption - 4.92), 'edit-mode caption against 4.92:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const editBandWord = contrastOnGlassBandWord(offlineBandWord, offlineBand, {
        tileOpacity: 1,
        bannerOpacity: BANNER_OPACITY,
      });
      expect(editBandWord, `edit-mode band word ${editBandWord.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(editBandWord - 4.90), 'edit-mode band word against 4.90:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const editRing = contrastOnGlass(rgbStringOf(CAUTION_COLOUR), { tileOpacity: 1 });
      expect(editRing, `edit-mode ring ${editRing.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(editRing - 11.06), 'edit-mode ring against 11.06:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const editFocus = contrastOnGlass(rgbStringOf(FOCUS_COLOUR), { tileOpacity: 1 });
      expect(editFocus, `edit-mode focus outline ${editFocus.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(editFocus - 7.92), 'edit-mode focus outline against 7.92:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const dialogHeading = contrastOnGlassDialog(rgbStringOf(OPTION_TEXT_COLOUR));
      expect(dialogHeading, `dialog heading ${dialogHeading.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(dialogHeading - 11.00), 'dialog heading against 11.00:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const sheenedHeading = contrastOnGlassDialog(rgbStringOf(OPTION_TEXT_COLOUR), { sheened: true });
      expect(Math.abs(sheenedHeading - 10.35), 'sheened dialog heading against 10.35:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const pickerError = contrastOnGlassDialog(rgbStringOf(PICKER_ERROR_COLOUR));
      expect(pickerError, `picker error ${pickerError.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(pickerError - 8.21), 'picker error against 8.21:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const sheenedError = contrastOnGlassDialog(rgbStringOf(PICKER_ERROR_COLOUR), { sheened: true });
      expect(Math.abs(sheenedError - 7.73), 'sheened picker error against 7.73:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const pickerIcon = contrastOnGlassDialog(rgbStringOf(PICKER_ICON_COLOUR));
      expect(pickerIcon, `picker icon ${pickerIcon.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(pickerIcon - 5.79), 'picker icon against 5.79:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const optionText = contrastOnGlassOption(rgbStringOf(OPTION_TEXT_COLOUR));
      expect(optionText, `option text ${optionText.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        TEXT_MIN_CONTRAST,
      );
      expect(Math.abs(optionText - 12.95), 'option text against 12.95:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const sheenedOptionText = contrastOnGlassOption(rgbStringOf(OPTION_TEXT_COLOUR), {
        sheened: true,
      });
      expect(
        Math.abs(sheenedOptionText - 12.23),
        'sheened option text against 12.23:1',
      ).toBeLessThanOrEqual(RATIO_TOLERANCE);
      const optionIcon = contrastOnGlassOption(rgbStringOf(PICKER_ICON_COLOUR));
      expect(optionIcon, `option icon ${optionIcon.toFixed(2)}:1`).toBeGreaterThanOrEqual(
        GRAPHIC_MIN_CONTRAST,
      );
      expect(Math.abs(optionIcon - 6.81), 'option icon against 6.81:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );

      const disabledSurface = compositeOver(
        withOpacity(parseRgbColor(GLASS_OPTION_FILL), OFFLINE_OPACITY),
        glassDialogSurface(),
      );
      const disabledText = compositeOver(
        withOpacity(parseRgbColor(rgbStringOf(OPTION_TEXT_COLOUR)), OFFLINE_OPACITY),
        disabledSurface,
      );
      const disabledOption = contrastRatio(disabledText, disabledSurface);
      expect(
        disabledOption,
        `disabled option ${disabledOption.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
      expect(Math.abs(disabledOption - 4.76), 'disabled option against 4.76:1').toBeLessThanOrEqual(
        RATIO_TOLERANCE,
      );
      const sheenedDialogDisabledSurface = compositeOver(
        withOpacity(parseRgbColor(GLASS_OPTION_FILL), OFFLINE_OPACITY),
        glassDialogSurface(true),
      );
      const sheenedDialogDisabledText = compositeOver(
        withOpacity(parseRgbColor(rgbStringOf(OPTION_TEXT_COLOUR)), OFFLINE_OPACITY),
        sheenedDialogDisabledSurface,
      );
      expect(
        contrastRatio(sheenedDialogDisabledText, sheenedDialogDisabledSurface),
        'disabled option over the sheened dialog stays readable',
      ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
    });

    test('the focus ring stays inside the slot, clear of the inner edge and on its ring-token offset', async ({
      page,
    }) => {
      await openDeckAt(page, SHARED_DECK_URL);
      await expect(slotAt(page, GEAR_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      const gearSlot = slotAt(page, GEAR_SLOT_INDEX);
      const root = await focusFirstTile(page);

      const outline = await readOutline(root);
      expect(outline.style, 'outline style').toBe(OUTLINE_STYLE);
      expect(outline.width, 'outline width').toBe(`${OUTLINE_WIDTH_PX}px`);
      expect(outline.colour, 'outline colour').toBe(OUTLINE_COLOUR);
      expectInsideOutlineOffset(outline.offset, viewport.size, 'focused glass tile');
      const magnitude = outlineOffsetMagnitudePx(outline.offset);
      const slotBox = await boxOf(gearSlot);
      const rootBox = await boxOf(root);
      expect(
        isInside(insetBox(rootBox, magnitude + OUTLINE_WIDTH_PX), slotBox, BOX_TOLERANCE_PX),
        'the outline band lies inside the slot',
      ).toBe(true);

      const edge = await readInnerEdgePaint(gearSlot);
      const edgeOuterPx = Number.parseFloat(edge.top) + EDGE_THICKNESS_PX;
      const outlineBandInnerPx = magnitude - OUTLINE_WIDTH_PX;
      expect(
        outlineBandInnerPx - edgeOuterPx,
        `the clear gap between the inner edge outer side ${edgeOuterPx.toFixed(3)}px and the outline band inner edge ${outlineBandInnerPx}px`,
      ).toBeGreaterThan(0);
    });

    test('without the backdrop-filter supports block the opaque v4 surfaces, ratios and boxes return', async ({
      page,
    }) => {
      const harness = await openDeckViewHarness(page);
      const slots = slotsWith(0, QUANTUM_TRAVEL_TYPE);
      slots[1] = GEAR_TOGGLE_TYPE;
      const snapshot = onlineStateSnapshot({ revision: 1, slots, gear: 'deployed' });
      await harness.send(snapshot);
      await expect(slotAt(page, 0)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slotAt(page, 1)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      const glassLayout = await measureLayout(page);
      await enterEditMode(page);
      await openPickerForSlot(page, 0);
      const glassPicker = await readPickerLayout(page);
      await page.keyboard.press('Escape');
      await expect(pickerDialog(page)).toBeHidden();

      const strippedCss = withoutBackdropFilterSupports(
        readFileSync(DECK_STYLESHEET_PATH, 'utf8'),
      );
      expect(strippedCss, 'no backdrop-filter declaration remains in the served CSS').not.toContain(
        'backdrop-filter',
      );
      let servedCss = '';
      await page.route(DECK_STYLESHEET_ROUTE, (route) => {
        servedCss = strippedCss;
        return route.fulfill({ contentType: 'text/css', body: strippedCss });
      });
      const socketReady = Promise.withResolvers<WebSocketRoute>();
      await page.routeWebSocket(STATE_SOCKET_ROUTE, (socket) => {
        socketReady.resolve(socket);
      });
      await page.reload();
      await awaitFontsReady(page);
      const socket = await socketReady.promise;
      socket.send(stateMessageText(snapshot));
      await expect(slotAt(page, 0)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      await expect(slotAt(page, 1)).toHaveAttribute(DATA_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
      expect(servedCss, 'the harness fetched the stripped stylesheet').toBe(strippedCss);

      const firstSlot = slotAt(page, 0);
      const slotPaint = await readSurfacePaint(firstSlot);
      expect(slotPaint.backgroundColor, 'fallback slot surface').toBe(OPAQUE_TILE);
      expect(slotPaint.backgroundImage, 'fallback slot has no sheen').toBe('none');
      expect(slotPaint.backdropFilter, 'fallback slot has no backdrop filter').toBe('none');
      const faceRoot = firstSlot.locator(`${DECK_BUTTON_TAG} > button-face`);
      const facePaint = await readSurfacePaint(faceRoot);
      expect(facePaint.backgroundColor, 'fallback face root surface').toBe(OPAQUE_TILE);
      expect(facePaint.backdropFilter, 'fallback face root has no backdrop filter').toBe('none');
      const faceRing = parseRing(facePaint.boxShadow);
      expect(faceRing.inset, 'fallback ring is inset').toBe(true);
      expect(faceRing.colour, 'fallback unavailable ring colour').toBe(OPAQUE_EDGE);
      const innerEdge = await readInnerEdgePaint(firstSlot);
      expect(innerEdge.content, 'fallback slot has no inner edge').toBe('none');

      expectSameLayout(glassLayout, await measureLayout(page), 'fallback harness');

      const fallbackTokens = await readStyleTokens(
        page,
        GLASS_CHECKPOINTS.map((entry) => entry.token),
      );
      for (const checkpoint of GLASS_CHECKPOINTS) {
        expect(
          fallbackTokens[checkpoint.token],
          `fallback ${checkpoint.token} stays unchanged`,
        ).toBe(checkpoint.hex);
      }
      const opaqueSurface = {
        tileBackground: OPAQUE_TILE,
        tileOpacity: 1,
        pageBackground: OPAQUE_PAGE,
      };
      for (const entry of OPAQUE_CHECKPOINTS) {
        const ratio = contrastOnTile(rgbStringOf(entry.hex), opaqueSurface);
        expect(
          Math.abs(ratio - entry.expected),
          `${entry.name} opaque contrast ${ratio.toFixed(2)}:1 against ${entry.expected}:1`,
        ).toBeLessThanOrEqual(RATIO_TOLERANCE);
      }

      await enterEditMode(page);
      await openPickerForSlot(page, 0);
      const fallbackPicker = await readPickerLayout(page);
      expectSamePickerLayout(glassPicker, fallbackPicker, 'fallback picker');
      const dialogPaint = await readSurfacePaint(pickerDialog(page));
      expect(dialogPaint.backgroundColor, 'fallback dialog surface').toBe(OPAQUE_TILE);
      expect(dialogPaint.backgroundImage, 'fallback dialog has no sheen').toBe('none');
      expect(dialogPaint.backdropFilter, 'fallback dialog has no backdrop filter').toBe('none');
      const dialogBorder = await readBorderPaint(pickerDialog(page));
      expect(dialogBorder.colour, 'fallback dialog border').toBe(OPAQUE_EDGE);
      const option = pickerOption(page, QUANTUM_TRAVEL_TYPE);
      const optionPaint = await readSurfacePaint(option);
      expect(optionPaint.backgroundColor, 'fallback option surface').toBe(OPAQUE_OPTION);
      expect(optionPaint.backgroundImage, 'fallback option has no sheen').toBe('none');
      expect(optionPaint.backdropFilter, 'fallback option has no backdrop filter').toBe('none');
      expect(optionPaint.boxShadow, 'fallback option inset edge').toBe(OPAQUE_OPTION_SHADOW);
      const closePaint = await readSurfacePaint(
        page.locator(`${DECK_PICKER_TAG} button[${PICKER_CLOSE_ATTRIBUTE}]`),
      );
      expect(closePaint.backgroundColor, 'fallback Close button surface').toBe(OPAQUE_OPTION);
      expect(closePaint.boxShadow, 'fallback Close button inset edge').toBe(OPAQUE_OPTION_SHADOW);
      const optionSurface = await readPickerSurfaces(page);
      expect(optionSurface.optionBackground, 'fallback option background').toBe(OPAQUE_OPTION);
      const pageBackground = await page.evaluate(
        () => getComputedStyle(document.body).backgroundColor,
      );
      expect(pageBackground, 'fallback page background').toBe(OPAQUE_PAGE);
      const disabledOption = contrastOnTile(rgbStringOf(OPTION_TEXT_COLOUR), {
        tileBackground: optionSurface.optionBackground,
        tileOpacity: OFFLINE_OPACITY,
        pageBackground,
      });
      expect(
        disabledOption,
        `fallback disabled option ${disabledOption.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(TEXT_MIN_CONTRAST);
      expect(
        Math.abs(disabledOption - 5.04),
        'fallback disabled option against 5.04:1',
      ).toBeLessThanOrEqual(RATIO_TOLERANCE);
    });

    test('the glass keeps the v5 geometry, hit areas, scroll and page structure', async ({ page }) => {
      await openDeck(page);
      const layout = await measureLayout(page);
      expectClose(layout.tileBox.width, tileSizePx(viewport.size), 'tile width');
      expectClose(layout.tileBox.height, tileSizePx(viewport.size), 'tile height');
      expectClose(layout.gridBox.y, gridTopPx(viewport.size), 'grid top');
      const gridRight = layout.gridBox.x + layout.gridBox.width;
      expectClose(layout.innerWidth - gridRight, freeColumnWidthPx(viewport.size), 'free column');
      expectClose(layout.settingsBox.width, settingsSizePx(viewport.size), 'settings width');
      expectClose(layout.settingsBox.height, settingsSizePx(viewport.size), 'settings height');
      expect(layout.scrollWidth, 'no horizontal scroll').toBeLessThanOrEqual(layout.innerWidth);
      expect(layout.scrollHeight, 'no vertical scroll').toBeLessThanOrEqual(layout.innerHeight);
      const structure = await readPageStructure(page);
      expect(structure.texts, 'the body text walk is empty').toEqual([]);
      expect(structure.imagery, 'the body imagery is the fullscreen and settings SVGs').toEqual([
        { tag: 'svg', inSettingsButton: false },
        { tag: 'svg', inSettingsButton: true },
      ]);

      const actionEndpoint = await mockActionEndpoint(page, () => ({
        body: ACCEPTED_OUTCOME_BODY,
      }));
      await openDeckAt(page, SHARED_DECK_URL);
      await expect(slotAt(page, GEAR_SLOT_INDEX)).toHaveAttribute(
        DATA_STATE_ATTRIBUTE,
        BUTTON_SLOT_STATE,
      );
      await enterEditMode(page);
      expect(
        await editButtonIsHitTarget(page, GEAR_SLOT_INDEX),
        'the edit button is the hit target at the tile centre',
      ).toBe(true);
      expect(
        await editButtonIsHitTarget(page, 0),
        'the empty edit button is the hit target at its tile centre',
      ).toBe(true);
      await openPickerForSlot(page, 0);
      const picker = await readPickerLayout(page);
      const viewportBox = {
        x: 0,
        y: 0,
        width: viewport.size.width,
        height: viewport.size.height,
      };
      expect(isInside(picker.dialog, viewportBox, BOX_TOLERANCE_PX), 'dialog inside the viewport').toBe(
        true,
      );
      expect(isInside(picker.surface, picker.dialog, BOX_TOLERANCE_PX), 'surface inside the dialog').toBe(
        true,
      );
      expectClose((picker.dialog.x + picker.dialog.width / 2), viewport.size.width / 2, 'dialog centred');
      expect(
        picker.dialogScrollHeight,
        'the dialog shows no inner scroll bar',
      ).toBeLessThanOrEqual(picker.dialogClientHeight);
      expect(
        picker.surfaceScrollHeight,
        'the surface shows no inner scroll bar',
      ).toBeLessThanOrEqual(picker.surfaceClientHeight);
      for (const option of picker.options) {
        expect(
          option.box.height,
          `option "${option.text}" is at least ${MIN_OPTION_HEIGHT_PX} px tall`,
        ).toBeGreaterThanOrEqual(MIN_OPTION_HEIGHT_PX);
        expect(
          isInside(option.box, picker.surface, BOX_TOLERANCE_PX),
          `option "${option.text}" lies inside the surface`,
        ).toBe(true);
      }
      await page.keyboard.press('Escape');
      await expect(pickerDialog(page)).toBeHidden();
      await leaveEditMode(page);

      await slotAt(page, GEAR_SLOT_INDEX).locator(`${DECK_BUTTON_TAG} > button`).tap();
      await expect.poll(() => actionEndpoint.count()).toBe(1);
      expect(actionEndpoint.requests[0]?.method, 'tile tap method').toBe('POST');
      expect(actionEndpoint.requests[0]?.body, 'tile tap command body').toBe(GEAR_COMMAND_BODY);
      await expect(page.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`)).toHaveCount(0);
    });
  });
}

test('withoutBackdropFilterSupports removes every backdrop-filter supports block and refuses a stylesheet without one', () => {
  const css = [
    'a { color: red; }',
    '@supports (backdrop-filter: blur(1px)) { .x { backdrop-filter: blur(1px); } .y { background: blue; } }',
    '@media screen { .z { color: green; } }',
    '@supports (display: grid) { .g { display: grid; } }',
  ].join('\n');
  const stripped = withoutBackdropFilterSupports(css);
  expect(stripped).not.toContain('backdrop-filter');
  expect(stripped).toContain('a { color: red; }');
  expect(stripped).toContain('@supports (display: grid) { .g { display: grid; } }');
  expect(stripped).not.toContain('.y');
  expect(() => withoutBackdropFilterSupports('a { color: red; }')).toThrow(
    /No @supports block with backdrop-filter/,
  );
});
