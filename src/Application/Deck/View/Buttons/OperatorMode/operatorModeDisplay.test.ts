import assert from 'node:assert/strict';
import test from 'node:test';
import type { OperatorMode } from '../../../../../Core/Deck/ActorGameState.js';
import describeOperatorMode, {
  operatorModeAccessibleName,
  operatorModeDisplayKey,
} from './operatorModeDisplay.js';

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

test('is active only for the reported mode itself', () => {
  for (const mode of OPERATOR_MODES) {
    const display = describeOperatorMode(mode, mode);
    assert.equal(display.kind, 'active', mode);
    assert.equal(display.word, 'ACTIVE', mode);
  }
});

test('is inactive for every other mode', () => {
  for (const mode of OPERATOR_MODES) {
    for (const reported of OPERATOR_MODES) {
      if (reported === mode) {
        continue;
      }
      const display = describeOperatorMode(mode, reported);
      assert.equal(display.kind, 'inactive', `${mode} while ${reported}`);
      assert.equal(display.word, 'INACTIVE', `${mode} while ${reported}`);
    }
  }
});

test('is inactive for a missing operator mode', () => {
  for (const mode of OPERATOR_MODES) {
    for (const reported of [null, undefined]) {
      const display = describeOperatorMode(mode, reported);
      assert.equal(display.kind, 'inactive', `${mode} while ${String(reported)}`);
      assert.equal(display.word, 'INACTIVE', `${mode} while ${String(reported)}`);
    }
  }
});

test('gives the active and the inactive display their key', () => {
  assert.equal(operatorModeDisplayKey(describeOperatorMode('flight', 'flight')), 'active');
  assert.equal(operatorModeDisplayKey(describeOperatorMode('flight', 'combat')), 'inactive');
  assert.equal(operatorModeDisplayKey(describeOperatorMode('flight', null)), 'inactive');
});

test('joins the caption and the word with a single space', () => {
  const active = describeOperatorMode('flight', 'flight');
  const inactive = describeOperatorMode('flight', 'combat');
  assert.equal(operatorModeAccessibleName('FLIGHT', active), 'FLIGHT ACTIVE');
  assert.equal(operatorModeAccessibleName('FLIGHT', inactive), 'FLIGHT INACTIVE');
  const longName = operatorModeAccessibleName('QUANTUM NAVIGATION', inactive);
  assert.equal(longName, 'QUANTUM NAVIGATION INACTIVE');
  assert.equal(longName.length, 'QUANTUM NAVIGATION'.length + 1 + inactive.word.length);
});

test('returns frozen displays', () => {
  for (const reported of ['flight', 'combat', null, undefined] as const) {
    const display = describeOperatorMode('flight', reported);
    assert.equal(Object.isFrozen(display), true, String(reported));
  }
});
