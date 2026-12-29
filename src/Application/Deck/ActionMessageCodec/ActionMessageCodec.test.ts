import assert from 'node:assert/strict';
import test from 'node:test';
import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type { ActionRefusal } from '../../../Core/Actions/ActionOutcome.js';
import ActionMessageCodec from './ActionMessageCodec.js';

const codec = new ActionMessageCodec();

const actionRefusals: Record<ActionRefusal, true> = {
  'unknown-action': true,
  'not-available': true,
  blocked: true,
  'rate-limited': true,
  failed: true,
  'unknown-command': true,
  offline: true,
};

const acceptedOutcome: ActionOutcome = { status: 'accepted' };

test('encodes a request as a JSON object with the command word', () => {
  assert.equal(codec.encodeRequest('gear-toggle'), '{"command":"gear-toggle"}');
});

test('round trips a request and tolerates extra keys around the command', () => {
  const text = codec.encodeRequest('decouple-toggle');

  assert.equal(codec.parseRequest(text), 'decouple-toggle');
  assert.equal(codec.parseRequest('{"command":"gear-toggle","note":"extra"}'), 'gear-toggle');
});

test('rejects malformed JSON, non-object bodies and a missing or empty command', () => {
  const invalidRequests = [
    '{not json',
    '',
    'null',
    '[]',
    '["gear-toggle"]',
    '42',
    '"gear-toggle"',
    '{}',
    '{"command":""}',
    '{"command":42}',
    '{"command":null}',
    '{"command":["gear-toggle"]}',
    '{"other":"gear-toggle"}',
  ];

  for (const request of invalidRequests) {
    assert.throws(() => codec.parseRequest(request), Error, `request ${request}`);
  }
});

test('encodes an accepted outcome', () => {
  assert.equal(codec.encodeOutcome(acceptedOutcome), '{"status":"accepted"}');
});

test('encodes a refused outcome with its reason', () => {
  assert.equal(
    codec.encodeOutcome({ status: 'refused', reason: 'rate-limited' }),
    '{"status":"refused","reason":"rate-limited"}',
  );
});

test('round trips both outcome variants', () => {
  for (const outcome of [
    acceptedOutcome,
    { status: 'refused', reason: 'unknown-action' } as ActionOutcome,
    { status: 'refused', reason: 'failed' } as ActionOutcome,
  ]) {
    assert.deepEqual(codec.parseOutcome(codec.encodeOutcome(outcome)), outcome);
  }
});

test('accepts every refusal reason', () => {
  for (const reason of Object.keys(actionRefusals) as ActionRefusal[]) {
    const outcome: ActionOutcome = { status: 'refused', reason };
    assert.deepEqual(codec.parseOutcome(codec.encodeOutcome(outcome)), outcome, reason);
  }
});

test('rejects an outcome with malformed JSON, a non-object body or an unknown status', () => {
  const invalidOutcomes = [
    '{not json',
    '',
    'null',
    '[]',
    '42',
    '"accepted"',
    '{}',
    '{"status":"ok"}',
    '{"status":"ACCEPTED"}',
    '{"status":1}',
  ];

  for (const outcome of invalidOutcomes) {
    assert.throws(() => codec.parseOutcome(outcome), Error, `outcome ${outcome}`);
  }
});

test('rejects a refused outcome with a missing, unknown or non-string reason', () => {
  const invalidRefusals = [
    '{"status":"refused"}',
    '{"status":"refused","reason":""}',
    '{"status":"refused","reason":"teapot"}',
    '{"status":"refused","reason":42}',
    '{"status":"refused","reason":null}',
    '{"status":"refused","reason":["failed"]}',
  ];

  for (const refusal of invalidRefusals) {
    assert.throws(() => codec.parseOutcome(refusal), Error, `refusal ${refusal}`);
  }
});
