export type UnlockAllPortsState = 'active' | 'inactive';

export type UnlockAllPortsDisplay =
  | { readonly kind: 'active'; readonly word: 'ACTIVE' }
  | { readonly kind: 'inactive'; readonly word: 'INACTIVE' };

const ACTIVE_DISPLAY: UnlockAllPortsDisplay = Object.freeze({ kind: 'active', word: 'ACTIVE' });

const INACTIVE_DISPLAY: UnlockAllPortsDisplay = Object.freeze({
  kind: 'inactive',
  word: 'INACTIVE',
});

export default function describeUnlockAllPorts(
  doorsLocked: boolean | null | undefined,
): UnlockAllPortsDisplay {
  return doorsLocked === true ? ACTIVE_DISPLAY : INACTIVE_DISPLAY;
}

export function unlockAllPortsDisplayKey(display: UnlockAllPortsDisplay): string {
  return display.kind;
}

export function unlockAllPortsAccessibleName(caption: string, display: UnlockAllPortsDisplay): string {
  return `${caption} ${display.word}`;
}
