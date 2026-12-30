import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';

export interface RequestAndPortEntry {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
}

type RequestEntrySource = readonly [ButtonTypeId, string, string];

const REQUEST_ENTRY_SOURCES: readonly RequestEntrySource[] = [
  ['landing-request', 'LANDING', 'Request Landing'],
  ['docking-request', 'DOCKING', 'Request Docking'],
];

function createEntry(source: RequestEntrySource): RequestAndPortEntry {
  const [type, caption, title] = source;
  return Object.freeze({ type, caption, title });
}

export const REQUEST_ENTRIES: readonly RequestAndPortEntry[] = Object.freeze(
  REQUEST_ENTRY_SOURCES.map(createEntry),
);

export const REQUEST_BUTTON_TYPES: readonly ButtonTypeId[] = Object.freeze(
  REQUEST_ENTRIES.map((entry) => entry.type),
);

export const UNLOCK_ALL_PORTS_ENTRY: RequestAndPortEntry = Object.freeze({
  type: 'unlock-all-ports',
  caption: 'UNLOCK PORTS',
  title: 'Unlock All Ports',
});

export default function requestAndPortEntryFor(type: ButtonTypeId): RequestAndPortEntry {
  const entry = [...REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY].find(
    (candidate) => candidate.type === type,
  );
  if (entry === undefined) {
    throw new Error(`Unknown request or port button type "${type}".`);
  }
  return entry;
}
