import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';

export const DECOUPLE_NO_DATA_TEXT = NO_DATA_TEXT;

export type DecoupleState = 'coupled' | 'decoupled';

export type DecoupleDisplay =
  | { readonly kind: 'unavailable'; readonly word: 'NO DATA' }
  | { readonly kind: 'state'; readonly state: DecoupleState; readonly word: 'COUPLED' | 'DECOUPLED' };

const UNAVAILABLE_DISPLAY: DecoupleDisplay = Object.freeze({ kind: 'unavailable', word: 'NO DATA' });

export default function describeDecouple(ifcsCoupled: boolean | null | undefined): DecoupleDisplay {
  if (ifcsCoupled === null || ifcsCoupled === undefined) {
    return UNAVAILABLE_DISPLAY;
  }
  const display: DecoupleDisplay = ifcsCoupled
    ? { kind: 'state', state: 'coupled', word: 'COUPLED' }
    : { kind: 'state', state: 'decoupled', word: 'DECOUPLED' };
  return Object.freeze(display);
}

export function decoupleDisplayKey(display: DecoupleDisplay): string {
  switch (display.kind) {
    case 'unavailable':
      return 'unavailable';
    case 'state':
      return `state:${display.state}`;
  }
}

export function decoupleAccessibleName(caption: string, display: DecoupleDisplay): string {
  return `${caption} ${display.word}`;
}
