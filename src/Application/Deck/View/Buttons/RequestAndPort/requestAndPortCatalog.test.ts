import assert from 'node:assert/strict';
import test from 'node:test';
import { isButtonTypeId } from '../../../../../Core/Deck/ButtonTypeId.js';
import type { RequestAndPortEntry } from './requestAndPortCatalog.js';
import requestAndPortEntryFor, {
  REQUEST_BUTTON_TYPES,
  REQUEST_ENTRIES,
  UNLOCK_ALL_PORTS_ENTRY,
} from './requestAndPortCatalog.js';

const REQUEST_ICON_PATTERN = /^[a-z0-9_]+\.svg$/;

const EXPECTED_REQUEST_ENTRIES: readonly RequestAndPortEntry[] = [
  {
    type: 'landing-request',
    caption: 'LANDING',
    title: 'Request Landing',
    icon: 'hud_message_bubble_atc.svg',
  },
  {
    type: 'docking-request',
    caption: 'DOCKING',
    title: 'Request Docking',
    icon: 'icon_common_mode_scm_doc.svg',
  },
];

const ALL_ENTRIES: readonly RequestAndPortEntry[] = [...REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY];

test('lists the two request entries in the order landing then docking', () => {
  assert.deepEqual(REQUEST_ENTRIES, EXPECTED_REQUEST_ENTRIES);
  assert.equal(REQUEST_ENTRIES.length, 2);
});

test('pins the unlock-all-ports entry type, caption, title and unlock icon', () => {
  assert.deepEqual(UNLOCK_ALL_PORTS_ENTRY, {
    type: 'unlock-all-ports',
    caption: 'UNLOCK PORTS',
    title: 'Unlock All Ports',
    icon: 'icon_common_unlock_action.svg',
  });
});

test('the three catalog icons are distinct svg file names', () => {
  const icons = ALL_ENTRIES.map((entry) => entry.icon);
  for (const icon of icons) {
    assert.equal(REQUEST_ICON_PATTERN.test(icon), true, icon);
  }
  assert.equal(icons.length, 3);
  assert.equal(new Set(icons).size, 3, icons.join(', '));
});

test('every request and port type id is a kebab-case button type id', () => {
  for (const entry of ALL_ENTRIES) {
    assert.equal(isButtonTypeId(entry.type), true, entry.type);
  }
});

test('the type ids, captions and titles are pairwise unique across the three entries', () => {
  for (const values of [
    ALL_ENTRIES.map((entry) => entry.type),
    ALL_ENTRIES.map((entry) => entry.caption),
    ALL_ENTRIES.map((entry) => entry.title),
  ]) {
    assert.equal(new Set(values).size, 3, values.join(', '));
  }
});

test('REQUEST_BUTTON_TYPES mirrors the two request entries in order', () => {
  assert.deepEqual(
    REQUEST_BUTTON_TYPES,
    REQUEST_ENTRIES.map((entry) => entry.type),
  );
  assert.equal(REQUEST_BUTTON_TYPES.length, 2);
});

test('the entries, the entry list, the type list and the unlock entry are frozen', () => {
  assert.equal(Object.isFrozen(REQUEST_ENTRIES), true);
  assert.equal(Object.isFrozen(REQUEST_BUTTON_TYPES), true);
  assert.equal(Object.isFrozen(UNLOCK_ALL_PORTS_ENTRY), true);
  for (const entry of REQUEST_ENTRIES) {
    assert.equal(Object.isFrozen(entry), true, entry.type);
  }
});

test('requestAndPortEntryFor returns the entry of each of the three request and port types', () => {
  for (const entry of ALL_ENTRIES) {
    assert.equal(requestAndPortEntryFor(entry.type), entry, entry.type);
  }
  assert.equal(requestAndPortEntryFor('landing-request'), REQUEST_ENTRIES[0]);
  assert.equal(requestAndPortEntryFor('docking-request'), REQUEST_ENTRIES[1]);
  assert.equal(requestAndPortEntryFor('unlock-all-ports'), UNLOCK_ALL_PORTS_ENTRY);
});

test('requestAndPortEntryFor throws for an unknown request or port type', () => {
  assert.throws(
    () => requestAndPortEntryFor('unknown-button'),
    (error: unknown) =>
      error instanceof Error &&
      error.message === 'Unknown request or port button type "unknown-button".',
  );
});

test('the catalog module builds its entries without a document', () => {
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
  assert.deepEqual(REQUEST_ENTRIES[0], {
    type: 'landing-request',
    caption: 'LANDING',
    title: 'Request Landing',
    icon: 'hud_message_bubble_atc.svg',
  });
  assert.equal(requestAndPortEntryFor('unlock-all-ports'), UNLOCK_ALL_PORTS_ENTRY);
});
