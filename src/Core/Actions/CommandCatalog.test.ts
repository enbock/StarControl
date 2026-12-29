import assert from 'node:assert/strict';
import test from 'node:test';
import CommandCatalog from './CommandCatalog.js';
import type { CommandEntry } from './CommandCatalog.js';

function entries(): readonly CommandEntry[] {
  return [
    { command: 'gear-toggle', actionName: 'v_toggle_landing_system' },
    { command: 'decouple-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' },
  ];
}

test('resolves the game action name for a known command word', () => {
  const catalog = new CommandCatalog(entries());

  assert.equal(catalog.actionNameFor('gear-toggle'), 'v_toggle_landing_system');
  assert.equal(catalog.actionNameFor('decouple-toggle'), 'v_ifcs_vector_decoupling_toggle');
});

test('returns undefined for an unknown command word', () => {
  const catalog = new CommandCatalog(entries());

  assert.equal(catalog.actionNameFor('unknown-command'), undefined);
  assert.equal(catalog.actionNameFor(''), undefined);
});

test('accepts an empty catalog', () => {
  const catalog = new CommandCatalog([]);

  assert.equal(catalog.actionNameFor('gear-toggle'), undefined);
});

test('rejects a duplicate command word naming the word', () => {
  assert.throws(
    () =>
      new CommandCatalog([
        { command: 'gear-toggle', actionName: 'v_toggle_landing_system' },
        { command: 'gear-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' },
      ]),
    /gear-toggle/,
  );
});

test('rejects an empty or blank command word', () => {
  for (const command of ['', '   ', '\t']) {
    assert.throws(
      () => new CommandCatalog([{ command, actionName: 'v_toggle_landing_system' }]),
      /Command word/,
    );
  }
});

test('rejects an empty or blank action name', () => {
  for (const actionName of ['', '   ', '\t']) {
    assert.throws(() => new CommandCatalog([{ command: 'gear-toggle', actionName }]), /Action name/);
  }
});
