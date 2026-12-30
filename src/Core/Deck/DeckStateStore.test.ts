import assert from 'node:assert/strict';
import test from 'node:test';
import DeckStateStore from './DeckStateStore.js';
import DeckLayout from './DeckLayout.js';
import type DeckState from './DeckState.js';
import { createEmptyDeckState, type SlotAssignment } from './DeckState.js';
import type { OperatorMode } from './ActorGameState.js';
import type { GearDeployment, QuantumTravelState } from './VehicleGameState.js';
import { offlineGameState, onlineGameState, type GameState, type OnlineGameState } from './GameState.js';

const slotCount = DeckLayout.slotCount;

function emptySlots(): SlotAssignment[] {
  return new Array<SlotAssignment>(slotCount).fill(null);
}

function slotsWithFirst(buttonTypeId: string): SlotAssignment[] {
  const slots = emptySlots();
  slots[0] = buttonTypeId;
  return slots;
}

function travellingQuantumTravel(): QuantumTravelState {
  return { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000 };
}

function onlineGame(
  quantumTravel: QuantumTravelState | null = travellingQuantumTravel(),
  doorsLocked: boolean | null = null,
): OnlineGameState {
  return onlineGameState(
    { operatorMode: 'flight' },
    {
      gear: 'deployed',
      ifcsCoupled: true,
      hydrogenFuel: 0.75,
      quantumFuel: 0.5,
      quantumTravel,
      doorsLocked,
    },
  );
}

function readOnlineGame(store: DeckStateStore): OnlineGameState {
  const { game } = store.readState();
  if (game.connection !== 'online') {
    throw new Error('Expected the stored game state to be online.');
  }
  return game;
}

test('createEmptyDeckState returns revision 0 with 21 empty slots', () => {
  const state = createEmptyDeckState();
  assert.equal(state.revision, 0);
  assert.equal(state.slots.length, slotCount);
  assert.ok(state.slots.every((slot) => slot === null));
});

test('a new store starts with an empty frozen deck state', () => {
  const store = new DeckStateStore();
  const state = store.readState();
  assert.deepEqual(state, createEmptyDeckState());
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.slots));
});

test('createEmptyDeckState returns a frozen state with frozen slots', () => {
  const state = createEmptyDeckState();
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.slots));
});

test('createEmptyDeckState carries the frozen offline game state', () => {
  const state = createEmptyDeckState();
  assert.equal(state.game, offlineGameState());
  assert.ok(Object.isFrozen(state.game));
});

test('changeSlots stores a copied frozen state and increments the revision', () => {
  const store = new DeckStateStore();
  const slots = slotsWithFirst('gear');
  store.changeSlots(slots);
  slots[0] = 'decouple';
  const state = store.readState();
  assert.equal(state.revision, 1);
  assert.equal(state.slots[0], 'gear');
  assert.ok(Object.isFrozen(state));
  assert.ok(Object.isFrozen(state.slots));
});

test('readState returns the new snapshot after a change', () => {
  const store = new DeckStateStore();
  const initial = store.readState();
  store.changeSlots(slotsWithFirst('gear'));
  assert.notEqual(store.readState(), initial);
  assert.equal(store.readState().revision, 1);
});

test('changeSlots notifies each subscriber once with the new state', () => {
  const store = new DeckStateStore();
  const firstNotifications: DeckState[] = [];
  const secondNotifications: DeckState[] = [];
  store.subscribe((state) => firstNotifications.push(state));
  store.subscribe((state) => secondNotifications.push(state));
  store.changeSlots(slotsWithFirst('gear'));
  const newState = store.readState();
  assert.equal(firstNotifications.length, 1);
  assert.equal(secondNotifications.length, 1);
  assert.equal(firstNotifications[0], newState);
  assert.equal(secondNotifications[0], newState);
});

test('changeSlots rejects a slot count other than 21 without changing state', () => {
  const store = new DeckStateStore();
  const initialState = store.readState();
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));
  assert.throws(() => store.changeSlots(new Array<SlotAssignment>(20).fill(null)), Error);
  assert.throws(() => store.changeSlots(new Array<SlotAssignment>(22).fill(null)), Error);
  assert.equal(store.readState(), initialState);
  assert.equal(store.readState().revision, 0);
  assert.equal(notifications.length, 0);
});

test('changeSlots rejects an empty button type id without changing state', () => {
  const store = new DeckStateStore();
  const slots = emptySlots();
  slots[2] = '';
  assert.throws(() => store.changeSlots(slots), Error);
  assert.equal(store.readState().revision, 0);
  assert.ok(store.readState().slots.every((slot) => slot === null));
});

test('changeSlots rejects an entry that is neither null nor a string', () => {
  const store = new DeckStateStore();
  const slots = emptySlots();
  slots[4] = 42 as unknown as SlotAssignment;
  assert.throws(() => store.changeSlots(slots), Error);
  assert.equal(store.readState().revision, 0);
  assert.ok(store.readState().slots.every((slot) => slot === null));
});

test('unsubscribe stops notifications to the removed listener only', () => {
  const store = new DeckStateStore();
  const removedNotifications: DeckState[] = [];
  const remainingNotifications: DeckState[] = [];
  const unsubscribe = store.subscribe((state) => removedNotifications.push(state));
  store.subscribe((state) => remainingNotifications.push(state));
  unsubscribe();
  store.changeSlots(slotsWithFirst('gear'));
  assert.equal(removedNotifications.length, 0);
  assert.equal(remainingNotifications.length, 1);
});

test('subscribing the same listener twice notifies it twice and each unsubscribe removes one registration', () => {
  const store = new DeckStateStore();
  const notifications: DeckState[] = [];
  const listener = (state: DeckState): void => {
    notifications.push(state);
  };
  const unsubscribeFirst = store.subscribe(listener);
  const unsubscribeSecond = store.subscribe(listener);
  store.changeSlots(slotsWithFirst('gear'));
  assert.equal(notifications.length, 2);
  unsubscribeFirst();
  store.changeSlots(slotsWithFirst('decouple'));
  assert.equal(notifications.length, 3);
  unsubscribeSecond();
  store.changeSlots(slotsWithFirst('gear'));
  assert.equal(notifications.length, 3);
});

test('a throwing listener does not stop the other listeners and the failure is rethrown as AggregateError', () => {
  const store = new DeckStateStore();
  const failure = new Error('listener failed');
  const received: DeckState[] = [];
  store.subscribe(() => {
    throw failure;
  });
  store.subscribe((state) => received.push(state));

  assert.throws(
    () => store.changeSlots(slotsWithFirst('gear')),
    (error: unknown) => error instanceof AggregateError && error.errors.includes(failure),
  );

  assert.equal(store.readState().revision, 1);
  assert.deepEqual(received, [store.readState()]);
});

test('listeners are notified again on the next change after a listener failure', () => {
  const store = new DeckStateStore();
  let failing = true;
  store.subscribe(() => {
    if (failing) {
      throw new Error('listener failed');
    }
  });
  const received: DeckState[] = [];
  store.subscribe((state) => received.push(state));

  assert.throws(() => store.changeSlots(slotsWithFirst('gear')), AggregateError);
  failing = false;
  store.changeSlots(slotsWithFirst('decouple'));

  assert.equal(store.readState().revision, 2);
  assert.deepEqual(received.map((state) => state.revision), [1, 2]);
});

test('a listener that unsubscribes while being notified does not break the other listeners', () => {
  const store = new DeckStateStore();
  const received: string[] = [];
  const unsubscribeSelf = store.subscribe(() => {
    received.push('self-unsubscribing');
    unsubscribeSelf();
  });
  store.subscribe(() => received.push('remaining'));
  store.changeSlots(slotsWithFirst('gear'));
  store.changeSlots(slotsWithFirst('decouple'));
  assert.deepEqual(received, ['self-unsubscribing', 'remaining', 'remaining']);
});

test('changeGame stores an online game with the next revision and notifies once', () => {
  const store = new DeckStateStore();
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));

  store.changeGame(onlineGame());

  const state = store.readState();
  assert.equal(state.revision, 1);
  assert.deepEqual(state.game, onlineGame());
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0], state);
});

test('changeGame with an identical game leaves revision and subscribers untouched', () => {
  const store = new DeckStateStore();
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));

  store.changeGame(offlineGameState());
  assert.equal(store.readState().revision, 0);
  assert.equal(notifications.length, 0);

  store.changeGame(onlineGame());
  const unchanged = store.readState();
  store.changeGame(onlineGame());

  assert.equal(store.readState(), unchanged);
  assert.equal(store.readState().revision, 1);
  assert.equal(notifications.length, 1);
});

test('changeGame counts a nested quantum travel difference as a change', () => {
  const store = new DeckStateStore();
  store.changeGame(onlineGame());

  store.changeGame(onlineGame({ ...travellingQuantumTravel(), etaSeconds: 41 }));

  const state = store.readState();
  assert.equal(state.revision, 2);
  assert.equal(readOnlineGame(store).vehicle?.quantumTravel?.etaSeconds, 41);
});

test('changeGame counts a doorsLocked difference as a change and stores the frozen value', () => {
  const store = new DeckStateStore();
  store.changeGame(onlineGame());
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));

  store.changeGame(onlineGame(travellingQuantumTravel(), true));

  const state = store.readState();
  assert.equal(state.revision, 2);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0], state);
  assert.equal(readOnlineGame(store).vehicle?.doorsLocked, true);
  assert.ok(Object.isFrozen(readOnlineGame(store).vehicle));
});

test('changeGame with the offline state clears actor and vehicle', () => {
  const store = new DeckStateStore();
  store.changeGame(onlineGame());
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));

  store.changeGame(offlineGameState());

  const state = store.readState();
  assert.equal(state.revision, 2);
  assert.equal(state.game, offlineGameState());
  assert.equal(Object.hasOwn(state.game, 'actor'), false);
  assert.equal(Object.hasOwn(state.game, 'vehicle'), false);
  assert.equal(notifications.length, 1);
});

test('changeGame rejects an invalid game shape and leaves the state unchanged', () => {
  const store = new DeckStateStore();
  const initialState = store.readState();
  const notifications: DeckState[] = [];
  store.subscribe((state) => notifications.push(state));
  const invalidGames: readonly unknown[] = [
    { connection: 'demo' },
    { connection: 'offline', actor: null },
    { connection: 'offline', vehicle: null },
    { connection: 'online' },
    { connection: 'online', actor: null },
    { connection: 'online', actor: null, vehicle: 'none' },
    { connection: 'online', actor: [], vehicle: null },
    null,
  ];

  for (const game of invalidGames) {
    assert.throws(() => store.changeGame(game as GameState), Error);
  }

  assert.equal(store.readState(), initialState);
  assert.equal(notifications.length, 0);
  store.changeGame(onlineGame());
  assert.equal(store.readState().revision, 1);
});

test('changeGame freezes copies of the game and keeps the caller objects independent', () => {
  const store = new DeckStateStore();
  const quantumTravel = {
    phase: 'traveling' as const,
    etaSeconds: 42 as number | null,
    remainingDistanceM: 8_390_000 as number | null,
  };
  const vehicle = {
    gear: 'deployed' as GearDeployment | null,
    ifcsCoupled: true as boolean | null,
    hydrogenFuel: 0.75 as number | null,
    quantumFuel: 0.5 as number | null,
    quantumTravel: quantumTravel as QuantumTravelState | null,
    doorsLocked: null as boolean | null,
  };
  const actor = { operatorMode: 'flight' as OperatorMode | null };
  const game = { connection: 'online' as const, actor, vehicle };

  store.changeGame(game);
  const storedState = store.readState();
  const storedGame = readOnlineGame(store);

  assert.notEqual(storedGame, game);
  assert.notEqual(storedGame.actor, actor);
  assert.notEqual(storedGame.vehicle, vehicle);
  assert.notEqual(storedGame.vehicle?.quantumTravel, quantumTravel);
  assert.ok(Object.isFrozen(storedGame));
  assert.ok(Object.isFrozen(storedGame.actor));
  assert.ok(Object.isFrozen(storedGame.vehicle));
  assert.ok(Object.isFrozen(storedGame.vehicle?.quantumTravel));
  assert.ok(!Object.isFrozen(game));
  assert.ok(!Object.isFrozen(actor));
  assert.ok(!Object.isFrozen(vehicle));
  assert.ok(!Object.isFrozen(quantumTravel));

  actor.operatorMode = 'combat';
  vehicle.gear = 'retracted';
  quantumTravel.etaSeconds = 1;
  vehicle.quantumTravel = null;

  assert.deepEqual(storedGame, onlineGame());
  assert.deepEqual(storedState.game, onlineGame());
});

test('changeSlots keeps the current game state', () => {
  const store = new DeckStateStore();
  store.changeGame(onlineGame());

  store.changeSlots(slotsWithFirst('gear'));

  const state = store.readState();
  assert.equal(state.revision, 2);
  assert.equal(state.slots[0], 'gear');
  assert.deepEqual(state.game, onlineGame());
});
