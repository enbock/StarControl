import assert from 'node:assert/strict';
import test from 'node:test';
import type { GearDeployment } from '../../../../../Core/Deck/VehicleGameState.js';
import describeGear, {
  GEAR_NO_DATA_TEXT,
  gearAccessibleName,
  gearDisplayKey,
} from './gearDisplay.js';

const GEAR_STATES: readonly (readonly [GearDeployment, string])[] = [
  ['retracted', 'RETRACTED'],
  ['deploying', 'DEPLOYING'],
  ['deployed', 'DEPLOYED'],
  ['retracting', 'RETRACTING'],
];

test('each gear state describes as its state with the word RETRACTED, DEPLOYING, DEPLOYED or RETRACTING', () => {
  for (const [state, word] of GEAR_STATES) {
    assert.deepEqual(describeGear(state), { kind: 'state', state, word }, state);
  }
});

test('no gear data describes as unavailable with the word NO DATA', () => {
  assert.deepEqual(describeGear(null), { kind: 'unavailable', word: 'NO DATA' });
  assert.deepEqual(describeGear(undefined), { kind: 'unavailable', word: 'NO DATA' });
});

test('every gear display is frozen', () => {
  assert.equal(Object.isFrozen(describeGear(null)), true);
  assert.equal(Object.isFrozen(describeGear(undefined)), true);
  for (const [state] of GEAR_STATES) {
    assert.equal(Object.isFrozen(describeGear(state)), true, state);
  }
});

test('the no-data text is the em dash U+2014', () => {
  assert.equal(GEAR_NO_DATA_TEXT, '—');
  assert.equal(GEAR_NO_DATA_TEXT.codePointAt(0), 0x2014);
});

test('gearDisplayKey names the unavailable display and each state as state:<state>', () => {
  assert.equal(gearDisplayKey(describeGear(null)), 'unavailable');
  assert.equal(gearDisplayKey(describeGear(undefined)), 'unavailable');
  for (const [state] of GEAR_STATES) {
    assert.equal(gearDisplayKey(describeGear(state)), `state:${state}`, state);
  }
});

test('gearAccessibleName joins the caption and the state word with one space', () => {
  for (const [state, word] of GEAR_STATES) {
    assert.equal(gearAccessibleName('GEAR', describeGear(state)), `GEAR ${word}`, state);
  }
  assert.equal(gearAccessibleName('GEAR', describeGear(null)), 'GEAR NO DATA');
  assert.equal(gearAccessibleName('GEAR', describeGear(undefined)), 'GEAR NO DATA');
});

test('gearAccessibleName keeps a multi-word caption', () => {
  assert.equal(gearAccessibleName('LANDING GEAR', describeGear('deployed')), 'LANDING GEAR DEPLOYED');
});
