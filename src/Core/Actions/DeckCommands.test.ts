import assert from 'node:assert/strict';
import test from 'node:test';
import CommandCatalog from './CommandCatalog.js';
import DECK_COMMANDS from './DeckCommands.js';

test('lists the two Story 4 commands with their game action names', () => {
  assert.deepEqual(DECK_COMMANDS, [
    { command: 'gear-toggle', actionName: 'v_toggle_landing_system' },
    { command: 'decouple-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' },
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

test('builds a catalog that resolves both production commands', () => {
  const catalog = new CommandCatalog(DECK_COMMANDS);

  for (const entry of DECK_COMMANDS) {
    assert.equal(catalog.actionNameFor(entry.command), entry.actionName);
  }
});
