import type { OperatorMode } from '../../../../../Core/Deck/ActorGameState.js';

export type OperatorModeDisplay =
  | { readonly kind: 'active'; readonly word: 'ACTIVE' }
  | { readonly kind: 'inactive'; readonly word: 'INACTIVE' };

const ACTIVE_DISPLAY: OperatorModeDisplay = Object.freeze({ kind: 'active', word: 'ACTIVE' });
const INACTIVE_DISPLAY: OperatorModeDisplay = Object.freeze({ kind: 'inactive', word: 'INACTIVE' });

export default function describeOperatorMode(
  mode: OperatorMode,
  operatorMode: OperatorMode | null | undefined,
): OperatorModeDisplay {
  return operatorMode === mode ? ACTIVE_DISPLAY : INACTIVE_DISPLAY;
}

export function operatorModeDisplayKey(display: OperatorModeDisplay): string {
  return display.kind;
}

export function operatorModeAccessibleName(caption: string, display: OperatorModeDisplay): string {
  return `${caption} ${display.word}`;
}
