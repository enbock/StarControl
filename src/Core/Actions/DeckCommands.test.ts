import assert from 'node:assert/strict';
import test from 'node:test';
import CommandCatalog from './CommandCatalog.js';
import DECK_COMMANDS from './DeckCommands.js';

test('lists the two Story 4 commands, the nine operator mode commands and the three Story 10 commands with their game action names', () => {
  assert.deepEqual(DECK_COMMANDS, [
    { command: 'gear-toggle', actionName: 'v_toggle_landing_system' },
    { command: 'decouple-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' },
    { command: 'operator-mode-flight', actionName: 'v_set_flight_mode' },
    { command: 'operator-mode-combat', actionName: 'v_set_guns_mode' },
    { command: 'operator-mode-turret', actionName: 'v_enter_remote_turret_1' },
    { command: 'operator-mode-missile', actionName: 'v_set_missile_mode' },
    { command: 'operator-mode-scanning', actionName: 'v_set_scan_mode' },
    { command: 'operator-mode-mining', actionName: 'v_set_mining_mode' },
    { command: 'operator-mode-quantum-navigation', actionName: 'v_set_quantum_mode' },
    { command: 'operator-mode-refuel', actionName: 'v_set_refuel_mode' },
    { command: 'operator-mode-salvage', actionName: 'v_set_salvage_mode' },
    { command: 'landing-request', actionName: 'v_atc_request' },
    { command: 'docking-request', actionName: 'v_toggle_docking_request' },
    { command: 'unlock-all-ports', actionName: 'v_unlock_all_ports' },
  ]);
});

test('every command word and action name is unique and non-blank', () => {
  const commands = DECK_COMMANDS.map((entry) => entry.command);
  const actionNames = DECK_COMMANDS.map((entry) => entry.actionName);

  assert.equal(new Set(commands).size, commands.length);
  assert.equal(new Set(actionNames).size, actionNames.length);
  for (const value of [...commands, ...actionNames]) {
    assert.ok(value.trim().length > 0, `expected non-blank entry, got "${value}"`);
  }
});

test('builds a catalog that resolves every production command', () => {
  const catalog = new CommandCatalog(DECK_COMMANDS);

  for (const entry of DECK_COMMANDS) {
    assert.equal(catalog.actionNameFor(entry.command), entry.actionName);
  }
});
