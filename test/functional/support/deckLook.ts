import { expect } from '@playwright/test';
import {
  GRID_COLUMN_COUNT,
  GRID_ROW_COUNT,
  MIN_SETTINGS_BUTTON_SIZE_PX,
} from './deckPage.js';

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

const ROOT_FONT_SIZE_PX = 16;
const TILE_GAP_VMIN = 3.6;
const BLOCK_MARGIN_VMIN = 4.8;
const LEFT_MARGIN_VMIN = 8;
export const FREE_COLUMN_VMIN = 30;
const SETTINGS_VMIN = 8;
const SETTINGS_MAX_PX = 96;
const CHROME_GAP_VMIN = 1.6;
const CHROME_GAP_MIN_PX = 6;
const CHROME_GAP_MAX_PX = 20;
const TILE_RADIUS_MIN_PX = 8;
const TILE_RADIUS_VMIN = 2.6;
const RING_WIDTH_MIN_PX = 2;
const RING_WIDTH_VMIN = 0.55;
const CAPTION_SIZE_MIN_PX = 0.55 * ROOT_FONT_SIZE_PX;
const CAPTION_SIZE_VMIN = 1.2;
const CAPTION_SIZE_MAX_PX = 1 * ROOT_FONT_SIZE_PX;
const VALUE_SIZE_MIN_PX = 1 * ROOT_FONT_SIZE_PX;
const VALUE_SIZE_VMIN = 3.6;
const VALUE_SIZE_MAX_PX = 3.2 * ROOT_FONT_SIZE_PX;
const LABEL_SIZE_MIN_PX = 0.62 * ROOT_FONT_SIZE_PX;
const LABEL_SIZE_VMIN = 1.5;
const LABEL_SIZE_MAX_PX = 1.15 * ROOT_FONT_SIZE_PX;
const SECONDARY_SIZE_MIN_PX = 0.85 * ROOT_FONT_SIZE_PX;
const SECONDARY_SIZE_VMIN = 2.4;
const SECONDARY_SIZE_MAX_PX = 2 * ROOT_FONT_SIZE_PX;
const FACE_PADDING_MIN_PX = 0.35 * ROOT_FONT_SIZE_PX;
const FACE_PADDING_VMIN = 1.4;
const FACE_PADDING_MAX_PX = 0.9 * ROOT_FONT_SIZE_PX;
const BAND_PADDING_MIN_PX = 0.25 * ROOT_FONT_SIZE_PX;
const BAND_PADDING_VMIN = 0.7;
const BAND_PADDING_MAX_PX = 0.6 * ROOT_FONT_SIZE_PX;
export const CAPTION_LINE_HEIGHT = 1.1;
export const OFFLINE_ART_GAP_VMIN = 0.6;
export const OFFLINE_ART_GAP_MIN_PX = 2;
export const OFFLINE_ART_GAP_MAX_PX = 6;
export const TILE_ART_SCALE = 0.85;
export const QDRIVE_VALUE_GROWTH = 1.2;
const OFFLINE_BAND_LINE_MIN_PX = 2;
const OFFLINE_BAND_LINE_VMIN = 0.4;
const OFFLINE_BAND_LINE_MAX_PX = 4;

const FUEL_ARC_THICKNESS_MIN_PX = 6;
const FUEL_ARC_THICKNESS_VMIN = 1.5;
const FUEL_ARC_THICKNESS_MAX_PX = 14;
const FUEL_VALUE_SIZE_MIN_PX = 0.95 * ROOT_FONT_SIZE_PX;
const FUEL_VALUE_SIZE_VMIN = 3;
const FUEL_VALUE_SIZE_MAX_PX = 1.6 * ROOT_FONT_SIZE_PX;
const FUEL_END_SIZE_MIN_PX = 0.62 * ROOT_FONT_SIZE_PX;
const FUEL_END_SIZE_VMIN = 1.6;
const FUEL_END_SIZE_MAX_PX = 0.9 * ROOT_FONT_SIZE_PX;

export const TILE_ASPECT_RATIO = 1;
export const TILE_ASPECT_TOLERANCE = 0.01;
export const FREE_COLUMN_MIN_WIDTH_RATIO = 0.12;
export const TILE_RATIO_DIFF_TOLERANCE = 0.005;
export const GAP_RATIO_DIFF_TOLERANCE = 0.003;
export const MARGIN_RATIO_DIFF_TOLERANCE = 0.005;
export const FREE_COLUMN_RATIO_DIFF_TOLERANCE = 0.005;

export const OUTLINE_STYLE = 'solid';
export const OUTLINE_WIDTH_PX = 2;
export const OUTLINE_WIDTH = `${OUTLINE_WIDTH_PX}px`;
export const OUTLINE_COLOUR = 'rgb(77, 184, 255)';
export const MIN_BAND_TO_RING_GAP_PX = 2;
export const MIN_BAND_INNER_INSET_PX = 4;
export const OUTLINE_TRUNCATION_ALLOWANCE_PX = 1;
export const OUTLINE_BAND_INSET_PX = 4;

const OFFSET_OVER_RING_PX =
  OUTLINE_WIDTH_PX + MIN_BAND_TO_RING_GAP_PX + OUTLINE_TRUNCATION_ALLOWANCE_PX;

function vminOf(viewportSize: ViewportSize): number {
  return Math.min(viewportSize.width, viewportSize.height) / 100;
}

function clampPx(minimumPx: number, preferredPx: number, maximumPx: number): number {
  return Math.min(Math.max(preferredPx, minimumPx), maximumPx);
}

export function gapPx(viewportSize: ViewportSize): number {
  return TILE_GAP_VMIN * vminOf(viewportSize);
}

export function blockMarginPx(viewportSize: ViewportSize): number {
  return BLOCK_MARGIN_VMIN * vminOf(viewportSize);
}

export function leftMarginPx(viewportSize: ViewportSize): number {
  return LEFT_MARGIN_VMIN * vminOf(viewportSize);
}

export function tileHeightLimitPx(viewportSize: ViewportSize): number {
  return (
    (viewportSize.height - 2 * blockMarginPx(viewportSize) - 2 * gapPx(viewportSize)) / GRID_ROW_COUNT
  );
}

export function tileWidthLimitPx(viewportSize: ViewportSize): number {
  return (
    viewportSize.width -
    leftMarginPx(viewportSize) -
    (GRID_COLUMN_COUNT - 1) * gapPx(viewportSize) -
    freeColumnWidthPx(viewportSize)
  ) / GRID_COLUMN_COUNT;
}

export function tileSizePx(viewportSize: ViewportSize): number {
  return Math.min(tileHeightLimitPx(viewportSize), tileWidthLimitPx(viewportSize));
}

export function tileHeightPx(viewportSize: ViewportSize): number {
  return tileSizePx(viewportSize);
}

export function tileWidthPx(viewportSize: ViewportSize): number {
  return tileSizePx(viewportSize);
}

export function gridWidthPx(viewportSize: ViewportSize): number {
  return (
    GRID_COLUMN_COUNT * tileWidthPx(viewportSize) + (GRID_COLUMN_COUNT - 1) * gapPx(viewportSize)
  );
}

export function gridHeightPx(viewportSize: ViewportSize): number {
  return (
    GRID_ROW_COUNT * tileHeightPx(viewportSize) + (GRID_ROW_COUNT - 1) * gapPx(viewportSize)
  );
}

export function freeColumnWidthPx(viewportSize: ViewportSize): number {
  return FREE_COLUMN_VMIN * vminOf(viewportSize);
}

export function gridTopPx(viewportSize: ViewportSize): number {
  return (viewportSize.height - gridHeightPx(viewportSize)) / 2;
}

export function settingsSizePx(viewportSize: ViewportSize): number {
  return clampPx(MIN_SETTINGS_BUTTON_SIZE_PX, SETTINGS_VMIN * vminOf(viewportSize), SETTINGS_MAX_PX);
}

export function chromeGapPx(viewportSize: ViewportSize): number {
  return clampPx(CHROME_GAP_MIN_PX, CHROME_GAP_VMIN * vminOf(viewportSize), CHROME_GAP_MAX_PX);
}

export function tileRadiusPx(viewportSize: ViewportSize): number {
  return Math.max(TILE_RADIUS_MIN_PX, TILE_RADIUS_VMIN * vminOf(viewportSize));
}

export function ringWidthPx(viewportSize: ViewportSize): number {
  return Math.max(RING_WIDTH_MIN_PX, RING_WIDTH_VMIN * vminOf(viewportSize));
}

export function captionSizePx(viewportSize: ViewportSize): number {
  return clampPx(
    CAPTION_SIZE_MIN_PX,
    CAPTION_SIZE_VMIN * vminOf(viewportSize),
    CAPTION_SIZE_MAX_PX,
  );
}

export function valueSizePx(viewportSize: ViewportSize): number {
  return clampPx(VALUE_SIZE_MIN_PX, VALUE_SIZE_VMIN * vminOf(viewportSize), VALUE_SIZE_MAX_PX);
}

export function secondarySizePx(viewportSize: ViewportSize): number {
  return clampPx(
    SECONDARY_SIZE_MIN_PX,
    SECONDARY_SIZE_VMIN * vminOf(viewportSize),
    SECONDARY_SIZE_MAX_PX,
  );
}

export function labelSizePx(viewportSize: ViewportSize): number {
  return clampPx(LABEL_SIZE_MIN_PX, LABEL_SIZE_VMIN * vminOf(viewportSize), LABEL_SIZE_MAX_PX);
}

export function facePaddingPx(viewportSize: ViewportSize): number {
  return clampPx(FACE_PADDING_MIN_PX, FACE_PADDING_VMIN * vminOf(viewportSize), FACE_PADDING_MAX_PX);
}

export function bandPaddingPx(viewportSize: ViewportSize): number {
  return clampPx(BAND_PADDING_MIN_PX, BAND_PADDING_VMIN * vminOf(viewportSize), BAND_PADDING_MAX_PX);
}

export function captionLinePx(viewportSize: ViewportSize): number {
  return captionSizePx(viewportSize) * CAPTION_LINE_HEIGHT;
}

export function offlineArtGapPx(viewportSize: ViewportSize): number {
  return clampPx(
    OFFLINE_ART_GAP_MIN_PX,
    OFFLINE_ART_GAP_VMIN * vminOf(viewportSize),
    OFFLINE_ART_GAP_MAX_PX,
  );
}

export function fuelArcThicknessPx(viewportSize: ViewportSize): number {
  return (
    TILE_ART_SCALE *
    clampPx(
      FUEL_ARC_THICKNESS_MIN_PX,
      FUEL_ARC_THICKNESS_VMIN * vminOf(viewportSize),
      FUEL_ARC_THICKNESS_MAX_PX,
    )
  );
}

export function fuelValueSizePx(viewportSize: ViewportSize): number {
  return clampPx(
    FUEL_VALUE_SIZE_MIN_PX,
    FUEL_VALUE_SIZE_VMIN * vminOf(viewportSize),
    FUEL_VALUE_SIZE_MAX_PX,
  );
}

export function fuelEndSizePx(viewportSize: ViewportSize): number {
  return clampPx(
    FUEL_END_SIZE_MIN_PX,
    FUEL_END_SIZE_VMIN * vminOf(viewportSize),
    FUEL_END_SIZE_MAX_PX,
  );
}

export function qdriveValueSizePx(viewportSize: ViewportSize): number {
  return valueSizePx(viewportSize) * QDRIVE_VALUE_GROWTH;
}

export function qdriveSecondarySizePx(viewportSize: ViewportSize): number {
  return secondarySizePx(viewportSize) * QDRIVE_VALUE_GROWTH;
}

export function offlineBandLineHeightPx(viewportSize: ViewportSize): number {
  return clampPx(
    OFFLINE_BAND_LINE_MIN_PX,
    OFFLINE_BAND_LINE_VMIN * vminOf(viewportSize),
    OFFLINE_BAND_LINE_MAX_PX,
  );
}

export function outlineOffsetMagnitudePx(offset: string): number {
  return Math.abs(Number.parseFloat(offset));
}

export function expectInsideOutlineOffset(
  offset: string,
  viewportSize: ViewportSize,
  message: string,
): void {
  const ringWidth = ringWidthPx(viewportSize);
  expect(
    offset,
    `${message}: computed ${offset} equals the whole-pixel -Math.trunc(${ringWidth}px ring + ${OFFSET_OVER_RING_PX}px)`,
  ).toBe(`${-Math.trunc(ringWidth + OFFSET_OVER_RING_PX)}px`);
  const magnitude = outlineOffsetMagnitudePx(offset);
  expect(
    magnitude - ringWidth,
    `${message}: band inner edge at least ${MIN_BAND_INNER_INSET_PX}px inside the ring inner edge`,
  ).toBeGreaterThanOrEqual(MIN_BAND_INNER_INSET_PX);
  expect(
    magnitude - OUTLINE_WIDTH_PX - ringWidth,
    `${message}: the ${OUTLINE_WIDTH_PX}px band clears the ring by at least ${MIN_BAND_TO_RING_GAP_PX}px`,
  ).toBeGreaterThanOrEqual(MIN_BAND_TO_RING_GAP_PX);
}
