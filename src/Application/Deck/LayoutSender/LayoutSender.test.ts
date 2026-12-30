import assert from 'node:assert/strict';
import test from 'node:test';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { encodeLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import type LayoutTransport from '../../../Core/Deck/LayoutTransport.js';
import LayoutSender from './LayoutSender.js';

type PutReply = (requestText: string) => Promise<boolean>;

class FakeLayoutTransport implements LayoutTransport {
  readonly requestTexts: string[] = [];
  private readonly reply: PutReply;

  constructor(reply: PutReply) {
    this.reply = reply;
  }

  put(requestText: string): Promise<boolean> {
    this.requestTexts.push(requestText);
    return this.reply(requestText);
  }
}

function slotsOf(...assigned: readonly (string | null)[]): SlotAssignment[] {
  return [...assigned, ...new Array<SlotAssignment>(DeckLayout.slotCount - assigned.length).fill(null)];
}

test('resolves saved and puts the encoded layout document', async () => {
  const slots = slotsOf('quantum-travel', 'gear-toggle');
  const transport = new FakeLayoutTransport(() => Promise.resolve(true));
  const sender = new LayoutSender(transport);

  assert.equal(await sender.saveLayout(slots), 'saved');
  assert.deepEqual(transport.requestTexts, [encodeLayoutDocument(slots)]);
  assert.deepEqual(JSON.parse(transport.requestTexts[0] ?? ''), {
    slots: ['quantum-travel', 'gear-toggle', ...new Array<SlotAssignment>(13).fill(null)],
  });
});

test('resolves failed when the transport answers false', async () => {
  const transport = new FakeLayoutTransport(() => Promise.resolve(false));
  const sender = new LayoutSender(transport);

  assert.equal(await sender.saveLayout(slotsOf('gear-toggle')), 'failed');
  assert.equal(transport.requestTexts.length, 1);
});

test('resolves failed when the transport rejects', async () => {
  const transport = new FakeLayoutTransport(() => Promise.reject(new Error('network down')));
  const sender = new LayoutSender(transport);

  assert.equal(await sender.saveLayout(slotsOf('gear-toggle')), 'failed');
});

test('resolves failed without a request for an invalid slots array', async () => {
  const transport = new FakeLayoutTransport(() => Promise.resolve(true));
  const sender = new LayoutSender(transport);

  assert.equal(await sender.saveLayout([null, null]), 'failed');
  assert.deepEqual(transport.requestTexts, []);
});
