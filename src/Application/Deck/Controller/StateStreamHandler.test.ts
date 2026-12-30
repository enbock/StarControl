import assert from 'node:assert/strict';
import test from 'node:test';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import { createEmptyDeckState, type SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { offlineGameState } from '../../../Core/Deck/GameState.js';
import type StateSocket from '../../../Core/Web/StateSocket.js';
import StateMessageCodec from '../StateMessageCodec/StateMessageCodec.js';
import StateStreamHandler from './StateStreamHandler.js';

const slotCount = DeckLayout.slotCount;

class RecordingSocket implements StateSocket {
  readonly sentTexts: string[] = [];
  closeCount = 0;
  failSends = false;
  failClose = false;

  send(text: string): void {
    if (this.failSends) {
      throw new Error('send failed');
    }
    this.sentTexts.push(text);
  }

  close(): void {
    this.closeCount += 1;
    if (this.failClose) {
      throw new Error('close failed');
    }
  }
}

interface StreamFixture {
  readonly store: DeckStateStore;
  readonly codec: StateMessageCodec;
  readonly handler: StateStreamHandler;
}

function createStream(): StreamFixture {
  const store = new DeckStateStore();
  const codec = new StateMessageCodec();
  return { store, codec, handler: new StateStreamHandler(store, codec) };
}

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(slotCount).fill(null);
}

function slotsWithFirst(buttonTypeId: string): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = buttonTypeId;
  return slots;
}

function lastSentText(socket: RecordingSocket): string {
  const text = socket.sentTexts.at(-1);
  assert.ok(text !== undefined, 'expected the socket to have received a message');
  return text;
}

function decodedState(codec: StateMessageCodec, socket: RecordingSocket): unknown {
  return codec.decode(lastSentText(socket)).state;
}

test('opened sends exactly one snapshot message with the empty deck state', () => {
  const { codec, handler } = createStream();
  const socket = new RecordingSocket();

  handler.opened(socket);

  assert.equal(socket.sentTexts.length, 1);
  assert.deepEqual(codec.decode(lastSentText(socket)), {
    type: 'state',
    state: createEmptyDeckState(),
  });
});

test('each opened socket gets its own snapshot and every socket receives the next change with the same text', () => {
  const { store, codec, handler } = createStream();
  const first = new RecordingSocket();
  const second = new RecordingSocket();

  handler.opened(first);
  handler.opened(second);

  assert.equal(first.sentTexts.length, 1);
  assert.equal(second.sentTexts.length, 1);
  assert.deepEqual(decodedState(codec, second), {
    revision: 0,
    slots: emptySlots(),
    game: offlineGameState(),
  });

  store.changeSlots(slotsWithFirst('gear'));

  assert.equal(first.sentTexts.length, 2);
  assert.equal(second.sentTexts.length, 2);
  assert.equal(lastSentText(first), lastSentText(second));
  assert.deepEqual(decodedState(codec, first), {
    revision: 1,
    slots: slotsWithFirst('gear'),
    game: offlineGameState(),
  });
});

test('a closed socket receives no further change while the other socket still does', () => {
  const { store, codec, handler } = createStream();
  const leaving = new RecordingSocket();
  const staying = new RecordingSocket();
  handler.opened(leaving);
  handler.opened(staying);

  handler.closed(leaving);
  store.changeSlots(slotsWithFirst('gear'));

  assert.equal(leaving.sentTexts.length, 1);
  assert.equal(staying.sentTexts.length, 2);
  assert.deepEqual(decodedState(codec, staying), {
    revision: 1,
    slots: slotsWithFirst('gear'),
    game: offlineGameState(),
  });
});

test('a socket whose send throws is closed and skipped while the other sockets receive the snapshot', () => {
  const { store, codec, handler } = createStream();
  const failing = new RecordingSocket();
  const staying = new RecordingSocket();
  handler.opened(failing);
  handler.opened(staying);
  failing.failSends = true;
  failing.failClose = true;

  store.changeSlots(slotsWithFirst('gear'));

  assert.equal(staying.sentTexts.length, 2);
  assert.deepEqual(decodedState(codec, staying), {
    revision: 1,
    slots: slotsWithFirst('gear'),
    game: offlineGameState(),
  });
  assert.equal(failing.sentTexts.length, 1);
  assert.equal(failing.closeCount, 1);

  handler.closed(failing);
  store.changeSlots(slotsWithFirst('decouple'));

  assert.equal(failing.sentTexts.length, 1);
  assert.equal(failing.closeCount, 1);
  assert.equal(staying.sentTexts.length, 3);
  assert.deepEqual(decodedState(codec, staying), {
    revision: 2,
    slots: slotsWithFirst('decouple'),
    game: offlineGameState(),
  });
});

test('a socket opened after a change receives the current state', () => {
  const { store, codec, handler } = createStream();
  store.changeSlots(slotsWithFirst('decouple'));

  const socket = new RecordingSocket();
  handler.opened(socket);

  assert.equal(socket.sentTexts.length, 1);
  assert.deepEqual(decodedState(codec, socket), {
    revision: 1,
    slots: slotsWithFirst('decouple'),
    game: offlineGameState(),
  });
});
