import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';

export const LOW_FUEL_PERCENT = 25;
export const CRITICAL_FUEL_PERCENT = 10;
export const FUEL_NO_DATA_TEXT = NO_DATA_TEXT;

export type FuelLevel = 'normal' | 'low' | 'critical';

export interface FuelReading {
  readonly kind: 'reading';
  readonly level: FuelLevel;
  readonly percent: number;
  readonly fill: number;
}

export interface FuelUnavailable {
  readonly kind: 'unavailable';
}

export type FuelDisplay = FuelReading | FuelUnavailable;

const UNAVAILABLE_DISPLAY: FuelUnavailable = Object.freeze({ kind: 'unavailable' });

export default function describeFuel(value: number | null | undefined): FuelDisplay {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return UNAVAILABLE_DISPLAY;
  }
  const clamped = Math.min(1, Math.max(0, value));
  const percent = Math.round(clamped * 100);
  const fill = percent / 100;
  const display: FuelReading = { kind: 'reading', level: levelFor(percent), percent, fill };
  return Object.freeze(display);
}

function levelFor(percent: number): FuelLevel {
  if (percent <= CRITICAL_FUEL_PERCENT) {
    return 'critical';
  }
  if (percent <= LOW_FUEL_PERCENT) {
    return 'low';
  }
  return 'normal';
}

export function fuelDisplayKey(display: FuelDisplay): string {
  switch (display.kind) {
    case 'unavailable':
      return 'unavailable';
    case 'reading':
      return `${display.level}:${display.percent}`;
  }
}

export function fuelValueText(display: FuelDisplay): string {
  switch (display.kind) {
    case 'unavailable':
      return FUEL_NO_DATA_TEXT;
    case 'reading':
      return `${display.percent}%`;
  }
}
