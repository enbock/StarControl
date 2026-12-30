import assert from 'node:assert/strict';
import test from 'node:test';
import describeUnlockAllPorts, {
  unlockAllPortsAccessibleName,
  unlockAllPortsDisplayKey,
} from './unlockAllPortsDisplay.js';

const INACTIVE_INPUTS: readonly (readonly [string, boolean | null | undefined])[] = [
  ['false', false],
  ['null', null],
  ['undefined', undefined],
];

test('true describes as the active display with the word ACTIVE, the key active and the name UNLOCK PORTS ACTIVE', () => {
  const display = describeUnlockAllPorts(true);
  assert.deepEqual(display, { kind: 'active', word: 'ACTIVE' });
  assert.equal(unlockAllPortsDisplayKey(display), 'active');
  assert.equal(unlockAllPortsAccessibleName('UNLOCK PORTS', display), 'UNLOCK PORTS ACTIVE');
});

test('false, null and undefined describe as the inactive display with the word INACTIVE, the key inactive and the name UNLOCK PORTS INACTIVE', () => {
  for (const [name, doorsLocked] of INACTIVE_INPUTS) {
    const display = describeUnlockAllPorts(doorsLocked);
    assert.deepEqual(display, { kind: 'inactive', word: 'INACTIVE' }, name);
    assert.equal(unlockAllPortsDisplayKey(display), 'inactive', name);
    assert.equal(unlockAllPortsAccessibleName('UNLOCK PORTS', display), 'UNLOCK PORTS INACTIVE', name);
  }
});

test('the active and inactive displays are two frozen singletons and null and undefined share the inactive one', () => {
  assert.equal(Object.isFrozen(describeUnlockAllPorts(true)), true);
  assert.equal(Object.isFrozen(describeUnlockAllPorts(false)), true);
  assert.equal(describeUnlockAllPorts(true), describeUnlockAllPorts(true));
  assert.equal(describeUnlockAllPorts(null), describeUnlockAllPorts(undefined));
  assert.equal(describeUnlockAllPorts(null), describeUnlockAllPorts(false));
  assert.notEqual(describeUnlockAllPorts(true), describeUnlockAllPorts(false));
});

test('unlockAllPortsAccessibleName keeps a multi-word caption and joins it with the word by one space', () => {
  assert.equal(unlockAllPortsAccessibleName('UNLOCK PORTS', describeUnlockAllPorts(true)), 'UNLOCK PORTS ACTIVE');
  assert.equal(
    unlockAllPortsAccessibleName('FLIGHT MODE', describeUnlockAllPorts(false)),
    'FLIGHT MODE INACTIVE',
  );
});

test('the display module describes the states in Node without a document', () => {
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
  assert.deepEqual(describeUnlockAllPorts(true), { kind: 'active', word: 'ACTIVE' });
});

test('unlockAllPortsDisplayKey returns active for true and inactive for every other input', () => {
  assert.equal(unlockAllPortsDisplayKey(describeUnlockAllPorts(true)), 'active');
  for (const [name, doorsLocked] of INACTIVE_INPUTS) {
    assert.equal(unlockAllPortsDisplayKey(describeUnlockAllPorts(doorsLocked)), 'inactive', name);
  }
});
