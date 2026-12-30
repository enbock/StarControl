import assert from 'node:assert/strict';
import test from 'node:test';
import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';
import describeDecouple, {
  DECOUPLE_NO_DATA_TEXT,
  decoupleAccessibleName,
  decoupleDisplayKey,
} from './decoupleDisplay.js';

const NO_DATA_INPUTS: readonly (readonly [string, boolean | null | undefined])[] = [
  ['null', null],
  ['undefined', undefined],
];

test('true describes as the state coupled with the word COUPLED, the key state:coupled and the name DECOUPLE COUPLED', () => {
  const display = describeDecouple(true);
  assert.deepEqual(display, { kind: 'state', state: 'coupled', word: 'COUPLED' });
  assert.equal(decoupleDisplayKey(display), 'state:coupled');
  assert.equal(decoupleAccessibleName('DECOUPLE', display), 'DECOUPLE COUPLED');
});

test('false describes as the state decoupled with the word DECOUPLED, the key state:decoupled and the name DECOUPLE DECOUPLED', () => {
  const display = describeDecouple(false);
  assert.deepEqual(display, { kind: 'state', state: 'decoupled', word: 'DECOUPLED' });
  assert.equal(decoupleDisplayKey(display), 'state:decoupled');
  assert.equal(decoupleAccessibleName('DECOUPLE', display), 'DECOUPLE DECOUPLED');
});

test('null and undefined describe as unavailable with the word NO DATA, the key unavailable and the name DECOUPLE NO DATA', () => {
  for (const [name, ifcsCoupled] of NO_DATA_INPUTS) {
    const display = describeDecouple(ifcsCoupled);
    assert.deepEqual(display, { kind: 'unavailable', word: 'NO DATA' }, name);
    assert.equal(decoupleDisplayKey(display), 'unavailable', name);
    assert.equal(decoupleAccessibleName('DECOUPLE', display), 'DECOUPLE NO DATA', name);
  }
});

test('the NO DATA display is one frozen singleton for null and undefined, and each state display is frozen', () => {
  assert.equal(Object.isFrozen(describeDecouple(null)), true);
  assert.equal(describeDecouple(null), describeDecouple(undefined));
  assert.equal(Object.isFrozen(describeDecouple(true)), true);
  assert.equal(Object.isFrozen(describeDecouple(false)), true);
});

test('the no-data text is the shared em dash U+2014', () => {
  assert.equal(DECOUPLE_NO_DATA_TEXT, NO_DATA_TEXT);
  assert.equal(DECOUPLE_NO_DATA_TEXT, '—');
  assert.equal(DECOUPLE_NO_DATA_TEXT.codePointAt(0), 0x2014);
});

test('decoupleAccessibleName keeps a multi-word caption and joins it with the word by one space', () => {
  assert.equal(decoupleAccessibleName('FLIGHT MODE', describeDecouple(false)), 'FLIGHT MODE DECOUPLED');
});

test('the display module describes the states in Node without a document', () => {
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
  assert.deepEqual(describeDecouple(true), { kind: 'state', state: 'coupled', word: 'COUPLED' });
});
