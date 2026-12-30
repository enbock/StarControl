import DeckLayout from '../../../src/Core/Deck/DeckLayout.js';

export interface DeckServer {
  readonly name: string;
  readonly port: number;
  readonly online: boolean;
  readonly layout: readonly (string | null)[];
}

export function layoutEntries(layout: readonly (string | null)[]): string {
  if (layout.length !== DeckLayout.slotCount) {
    throw new Error(
      `A deck layout requires ${DeckLayout.slotCount} slots, received ${layout.length}.`,
    );
  }
  return layout.map((entry) => entry ?? '').join(',');
}

function layoutStartingWith(...buttonTypes: string[]): readonly (string | null)[] {
  const emptySlots = new Array<string | null>(DeckLayout.slotCount - buttonTypes.length).fill(null);
  return [...buttonTypes, ...emptySlots];
}

export const EMPTY_LAYOUT: readonly (string | null)[] = layoutStartingWith();
export const QDRIVE_LAYOUT: readonly (string | null)[] = layoutStartingWith('quantum-travel');
export const GEAR_LAYOUT: readonly (string | null)[] = layoutStartingWith('gear-toggle');
export const SHARED_LAYOUT: readonly (string | null)[] = layoutStartingWith(
  'quantum-travel',
  'gear-toggle',
  'decouple-toggle',
);

export const DECK_SERVERS: readonly DeckServer[] = [
  { name: 'deck demo', port: 8429, online: true, layout: EMPTY_LAYOUT },
  { name: 'deck offline', port: 8430, online: false, layout: EMPTY_LAYOUT },
  { name: 'qdrive demo', port: 8431, online: true, layout: QDRIVE_LAYOUT },
  { name: 'qdrive offline', port: 8432, online: false, layout: QDRIVE_LAYOUT },
  { name: 'gear demo', port: 8433, online: true, layout: GEAR_LAYOUT },
  { name: 'gear offline', port: 8434, online: false, layout: GEAR_LAYOUT },
  { name: 'shared demo', port: 8435, online: true, layout: SHARED_LAYOUT },
  { name: 'shared offline', port: 8436, online: false, layout: SHARED_LAYOUT },
];
