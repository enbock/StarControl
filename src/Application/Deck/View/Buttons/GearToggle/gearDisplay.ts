import type { GearDeployment } from '../../../../../Core/Deck/VehicleGameState.js';
import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';

export const GEAR_NO_DATA_TEXT = NO_DATA_TEXT;

type StateWord = 'RETRACTED' | 'DEPLOYING' | 'DEPLOYED' | 'RETRACTING';

export type GearDisplay =
  | { readonly kind: 'unavailable'; readonly word: 'NO DATA' }
  | { readonly kind: 'state'; readonly state: GearDeployment; readonly word: StateWord };

const STATE_WORDS: Readonly<Record<GearDeployment, StateWord>> = {
  retracted: 'RETRACTED',
  deploying: 'DEPLOYING',
  deployed: 'DEPLOYED',
  retracting: 'RETRACTING',
};

const UNAVAILABLE_DISPLAY: GearDisplay = Object.freeze({ kind: 'unavailable', word: 'NO DATA' });

export default function describeGear(gear: GearDeployment | null | undefined): GearDisplay {
  if (gear === null || gear === undefined) {
    return UNAVAILABLE_DISPLAY;
  }
  const display: GearDisplay = { kind: 'state', state: gear, word: STATE_WORDS[gear] };
  return Object.freeze(display);
}

export function gearDisplayKey(display: GearDisplay): string {
  switch (display.kind) {
    case 'unavailable':
      return 'unavailable';
    case 'state':
      return `state:${display.state}`;
  }
}

export function gearAccessibleName(caption: string, display: GearDisplay): string {
  return `${caption} ${display.word}`;
}
