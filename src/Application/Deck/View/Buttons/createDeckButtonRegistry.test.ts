import assert from 'node:assert/strict';
import test from 'node:test';
import createDeckButtonRegistry from './createDeckButtonRegistry.js';
import { FUEL_ENTRIES } from './Fuel/fuelCatalog.js';
import { GEAR_OFFLINE_ICON } from './GearToggle/GearTogglePlugin.js';
import { OPERATOR_MODE_ENTRIES } from './OperatorMode/operatorModeCatalog.js';
import { REQUEST_ENTRIES, UNLOCK_ALL_PORTS_ENTRY } from './RequestAndPort/requestAndPortCatalog.js';

const EXPECTED_PLUGIN_TYPES: readonly string[] = [
  'quantum-travel',
  'gear-toggle',
  'decouple-toggle',
  'operator-mode-flight',
  'operator-mode-combat',
  'operator-mode-turret',
  'operator-mode-missile',
  'operator-mode-scanning',
  'operator-mode-mining',
  'operator-mode-quantum-navigation',
  'operator-mode-refuel',
  'operator-mode-salvage',
  'h2-fuel',
  'qt-fuel',
  'landing-request',
  'docking-request',
  'unlock-all-ports',
];

test('registers the quantum-travel plugin with caption QDRIVE and no command', () => {
  const plugin = createDeckButtonRegistry().find('quantum-travel');
  if (plugin === undefined) {
    throw new Error('The production registry has no quantum-travel plugin.');
  }
  assert.equal(plugin.type, 'quantum-travel');
  assert.equal(plugin.caption, 'QDRIVE');
  assert.equal(plugin.title, 'Quantum Travel');
  assert.equal(plugin.icon, null);
  assert.equal(plugin.offlineArt, null);
  assert.equal(plugin.command, null);
});

test('registers the gear-toggle plugin with caption GEAR and the gear-toggle command', () => {
  const plugin = createDeckButtonRegistry().find('gear-toggle');
  if (plugin === undefined) {
    throw new Error('The production registry has no gear-toggle plugin.');
  }
  assert.equal(plugin.type, 'gear-toggle');
  assert.equal(plugin.caption, 'GEAR');
  assert.equal(plugin.title, 'Gear');
  assert.equal(plugin.icon, null);
  assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: 'icon_common_landing_gear.svg' });
  assert.equal(GEAR_OFFLINE_ICON, 'icon_common_landing_gear.svg');
  assert.equal(plugin.command, 'gear-toggle');
});

test('registers the decouple-toggle plugin with caption DECOUPLE and the decouple-toggle command', () => {
  const plugin = createDeckButtonRegistry().find('decouple-toggle');
  if (plugin === undefined) {
    throw new Error('The production registry has no decouple-toggle plugin.');
  }
  assert.equal(plugin.type, 'decouple-toggle');
  assert.equal(plugin.caption, 'DECOUPLE');
  assert.equal(plugin.title, 'Decouple');
  assert.equal(plugin.icon, null);
  assert.equal(plugin.offlineArt, null);
  assert.equal(plugin.command, 'decouple-toggle');
});

test('registers the seventeen plugins in registration order with the request and port buttons last', () => {
  assert.deepEqual(
    createDeckButtonRegistry()
      .plugins()
      .map((plugin) => plugin.type),
    EXPECTED_PLUGIN_TYPES,
  );
});

test('registers one fuel plugin per catalog entry with its metadata, no icon and no command', () => {
  const registry = createDeckButtonRegistry();
  for (const entry of FUEL_ENTRIES) {
    const plugin = registry.find(entry.type);
    if (plugin === undefined) {
      throw new Error(`The production registry has no ${entry.type} plugin.`);
    }
    assert.equal(plugin.type, entry.type, entry.kind);
    assert.equal(plugin.caption, entry.caption, entry.kind);
    assert.equal(plugin.title, entry.title, entry.kind);
    assert.equal(plugin.icon, null, entry.kind);
    assert.deepEqual(plugin.offlineArt, { kind: 'fuel-arc' }, entry.kind);
    assert.equal(plugin.command, null, entry.kind);
  }
});

test('registers one operator mode plugin per catalog entry with its metadata and the type as command', () => {
  const registry = createDeckButtonRegistry();
  for (const entry of OPERATOR_MODE_ENTRIES) {
    const plugin = registry.find(entry.type);
    if (plugin === undefined) {
      throw new Error(`The production registry has no ${entry.type} plugin.`);
    }
    assert.equal(plugin.type, entry.type, entry.mode);
    assert.equal(plugin.caption, entry.caption, entry.mode);
    assert.equal(plugin.title, entry.title, entry.mode);
    assert.equal(plugin.icon, entry.icon, entry.mode);
    assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: entry.icon }, entry.mode);
    assert.equal(plugin.command, entry.type, entry.mode);
  }
});

test('the quantum-navigation operator mode renders the quantum_travel.svg resting glyph', () => {
  const plugin = createDeckButtonRegistry().find('operator-mode-quantum-navigation');
  if (plugin === undefined) {
    throw new Error('The production registry has no operator-mode-quantum-navigation plugin.');
  }
  assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: 'quantum_travel.svg' });
});

test('registers one request plugin per catalog entry with its metadata, catalog icon, glyph offline art and the type as command', () => {
  const registry = createDeckButtonRegistry();
  for (const entry of REQUEST_ENTRIES) {
    const plugin = registry.find(entry.type);
    if (plugin === undefined) {
      throw new Error(`The production registry has no ${entry.type} plugin.`);
    }
    assert.equal(plugin.type, entry.type, entry.type);
    assert.equal(plugin.caption, entry.caption, entry.type);
    assert.equal(plugin.title, entry.title, entry.type);
    assert.equal(plugin.icon, entry.icon, entry.type);
    assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: entry.icon }, entry.type);
    assert.equal(plugin.command, entry.type, entry.type);
  }
});

test('registers the unlock-all-ports plugin with caption UNLOCK PORTS, title Unlock All Ports, the unlock icon, glyph offline art and the unlock-all-ports command', () => {
  const plugin = createDeckButtonRegistry().find(UNLOCK_ALL_PORTS_ENTRY.type);
  if (plugin === undefined) {
    throw new Error(`The production registry has no ${UNLOCK_ALL_PORTS_ENTRY.type} plugin.`);
  }
  assert.equal(plugin.type, 'unlock-all-ports');
  assert.equal(plugin.caption, 'UNLOCK PORTS');
  assert.equal(plugin.title, 'Unlock All Ports');
  assert.equal(plugin.icon, UNLOCK_ALL_PORTS_ENTRY.icon);
  assert.equal(plugin.icon, 'icon_common_unlock_action.svg');
  assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: UNLOCK_ALL_PORTS_ENTRY.icon });
  assert.equal(plugin.command, 'unlock-all-ports');
});

test('returns a fresh registry with fresh plugins on every call', () => {
  const first = createDeckButtonRegistry();
  const second = createDeckButtonRegistry();
  assert.notEqual(first, second);
  assert.notEqual(first.find('quantum-travel'), second.find('quantum-travel'));
});

test('find returns undefined for an unknown type', () => {
  assert.equal(createDeckButtonRegistry().find('unknown'), undefined);
});
