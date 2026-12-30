import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';

export type FuelKind = 'hydrogen' | 'quantum';

export interface FuelEntry {
  readonly kind: FuelKind;
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
}

type FuelEntrySource = readonly [FuelKind, ButtonTypeId, string, string];

const ENTRY_SOURCES: readonly FuelEntrySource[] = [
  ['hydrogen', 'h2-fuel', 'H2 FUEL', 'H2 Fuel'],
  ['quantum', 'qt-fuel', 'QT FUEL', 'QT Fuel'],
];

function createEntry(source: FuelEntrySource): FuelEntry {
  const [kind, type, caption, title] = source;
  return Object.freeze({ kind, type, caption, title });
}

export const FUEL_ENTRIES: readonly FuelEntry[] = Object.freeze(ENTRY_SOURCES.map(createEntry));

export const FUEL_BUTTON_TYPES: readonly ButtonTypeId[] = Object.freeze(
  FUEL_ENTRIES.map((entry) => entry.type),
);

export default function fuelEntryFor(kind: FuelKind): FuelEntry {
  const entry = FUEL_ENTRIES.find((candidate) => candidate.kind === kind);
  if (entry === undefined) {
    throw new Error(`Unknown fuel kind "${kind}".`);
  }
  return entry;
}
