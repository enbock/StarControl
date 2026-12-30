export interface RgbColor {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
}

export interface Surface {
  readonly tileBackground: string;
  readonly tileOpacity: number;
  readonly pageBackground: string;
}

export interface GlassTextOptions {
  readonly tileOpacity?: number;
  readonly sheened?: boolean;
}

export interface GlassDialogOptions {
  readonly sheened?: boolean;
}

export interface GlassOptionOptions {
  readonly dialogSheened?: boolean;
  readonly sheened?: boolean;
}

export interface GlassOfflineOptions {
  readonly tileOpacity?: number;
  readonly bannerOpacity?: number;
}

export const GLASS_FILL = 'rgba(14, 20, 27, 0.75)';
export const GLASS_DIALOG_FILL = 'rgba(14, 20, 27, 0.86)';
export const GLASS_OPTION_FILL = 'rgba(26, 35, 45, 0.75)';
export const GLASS_SHEEN_COLOUR = 'rgb(255, 255, 255)';
export const GLASS_SHEEN_ALPHA = 0.02;
export const GLASS_WORST_BACKDROP = '#26313d';
export const GLASS_DIALOG_WORST_BACKDROP = '#e8eef5';

const RGB_COLOR_PATTERN =
  /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/;
const HEX_COLOUR_PATTERN = /^#[0-9a-f]{6}$/i;
const OPAQUE_ALPHA = 1;
const MAX_CHANNEL = 255;
const SRGB_LINEAR_OFFSET = 0.03928;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_GAMMA_SCALE = 1.055;
const SRGB_GAMMA_OFFSET = 0.055;
const SRGB_GAMMA_EXPONENT = 2.4;
const RED_LUMINANCE_WEIGHT = 0.2126;
const GREEN_LUMINANCE_WEIGHT = 0.7152;
const BLUE_LUMINANCE_WEIGHT = 0.0722;
const CONTRAST_OFFSET = 0.05;

export function parseRgbColor(text: string): RgbColor {
  const match = RGB_COLOR_PATTERN.exec(text.trim());
  if (match === null) {
    throw new Error(`Not an rgb() colour: "${text}".`);
  }
  return {
    red: Number(match[1]),
    green: Number(match[2]),
    blue: Number(match[3]),
    alpha: match[4] === undefined ? OPAQUE_ALPHA : Number(match[4]),
  };
}

export function rgbStringOf(hexColour: string): string {
  if (!HEX_COLOUR_PATTERN.test(hexColour)) {
    throw new Error(`Expected a #rrggbb colour, received "${hexColour}".`);
  }
  const red = Number.parseInt(hexColour.slice(1, 3), 16);
  const green = Number.parseInt(hexColour.slice(3, 5), 16);
  const blue = Number.parseInt(hexColour.slice(5, 7), 16);
  return `rgb(${red}, ${green}, ${blue})`;
}

export function withOpacity(color: RgbColor, opacity: number): RgbColor {
  return { ...color, alpha: color.alpha * opacity };
}

export function compositeOver(foreground: RgbColor, backdrop: RgbColor): RgbColor {
  const alpha = foreground.alpha + backdrop.alpha * (OPAQUE_ALPHA - foreground.alpha);
  if (alpha === 0) {
    return { red: 0, green: 0, blue: 0, alpha: 0 };
  }
  return {
    red: compositeChannel(foreground.red, backdrop.red, foreground.alpha, backdrop.alpha, alpha),
    green: compositeChannel(foreground.green, backdrop.green, foreground.alpha, backdrop.alpha, alpha),
    blue: compositeChannel(foreground.blue, backdrop.blue, foreground.alpha, backdrop.alpha, alpha),
    alpha,
  };
}

export function relativeLuminance(color: RgbColor): number {
  if (color.alpha !== OPAQUE_ALPHA) {
    throw new Error('Relative luminance requires an opaque colour.');
  }
  return (
    RED_LUMINANCE_WEIGHT * linearize(color.red) +
    GREEN_LUMINANCE_WEIGHT * linearize(color.green) +
    BLUE_LUMINANCE_WEIGHT * linearize(color.blue)
  );
}

export function contrastRatio(first: RgbColor, second: RgbColor): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + CONTRAST_OFFSET) / (darker + CONTRAST_OFFSET);
}

export function contrastOnTile(color: string, surface: Surface): number {
  const pageBackground = parseRgbColor(surface.pageBackground);
  const tileOverPage = compositeOver(
    withOpacity(parseRgbColor(surface.tileBackground), surface.tileOpacity),
    pageBackground,
  );
  const textOverTile = compositeOver(
    withOpacity(parseRgbColor(color), surface.tileOpacity),
    tileOverPage,
  );
  return contrastRatio(textOverTile, tileOverPage);
}

export function glassTileSurface(tileOpacity = 1, sheened = false): RgbColor {
  const tileOverBackdrop = compositeOver(
    withOpacity(parseRgbColor(GLASS_FILL), tileOpacity),
    parseRgbColor(rgbStringOf(GLASS_WORST_BACKDROP)),
  );
  return sheened ? sheenOver(tileOverBackdrop) : tileOverBackdrop;
}

export function glassDialogSurface(sheened = false): RgbColor {
  const dialogOverBackdrop = compositeOver(
    withOpacity(parseRgbColor(GLASS_DIALOG_FILL), 1),
    parseRgbColor(rgbStringOf(GLASS_DIALOG_WORST_BACKDROP)),
  );
  return sheened ? sheenOver(dialogOverBackdrop) : dialogOverBackdrop;
}

export function glassOptionSurface(dialogSheened = false, sheened = false): RgbColor {
  const optionOverDialog = compositeOver(
    withOpacity(parseRgbColor(GLASS_OPTION_FILL), 1),
    glassDialogSurface(dialogSheened),
  );
  return sheened ? sheenOver(optionOverDialog) : optionOverDialog;
}

export function contrastOnGlass(textColour: string, options: GlassTextOptions = {}): number {
  const tileOpacity = options.tileOpacity ?? 1;
  const tile = glassTileSurface(tileOpacity, options.sheened ?? false);
  const text = compositeOver(withOpacity(parseRgbColor(textColour), tileOpacity), tile);
  return contrastRatio(text, tile);
}

export function contrastOnGlassDialog(textColour: string, options: GlassDialogOptions = {}): number {
  const surface = glassDialogSurface(options.sheened ?? false);
  return contrastRatio(compositeOver(parseRgbColor(textColour), surface), surface);
}

export function contrastOnGlassOption(textColour: string, options: GlassOptionOptions = {}): number {
  const surface = glassOptionSurface(options.dialogSheened ?? false, options.sheened ?? false);
  return contrastRatio(compositeOver(parseRgbColor(textColour), surface), surface);
}

export function contrastOnGlassBandWord(
  wordColour: string,
  bandColour: string,
  options: GlassOfflineOptions = {},
): number {
  const tileOpacity = options.tileOpacity ?? 1;
  const dimming = tileOpacity * (options.bannerOpacity ?? 1);
  const band = compositeOver(withOpacity(parseRgbColor(bandColour), dimming), glassTileSurface(tileOpacity));
  const word = compositeOver(withOpacity(parseRgbColor(wordColour), dimming), band);
  return contrastRatio(word, band);
}

export function contrastOnGlassOfflineCaption(
  captionColour: string,
  options: GlassOfflineOptions = {},
): number {
  const tileOpacity = options.tileOpacity ?? 1;
  const dimming = tileOpacity * (options.bannerOpacity ?? 1);
  const tile = glassTileSurface(tileOpacity, true);
  const caption = compositeOver(withOpacity(parseRgbColor(captionColour), dimming), tile);
  return contrastRatio(caption, tile);
}

export type OfflineArtMode = 'normal' | 'edit';

const OFFLINE_ART_OPACITY = 0.55;

export function offlineArtContrast(colour: string, mode: OfflineArtMode, sheened = true): number {
  if (mode === 'edit') {
    const tile = glassTileSurface(1, sheened);
    const art = compositeOver(withOpacity(parseRgbColor(colour), OFFLINE_ART_OPACITY), tile);
    return contrastRatio(art, tile);
  }
  return contrastOnGlass(colour, { tileOpacity: OFFLINE_ART_OPACITY, sheened });
}

function sheenOver(surface: RgbColor): RgbColor {
  return compositeOver(withOpacity(parseRgbColor(GLASS_SHEEN_COLOUR), GLASS_SHEEN_ALPHA), surface);
}

function compositeChannel(front: number, back: number, frontAlpha: number, backAlpha: number, alpha: number): number {
  return (front * frontAlpha + back * backAlpha * (OPAQUE_ALPHA - frontAlpha)) / alpha;
}

function linearize(channel: number): number {
  const ratio = channel / MAX_CHANNEL;
  if (ratio <= SRGB_LINEAR_OFFSET) {
    return ratio / SRGB_LINEAR_DIVISOR;
  }
  return ((ratio + SRGB_GAMMA_OFFSET) / SRGB_GAMMA_SCALE) ** SRGB_GAMMA_EXPONENT;
}
