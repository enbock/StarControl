import assert from 'node:assert/strict';
import test from 'node:test';
import type DeckState from '../../../Core/Deck/DeckState.js';
import type { SlotAssignment, Unsubscribe } from '../../../Core/Deck/DeckState.js';
import type StateStreamConnection from '../../../Core/Web/StateStreamConnection.js';
import { offlineGameState } from '../../../Core/Deck/GameState.js';
import StateMessageCodec from '../StateMessageCodec/StateMessageCodec.js';
import DeckStateMirror from './DeckStateMirror.js';

const SLOT_COUNT = 15;

class FakeStateStreamConnection implements StateStreamConnection {
  readonly calls: string[] = [];
  private listener: ((text: string) => void) | undefined;

  onMessage(listener: (text: string) => void): void {
    this.calls.push('onMessage');
    this.listener = listener;
  }

  connect(): void {
    this.calls.push('connect');
  }

  close(): void {
    this.calls.push('close');
  }

  deliver(text: string): void {
    assert.ok(this.listener !== undefined, 'expected the mirror to register a message listener');
    this.listener(text);
  }
}

interface MirrorFixture {
  readonly connection: FakeStateStreamConnection;
  readonly codec: StateMessageCodec;
  readonly mirror: DeckStateMirror;
}

function createMirror(): MirrorFixture {
  const connection = new FakeStateStreamConnection();
  const codec = new StateMessageCodec();
  return { connection, codec, mirror: new DeckStateMirror(connection, codec) };
}

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(SLOT_COUNT).fill(null);
}

function slotsWithFirst(buttonTypeId: string): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = buttonTypeId;
  return slots;
}

test('start registers the message listener before it connects', () => {
  const { connection, mirror } = createMirror();

  mirror.start();

  assert.deepEqual(connection.calls, ['onMessage', 'connect']);
});

test('readState is undefined before the first message', () => {
  const { mirror } = createMirror();

  mirror.start();

  assert.equal(mirror.readState(), undefined);
});

test('a snapshot text stores the decoded state and notifies a subscriber, a second snapshot replaces it', () => {
  const { connection, codec, mirror } = createMirror();
  const received: DeckState[] = [];
  mirror.subscribe((state) => received.push(state));

  mirror.start();
  connection.deliver(codec.encode({ revision: 0, slots: emptySlots(), game: offlineGameState() }));

  assert.deepEqual(mirror.readState(), { revision: 0, slots: emptySlots(), game: offlineGameState() });
  assert.deepEqual(received, [{ revision: 0, slots: emptySlots(), game: offlineGameState() }]);

  connection.deliver(codec.encode({ revision: 1, slots: slotsWithFirst('gear'), game: offlineGameState() }));

  assert.deepEqual(mirror.readState(), { revision: 1, slots: slotsWithFirst('gear'), game: offlineGameState() });
  assert.deepEqual(received, [
    { revision: 0, slots: emptySlots(), game: offlineGameState() },
    { revision: 1, slots: slotsWithFirst('gear'), game: offlineGameState() },
  ]);
});

test('a lower revision still replaces the state and notifies', () => {
  const { connection, codec, mirror } = createMirror();
  const received: number[] = [];
  mirror.subscribe((state) => received.push(state.revision));

  mirror.start();
  connection.deliver(codec.encode({ revision: 5, slots: slotsWithFirst('gear'), game: offlineGameState() }));
  connection.deliver(codec.encode({ revision: 0, slots: emptySlots(), game: offlineGameState() }));

  assert.deepEqual(mirror.readState(), { revision: 0, slots: emptySlots(), game: offlineGameState() });
  assert.deepEqual(received, [5, 0]);
});

test('the returned unsubscribe stops further notifications', () => {
  const { connection, codec, mirror } = createMirror();
  const received: number[] = [];
  const unsubscribe = mirror.subscribe((state) => received.push(state.revision));

  mirror.start();
  connection.deliver(codec.encode({ revision: 0, slots: emptySlots(), game: offlineGameState() }));
  unsubscribe();
  connection.deliver(codec.encode({ revision: 1, slots: emptySlots(), game: offlineGameState() }));

  assert.deepEqual(received, [0]);
});

test('unsubscribing one listener inside a notification does not stop the other listener', () => {
  const { connection, codec, mirror } = createMirror();
  const received: string[] = [];
  let unsubscribeSelf: Unsubscribe = () => undefined;
  unsubscribeSelf = mirror.subscribe((state) => {
    received.push(`self:${state.revision}`);
    unsubscribeSelf();
  });
  mirror.subscribe((state) => received.push(`other:${state.revision}`));

  mirror.start();
  connection.deliver(codec.encode({ revision: 0, slots: emptySlots(), game: offlineGameState() }));
  connection.deliver(codec.encode({ revision: 1, slots: slotsWithFirst('gear'), game: offlineGameState() }));

  assert.deepEqual(received, ['self:0', 'other:0', 'other:1']);
});

test('an invalid payload makes the message listener throw', () => {
  const codec = new StateMessageCodec();
  const invalidTexts = [
    '{not json',
    JSON.stringify({ type: 'other', state: { revision: 0, slots: emptySlots(), game: offlineGameState() } }),
    codec.encode({ revision: 0, slots: emptySlots().slice(1), game: offlineGameState() }),
  ];

  for (const text of invalidTexts) {
    const connection = new FakeStateStreamConnection();
    const mirror = new DeckStateMirror(connection, codec);
    mirror.start();

    assert.throws(() => connection.deliver(text), Error);
  }
});
