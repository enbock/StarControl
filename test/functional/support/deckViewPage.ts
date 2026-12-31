import { expect } from '@playwright/test';
import type {
  ElementHandle,
  JSHandle,
  Locator,
  Page,
  Route,
  WebSocketRoute,
} from '@playwright/test';
import type { OperatorMode } from '../../../src/Core/Deck/ActorGameState.js';
import type { Surface } from './contrast.js';
import { BOX_TOLERANCE_PX, awaitFontsReady, insetBox, isInside } from './deckPage.js';
import type { Box } from './deckPage.js';
import { TILE_ART_SCALE } from './deckLook.js';
import {
  emptySlots,
  onlineStateSnapshot,
  stateMessageText,
  type OnlineStateSnapshot,
  type StateSnapshotMessage,
} from './stateSnapshots.js';

export interface DeckViewProbeCounts {
  readonly creates: number;
  readonly updates: number;
  readonly destroys: number;
  readonly clicks: number;
}

export interface ActionRequestRecord {
  readonly method: string;
  readonly contentType: string;
  readonly body: string;
}

export interface ActionAnswer {
  readonly status?: number;
  readonly body: string;
}

export type ActionResponder = (request: ActionRequestRecord) => ActionAnswer | Promise<ActionAnswer>;

export interface ActionEndpointMock {
  readonly requests: readonly ActionRequestRecord[];
  count(): number;
}

export interface LayoutEndpointMock {
  readonly requests: readonly ActionRequestRecord[];
  count(): number;
}

export const ACTION_ROUTE = '**/action';
export const LAYOUT_ROUTE = '**/layout';
export const BROWSER_ARGS = ['--disable-features=LocalNetworkAccessChecksWebSockets'];
export const FIRST_SLOT_INDEX = 0;
export const SECOND_SLOT_INDEX = 1;
export const DECK_SLOT_TAG = 'deck-slot';
export const DECK_BUTTON_TAG = 'deck-button';
export const DATA_STATE_ATTRIBUTE = 'data-state';
export const EMPTY_SLOT_STATE = 'empty';
export const BUTTON_SLOT_STATE = 'button';
export const OFFLINE_SLOT_STATE = 'offline';
export const QUANTUM_TRAVEL_TYPE = 'quantum-travel';
export const GEAR_TOGGLE_TYPE = 'gear-toggle';
export const GEAR_CAPTION = 'GEAR';
export const DECOUPLE_TOGGLE_TYPE = 'decouple-toggle';
export const DECOUPLE_CAPTION = 'DECOUPLE';
export const OPERATOR_MODE_TYPE_PREFIX = 'operator-mode-';
export const OPERATOR_ART_TAG = 'operator-art';
export const OPERATOR_ART_GLYPH_TAG = 'operator-art-glyph';
export const OPERATOR_ART_MARKER_TAG = 'operator-art-marker';
export const BUTTON_TYPE_ATTRIBUTE = 'data-button-type';
export const GEAR_ART_TAG = 'gear-art';
export const GEAR_ART_GLYPH_TAG = 'gear-art-glyph';
export const GEAR_ART_MOTION_TAG = 'gear-art-motion';
export const REQUEST_ART_TAG = 'request-art';
export const REQUEST_ART_GLYPH_TAG = 'request-art-glyph';
export const ACTION_WARNING_TAG = 'deck-action-warning';
export const ACTION_WARNING_TEXT = 'Action refused';
export const NEGATIVE_SETTLE_MS = 200;
export const BUTTON_FACE_TAG = 'button-face';
export const BUTTON_FACE_CONTENT_TAG = 'button-face-content';
export const BUTTON_FACE_CAPTION_TAG = 'button-face-caption';
export const BUTTON_FACE_VALUE_TAG = 'button-face-value';
export const OFFLINE_BANNER_TAG = 'deck-offline-banner';
export const OFFLINE_ART_TAG = 'deck-offline-art';
export const OFFLINE_ARC_TAG = 'deck-offline-arc';
export const OFFLINE_ART_KIND_ATTRIBUTE = 'data-kind';
export const QDRIVE_CAPTION = 'QDRIVE';
export const DECK_PAGE_TAG = 'deck-page';
export const EDIT_MODE_ATTRIBUTE = 'data-edit-mode';
export const EDIT_MODE_ON_VALUE = 'on';
export const SLOT_EDIT_BUTTON_ATTRIBUTE = 'data-slot-edit';
export const EDIT_MODE_INDICATOR_TAG = 'edit-mode-indicator';
export const EDIT_MODE_TEXT = 'EDIT MODE';
export const DECK_PICKER_TAG = 'deck-picker';
export const PICKER_SURFACE_TAG = 'picker-surface';
export const PICKER_HEADING_TAG = 'picker-heading';
export const PICKER_OPTIONS_TAG = 'picker-options';
export const PICKER_ICON_TAG = 'picker-icon';
export const PICKER_ERROR_TAG = 'picker-error';
export const PICKER_EMPTY_ATTRIBUTE = 'data-picker-empty';
export const PICKER_CLOSE_ATTRIBUTE = 'data-picker-close';
export const H2_FUEL_TYPE = 'h2-fuel';
export const QT_FUEL_TYPE = 'qt-fuel';
export const H2_FUEL_CAPTION = 'H2 FUEL';
export const QT_FUEL_CAPTION = 'QT FUEL';
export const FUEL_ART_TAG = 'fuel-art';
export const FUEL_DIAL_TAG = 'fuel-dial';
export const FUEL_ARC_TAG = 'fuel-arc';
export const FUEL_VALUE_TAG = 'fuel-value';
export const FUEL_END_TAG = 'fuel-end';
export const FUEL_END_EMPTY = 'empty';
export const FUEL_END_FULL = 'full';
export const FUEL_NORMAL_STATE = 'normal';
export const FUEL_LOW_STATE = 'low';
export const FUEL_CRITICAL_STATE = 'critical';
export const FUEL_UNAVAILABLE_STATE = 'unavailable';

export interface DeckViewHarnessSession {
  readonly sentMessages: readonly string[];
  readonly servedIcons: readonly string[];
  readonly servedFonts: readonly string[];
  readonly servedAssets: readonly string[];
  send(state: StateSnapshotMessage): Promise<void>;
}

export const DECK_VIEW_HARNESS_PAGE_URL = 'http://127.0.0.1:8429/__harness__/deck-view.html';

const HARNESS_PAGE_ROUTE = '**/__harness__/deck-view.html';
const HARNESS_SCRIPT_ROUTE = '**/__harness__/deck-view-harness.js';
const HARNESS_SCRIPT_PATH = 'build/harness/deck-view-harness.js';
const HARNESS_STYLE_ROUTE = '**/__harness__/deck.css';
const HARNESS_STYLE_PATH = 'dist/site/deck.css';
const STATE_SOCKET_ROUTE = '**/state';
const HARNESS_ICON_ROUTE = '**/icons/*.svg';
const HARNESS_ICON_DIRECTORY = 'dist/site/icons';
const ICON_FILE_NAME_PATTERN = /^[a-z0-9_]+\.svg$/;
const ICON_CONTENT_TYPE = 'image/svg+xml';
const HARNESS_FONT_ROUTE = '**/fonts/*';
const HARNESS_FONT_DIRECTORY = 'dist/site/fonts';
const FONT_FILE_NAME_PATTERN = /^[A-Za-z0-9_.-]+\.(ttf|txt)$/;
const TTF_FILE_EXTENSION = '.ttf';
const TTF_CONTENT_TYPE = 'font/ttf';
const TXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
const HARNESS_ASSET_ROUTE = '**/assets/*.svg';
const HARNESS_ASSET_DIRECTORY = 'dist/site/assets';
const ASSET_FILE_NAME_PATTERN = /^[A-Za-z0-9_.-]+\.svg$/;
const ASSET_CONTENT_TYPE = 'image/svg+xml';
const MISSING_FILE_STATUS = 404;
const ACTION_PATH = '/action';
const LAYOUT_PATH = '/layout';
const SETTINGS_BUTTON_NAME = 'Settings';
const BUTTON_TAG = 'button';
const TYPE_ATTRIBUTE = 'type';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_PRESSED_ATTRIBUTE = 'aria-pressed';
const ARIA_LIVE_ATTRIBUTE = 'aria-live';

const HARNESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>StarControl deck view harness</title>
    <link rel="icon" href="data:,">
    <link rel="stylesheet" href="/__harness__/deck.css">
  </head>
  <body>
    <deck-page role="main">
      <deck-grid role="group" aria-label="Deck slots"></deck-grid>
      <deck-settings-button></deck-settings-button>
    </deck-page>
    <output data-probe="creates"></output>
    <output data-probe="updates"></output>
    <output data-probe="destroys"></output>
    <output data-probe="clicks"></output>
    <script type="module" src="/__harness__/deck-view-harness.js"></script>
  </body>
</html>`;

export async function openDeckViewHarness(page: Page): Promise<DeckViewHarnessSession> {
  const connected = Promise.withResolvers<WebSocketRoute>();
  const sentMessages: string[] = [];
  const servedIcons: string[] = [];
  const servedFonts: string[] = [];
  const servedAssets: string[] = [];
  await page.route(HARNESS_PAGE_ROUTE, (route) =>
    route.fulfill({ contentType: 'text/html', body: HARNESS_HTML }),
  );
  await page.route(HARNESS_STYLE_ROUTE, (route) =>
    route.fulfill({ path: HARNESS_STYLE_PATH, contentType: 'text/css' }),
  );
  await page.route(HARNESS_SCRIPT_ROUTE, (route) =>
    route.fulfill({ path: HARNESS_SCRIPT_PATH, contentType: 'text/javascript' }),
  );
  await page.routeWebSocket(STATE_SOCKET_ROUTE, (socket) => {
    socket.onMessage((message) => {
      sentMessages.push(typeof message === 'string' ? message : message.toString('utf8'));
    });
    connected.resolve(socket);
  });
  await page.route(HARNESS_ICON_ROUTE, (route) => fulfilIconRoute(route, servedIcons));
  await page.route(HARNESS_FONT_ROUTE, (route) => fulfilFontRoute(route, servedFonts));
  await page.route(HARNESS_ASSET_ROUTE, (route) => fulfilAssetRoute(route, servedAssets));
  const response = await page.goto(DECK_VIEW_HARNESS_PAGE_URL);
  expect(response?.status()).toBe(200);
  await awaitFontsReady(page);
  return {
    sentMessages,
    servedIcons,
    servedFonts,
    servedAssets,
    async send(state: StateSnapshotMessage): Promise<void> {
      const socket = await connected.promise;
      socket.send(stateMessageText(state));
    },
  };
}

async function fulfilIconRoute(route: Route, servedIcons: string[]): Promise<void> {
  const iconFileName = fileNameOf(route.request().url());
  if (!ICON_FILE_NAME_PATTERN.test(iconFileName)) {
    await route.fulfill({ status: MISSING_FILE_STATUS, body: '' });
    return;
  }
  await route.fulfill({
    path: `${HARNESS_ICON_DIRECTORY}/${iconFileName}`,
    contentType: ICON_CONTENT_TYPE,
  });
  servedIcons.push(iconFileName);
}

async function fulfilFontRoute(route: Route, servedFonts: string[]): Promise<void> {
  const fontFileName = fileNameOf(route.request().url());
  if (!FONT_FILE_NAME_PATTERN.test(fontFileName)) {
    await route.fulfill({ status: MISSING_FILE_STATUS, body: '' });
    return;
  }
  await route.fulfill({
    path: `${HARNESS_FONT_DIRECTORY}/${fontFileName}`,
    contentType: fontFileName.endsWith(TTF_FILE_EXTENSION) ? TTF_CONTENT_TYPE : TXT_CONTENT_TYPE,
  });
  servedFonts.push(fontFileName);
}

async function fulfilAssetRoute(route: Route, servedAssets: string[]): Promise<void> {
  const assetFileName = fileNameOf(route.request().url());
  if (!ASSET_FILE_NAME_PATTERN.test(assetFileName)) {
    await route.fulfill({ status: MISSING_FILE_STATUS, body: '' });
    return;
  }
  await route.fulfill({
    path: `${HARNESS_ASSET_DIRECTORY}/${assetFileName}`,
    contentType: ASSET_CONTENT_TYPE,
  });
  servedAssets.push(assetFileName);
}

function fileNameOf(requestUrl: string): string {
  const pathname = new URL(requestUrl).pathname;
  return pathname.slice(pathname.lastIndexOf('/') + 1);
}

export async function mockActionEndpoint(
  page: Page,
  answer: ActionResponder,
): Promise<ActionEndpointMock> {
  return mockEndpoint(page, ACTION_ROUTE, answer);
}

export async function mockLayoutEndpoint(
  page: Page,
  answer: ActionResponder,
): Promise<LayoutEndpointMock> {
  return mockEndpoint(page, LAYOUT_ROUTE, answer);
}

async function mockEndpoint(
  page: Page,
  routePattern: string,
  answer: ActionResponder,
): Promise<LayoutEndpointMock> {
  const requests: ActionRequestRecord[] = [];
  await page.route(routePattern, async (route) => {
    const request = route.request();
    const record: ActionRequestRecord = {
      method: request.method(),
      contentType: request.headers()['content-type'] ?? '',
      body: request.postData() ?? '',
    };
    requests.push(record);
    const response = await answer(record);
    await route.fulfill({
      status: response.status ?? 200,
      contentType: 'application/json',
      body: response.body,
    });
  });
  return {
    requests,
    count(): number {
      return requests.length;
    },
  };
}

export function recordActionRequests(page: Page): { readonly requests: string[] } {
  const requests: string[] = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname === ACTION_PATH) {
      requests.push(`${request.method()} ${pathname}`);
    }
  });
  return { requests };
}

export async function expectTabNeverFocusesSlots(page: Page, presses: number): Promise<void> {
  const settingsButton = page.getByRole('button', { name: SETTINGS_BUTTON_NAME });
  await settingsButton.focus();
  await expect(settingsButton).toBeFocused();
  const slotFocusHits: boolean[] = [];
  for (let press = 0; press < presses; press += 1) {
    await page.keyboard.press('Tab');
    slotFocusHits.push(await anyActiveElementInSlot(page));
  }
  expect(slotFocusHits).toEqual(Array.from({ length: presses }, () => false));
}

export async function enterEditMode(page: Page): Promise<void> {
  await page.getByRole('button', { name: SETTINGS_BUTTON_NAME }).click();
  await expect(page.locator(DECK_PAGE_TAG)).toHaveAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
}

export async function leaveEditMode(page: Page): Promise<void> {
  await page.getByRole('button', { name: SETTINGS_BUTTON_NAME }).click();
  await expect(page.locator(DECK_PAGE_TAG)).not.toHaveAttribute(EDIT_MODE_ATTRIBUTE);
}

export function slotEditButton(slot: Locator): Locator {
  return slot.locator(`button[${SLOT_EDIT_BUTTON_ATTRIBUTE}]`);
}

export async function openPickerForSlot(page: Page, slotIndex: number): Promise<void> {
  await slotEditButton(slotAt(page, slotIndex)).click();
  await expect(page.getByRole('dialog', { name: `Assign slot ${slotIndex + 1}` })).toBeVisible();
}

export function slotAt(page: Page, slotIndex: number): Locator {
  return page.locator(DECK_SLOT_TAG).nth(slotIndex);
}

export function slotsWith(slotIndex: number, assignment: string | null): (string | null)[] {
  const slots = emptySlots();
  slots[slotIndex] = assignment;
  return slots;
}

export function operatorModeTypeOf(mode: OperatorMode): string {
  return `${OPERATOR_MODE_TYPE_PREFIX}${mode}`;
}

export function onlineSnapshotFor(
  slotIndex: number,
  assignment: string,
  hydrogenFuel?: number,
): OnlineStateSnapshot {
  return onlineStateSnapshot({
    revision: 1,
    slots: slotsWith(slotIndex, assignment),
    hydrogenFuel,
  });
}

export function activeElementInSlot(page: Page, slotIndex: number): Promise<boolean> {
  return page.evaluate(
    ({ slotTag, index }) => {
      const slot = document.querySelectorAll(slotTag)[index];
      return slot !== undefined && slot.contains(document.activeElement);
    },
    { slotTag: DECK_SLOT_TAG, index: slotIndex },
  );
}

export function anyActiveElementInSlot(page: Page): Promise<boolean> {
  return page.evaluate(
    (slotTag) =>
      Array.from(document.querySelectorAll(slotTag)).some((slot) =>
        slot.contains(document.activeElement),
      ),
    DECK_SLOT_TAG,
  );
}

export function readProbeCounts(page: Page): Promise<DeckViewProbeCounts> {
  return page.evaluate(() => {
    const probeText = (name: string): string => {
      const probe = document.querySelector(`output[data-probe="${name}"]`);
      const text = probe?.textContent?.trim() ?? '';
      if (text === '') {
        throw new Error(`The deck view harness probe "${name}" is missing or empty.`);
      }
      return text;
    };
    const readProbe = (name: string): number => {
      const text = probeText(name);
      const count = Number(text);
      if (!Number.isInteger(count) || count < 0) {
        throw new Error(`The deck view harness probe "${name}" is not a counter: "${text}".`);
      }
      return count;
    };
    return {
      creates: readProbe('creates'),
      updates: readProbe('updates'),
      destroys: readProbe('destroys'),
      clicks: readProbe('clicks'),
    };
  });
}

export function recordLayoutRequests(page: Page): { readonly requests: string[] } {
  const requests: string[] = [];
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname === LAYOUT_PATH) {
      requests.push(`${request.method()} ${pathname}`);
    }
  });
  return { requests };
}

export function maskImagePath(maskImage: string): string {
  const match = /^url\("?([^")]+)"?\)$/.exec(maskImage);
  const source = match?.[1];
  if (source === undefined) {
    throw new Error(`Unexpected computed mask image: "${maskImage}".`);
  }
  return new URL(source).pathname;
}

export function sitsOutsideTheButton(warning: Locator): Promise<boolean> {
  return warning.evaluate(
    (element, slotTag) =>
      element.closest('button') === null && element.parentElement?.localName === slotTag,
    DECK_SLOT_TAG,
  );
}

export function isDirectChildOfSlot(warning: Locator): Promise<boolean> {
  return warning.evaluate(
    (element, slotTag) => element.parentElement?.localName === slotTag,
    DECK_SLOT_TAG,
  );
}

export function sameFrame(first: Box, second: Box, tolerance: number): boolean {
  return (
    Math.abs(first.x - second.x) <= tolerance &&
    Math.abs(first.y - second.y) <= tolerance &&
    Math.abs(first.width - second.width) <= tolerance &&
    Math.abs(first.height - second.height) <= tolerance
  );
}

export function scaledArtBox(content: Box, scale: number): Box {
  return {
    x: content.x + ((1 - scale) * content.width) / 2,
    y: content.y + ((1 - scale) * content.height) / 2,
    width: content.width * scale,
    height: content.height * scale,
  };
}

export function expectArtRootBox(
  art: Box,
  artTag: string | null,
  content: Box,
  label: string,
): void {
  if (artTag === FUEL_ART_TAG) {
    expect(
      sameFrame(art, content, BOX_TOLERANCE_PX),
      `${label}: the fuel-art art box fills the content box`,
    ).toBe(true);
    return;
  }
  if (artTag === OPERATOR_ART_TAG || artTag === GEAR_ART_TAG) {
    expect(
      sameFrame(art, scaledArtBox(content, TILE_ART_SCALE), BOX_TOLERANCE_PX),
      `${label}: the ${artTag} art box is the scaled stack box (${TILE_ART_SCALE} x content, centred)`,
    ).toBe(true);
    return;
  }
  throw new Error(`${label}: unexpected art root <${artTag ?? 'none'}>.`);
}

export function isFocusedAndConnected(element: ElementHandle): Promise<boolean> {
  return element.evaluate((node) => node.isConnected && node === document.activeElement);
}

export interface OutlineReport {
  readonly style: string;
  readonly width: string;
  readonly colour: string;
  readonly offset: string;
}

export function readOutline(root: Locator): Promise<OutlineReport> {
  return root.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      style: style.outlineStyle,
      width: style.outlineWidth,
      colour: style.outlineColor,
      offset: style.outlineOffset,
    };
  });
}

export interface TypographyReport {
  readonly fontFamily: string;
  readonly fontWeight: string;
  readonly fontSizePx: number;
  readonly lineHeightPx: number;
  readonly letterSpacingPx: number;
  readonly color: string;
  readonly backgroundColor: string;
  readonly boxShadow: string;
  readonly scrollHeight: number;
  readonly clientHeight: number;
}

export function readTypography(locator: Locator): Promise<TypographyReport> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      fontFamily: style.fontFamily,
      fontWeight: style.fontWeight,
      fontSizePx: Number.parseFloat(style.fontSize),
      lineHeightPx: Number.parseFloat(style.lineHeight),
      letterSpacingPx: Number.parseFloat(style.letterSpacing),
      color: style.color,
      backgroundColor: style.backgroundColor,
      boxShadow: style.boxShadow,
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
    };
  });
}

export interface WordTextReport {
  readonly text: string;
  readonly whiteSpace: string;
  readonly lineCount: number;
}

export function readWordText(slot: Locator): Promise<WordTextReport> {
  return slot.evaluate(
    (slotElement, tagNames) => {
      const word = slotElement.querySelector(tagNames.banner)?.querySelector(tagNames.value);
      if (!(word instanceof HTMLElement)) {
        throw new Error(`The offline banner has no ${tagNames.value} element.`);
      }
      const range = document.createRange();
      range.selectNodeContents(word);
      return {
        text: word.textContent ?? '',
        whiteSpace: getComputedStyle(word).whiteSpace,
        lineCount: range.getClientRects().length,
      };
    },
    { banner: OFFLINE_BANNER_TAG, value: BUTTON_FACE_VALUE_TAG },
  );
}

export interface ValueFit {
  readonly text: string;
  readonly box: Box;
  readonly lineCount: number;
}

export interface TileFitReport {
  readonly face: Box;
  readonly content: Box;
  readonly caption: Box;
  readonly captionLineCount: number;
  readonly captionTextWidth: number;
  readonly values: readonly ValueFit[];
  readonly art: Box | null;
  readonly artTag: string | null;
  readonly dial: Box | null;
  readonly glyph: Box | null;
  readonly fuelValue: Box | null;
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
  readonly faceState: string | null;
}

export function readTileFit(slot: Locator, rootSelector: string): Promise<TileFitReport> {
  return slot.evaluate(
    (slotElement, selectors) => {
      function toBox(element: Element): Box {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }
      function boxOf(element: Element | null): Box | null {
        return element === null ? null : toBox(element);
      }
      const root = slotElement.querySelector(selectors.rootSelector);
      const content = root?.querySelector(selectors.contentTag) ?? null;
      const caption = root?.querySelector(selectors.captionTag) ?? null;
      if (
        !(root instanceof HTMLElement) ||
        !(content instanceof HTMLElement) ||
        !(caption instanceof HTMLElement)
      ) {
        throw new Error('The tile is missing its face root, content or caption.');
      }
      const captionRange = document.createRange();
      captionRange.selectNodeContents(caption);
      const captionRects = Array.from(captionRange.getClientRects());
      const art = root.querySelector(selectors.artSelector);
      return {
        face: toBox(root),
        content: toBox(content),
        caption: toBox(caption),
        captionLineCount: captionRects.length,
        captionTextWidth: captionRects.reduce((widest, rect) => Math.max(widest, rect.width), 0),
        values: Array.from(content.querySelectorAll(selectors.valueTag)).map((element) => {
          const valueRange = document.createRange();
          valueRange.selectNodeContents(element);
          return {
            text: element.textContent ?? '',
            box: toBox(element),
            lineCount: valueRange.getClientRects().length,
          };
        }),
        art: boxOf(art),
        artTag: art?.localName ?? null,
        dial: boxOf(root.querySelector(selectors.dialTag)),
        glyph: boxOf(root.querySelector(selectors.glyphSelector)),
        fuelValue: boxOf(root.querySelector(selectors.fuelValueTag)),
        contentScrollWidth: content.scrollWidth,
        contentClientWidth: content.clientWidth,
        contentScrollHeight: content.scrollHeight,
        contentClientHeight: content.clientHeight,
        faceState: root.getAttribute(selectors.stateAttribute),
      };
    },
    {
      rootSelector,
      contentTag: BUTTON_FACE_CONTENT_TAG,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      valueTag: BUTTON_FACE_VALUE_TAG,
      artSelector: `${GEAR_ART_TAG}, ${OPERATOR_ART_TAG}, ${FUEL_ART_TAG}, ${REQUEST_ART_TAG}`,
      dialTag: FUEL_DIAL_TAG,
      glyphSelector: `${OPERATOR_ART_GLYPH_TAG}, ${GEAR_ART_GLYPH_TAG}, ${REQUEST_ART_GLYPH_TAG}`,
      fuelValueTag: FUEL_VALUE_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
    },
  );
}

export interface PartStyleReport {
  readonly backgroundColor: string;
  readonly visibility: string;
}

export function readPartStyle(locator: Locator): Promise<PartStyleReport> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return { backgroundColor: style.backgroundColor, visibility: style.visibility };
  });
}

export interface RingReport {
  readonly colour: string;
  readonly spreadPx: number;
  readonly inset: boolean;
}

export function parseRing(boxShadow: string): RingReport {
  const colour = /rgba?\([^)]*\)/.exec(boxShadow)?.[0];
  const spread = boxShadow.match(/-?\d+(?:\.\d+)?px/g)?.[3];
  if (colour === undefined || spread === undefined) {
    throw new Error(`Unexpected computed box-shadow: "${boxShadow}".`);
  }
  return {
    colour,
    spreadPx: Number.parseFloat(spread),
    inset: boxShadow.includes('inset'),
  };
}

export function ringColourOf(boxShadow: string, label: string): string {
  const colour = /rgba?\([^)]*\)/.exec(boxShadow)?.[0];
  if (colour === undefined) {
    throw new Error(`${label}: unexpected computed box-shadow "${boxShadow}".`);
  }
  return colour;
}

export interface PickerSurfaceReport {
  readonly dialogBackground: string;
  readonly dialogRadiusPx: number;
  readonly optionBackground: string;
}

export function readPickerSurfaces(page: Page): Promise<PickerSurfaceReport> {
  return page.evaluate(
    (selectors) => {
      const dialog = document.querySelector(selectors.dialogSelector);
      const option = document.querySelector(selectors.optionSelector);
      if (dialog === null || option === null) {
        throw new Error('The picker dialog or its first option is missing.');
      }
      const dialogStyle = getComputedStyle(dialog);
      return {
        dialogBackground: dialogStyle.backgroundColor,
        dialogRadiusPx: Number.parseFloat(dialogStyle.borderTopLeftRadius),
        optionBackground: getComputedStyle(option).backgroundColor,
      };
    },
    {
      dialogSelector: `${DECK_PICKER_TAG} dialog`,
      optionSelector: `${PICKER_OPTIONS_TAG} button`,
    },
  );
}

export interface SlotAfterReport {
  readonly content: string;
  readonly borderStyle: string;
  readonly borderColour: string;
  readonly radiusPx: number;
}

export function readSlotAfter(slot: Locator): Promise<SlotAfterReport> {
  return slot.evaluate((element) => {
    const after = getComputedStyle(element, '::after');
    return {
      content: after.content,
      borderStyle: after.borderTopStyle,
      borderColour: after.borderTopColor,
      radiusPx: Number.parseFloat(after.borderTopLeftRadius),
    };
  });
}

export interface BannerRingReport {
  readonly content: string;
  readonly boxShadow: string;
  readonly pointerEvents: string;
  readonly zIndex: string;
  readonly bandZIndex: string;
}

export function readBannerRing(slot: Locator): Promise<BannerRingReport> {
  return slot.evaluate(
    (slotElement, tagNames) => {
      const banner = slotElement.querySelector(tagNames.banner);
      if (banner === null) {
        throw new Error('The slot has no offline banner.');
      }
      const after = getComputedStyle(banner, '::after');
      const band = banner.querySelector(tagNames.value);
      return {
        content: after.content,
        boxShadow: after.boxShadow,
        pointerEvents: after.pointerEvents,
        zIndex: after.zIndex,
        bandZIndex: band === null ? '' : getComputedStyle(band).zIndex,
      };
    },
    { banner: OFFLINE_BANNER_TAG, value: BUTTON_FACE_VALUE_TAG },
  );
}

export interface TileLookReport {
  readonly slotState: string | null;
  readonly slotBackground: string;
  readonly slotOpacity: number;
  readonly slotRingColour: string | null;
  readonly pageBackground: string;
  readonly faceState: string | null;
  readonly faceBackground: string | null;
  readonly ringColour: string | null;
  readonly face: Box | null;
  readonly caption: Box | null;
  readonly captionText: string | null;
  readonly content: Box | null;
  readonly group: Box | null;
  readonly valueCount: number;
  readonly hasArt: boolean;
}

export function readTileLook(slot: Locator): Promise<TileLookReport> {
  return slot.evaluate(
    (slotElement, selectors) => {
      function toBox(element: Element): Box {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }
      function boxOf(element: Element | null): Box | null {
        return element === null ? null : toBox(element);
      }
      function ringColourOfShadow(boxShadow: string): string | null {
        return /rgba?\([^)]*\)/.exec(boxShadow)?.[0] ?? null;
      }
      const slotStyle = getComputedStyle(slotElement);
      const root = slotElement.querySelector(selectors.rootSelector);
      const face = root === null ? null : getComputedStyle(root);
      const caption = root?.querySelector(selectors.captionTag) ?? null;
      const content = root?.querySelector(selectors.contentTag) ?? null;
      const art = content?.querySelector(selectors.artSelector) ?? null;
      const values = root === null ? [] : Array.from(root.querySelectorAll(selectors.valueTag));
      const groupElements: Element[] = art !== null ? [art] : values;
      const groupBoxes = groupElements.map(toBox);
      const groupLeft = Math.min(...groupBoxes.map((box) => box.x));
      const groupTop = Math.min(...groupBoxes.map((box) => box.y));
      const groupRight = Math.max(...groupBoxes.map((box) => box.x + box.width));
      const groupBottom = Math.max(...groupBoxes.map((box) => box.y + box.height));
      return {
        slotState: slotElement.getAttribute(selectors.stateAttribute),
        slotBackground: slotStyle.backgroundColor,
        slotOpacity: Number(slotStyle.opacity),
        slotRingColour: ringColourOfShadow(slotStyle.boxShadow),
        pageBackground: getComputedStyle(document.body).backgroundColor,
        faceState: root?.getAttribute(selectors.stateAttribute) ?? null,
        faceBackground: face?.backgroundColor ?? null,
        ringColour: face === null ? null : ringColourOfShadow(face.boxShadow),
        face: boxOf(root),
        caption: boxOf(caption),
        captionText: caption?.textContent ?? null,
        content: boxOf(content),
        group:
          groupBoxes.length === 0
            ? null
            : { x: groupLeft, y: groupTop, width: groupRight - groupLeft, height: groupBottom - groupTop },
        valueCount: values.length,
        hasArt: art !== null,
      };
    },
    {
      rootSelector: `${DECK_BUTTON_TAG} > button, ${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`,
      captionTag: BUTTON_FACE_CAPTION_TAG,
      contentTag: BUTTON_FACE_CONTENT_TAG,
      artSelector: `${GEAR_ART_TAG}, ${OPERATOR_ART_TAG}, ${FUEL_ART_TAG}`,
      valueTag: BUTTON_FACE_VALUE_TAG,
      stateAttribute: DATA_STATE_ATTRIBUTE,
    },
  );
}

export function readStyleTokens(
  page: Page,
  names: readonly string[],
): Promise<Record<string, string>> {
  return page.evaluate((propertyNames) => {
    const style = getComputedStyle(document.documentElement);
    const values: Record<string, string> = {};
    for (const name of propertyNames) {
      values[name] = style.getPropertyValue(name).trim();
    }
    return values;
  }, [...names]);
}

export interface FontFaceReport {
  readonly family: string;
  readonly weight: string;
  readonly status: string;
}

export interface FontFamilyProbeReport {
  readonly faces: readonly FontFaceReport[];
  readonly lightWidth: number;
  readonly lightFallbackWidth: number;
  readonly boldWidth: number;
  readonly boldFallbackWidth: number;
}

const FONT_FAMILY = 'Saira Condensed';
const FALLBACK_FONT_FAMILY = 'sans-serif';
const FONT_PROBE_TEXT = 'QUANTUM NAVIGATION 0123456789';
const FONT_PROBE_SIZE_PX = 64;
const FONT_LIGHT_WEIGHT = '300';
const FONT_BOLD_WEIGHT = '700';

export function readFontFamilyProbe(page: Page): Promise<FontFamilyProbeReport> {
  return page.evaluate(
    ({ family, fallbackFamily, text, probeSizePx, lightWeight, boldWeight }) => {
      const measure = (font: string): number => {
        const context = document.createElement('canvas').getContext('2d');
        if (context === null) {
          throw new Error('The canvas probe has no 2d context.');
        }
        context.font = font;
        return context.measureText(text).width;
      };
      return {
        faces: Array.from(document.fonts).map((face) => ({
          family: face.family,
          weight: face.weight,
          status: face.status,
        })),
        lightWidth: measure(`${lightWeight} ${probeSizePx}px "${family}"`),
        lightFallbackWidth: measure(`${lightWeight} ${probeSizePx}px ${fallbackFamily}`),
        boldWidth: measure(`${boldWeight} ${probeSizePx}px "${family}"`),
        boldFallbackWidth: measure(`${boldWeight} ${probeSizePx}px ${fallbackFamily}`),
      };
    },
    {
      family: FONT_FAMILY,
      fallbackFamily: FALLBACK_FONT_FAMILY,
      text: FONT_PROBE_TEXT,
      probeSizePx: FONT_PROBE_SIZE_PX,
      lightWeight: FONT_LIGHT_WEIGHT,
      boldWeight: FONT_BOLD_WEIGHT,
    },
  );
}

export function pickerDialog(page: Page): Locator {
  return page.locator(`${DECK_PICKER_TAG} dialog`);
}

export function pickerOption(page: Page, buttonType: string): Locator {
  return page.locator(`${PICKER_OPTIONS_TAG} button[${BUTTON_TYPE_ATTRIBUTE}="${buttonType}"]`);
}

export function layoutBody(slots: readonly (string | null)[]): string {
  return JSON.stringify({ slots });
}

export interface PickerOptionReport {
  readonly tag: string;
  readonly optionType: string | null;
  readonly htmlType: string | null;
  readonly text: string;
  readonly iconCount: number;
  readonly iconMaskPath: string | null;
  readonly iconAriaHidden: string | null;
}

export function readPickerOptions(page: Page): Promise<PickerOptionReport[]> {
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

export interface PickerOptionLayout {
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

export interface PickerLayoutReport {
  readonly viewport: Box;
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

export function readPickerLayout(page: Page): Promise<PickerLayoutReport> {
  return page.evaluate(
    (selectors) => {
      function toBox(rect: DOMRect): Box {
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }
      const dialog = document.querySelector(selectors.dialogSelector);
      const surface = document.querySelector(selectors.surfaceTag);
      if (dialog === null || surface === null) {
        throw new Error('The picker dialog or the picker surface is missing.');
      }
      const pageBackground = getComputedStyle(document.body).backgroundColor;
      return {
        viewport: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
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

export interface SlotChildReport {
  readonly tag: string;
  readonly editButton: boolean;
  readonly inert: boolean;
}

export function readSlotChildren(slot: Locator): Promise<SlotChildReport[]> {
  return slot.evaluate(
    (slotElement, slots) =>
      Array.from(slotElement.children).map((child) => ({
        tag: child.localName,
        editButton: child.localName === slots.buttonTag && child.hasAttribute(slots.editAttribute),
        inert: child instanceof HTMLElement && child.inert,
      })),
    { buttonTag: BUTTON_TAG, editAttribute: SLOT_EDIT_BUTTON_ATTRIBUTE },
  );
}

export interface SlotEditReport {
  readonly editButtonCount: number;
  readonly lastChildIsEditButton: boolean;
  readonly label: string | null;
  readonly buttonType: string | null;
  readonly contentCount: number;
  readonly nonInertContentCount: number;
}

export function readSlotEditReports(page: Page): Promise<SlotEditReport[]> {
  return page.locator(DECK_SLOT_TAG).evaluateAll(
    (slotElements, selectors) =>
      slotElements.map((slotElement) => {
        const children = Array.from(slotElement.children);
        const lastChild = children.at(-1) ?? null;
        const isEditButton = (child: Element): boolean =>
          child.localName === selectors.buttonTag && child.hasAttribute(selectors.editAttribute);
        const contentChildren = children.slice(0, -1);
        return {
          editButtonCount: children.filter(isEditButton).length,
          lastChildIsEditButton: lastChild !== null && isEditButton(lastChild),
          label: lastChild?.getAttribute(selectors.labelAttribute) ?? null,
          buttonType: lastChild?.getAttribute(selectors.typeAttribute) ?? null,
          contentCount: contentChildren.length,
          nonInertContentCount: contentChildren.filter(
            (child) => !(child instanceof HTMLElement) || !child.inert,
          ).length,
        };
      }),
    {
      buttonTag: BUTTON_TAG,
      editAttribute: SLOT_EDIT_BUTTON_ATTRIBUTE,
      labelAttribute: ARIA_LABEL_ATTRIBUTE,
      typeAttribute: TYPE_ATTRIBUTE,
    },
  );
}

export function editButtonIsHitTarget(page: Page, slotIndex: number): Promise<boolean> {
  return page.evaluate(
    (selectors) => {
      const slot = document.querySelectorAll(selectors.slotTag)[selectors.slotIndex];
      if (slot === undefined) {
        throw new Error(`The deck has no slot at index ${selectors.slotIndex}.`);
      }
      const editButton = slot.querySelector(
        `:scope > ${selectors.buttonTag}[${selectors.editAttribute}]`,
      );
      const rect = slot.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit !== null && hit === editButton;
    },
    {
      slotTag: DECK_SLOT_TAG,
      buttonTag: BUTTON_TAG,
      editAttribute: SLOT_EDIT_BUTTON_ATTRIBUTE,
      slotIndex,
    },
  );
}

export interface OperatorTileSelectors {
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

export interface OperatorTileReport {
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

export function readOperatorTile(
  slot: Locator,
  selectors: OperatorTileSelectors,
): Promise<OperatorTileReport> {
  return slot.evaluate((slotElement, tileSelectors) => {
    function toBox(element: Element): Box {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    const root = slotElement.querySelector(tileSelectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The operator slot has no native button root.');
    }
    const content = root.querySelector(tileSelectors.contentTag);
    const caption = root.querySelector(tileSelectors.captionTag);
    const art = root.querySelector(tileSelectors.artTag);
    const glyph = root.querySelector(tileSelectors.glyphTag);
    const marker = root.querySelector(tileSelectors.markerTag);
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
      const live = current.getAttribute(tileSelectors.liveAttribute);
      if (live !== null) {
        liveRegions.push(`${current.localName}=${live}`);
      }
      current = current.parentElement;
    }
    return {
      rootTag: root.localName,
      rootType: root.getAttribute(tileSelectors.typeAttribute),
      state: root.getAttribute(tileSelectors.stateAttribute),
      accessibleName: root.getAttribute(tileSelectors.accessibleNameAttribute),
      buttonType: root.getAttribute(tileSelectors.buttonTypeAttribute),
      ariaPressed: root.getAttribute(tileSelectors.pressedAttribute),
      liveRegions,
      disabled: root.hasAttribute(tileSelectors.disabledAttribute),
      inert: root.hasAttribute(tileSelectors.inertAttribute),
      accent: getComputedStyle(root).getPropertyValue(tileSelectors.accentProperty).trim(),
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
  }, selectors);
}

export interface FuelTileReport {
  readonly rootTag: string;
  readonly state: string | null;
  readonly caption: string;
  readonly valueText: string | null;
  readonly fill: number | null;
  readonly sweepDegrees: number | null;
  readonly arcColor: string;
  readonly accent: string;
  readonly valueColor: string | null;
  readonly hasArt: boolean;
  readonly endCount: number;
  readonly ends: readonly { end: string | null; text: string | null; ariaHidden: string | null }[];
  readonly arcAriaHidden: string | null;
  readonly accessibleText: string;
  readonly faceText: string;
  readonly ariaPressed: string | null;
  readonly ariaLabel: string | null;
  readonly liveRegions: readonly string[];
}

interface FuelTileSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly artTag: string;
  readonly arcTag: string;
  readonly valueTag: string;
  readonly faceValueTag: string;
  readonly endTag: string;
  readonly stateAttribute: string;
  readonly fillProperty: string;
  readonly arcColorProperty: string;
  readonly accentProperty: string;
  readonly endAttribute: string;
  readonly hiddenAttribute: string;
  readonly pressedAttribute: string;
  readonly accessibleNameAttribute: string;
  readonly liveAttribute: string;
}

const FUEL_TILE_SELECTORS: FuelTileSelectors = {
  rootSelector: `${DECK_BUTTON_TAG} > ${BUTTON_FACE_TAG}`,
  contentTag: BUTTON_FACE_CONTENT_TAG,
  captionTag: BUTTON_FACE_CAPTION_TAG,
  artTag: FUEL_ART_TAG,
  arcTag: FUEL_ARC_TAG,
  valueTag: FUEL_VALUE_TAG,
  faceValueTag: BUTTON_FACE_VALUE_TAG,
  endTag: FUEL_END_TAG,
  stateAttribute: DATA_STATE_ATTRIBUTE,
  fillProperty: '--fuel-fill',
  arcColorProperty: '--fuel-color',
  accentProperty: '--button-accent',
  endAttribute: 'data-end',
  hiddenAttribute: ARIA_HIDDEN_ATTRIBUTE,
  pressedAttribute: ARIA_PRESSED_ATTRIBUTE,
  accessibleNameAttribute: ARIA_LABEL_ATTRIBUTE,
  liveAttribute: ARIA_LIVE_ATTRIBUTE,
};

export function readFuelTile(slot: Locator): Promise<FuelTileReport> {
  return slot.evaluate((slotElement, selectors) => {
    const GRADIENT_PREFIX = 'conic-gradient(';
    const LAYER_SEPARATOR = '), ';
    const ANGLE_PATTERN = /-?\d+(?:\.\d+)?deg/g;
    const splitTopLevel = (text: string): string[] => {
      const parts: string[] = [];
      let depth = 0;
      let start = 0;
      for (let index = 0; index < text.length; index += 1) {
        const character = text.charAt(index);
        if (character === '(') {
          depth += 1;
        } else if (character === ')') {
          depth -= 1;
        } else if (character === ',' && depth === 0) {
          parts.push(text.slice(start, index).trim());
          start = index + 1;
        }
      }
      parts.push(text.slice(start).trim());
      return parts;
    };
    const sweepDegreesOf = (backgroundImage: string): number | null => {
      const firstLayer = backgroundImage.split(LAYER_SEPARATOR)[0];
      if (firstLayer === undefined || !firstLayer.startsWith(GRADIENT_PREFIX)) {
        return null;
      }
      const stops = splitTopLevel(firstLayer.slice(GRADIENT_PREFIX.length)).slice(1);
      const secondStop = stops[1];
      if (secondStop === undefined) {
        return null;
      }
      const angles = secondStop.match(ANGLE_PATTERN);
      const sweep = angles?.at(-1);
      return sweep === undefined ? null : Number.parseFloat(sweep);
    };
    const root = slotElement.querySelector(selectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The fuel slot has no button-face root.');
    }
    const content = root.querySelector(selectors.contentTag);
    const caption = root.querySelector(selectors.captionTag);
    const art = root.querySelector(selectors.artTag);
    const arc = root.querySelector(selectors.arcTag);
    const value =
      root.querySelector(selectors.valueTag) ??
      content?.querySelector(selectors.faceValueTag) ??
      null;
    const rootStyle = getComputedStyle(root);
    const fillText = rootStyle.getPropertyValue(selectors.fillProperty).trim();
    const ends = Array.from(root.querySelectorAll(selectors.endTag)).map((end) => ({
      end: end.getAttribute(selectors.endAttribute),
      text: end.textContent,
      ariaHidden: end.getAttribute(selectors.hiddenAttribute),
    }));
    const accessibleTextOf = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent ?? '';
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
      }
      const element = node as Element;
      if (element.getAttribute(selectors.hiddenAttribute) === 'true') {
        return '';
      }
      return Array.from(element.childNodes).map(accessibleTextOf).join('');
    };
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
      state: root.getAttribute(selectors.stateAttribute),
      caption: caption?.textContent ?? '',
      valueText: value?.textContent ?? null,
      fill: fillText === '' ? null : Number(fillText),
      sweepDegrees:
        arc instanceof HTMLElement
          ? sweepDegreesOf(getComputedStyle(arc).backgroundImage)
          : null,
      arcColor: rootStyle.getPropertyValue(selectors.arcColorProperty).trim(),
      accent: rootStyle.getPropertyValue(selectors.accentProperty).trim(),
      valueColor: value instanceof HTMLElement ? getComputedStyle(value).color : null,
      hasArt: art !== null,
      endCount: ends.length,
      ends,
      arcAriaHidden: arc === null ? null : arc.getAttribute(selectors.hiddenAttribute),
      accessibleText: accessibleTextOf(root),
      faceText: root.textContent ?? '',
      ariaPressed: root.getAttribute(selectors.pressedAttribute),
      ariaLabel: root.getAttribute(selectors.accessibleNameAttribute),
      liveRegions,
    };
  }, FUEL_TILE_SELECTORS);
}

export interface FuelFitReport {
  readonly face: Box;
  readonly caption: Box;
  readonly captionLineCount: number;
  readonly captionColor: string;
  readonly content: Box;
  readonly dial: Box | null;
  readonly arc: Box | null;
  readonly arcThickness: number | null;
  readonly value: Box | null;
  readonly ends: readonly Box[];
  readonly contentScrollWidth: number;
  readonly contentClientWidth: number;
  readonly contentScrollHeight: number;
  readonly contentClientHeight: number;
  readonly surface: Surface;
}

export interface FuelFitSelectors {
  readonly rootSelector: string;
  readonly contentTag: string;
  readonly captionTag: string;
  readonly dialTag: string;
  readonly arcTag: string;
  readonly valueTag: string;
  readonly faceValueTag: string;
  readonly endTag: string;
}

export function readFuelFit(
  slot: Locator,
  selectors: FuelFitSelectors,
): Promise<FuelFitReport> {
  return slot.evaluate((slotElement, fitSelectors) => {
    function toBox(element: Element): Box {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    function boxOfQuery(scope: Element, tag: string): Box | null {
      const element = scope.querySelector(tag);
      return element === null ? null : toBox(element);
    }
    const root = slotElement.querySelector(fitSelectors.rootSelector);
    if (!(root instanceof HTMLElement)) {
      throw new Error('The fuel slot has no button-face root.');
    }
    const content = root.querySelector(fitSelectors.contentTag);
    const caption = root.querySelector(fitSelectors.captionTag);
    if (!(content instanceof HTMLElement) || !(caption instanceof HTMLElement)) {
      throw new Error('The fuel tile is missing its content or caption.');
    }
    const range = document.createRange();
    range.selectNodeContents(caption);
    const arc = root.querySelector(fitSelectors.arcTag);
    const maskImage = arc instanceof HTMLElement ? getComputedStyle(arc).maskImage : '';
    const thicknessMatch = /calc\(100% - (\d+(?:\.\d+)?)px\)/.exec(maskImage);
    const slotStyle = getComputedStyle(slotElement);
    return {
      face: toBox(root),
      caption: toBox(caption),
      captionLineCount: range.getClientRects().length,
      captionColor: getComputedStyle(caption).color,
      content: toBox(content),
      dial: boxOfQuery(root, fitSelectors.dialTag),
      arc: arc === null ? null : toBox(arc),
      arcThickness: thicknessMatch === null ? null : Number(thicknessMatch[1]),
      value:
        boxOfQuery(root, fitSelectors.valueTag) ?? boxOfQuery(content, fitSelectors.faceValueTag),
      ends: Array.from(root.querySelectorAll(fitSelectors.endTag)).map(toBox),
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
  }, selectors);
}

export function expectContentFits(fit: TileFitReport, label: string): void {
  expect(fit.captionLineCount, `${label}: the caption renders on one line`).toBe(1);
  expect(
    fit.captionTextWidth,
    `${label}: caption text ${fit.captionTextWidth}px fits the ${fit.content.width}px content box`,
  ).toBeLessThanOrEqual(fit.content.width + BOX_TOLERANCE_PX);
  expect(
    isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
    `${label}: the caption box lies inside the face`,
  ).toBe(true);
  expect(
    fit.contentScrollWidth,
    `${label}: the content has no horizontal scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientWidth);
  expect(
    fit.contentScrollHeight,
    `${label}: the content has no vertical scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientHeight);
}

export function expectValuesInsideContent(fit: TileFitReport, label: string): void {
  for (const [index, value] of fit.values.entries()) {
    expect(value.lineCount, `${label}: value ${index} "${value.text}" renders on one line`).toBe(1);
    expect(
      isInside(value.box, fit.content, BOX_TOLERANCE_PX),
      `${label}: value ${index} "${value.text}" lies inside the content box`,
    ).toBe(true);
  }
}

export function expectDialFitsContent(dial: Box, content: Box, label: string): void {
  expect(dial.width, `${label}: the dial has a positive width`).toBeGreaterThan(0);
  expect(dial.height, `${label}: the dial has a positive height`).toBeGreaterThan(0);
  const smallerContentSide = Math.min(content.width, content.height);
  const expectedSide = TILE_ART_SCALE * smallerContentSide;
  expect(
    Math.abs(dial.width - expectedSide),
    `${label}: dial side ${dial.width}px equals ${TILE_ART_SCALE} x the smaller content side ${smallerContentSide}px`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(dial.width - dial.height),
    `${label}: the dial is a square`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    isInside(dial, content, BOX_TOLERANCE_PX),
    `${label}: the dial lies inside the content box`,
  ).toBe(true);
  const dialCentreX = dial.x + dial.width / 2;
  const dialCentreY = dial.y + dial.height / 2;
  const contentCentreX = content.x + content.width / 2;
  const contentCentreY = content.y + content.height / 2;
  expect(
    Math.abs(dialCentreX - contentCentreX),
    `${label}: dial centre x ${dialCentreX}px equals the content centre x ${contentCentreX}px`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(dialCentreY - contentCentreY),
    `${label}: dial centre y ${dialCentreY}px equals the content centre y ${contentCentreY}px`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

export function expectFuelDialFits(fit: FuelFitReport, label: string): void {
  expect(fit.captionLineCount, `${label}: the caption renders on one line`).toBe(1);
  expect(
    isInside(fit.caption, fit.face, BOX_TOLERANCE_PX),
    `${label}: the caption box lies inside the face`,
  ).toBe(true);
  expect(
    fit.contentScrollWidth,
    `${label}: the content has no horizontal scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientWidth);
  expect(
    fit.contentScrollHeight,
    `${label}: the content has no vertical scroll overflow`,
  ).toBeLessThanOrEqual(fit.contentClientHeight);
  const dial = fit.dial;
  if (dial === null) {
    throw new Error(`${label}: the fuel tile has no dial.`);
  }
  const thickness = fit.arcThickness;
  if (thickness === null) {
    throw new Error(`${label}: the fuel arc has no ring thickness.`);
  }
  expectDialFitsContent(dial, fit.content, label);
  const value = fit.value;
  if (value === null) {
    throw new Error(`${label}: the fuel tile has no value.`);
  }
  expect(
    isInside(value, insetBox(dial, thickness), BOX_TOLERANCE_PX),
    `${label}: the fuel value lies inside the ring hole`,
  ).toBe(true);
}

export interface OfflineBannerReport {
  readonly wordColor: string;
  readonly captionColor: string;
  readonly wordBackground: string;
  readonly surface: Surface;
  readonly bandSurface: Surface;
  readonly wordFontSizePx: number;
  readonly wordFontWeight: number;
  readonly bannerOpacity: number;
  readonly slot: Box;
  readonly band: Box;
  readonly caption: Box;
  readonly word: Box;
  readonly bandLine: {
    readonly content: string;
    readonly position: string;
    readonly topPx: number;
    readonly heightPx: number;
    readonly widthPx: number;
    readonly backgroundColor: string;
  };
}

export function readOfflineBanner(slot: Locator): Promise<OfflineBannerReport> {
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
      function toBox(element: Element): Box {
        const rect = element.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }
      const wordStyle = getComputedStyle(word);
      const slotStyle = getComputedStyle(slotElement);
      const pageBackground = getComputedStyle(document.body).backgroundColor;
      const slotOpacity = Number(slotStyle.opacity);
      const wordBackground = wordStyle.backgroundColor;
      const wordRange = document.createRange();
      wordRange.selectNodeContents(word);
      const wordRect = wordRange.getBoundingClientRect();
      const bandLine = getComputedStyle(word, '::before');
      return {
        wordColor: wordStyle.color,
        captionColor: getComputedStyle(caption).color,
        wordBackground,
        surface: {
          tileBackground: slotStyle.backgroundColor,
          tileOpacity: slotOpacity,
          pageBackground,
        },
        bandSurface: {
          tileBackground: wordBackground,
          tileOpacity: slotOpacity,
          pageBackground,
        },
        wordFontSizePx: Number.parseFloat(wordStyle.fontSize),
        wordFontWeight: Number(wordStyle.fontWeight),
        bannerOpacity: Number(getComputedStyle(banner).opacity),
        slot: toBox(slotElement),
        band: toBox(word),
        caption: toBox(caption),
        word: { x: wordRect.x, y: wordRect.y, width: wordRect.width, height: wordRect.height },
        bandLine: {
          content: bandLine.content,
          position: bandLine.position,
          topPx: Number.parseFloat(bandLine.top),
          heightPx: Number.parseFloat(bandLine.height),
          widthPx: Number.parseFloat(bandLine.width),
          backgroundColor: bandLine.backgroundColor,
        },
      };
    },
    { banner: OFFLINE_BANNER_TAG, caption: BUTTON_FACE_CAPTION_TAG, value: BUTTON_FACE_VALUE_TAG },
  );
}

export interface OfflineArtReport {
  readonly count: number;
  readonly kind: string | null;
  readonly ariaHidden: string | null;
  readonly role: string | null;
  readonly pointerEvents: string | null;
  readonly box: Box | null;
  readonly backgroundColor: string | null;
  readonly backgroundImage: string | null;
  readonly maskImage: string | null;
  readonly maskPosition: string | null;
  readonly maskRepeat: string | null;
  readonly maskSize: string | null;
  readonly arcCount: number;
  readonly arcBox: Box | null;
  readonly arcBorderRadius: string | null;
  readonly arcBackgroundImage: string | null;
  readonly arcMaskImage: string | null;
  readonly text: string;
  readonly childTags: readonly string[];
  readonly buttonCount: number;
  readonly buttonFaceCount: number;
  readonly focusableCount: number;
}

const OFFLINE_ART_SELECTORS = {
  bannerTag: OFFLINE_BANNER_TAG,
  artTag: OFFLINE_ART_TAG,
  arcTag: OFFLINE_ARC_TAG,
  kindAttribute: OFFLINE_ART_KIND_ATTRIBUTE,
  hiddenAttribute: ARIA_HIDDEN_ATTRIBUTE,
  roleAttribute: 'role',
  focusableSelector:
    'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
};

export function readOfflineArt(slot: Locator): Promise<OfflineArtReport> {
  return slot.evaluate((slotElement, selectors) => {
    const banner = slotElement.querySelector(selectors.bannerTag);
    if (banner === null) {
      throw new Error(`The slot has no <${selectors.bannerTag}> element.`);
    }
    const art = banner.querySelector(selectors.artTag);
    const count = banner.querySelectorAll(selectors.artTag).length;
    if (!(art instanceof HTMLElement)) {
      return {
        count,
        kind: null,
        ariaHidden: null,
        role: null,
        pointerEvents: null,
        box: null,
        backgroundColor: null,
        backgroundImage: null,
        maskImage: null,
        maskPosition: null,
        maskRepeat: null,
        maskSize: null,
        arcCount: 0,
        arcBox: null,
        arcBorderRadius: null,
        arcBackgroundImage: null,
        arcMaskImage: null,
        text: '',
        childTags: [],
        buttonCount: 0,
        buttonFaceCount: 0,
        focusableCount: 0,
      };
    }
    function toBox(element: Element): Box {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    const style = getComputedStyle(art);
    const arc = art.querySelector(selectors.arcTag);
    const arcStyle = arc === null ? null : getComputedStyle(arc);
    return {
      count,
      kind: art.getAttribute(selectors.kindAttribute),
      ariaHidden: art.getAttribute(selectors.hiddenAttribute),
      role: art.getAttribute(selectors.roleAttribute),
      pointerEvents: style.pointerEvents,
      box: toBox(art),
      backgroundColor: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      maskImage: style.maskImage,
      maskPosition: style.maskPosition,
      maskRepeat: style.maskRepeat,
      maskSize: style.maskSize,
      arcCount: art.querySelectorAll(selectors.arcTag).length,
      arcBox: arc === null ? null : toBox(arc),
      arcBorderRadius: arcStyle === null ? null : arcStyle.borderTopLeftRadius,
      arcBackgroundImage: arcStyle === null ? null : arcStyle.backgroundImage,
      arcMaskImage: arcStyle === null ? null : arcStyle.maskImage,
      text: art.textContent ?? '',
      childTags: Array.from(art.children).map((child) => child.localName),
      buttonCount: art.querySelectorAll('button').length,
      buttonFaceCount: art.querySelectorAll('button-face, deck-button, button-face-value').length,
      focusableCount: art.querySelectorAll(selectors.focusableSelector).length,
    };
  }, OFFLINE_ART_SELECTORS);
}

const LARGE_TEXT_MIN_SIZE_PX = 18.66;
const LARGE_TEXT_MIN_WEIGHT = 700;
const LARGE_TEXT_MIN_CONTRAST = 3;
const TEXT_MIN_CONTRAST = 4.5;

export function wordMinimumContrast(fontSizePx: number, fontWeight: number): number {
  return fontSizePx >= LARGE_TEXT_MIN_SIZE_PX && fontWeight >= LARGE_TEXT_MIN_WEIGHT
    ? LARGE_TEXT_MIN_CONTRAST
    : TEXT_MIN_CONTRAST;
}

export function expectOfflineBandSpansSlot(report: OfflineBannerReport, label: string): void {
  expect(
    Math.abs(report.band.x - report.slot.x),
    `${label}: band left ${report.band.x} against slot left ${report.slot.x}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.band.x + report.band.width - (report.slot.x + report.slot.width)),
    `${label}: band right edge against slot right edge`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.band.width - report.slot.width),
    `${label}: band width ${report.band.width} against slot width ${report.slot.width}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
  expect(
    Math.abs(report.band.y + report.band.height - (report.slot.y + report.slot.height)),
    `${label}: band bottom ${report.band.y + report.band.height} against slot bottom ${report.slot.y + report.slot.height}`,
  ).toBeLessThanOrEqual(BOX_TOLERANCE_PX);
}

export interface MutationProbe {
  readonly rootRecords: MutationRecord[];
  readonly contentRecords: MutationRecord[];
  readonly slotStateRecords: MutationRecord[];
  reset(): void;
}

export interface MutationProbeSelectors {
  readonly buttonRootSelector: string;
  readonly contentTag: string;
  readonly stateAttribute: string;
}

export function observeSnapshotWrites(
  slot: Locator,
  selectors: MutationProbeSelectors,
): Promise<JSHandle<MutationProbe>> {
  return slot.evaluateHandle((slotElement, probeSelectors) => {
    const root = slotElement.querySelector(probeSelectors.buttonRootSelector);
    const content = root?.querySelector(probeSelectors.contentTag) ?? null;
    if (!(root instanceof HTMLElement) || content === null) {
      throw new Error('The slot has no face root or face content element.');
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
    rootObserver.observe(root, { attributes: true });
    const slotObserver = new MutationObserver((batch) => {
      slotStateRecords.push(...batch);
    });
    slotObserver.observe(slotElement, {
      attributes: true,
      attributeFilter: [probeSelectors.stateAttribute],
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
  }, selectors);
}

export function resetProbe(probe: JSHandle<MutationProbe>): Promise<void> {
  return probe.evaluate((state) => {
    state.reset();
  });
}

export function rootWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.rootRecords.length);
}

export function contentWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.contentRecords.length);
}

export function slotStateWriteCount(probe: JSHandle<MutationProbe>): Promise<number> {
  return probe.evaluate((state) => state.slotStateRecords.length);
}

export function rootAttributeNames(probe: JSHandle<MutationProbe>): Promise<string[]> {
  return probe.evaluate((state) =>
    state.rootRecords.map((record) => record.attributeName ?? '').sort(),
  );
}

export async function drainMicrotasks(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        setTimeout(() => resolve(), 0);
      }),
  );
}
