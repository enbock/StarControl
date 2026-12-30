import assert from 'node:assert/strict';
import test from 'node:test';
import type DeckState from '../../../Core/Deck/DeckState.js';
import type { SlotAssignment, Unsubscribe } from '../../../Core/Deck/DeckState.js';
import { offlineGameState } from '../../../Core/Deck/GameState.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import StateMessageCodec from '../StateMessageCodec/StateMessageCodec.js';
import DeckStateMirror from './DeckStateMirror.js';

const SLOT_COUNT = DeckLayout.slotCount;

interface MirrorFixture {
  readonly codec: StateMessageCodec;
  readonly mirror: DeckStateMirror;
}

function createMirror(): MirrorFixture {
  const codec = new StateMessageCodec();
  return { codec, mirror: new DeckStateMirror(codec) };
}

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(SLOT_COUNT).fill(null);
}

function slotsWithFirst(buttonTypeId: string): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = buttonTypeId;
  return slots;
}

function snapshotText(codec: StateMessageCodec, revision: number, slots: SlotAssignment[]): string {
  return codec.encode({ revision, slots, game: offlineGameState() });
}

function captureThrown(run: () => void): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

test('readState is undefined before the first received message', () => {
  const { mirror } = createMirror();

  assert.equal(mirror.readState(), undefined);
});

test('receive stores the decoded state and notifies a subscriber', () => {
  const { codec, mirror } = createMirror();
  const received: DeckState[] = [];
  mirror.subscribe((state) => received.push(state));

  mirror.receive(snapshotText(codec, 0, emptySlots()));

  assert.deepEqual(mirror.readState(), { revision: 0, slots: emptySlots(), game: offlineGameState() });
  assert.deepEqual(received, [{ revision: 0, slots: emptySlots(), game: offlineGameState() }]);
});

test('a second snapshot replaces the stored state and notifies again', () => {
  const { codec, mirror } = createMirror();
  const received: number[] = [];
  mirror.subscribe((state) => received.push(state.revision));

  mirror.receive(snapshotText(codec, 0, emptySlots()));
  mirror.receive(snapshotText(codec, 1, slotsWithFirst('gear')));

  assert.deepEqual(mirror.readState(), { revision: 1, slots: slotsWithFirst('gear'), game: offlineGameState() });
  assert.deepEqual(received, [0, 1]);
});

test('a lower revision still replaces the stored state and notifies', () => {
  const { codec, mirror } = createMirror();
  const received: number[] = [];
  mirror.subscribe((state) => received.push(state.revision));

  mirror.receive(snapshotText(codec, 5, slotsWithFirst('gear')));
  mirror.receive(snapshotText(codec, 0, emptySlots()));

  assert.deepEqual(mirror.readState(), { revision: 0, slots: emptySlots(), game: offlineGameState() });
  assert.deepEqual(received, [5, 0]);
});

test('the returned unsubscribe stops further notifications', () => {
  const { codec, mirror } = createMirror();
  const received: number[] = [];
  const unsubscribe = mirror.subscribe((state) => received.push(state.revision));

  mirror.receive(snapshotText(codec, 0, emptySlots()));
  unsubscribe();
  mirror.receive(snapshotText(codec, 1, emptySlots()));

  assert.deepEqual(received, [0]);
});

test('a listener that unsubscribes itself inside a notification does not stop the other listener', () => {
  const { codec, mirror } = createMirror();
  const received: string[] = [];
  let unsubscribeSelf: Unsubscribe = () => undefined;
  unsubscribeSelf = mirror.subscribe((state) => {
    received.push(`self:${state.revision}`);
    unsubscribeSelf();
  });
  mirror.subscribe((state) => received.push(`other:${state.revision}`));

  mirror.receive(snapshotText(codec, 0, emptySlots()));
  mirror.receive(snapshotText(codec, 1, slotsWithFirst('gear')));

  assert.deepEqual(received, ['self:0', 'other:0', 'other:1']);
});

test('a throwing listener does not stop the others and receive throws one AggregateError after all ran', () => {
  const { codec, mirror } = createMirror();
  const received: number[] = [];
  const firstError = new Error('first listener failed');
  const secondError = new Error('second listener failed');
  mirror.subscribe(() => {
    throw firstError;
  });
  mirror.subscribe((state) => received.push(state.revision));
  mirror.subscribe(() => {
    throw secondError;
  });

  const thrown = captureThrown(() => mirror.receive(snapshotText(codec, 1, emptySlots())));

  assert.ok(thrown instanceof AggregateError);
  assert.deepEqual(thrown.errors, [firstError, secondError]);
  assert.deepEqual(received, [1]);
  assert.equal(mirror.readState()?.revision, 1);
});

test('invalid payloads throw and leave the previous state and the subscribers untouched', () => {
  const { codec, mirror } = createMirror();
  const received: number[] = [];
  mirror.subscribe((state) => received.push(state.revision));
  mirror.receive(snapshotText(codec, 3, slotsWithFirst('gear')));
  const invalidTexts = [
    '{not json',
    JSON.stringify({ type: 'other', state: { revision: 0, slots: emptySlots(), game: offlineGameState() } }),
    codec.encode({ revision: 0, slots: emptySlots().slice(1), game: offlineGameState() }),
  ];

  for (const text of invalidTexts) {
    assert.throws(() => mirror.receive(text), Error);
  }

  assert.deepEqual(mirror.readState(), { revision: 3, slots: slotsWithFirst('gear'), game: offlineGameState() });
  assert.deepEqual(received, [3]);
});
