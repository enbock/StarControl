import assert from 'node:assert/strict';
import test from 'node:test';
import DECK_COMMANDS from '../../../../../Core/Actions/DeckCommands.js';
import type { OperatorMode } from '../../../../../Core/Deck/ActorGameState.js';
import type { OperatorModeEntry } from './operatorModeCatalog.js';
import operatorModeEntryFor, {
  OPERATOR_MODE_BUTTON_TYPES,
  OPERATOR_MODE_ENTRIES,
} from './operatorModeCatalog.js';

const OPERATOR_MODES: readonly OperatorMode[] = [
  'flight',
  'combat',
  'turret',
  'missile',
  'scanning',
  'mining',
  'quantum-navigation',
  'refuel',
  'salvage',
];

const EXPECTED_ENTRIES: readonly OperatorModeEntry[] = [
  {
    mode: 'flight',
    type: 'operator-mode-flight',
    caption: 'FLIGHT',
    title: 'Flight',
    icon: 'icon_common_mode_scm_fly.svg',
  },
  {
    mode: 'combat',
    type: 'operator-mode-combat',
    caption: 'COMBAT',
    title: 'Combat',
    icon: 'icon_common_mode_scm_gun.svg',
  },
  {
    mode: 'turret',
    type: 'operator-mode-turret',
    caption: 'TURRET',
    title: 'Turret',
    icon: 'icon_common_turret.svg',
  },
  {
    mode: 'missile',
    type: 'operator-mode-missile',
    caption: 'MISSILE',
    title: 'Missile',
    icon: 'missile_bomb.svg',
  },
  {
    mode: 'scanning',
    type: 'operator-mode-scanning',
    caption: 'SCANNING',
    title: 'Scanning',
    icon: 'icon_common_mode_sca.svg',
  },
  {
    mode: 'mining',
    type: 'operator-mode-mining',
    caption: 'MINING',
    title: 'Mining',
    icon: 'icon_common_mode_scm_min.svg',
  },
  {
    mode: 'quantum-navigation',
    type: 'operator-mode-quantum-navigation',
    caption: 'QUANTUM NAVIGATION',
    title: 'Quantum Navigation',
    icon: 'quantum_travel.svg',
  },
  {
    mode: 'refuel',
    type: 'operator-mode-refuel',
    caption: 'REFUEL',
    title: 'Refuel',
    icon: 'icon_services_ship2ship_refuel.svg',
  },
  {
    mode: 'salvage',
    type: 'operator-mode-salvage',
    caption: 'SALVAGE',
    title: 'Salvage',
    icon: 'icon_common_mode_scm_sal.svg',
  },
];

test('lists the nine operator mode entries in the ActorOperatorMode order', () => {
  assert.deepEqual(
    OPERATOR_MODE_ENTRIES.map((entry) => entry.mode),
    OPERATOR_MODES,
  );
  assert.equal(OPERATOR_MODE_ENTRIES.length, 9);
});

test('every operator mode entry carries its type id, caption, title and icon', () => {
  assert.deepEqual(OPERATOR_MODE_ENTRIES, EXPECTED_ENTRIES);
});

test('every type id equals operator-mode-<mode>', () => {
  for (const entry of OPERATOR_MODE_ENTRIES) {
    assert.equal(entry.type, `operator-mode-${entry.mode}`, entry.mode);
  }
});

test('type ids, captions, titles and icons are pairwise unique', () => {
  for (const values of [
    OPERATOR_MODE_ENTRIES.map((entry) => entry.type),
    OPERATOR_MODE_ENTRIES.map((entry) => entry.caption),
    OPERATOR_MODE_ENTRIES.map((entry) => entry.title),
    OPERATOR_MODE_ENTRIES.map((entry) => entry.icon),
  ]) {
    assert.equal(new Set(values).size, OPERATOR_MODE_ENTRIES.length, values.join(', '));
  }
});

test('operatorModeEntryFor returns the entry of each mode', () => {
  for (const [index, mode] of OPERATOR_MODES.entries()) {
    assert.equal(operatorModeEntryFor(mode), OPERATOR_MODE_ENTRIES[index], mode);
  }
});

test('OPERATOR_MODE_BUTTON_TYPES mirrors the entries in order', () => {
  assert.deepEqual(
    OPERATOR_MODE_BUTTON_TYPES,
    OPERATOR_MODE_ENTRIES.map((entry) => entry.type),
  );
});

test('links the catalog button types to the operator mode deck command words', () => {
  const operatorCommands = DECK_COMMANDS.map((entry) => entry.command).filter((command) =>
    command.startsWith('operator-mode-'),
  );
  assert.deepEqual(operatorCommands, OPERATOR_MODE_BUTTON_TYPES);
});

test('the entries and the lists are frozen', () => {
  assert.equal(Object.isFrozen(OPERATOR_MODE_ENTRIES), true);
  assert.equal(Object.isFrozen(OPERATOR_MODE_BUTTON_TYPES), true);
  for (const entry of OPERATOR_MODE_ENTRIES) {
    assert.equal(Object.isFrozen(entry), true, entry.mode);
  }
});

test('the catalog module builds its entries without a document', () => {
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
  assert.deepEqual(operatorModeEntryFor('refuel'), EXPECTED_ENTRIES[7]);
});
