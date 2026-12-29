import assert from 'node:assert/strict';
import test from 'node:test';
import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type ActionTransport from '../../../Core/Actions/ActionTransport.js';
import type { ActionTransportResponse } from '../../../Core/Actions/ActionTransport.js';
import ActionMessageCodec from '../ActionMessageCodec/ActionMessageCodec.js';
import ActionSender from './ActionSender.js';

const ACCEPTED_OUTCOME: ActionOutcome = { status: 'accepted' };
const FAILED_OUTCOME: ActionOutcome = { status: 'refused', reason: 'failed' };

type TransportReply = (requestText: string) => Promise<ActionTransportResponse>;

class FakeTransport implements ActionTransport {
  readonly requestTexts: string[] = [];
  private readonly reply: TransportReply;

  constructor(reply: TransportReply) {
    this.reply = reply;
  }

  post(requestText: string): Promise<ActionTransportResponse> {
    this.requestTexts.push(requestText);
    return this.reply(requestText);
  }
}

function accepts(text: string): Promise<ActionTransportResponse> {
  return Promise.resolve({ ok: true, text });
}

test('encodes the command and passes an accepted outcome through', async () => {
  const transport = new FakeTransport(() => accepts('{"status":"accepted"}'));
  const sender = new ActionSender(transport, new ActionMessageCodec());

  assert.deepEqual(await sender.sendAction('gear-toggle'), ACCEPTED_OUTCOME);
  assert.deepEqual(transport.requestTexts, ['{"command":"gear-toggle"}']);
});

test('passes a refused outcome through', async () => {
  const transport = new FakeTransport(() => accepts('{"status":"refused","reason":"rate-limited"}'));
  const sender = new ActionSender(transport, new ActionMessageCodec());

  assert.deepEqual(await sender.sendAction('decouple-toggle'), {
    status: 'refused',
    reason: 'rate-limited',
  });
  assert.deepEqual(transport.requestTexts, ['{"command":"decouple-toggle"}']);
});

test('resolves failed for a non-ok response regardless of its text', async () => {
  for (const text of ['{"status":"accepted"}', 'Internal Server Error', '']) {
    const transport = new FakeTransport(() => Promise.resolve({ ok: false, text }));
    const sender = new ActionSender(transport, new ActionMessageCodec());

    assert.deepEqual(await sender.sendAction('gear-toggle'), FAILED_OUTCOME, text);
  }
});

test('resolves failed when the transport rejects', async () => {
  const transport = new FakeTransport(() => Promise.reject(new Error('network down')));
  const sender = new ActionSender(transport, new ActionMessageCodec());

  assert.deepEqual(await sender.sendAction('gear-toggle'), FAILED_OUTCOME);
});

test('resolves failed when the transport throws synchronously', async () => {
  const transport = new FakeTransport(() => {
    throw new Error('fetch is not available');
  });
  const sender = new ActionSender(transport, new ActionMessageCodec());

  assert.deepEqual(await sender.sendAction('gear-toggle'), FAILED_OUTCOME);
});

test('resolves failed for an invalid JSON outcome', async () => {
  const transport = new FakeTransport(() => accepts('{not json'));
  const sender = new ActionSender(transport, new ActionMessageCodec());

  assert.deepEqual(await sender.sendAction('gear-toggle'), FAILED_OUTCOME);
});

test('resolves failed for an unknown status or refusal reason', async () => {
  for (const text of [
    '{"status":"ok"}',
    '{"status":"refused","reason":"teapot"}',
    '{"status":"refused"}',
  ]) {
    const transport = new FakeTransport(() => accepts(text));
    const sender = new ActionSender(transport, new ActionMessageCodec());

    assert.deepEqual(await sender.sendAction('gear-toggle'), FAILED_OUTCOME, text);
  }
});
