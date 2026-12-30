import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';

export interface RequestAndPortEntry {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon: string | null;
}

export interface RequestEntry extends RequestAndPortEntry {
  readonly icon: string;
}

type RequestEntrySource = readonly [ButtonTypeId, string, string, string];

const REQUEST_ENTRY_SOURCES: readonly RequestEntrySource[] = [
  ['landing-request', 'LANDING', 'Request Landing', 'hud_message_bubble_atc.svg'],
  ['docking-request', 'DOCKING', 'Request Docking', 'icon_common_mode_scm_doc.svg'],
];

function createEntry(source: RequestEntrySource): RequestEntry {
  const [type, caption, title, icon] = source;
  return Object.freeze({ type, caption, title, icon });
}

export const REQUEST_ENTRIES: readonly RequestEntry[] = Object.freeze(
  REQUEST_ENTRY_SOURCES.map(createEntry),
);

export const REQUEST_BUTTON_TYPES: readonly ButtonTypeId[] = Object.freeze(
  REQUEST_ENTRIES.map((entry) => entry.type),
);

export const UNLOCK_ALL_PORTS_ENTRY: RequestAndPortEntry = Object.freeze({
  type: 'unlock-all-ports',
  caption: 'UNLOCK PORTS',
  title: 'Unlock All Ports',
  icon: null,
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
