import assert from 'node:assert/strict';
import test from 'node:test';
import StateMessageCodec from './StateMessageCodec.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import { createEmptyDeckState, type SlotAssignment } from '../../../Core/Deck/DeckState.js';
import {
  offlineGameState,
  onlineGameState,
  type OnlineGameState,
} from '../../../Core/Deck/GameState.js';

const codec = new StateMessageCodec();
const slotCount = DeckLayout.slotCount;

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(slotCount).fill(null);
}

function filledSlots(): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = 'gear';
  slots[slotCount - 1] = 'qdrive';
  return slots;
}

function messageWithState(state: unknown): Record<string, unknown> {
  return { type: 'state', state };
}

function offlineGameRecord(): Record<string, unknown> {
  return { connection: 'offline' };
}

function onlineGameRecord(): Record<string, unknown> {
  return {
    connection: 'online',
    actor: { operatorMode: 'mining' },
    vehicle: {
      gear: 'retracting',
      ifcsCoupled: false,
      hydrogenFuel: 0.25,
      quantumFuel: 0.1,
      quantumTravel: { phase: 'aligning', etaSeconds: 90, remainingDistanceM: 12_000_000 },
      doorsLocked: true,
    },
  };
}

function populatedOnlineGame(doorsLocked: boolean | null = true): OnlineGameState {
  return onlineGameState(
    { operatorMode: 'mining' },
    {
      gear: 'retracting',
      ifcsCoupled: false,
      hydrogenFuel: 0.25,
      quantumFuel: 0.1,
      quantumTravel: { phase: 'aligning', etaSeconds: 90, remainingDistanceM: 12_000_000 },
      doorsLocked,
    },
  );
}

function onlineGameWith(field: string, value: unknown): Record<string, unknown> {
  return { ...onlineGameRecord(), [field]: value };
}

function onlineGameWithActorField(field: string, value: unknown): Record<string, unknown> {
  return onlineGameWith('actor', { ...actorRecord(), [field]: value });
}

function onlineGameWithVehicleField(field: string, value: unknown): Record<string, unknown> {
  return onlineGameWith('vehicle', { ...vehicleRecord(), [field]: value });
}

function onlineGameWithQuantumTravelField(field: string, value: unknown): Record<string, unknown> {
  return onlineGameWithVehicleField('quantumTravel', { ...quantumTravelRecord(), [field]: value });
}

function actorRecord(): Record<string, unknown> {
  return (onlineGameRecord().actor as Record<string, unknown>);
}

function vehicleRecord(): Record<string, unknown> {
  return (onlineGameRecord().vehicle as Record<string, unknown>);
}

function quantumTravelRecord(): Record<string, unknown> {
  return (vehicleRecord().quantumTravel as Record<string, unknown>);
}

function stateWith(overrides: Record<string, unknown>): Record<string, unknown> {
  return { revision: 0, slots: emptySlots(), game: offlineGameRecord(), ...overrides };
}

function decodeMessage(message: object): void {
  codec.decode(JSON.stringify(message));
}

function assertRejectsGame(game: unknown): void {
  assert.throws(
    () => decodeMessage(messageWithState(stateWith({ game }))),
    Error,
    `expected game ${JSON.stringify(game)} to be rejected`,
  );
}

test('encode writes the state message shape', () => {
  const text = codec.encode(createEmptyDeckState());
  const expected = JSON.stringify({
    type: 'state',
    state: { revision: 0, slots: emptySlots(), game: offlineGameRecord() },
  });
  assert.equal(text, expected);
});

test('encode writes an offline game without actor or vehicle', () => {
  const text = codec.encode({ revision: 3, slots: filledSlots(), game: offlineGameState() });
  assert.equal(
    text,
    '{"type":"state","state":{"revision":3,"slots":["gear",null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,"qdrive"],"game":{"connection":"offline"}}}',
  );
});

test('encode and decode round trip an empty offline deck state', () => {
  const decoded = codec.decode(codec.encode(createEmptyDeckState()));
  assert.deepEqual(decoded, messageWithState(stateWith({})));
  assert.equal(decoded.state.game, offlineGameState());
});

test('encode and decode round trip a filled deck state with a copied slots array', () => {
  const state: DeckState = { revision: 7, slots: filledSlots(), game: offlineGameState() };
  const decoded = codec.decode(codec.encode(state));
  assert.equal(decoded.type, 'state');
  assert.equal(decoded.state.revision, 7);
  assert.deepEqual(decoded.state.slots, filledSlots());
  assert.notEqual(decoded.state.slots, state.slots);
  assert.deepEqual(decoded.state.game, offlineGameRecord());
});

test('encode and decode round trip a fully populated online deck state', () => {
  const game = populatedOnlineGame();
  const state: DeckState = { revision: 12, slots: filledSlots(), game };
  const decoded = codec.decode(codec.encode(state));
  assert.deepEqual(decoded, messageWithState(stateWith({ revision: 12, slots: filledSlots(), game })));
});

test('encode and decode round trip an online deck state with null fields', () => {
  const game = onlineGameState(
    { operatorMode: null },
    {
      gear: null,
      ifcsCoupled: null,
      hydrogenFuel: null,
      quantumFuel: null,
      quantumTravel: { phase: null, etaSeconds: null, remainingDistanceM: null },
      doorsLocked: null,
    },
  );
  const decoded = codec.decode(codec.encode({ revision: 1, slots: emptySlots(), game }));
  assert.deepEqual(decoded.state.game, game);
});

test('encode and decode round trip every doorsLocked value', () => {
  for (const doorsLocked of [true, false, null]) {
    const game = populatedOnlineGame(doorsLocked);
    const decoded = codec.decode(codec.encode({ revision: 1, slots: emptySlots(), game }));
    assert.deepEqual(decoded.state.game, game, String(doorsLocked));
  }
});

test('encode writes doorsLocked as the last vehicle field', () => {
  const state: DeckState = { revision: 1, slots: emptySlots(), game: populatedOnlineGame() };
  const message = JSON.parse(codec.encode(state)) as { state: { game: { vehicle: Record<string, unknown> } } };
  assert.deepEqual(Object.keys(message.state.game.vehicle), [
    'gear',
    'ifcsCoupled',
    'hydrogenFuel',
    'quantumFuel',
    'quantumTravel',
    'doorsLocked',
  ]);
});

test('decode rejects a missing or non-boolean doorsLocked value with the exact message', () => {
  const expected = 'State message field "game.vehicle.doorsLocked" must be null or a boolean.';
  for (const doorsLocked of [undefined, 0, 1, 'true', 'false', [], {}]) {
    assert.throws(
      () => decodeMessage(messageWithState(stateWith({ game: onlineGameWithVehicleField('doorsLocked', doorsLocked) }))),
      { message: expected },
      String(doorsLocked),
    );
  }
});

test('encode and decode round trip an online deck state without actor and vehicle', () => {
  const game = onlineGameState(null, null);
  const decoded = codec.decode(codec.encode({ revision: 1, slots: emptySlots(), game }));
  assert.deepEqual(decoded.state.game, game);
});

test('decode ignores unknown extra fields in the game section', () => {
  const game = {
    ...onlineGameRecord(),
    protocolVersion: 4,
    actor: { ...actorRecord(), health: 100 },
    vehicle: { ...vehicleRecord(), shield: 0.5, quantumTravel: { ...quantumTravelRecord(), speed: 10 } },
  };
  const decoded = codec.decode(JSON.stringify(messageWithState(stateWith({ game }))));
  assert.deepEqual(decoded.state.game, populatedOnlineGame());
});

test('decode rejects text that is not valid JSON', () => {
  assert.throws(() => codec.decode('{not json'), Error);
});

test('decode keeps the parser error as cause of its invalid JSON error', () => {
  assert.throws(
    () => codec.decode('{not json'),
    (error: unknown) =>
      error instanceof Error && error.message === 'State message is not valid JSON.' && error.cause instanceof SyntaxError,
  );
});

test('decode rejects a value that is not an object', () => {
  assert.throws(() => codec.decode('42'), Error);
  assert.throws(() => codec.decode('null'), Error);
  assert.throws(() => codec.decode('[{"type":"state"}]'), Error);
});

test('decode rejects a message whose type is not state', () => {
  assert.throws(() => decodeMessage({ type: 'other', state: stateWith({}) }), Error);
  assert.throws(() => decodeMessage({ state: stateWith({}) }), Error);
});

test('decode rejects a missing or non-object state', () => {
  assert.throws(() => decodeMessage({ type: 'state' }), Error);
  assert.throws(() => decodeMessage(messageWithState('nope')), Error);
  assert.throws(() => decodeMessage(messageWithState(null)), Error);
});

test('decode rejects a revision that is not a non-negative safe integer', () => {
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: -1 }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: 1.5 }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: '1' }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: undefined }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ revision: Number.MAX_SAFE_INTEGER + 1 }))), Error);
});

test('decode rejects slots that are not an array', () => {
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: 'none' }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: null }))), Error);
});

test('decode rejects slots with a length other than 21', () => {
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: new Array(20).fill(null) }))), Error);
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: new Array(22).fill(null) }))), Error);
});

test('decode rejects a slot entry that is neither null nor a non-empty string', () => {
  const withNumber = emptySlots();
  withNumber[3] = 42 as unknown as SlotAssignment;
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: withNumber }))), Error);
  const withEmpty = emptySlots();
  withEmpty[3] = '';
  assert.throws(() => decodeMessage(messageWithState(stateWith({ slots: withEmpty }))), Error);
});

test('decode rejects a missing or non-object game', () => {
  assert.throws(() => decodeMessage(messageWithState({ revision: 0, slots: emptySlots() })), Error);
  assertRejectsGame(null);
  assertRejectsGame('offline');
  assertRejectsGame([]);
});

test('decode rejects a connection that is neither offline nor online', () => {
  assertRejectsGame({ connection: 'demo' });
  assertRejectsGame({});
  assertRejectsGame({ connection: null });
});

test('decode rejects an offline game that carries actor or vehicle', () => {
  assertRejectsGame({ connection: 'offline', actor: null });
  assertRejectsGame({ connection: 'offline', vehicle: null });
  assertRejectsGame({ connection: 'offline', actor: { operatorMode: null }, vehicle: null });
});

test('decode rejects an online game without actor or vehicle', () => {
  assertRejectsGame({ connection: 'online', vehicle: null });
  assertRejectsGame({ connection: 'online', actor: null });
  assertRejectsGame({ connection: 'online' });
});

test('decode rejects an online game whose actor or vehicle is neither null nor an object', () => {
  assertRejectsGame(onlineGameWith('actor', 'pilot'));
  assertRejectsGame(onlineGameWith('actor', []));
  assertRejectsGame(onlineGameWith('vehicle', 3));
  assertRejectsGame(onlineGameWith('vehicle', []));
});

test('decode rejects an operator mode that is not null or a known mode', () => {
  assertRejectsGame(onlineGameWithActorField('operatorMode', 'pilot'));
  assertRejectsGame(onlineGameWithActorField('operatorMode', 3));
  assertRejectsGame(onlineGameWithActorField('operatorMode', undefined));
});

test('decode rejects a gear state that is not null or a known deployment', () => {
  assertRejectsGame(onlineGameWithVehicleField('gear', 'up'));
  assertRejectsGame(onlineGameWithVehicleField('gear', 2));
  assertRejectsGame(onlineGameWithVehicleField('gear', undefined));
});

test('decode rejects an ifcsCoupled flag that is not null or a boolean', () => {
  assertRejectsGame(onlineGameWithVehicleField('ifcsCoupled', 1));
  assertRejectsGame(onlineGameWithVehicleField('ifcsCoupled', 'true'));
  assertRejectsGame(onlineGameWithVehicleField('ifcsCoupled', undefined));
});

test('decode rejects fuel values that are not null or finite numbers', () => {
  assertRejectsGame(onlineGameWithVehicleField('hydrogenFuel', '0.5'));
  assertRejectsGame(onlineGameWithVehicleField('hydrogenFuel', undefined));
  assertRejectsGame(onlineGameWithVehicleField('quantumFuel', true));
  assertRejectsGame(onlineGameWithVehicleField('quantumFuel', '0.5'));
});

test('decode rejects a quantum travel value that is not null or an object', () => {
  assertRejectsGame(onlineGameWithVehicleField('quantumTravel', 'traveling'));
  assertRejectsGame(onlineGameWithVehicleField('quantumTravel', []));
  assertRejectsGame(onlineGameWithVehicleField('quantumTravel', undefined));
});

test('decode rejects a quantum travel phase that is not null or a known phase', () => {
  assertRejectsGame(onlineGameWithQuantumTravelField('phase', 3));
  assertRejectsGame(onlineGameWithQuantumTravelField('phase', 'warp'));
  assertRejectsGame(onlineGameWithQuantumTravelField('phase', undefined));
});

test('decode rejects quantum travel values that are not null or finite numbers', () => {
  assertRejectsGame(onlineGameWithQuantumTravelField('etaSeconds', '42'));
  assertRejectsGame(onlineGameWithQuantumTravelField('etaSeconds', false));
  assertRejectsGame(onlineGameWithQuantumTravelField('remainingDistanceM', '8390000'));
  assertRejectsGame(onlineGameWithQuantumTravelField('remainingDistanceM', undefined));
});
