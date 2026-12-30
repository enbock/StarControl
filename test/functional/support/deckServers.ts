import { FUEL_BUTTON_TYPES } from '../../../src/Application/Deck/View/Buttons/Fuel/fuelCatalog.js';
import { OPERATOR_MODE_BUTTON_TYPES } from '../../../src/Application/Deck/View/Buttons/OperatorMode/operatorModeCatalog.js';
import {
  REQUEST_BUTTON_TYPES,
  UNLOCK_ALL_PORTS_ENTRY,
} from '../../../src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.js';
import DeckLayout from '../../../src/Core/Deck/DeckLayout.js';

export interface DeckServer {
  readonly name: string;
  readonly port: number;
  readonly online: boolean;
  readonly layout: readonly (string | null)[] | null;
  readonly layoutFile: string;
}

export const PLAYWRIGHT_LAYOUT_DIRECTORY = 'build/playwright-layouts';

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

function playwrightLayoutFile(port: number): string {
  return `${PLAYWRIGHT_LAYOUT_DIRECTORY}/${port}.json`;
}

export const EMPTY_LAYOUT: readonly (string | null)[] = layoutStartingWith();
export const QDRIVE_LAYOUT: readonly (string | null)[] = layoutStartingWith('quantum-travel');
export const GEAR_LAYOUT: readonly (string | null)[] = layoutStartingWith('gear-toggle');
export const SHARED_LAYOUT: readonly (string | null)[] = layoutStartingWith(
  'quantum-travel',
  'gear-toggle',
  'decouple-toggle',
  ...OPERATOR_MODE_BUTTON_TYPES,
  ...FUEL_BUTTON_TYPES,
);

export const REQUESTS_LAYOUT: readonly (string | null)[] = layoutStartingWith(
  ...REQUEST_BUTTON_TYPES,
  UNLOCK_ALL_PORTS_ENTRY.type,
);

export function layoutSlotIndex(buttonType: string): number {
  const index = SHARED_LAYOUT.indexOf(buttonType);
  if (index < 0) {
    throw new Error(`The shared deck layout has no ${buttonType} slot.`);
  }
  return index;
}

export const DECK_SERVERS: readonly DeckServer[] = [
  { name: 'deck demo', port: 8429, online: true, layout: EMPTY_LAYOUT, layoutFile: playwrightLayoutFile(8429) },
  { name: 'deck offline', port: 8430, online: false, layout: EMPTY_LAYOUT, layoutFile: playwrightLayoutFile(8430) },
  { name: 'qdrive demo', port: 8431, online: true, layout: QDRIVE_LAYOUT, layoutFile: playwrightLayoutFile(8431) },
  { name: 'qdrive offline', port: 8432, online: false, layout: QDRIVE_LAYOUT, layoutFile: playwrightLayoutFile(8432) },
  { name: 'gear demo', port: 8433, online: true, layout: GEAR_LAYOUT, layoutFile: playwrightLayoutFile(8433) },
  { name: 'gear offline', port: 8434, online: false, layout: GEAR_LAYOUT, layoutFile: playwrightLayoutFile(8434) },
  { name: 'shared demo', port: 8435, online: true, layout: SHARED_LAYOUT, layoutFile: playwrightLayoutFile(8435) },
  { name: 'shared offline', port: 8436, online: false, layout: SHARED_LAYOUT, layoutFile: playwrightLayoutFile(8436) },
  { name: 'edit demo', port: 8437, online: true, layout: null, layoutFile: playwrightLayoutFile(8437) },
  { name: 'edit offline', port: 8438, online: false, layout: null, layoutFile: playwrightLayoutFile(8438) },
  { name: 'requests demo', port: 8439, online: true, layout: REQUESTS_LAYOUT, layoutFile: playwrightLayoutFile(8439) },
  { name: 'requests offline', port: 8440, online: false, layout: REQUESTS_LAYOUT, layoutFile: playwrightLayoutFile(8440) },
];
