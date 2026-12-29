import assert from 'node:assert/strict';
import test from 'node:test';
import ReconnectBackoff from './ReconnectBackoff.js';

const INVALID_DELAYS: readonly number[] = [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY];

test('constructor rejects a non-integer or non-positive initial delay', () => {
  for (const initialDelayMs of INVALID_DELAYS) {
    assert.throws(() => new ReconnectBackoff(initialDelayMs, 400), /initialDelayMs/);
  }
});

test('constructor rejects a non-integer or non-positive maximum delay', () => {
  for (const maximumDelayMs of INVALID_DELAYS) {
    assert.throws(() => new ReconnectBackoff(100, maximumDelayMs), /maximumDelayMs/);
  }
});

test('constructor rejects an initial delay above the maximum delay', () => {
  assert.throws(() => new ReconnectBackoff(500, 400), /initialDelayMs .* maximumDelayMs/);
});

test('constructor accepts an initial delay equal to the maximum delay', () => {
  const backoff = new ReconnectBackoff(400, 400);
  assert.equal(backoff.delayFor(0), 400);
  assert.equal(backoff.delayFor(5), 400);
});

test('delayFor doubles per attempt and caps at the maximum delay', () => {
  const backoff = new ReconnectBackoff(100, 400);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 10, 100].map((attempt) => backoff.delayFor(attempt)),
    [100, 200, 400, 400, 400, 400, 400],
  );
});

test('delayFor doubles the telemetry delays up to five seconds', () => {
  const backoff = new ReconnectBackoff(500, 5000);
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((attempt) => backoff.delayFor(attempt)),
    [500, 1000, 2000, 4000, 5000, 5000],
  );
});

test('delayFor rejects a negative or non-integer attempt', () => {
  const backoff = new ReconnectBackoff(100, 400);
  for (const attempt of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => backoff.delayFor(attempt), /Reconnect attempt/);
  }
});
