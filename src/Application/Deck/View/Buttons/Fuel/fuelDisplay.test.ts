import assert from 'node:assert/strict';
import test from 'node:test';
import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';
import describeFuel, {
  CRITICAL_FUEL_PERCENT,
  FUEL_NO_DATA_TEXT,
  LOW_FUEL_PERCENT,
  fuelDisplayKey,
  fuelValueText,
  type FuelDisplay,
  type FuelLevel,
} from './fuelDisplay.js';

const UNAVAILABLE_INPUTS: readonly (readonly [string, number | null | undefined])[] = [
  ['null', null],
  ['undefined', undefined],
  ['NaN', Number.NaN],
  ['positive infinity', Number.POSITIVE_INFINITY],
  ['negative infinity', Number.NEGATIVE_INFINITY],
];

const BOUNDARY_TABLE: readonly (readonly [number, number, FuelLevel, number])[] = [
  [1, 100, 'normal', 1],
  [0.74, 74, 'normal', 0.74],
  [0.26, 26, 'normal', 0.26],
  [0.255, 26, 'normal', 0.26],
  [0.25, 25, 'low', 0.25],
  [0.254, 25, 'low', 0.25],
  [0.11, 11, 'low', 0.11],
  [0.105, 11, 'low', 0.11],
  [0.10, 10, 'critical', 0.10],
  [0.104, 10, 'critical', 0.10],
  [0.006, 1, 'critical', 0.01],
  [0.004, 0, 'critical', 0],
  [0, 0, 'critical', 0],
  [-0.5, 0, 'critical', 0],
  [1.5, 100, 'normal', 1],
];

test('the thresholds are 25 percent for low and 10 percent for critical', () => {
  assert.equal(LOW_FUEL_PERCENT, 25);
  assert.equal(CRITICAL_FUEL_PERCENT, 10);
});

test('null, undefined and non-finite values describe as the one frozen unavailable display', () => {
  for (const [name, value] of UNAVAILABLE_INPUTS) {
    const display = describeFuel(value);
    assert.deepEqual(display, { kind: 'unavailable' }, name);
    assert.equal(Object.isFrozen(display), true, name);
    assert.equal(display, describeFuel(null), name);
  }
});

test('the unavailable display has the key unavailable and the em dash value text', () => {
  const display = describeFuel(null);
  assert.equal(fuelDisplayKey(display), 'unavailable');
  const text = fuelValueText(display);
  assert.equal(text, '—');
  assert.equal(text.codePointAt(0), 0x2014);
});

test('the no-data text is the shared em dash U+2014', () => {
  assert.equal(FUEL_NO_DATA_TEXT, NO_DATA_TEXT);
  assert.equal(FUEL_NO_DATA_TEXT, '—');
  assert.equal(FUEL_NO_DATA_TEXT.codePointAt(0), 0x2014);
});

test('percent, level and fill follow the boundary table with low at 25 percent or less and critical at 10 percent or less', () => {
  for (const [value, percent, level, fill] of BOUNDARY_TABLE) {
    assert.deepEqual(describeFuel(value), { kind: 'reading', level, percent, fill }, String(value));
  }
});

test('every reading display is frozen, its fill is the percent over 100 and its key is level:percent', () => {
  for (const [value] of BOUNDARY_TABLE) {
    const display = describeFuel(value);
    assert.equal(display.kind, 'reading', String(value));
    if (display.kind !== 'reading') {
      continue;
    }
    assert.equal(Object.isFrozen(display), true, String(value));
    assert.equal(display.fill, display.percent / 100, String(value));
    assert.equal(fuelDisplayKey(display), `${display.level}:${display.percent}`, String(value));
  }
});

test('values in the same percent bucket share one display key', () => {
  const lower = describeFuel(0.701);
  const upper = describeFuel(0.704);
  assert.equal(fuelDisplayKey(lower), 'normal:70');
  assert.equal(fuelDisplayKey(upper), 'normal:70');
  assert.notEqual(fuelDisplayKey(describeFuel(0.70)), fuelDisplayKey(describeFuel(0.72)));
  assert.notEqual(fuelDisplayKey(describeFuel(0.30)), fuelDisplayKey(describeFuel(0.25)));
  assert.equal(fuelDisplayKey(describeFuel(0.30)), 'normal:30');
  assert.equal(fuelDisplayKey(describeFuel(0.25)), 'low:25');
});

test('fuelValueText prints the rounded percent with a percent sign and the em dash when unavailable', () => {
  assert.equal(fuelValueText(describeFuel(0.70)), '70%');
  assert.equal(fuelValueText(describeFuel(0.004)), '0%');
  assert.equal(fuelValueText(describeFuel(1)), '100%');
  assert.equal(fuelValueText(describeFuel(1.5)), '100%');
  assert.equal(fuelValueText(describeFuel(undefined)), '—');
});

test('the reading display carries only the reading fields and repeated calls describe the same reading', () => {
  const display: FuelDisplay = describeFuel(0.25);
  assert.deepEqual(Object.keys(display).sort(), ['fill', 'kind', 'level', 'percent']);
  assert.deepEqual(display, describeFuel(0.25));
});

test('the display module describes fuel in Node without a document', () => {
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
  assert.deepEqual(describeFuel(0.7), { kind: 'reading', level: 'normal', percent: 70, fill: 0.7 });
});
