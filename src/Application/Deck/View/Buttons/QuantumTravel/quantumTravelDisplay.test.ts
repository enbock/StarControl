import assert from 'node:assert/strict';
import test from 'node:test';
import type { QuantumTravelPhase, QuantumTravelState } from '../../../../../Core/Deck/VehicleGameState.js';
import describeQuantumTravel, {
  formatDistance,
  formatEta,
  QUANTUM_TRAVEL_NO_DATA_TEXT,
  quantumTravelDisplayKey,
} from './quantumTravelDisplay.js';

const STATE_PHASES: readonly (readonly [Exclude<QuantumTravelPhase, 'traveling'>, string])[] = [
  ['off', 'OFF'],
  ['idle', 'IDLE'],
  ['aligning', 'ALIGNING'],
  ['cooldown', 'COOLDOWN'],
];

function stateWithPhase(phase: QuantumTravelPhase | null): QuantumTravelState {
  return { phase, etaSeconds: null, remainingDistanceM: null };
}

function travelingState(etaSeconds: number | null, remainingDistanceM: number | null): QuantumTravelState {
  return { phase: 'traveling', etaSeconds, remainingDistanceM };
}

test('each non-traveling phase describes as its state with the word OFF, IDLE, ALIGNING or COOLDOWN', () => {
  for (const [phase, word] of STATE_PHASES) {
    assert.deepEqual(describeQuantumTravel(stateWithPhase(phase)), { kind: 'state', state: phase, word });
  }
});

test('a non-traveling phase keeps its state word when eta and distance are present', () => {
  for (const [phase, word] of STATE_PHASES) {
    assert.deepEqual(
      describeQuantumTravel({ phase, etaSeconds: 42, remainingDistanceM: 8_390_000_000 }),
      { kind: 'state', state: phase, word },
      phase,
    );
  }
});

test('every display shape is frozen', () => {
  assert.equal(Object.isFrozen(describeQuantumTravel(null)), true);
  assert.equal(Object.isFrozen(describeQuantumTravel(stateWithPhase('idle'))), true);
  assert.equal(Object.isFrozen(describeQuantumTravel(travelingState(42, 8_390_000_000))), true);
});

test('the no-data text is the em dash U+2014', () => {
  assert.equal(QUANTUM_TRAVEL_NO_DATA_TEXT, '—');
  assert.equal(QUANTUM_TRAVEL_NO_DATA_TEXT.codePointAt(0), 0x2014);
});

test('traveling with both values describes eta as minutes:seconds and distance in gigametres', () => {
  assert.deepEqual(
    describeQuantumTravel({ phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }),
    { kind: 'traveling', state: 'traveling', eta: '0:42', distance: '8.39 Gm' },
  );
});

test('traveling combines an hour-long eta with a megametre distance', () => {
  assert.deepEqual(describeQuantumTravel(travelingState(3725, 23_500_000)), {
    kind: 'traveling',
    state: 'traveling',
    eta: '1:02:05',
    distance: '23.50 Mm',
  });
});

test('formatEta rounds up to the next whole second and clamps negative seconds to zero', () => {
  const cases: readonly (readonly [number, string])[] = [
    [0, '0:00'],
    [42.2, '0:43'],
    [-5, '0:00'],
  ];
  for (const [seconds, expected] of cases) {
    assert.equal(formatEta(seconds), expected, `formatEta(${seconds})`);
  }
});

test('formatEta carries rounded seconds into minutes and shows hours with two-digit minutes and seconds', () => {
  const cases: readonly (readonly [number, string])[] = [
    [59.01, '1:00'],
    [3599.1, '1:00:00'],
    [3725, '1:02:05'],
    [36000, '10:00:00'],
  ];
  for (const [seconds, expected] of cases) {
    assert.equal(formatEta(seconds), expected, `formatEta(${seconds})`);
  }
});

test('formatEta rounds 42.1 and 42.2 to the same 0:43 text and display key', () => {
  assert.equal(formatEta(42.1), '0:43');
  assert.equal(formatEta(42.2), '0:43');
  assert.equal(
    quantumTravelDisplayKey(describeQuantumTravel(travelingState(42.1, 1000))),
    quantumTravelDisplayKey(describeQuantumTravel(travelingState(42.2, 1000))),
  );
});

test('formatDistance uses the game units m, km, Mm and Gm and picks the unit on the unrounded value', () => {
  const cases: readonly (readonly [number, string])[] = [
    [0, '0 m'],
    [-12, '0 m'],
    [998.5, '999 m'],
    [999.6, '1000 m'],
    [1000, '1.0 km'],
    [1250, '1.3 km'],
    [999_960, '1000.0 km'],
    [999_999, '1000.0 km'],
    [1_000_000, '1.00 Mm'],
    [23_500_000, '23.50 Mm'],
    [999_999_999, '1000.00 Mm'],
    [1e9, '1.00 Gm'],
    [2.5e9, '2.50 Gm'],
    [8_390_000_000, '8.39 Gm'],
    [1e12, '1000.00 Gm'],
  ];
  for (const [metres, expected] of cases) {
    assert.equal(formatDistance(metres), expected, `formatDistance(${metres})`);
  }
});

test('the exported formatters reject non-finite input', () => {
  const values = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (const value of values) {
    assert.throws(() => formatEta(value), /non-finite/, `formatEta(${value})`);
    assert.throws(() => formatDistance(value), /non-finite/, `formatDistance(${value})`);
  }
});

test('missing drive data or an incomplete traveling value describes as unavailable', () => {
  const cases: readonly (readonly [string, QuantumTravelState | null | undefined])[] = [
    ['a null drive', null],
    ['an undefined drive', undefined],
    ['a null phase', { phase: null, etaSeconds: null, remainingDistanceM: null }],
    ['traveling without eta', { phase: 'traveling', etaSeconds: null, remainingDistanceM: 1000 }],
    ['traveling without distance', { phase: 'traveling', etaSeconds: 10, remainingDistanceM: null }],
    ['traveling with a NaN eta', { phase: 'traveling', etaSeconds: Number.NaN, remainingDistanceM: 1000 }],
    ['traveling with a NaN distance', { phase: 'traveling', etaSeconds: 10, remainingDistanceM: Number.NaN }],
    [
      'traveling with an infinite eta',
      { phase: 'traveling', etaSeconds: Number.POSITIVE_INFINITY, remainingDistanceM: 1000 },
    ],
    [
      'traveling with an infinite distance',
      { phase: 'traveling', etaSeconds: 10, remainingDistanceM: Number.NEGATIVE_INFINITY },
    ],
  ];
  for (const [name, quantumTravel] of cases) {
    assert.deepEqual(describeQuantumTravel(quantumTravel), { kind: 'unavailable' }, name);
  }
});

test('quantumTravelDisplayKey names the unavailable, state and traveling displays', () => {
  assert.equal(quantumTravelDisplayKey(describeQuantumTravel(null)), 'unavailable');
  assert.equal(quantumTravelDisplayKey(describeQuantumTravel(stateWithPhase('idle'))), 'state:IDLE');
  assert.equal(
    quantumTravelDisplayKey(describeQuantumTravel(travelingState(42, 8_390_000_000))),
    'traveling:0:42|8.39 Gm',
  );
});

test('quantumTravelDisplayKey changes when the state word or the formatted distance changes', () => {
  const offKey = quantumTravelDisplayKey(describeQuantumTravel(stateWithPhase('off')));
  const cooldownKey = quantumTravelDisplayKey(describeQuantumTravel(stateWithPhase('cooldown')));
  assert.notEqual(offKey, cooldownKey);

  const shortKey = quantumTravelDisplayKey(describeQuantumTravel(travelingState(42, 8_390_000_000)));
  const longKey = quantumTravelDisplayKey(describeQuantumTravel(travelingState(42, 8_400_000_000)));
  assert.notEqual(shortKey, longKey);
});
