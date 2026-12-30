import assert from 'node:assert/strict';
import test from 'node:test';
import type ActorGameState from './ActorGameState.js';
import type VehicleGameState from './VehicleGameState.js';
import type { QuantumTravelState } from './VehicleGameState.js';
import { offlineGameState, onlineGameState, sameGameState, type OnlineGameState } from './GameState.js';

function populatedActor(): ActorGameState {
  return { operatorMode: 'turret' };
}

function populatedQuantumTravel(): QuantumTravelState {
  return { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000 };
}

function populatedVehicle(): VehicleGameState {
  return {
    gear: 'deployed',
    ifcsCoupled: true,
    hydrogenFuel: 0.75,
    quantumFuel: 0.5,
    quantumTravel: populatedQuantumTravel(),
    doorsLocked: null,
  };
}

function populatedOnlineState(): OnlineGameState {
  return onlineGameState(populatedActor(), populatedVehicle());
}

function vehicleWith(overrides: Partial<VehicleGameState>): OnlineGameState {
  return onlineGameState(populatedActor(), { ...populatedVehicle(), ...overrides });
}

test('offlineGameState returns one frozen offline state', () => {
  const state = offlineGameState();
  assert.deepEqual(state, { connection: 'offline' });
  assert.ok(Object.isFrozen(state));
  assert.equal(offlineGameState(), state);
});

test('sameGameState treats two offline states as equal', () => {
  assert.equal(sameGameState(offlineGameState(), { connection: 'offline' }), true);
});

test('sameGameState separates offline from online in both directions', () => {
  const online = onlineGameState(null, null);
  assert.equal(sameGameState(offlineGameState(), online), false);
  assert.equal(sameGameState(online, offlineGameState()), false);
});

test('onlineGameState builds the online branch with the given actor and vehicle', () => {
  const actor = populatedActor();
  const vehicle = populatedVehicle();
  assert.deepEqual(onlineGameState(actor, vehicle), { connection: 'online', actor, vehicle });
  assert.deepEqual(onlineGameState(null, null), { connection: 'online', actor: null, vehicle: null });
});

test('sameGameState treats two independently built equal online states as equal', () => {
  assert.equal(sameGameState(populatedOnlineState(), populatedOnlineState()), true);
  assert.equal(sameGameState(onlineGameState(null, null), onlineGameState(null, null)), true);
});

test('sameGameState detects a difference in the actor or its presence', () => {
  const base = populatedOnlineState();
  assert.equal(sameGameState(base, onlineGameState({ operatorMode: 'combat' }, base.vehicle)), false);
  assert.equal(sameGameState(base, onlineGameState({ operatorMode: null }, base.vehicle)), false);
  assert.equal(sameGameState(base, onlineGameState(null, base.vehicle)), false);
  assert.equal(sameGameState(onlineGameState(null, base.vehicle), base), false);
});

test('sameGameState detects a difference in every vehicle field', () => {
  const base = populatedOnlineState();
  assert.equal(sameGameState(base, onlineGameState(base.actor, null)), false);
  assert.equal(sameGameState(onlineGameState(base.actor, null), base), false);
  assert.equal(sameGameState(base, vehicleWith({ gear: 'retracted' })), false);
  assert.equal(sameGameState(base, vehicleWith({ ifcsCoupled: false })), false);
  assert.equal(sameGameState(base, vehicleWith({ hydrogenFuel: 0.5 })), false);
  assert.equal(sameGameState(base, vehicleWith({ quantumFuel: 0.25 })), false);
  assert.equal(sameGameState(base, vehicleWith({ quantumTravel: null })), false);
  assert.equal(sameGameState(base, vehicleWith({ doorsLocked: true })), false);
  assert.equal(sameGameState(base, vehicleWith({ doorsLocked: false })), false);
  assert.equal(
    sameGameState(vehicleWith({ doorsLocked: true }), vehicleWith({ doorsLocked: false })),
    false,
  );
});

test('sameGameState treats matching doorsLocked values as equal', () => {
  assert.equal(sameGameState(vehicleWith({ doorsLocked: true }), vehicleWith({ doorsLocked: true })), true);
  assert.equal(sameGameState(vehicleWith({ doorsLocked: false }), vehicleWith({ doorsLocked: false })), true);
  assert.equal(sameGameState(vehicleWith({ doorsLocked: null }), vehicleWith({ doorsLocked: null })), true);
});

test('sameGameState detects a difference in every quantum travel field', () => {
  const base = populatedOnlineState();
  const travel = populatedQuantumTravel();
  assert.equal(sameGameState(base, vehicleWith({ quantumTravel: { ...travel, phase: 'cooldown' } })), false);
  assert.equal(sameGameState(base, vehicleWith({ quantumTravel: { ...travel, etaSeconds: 41 } })), false);
  assert.equal(sameGameState(base, vehicleWith({ quantumTravel: { ...travel, remainingDistanceM: 8_380_000 } })), false);
  assert.equal(sameGameState(base, vehicleWith({ quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: null } })), false);
});

test('sameGameState treats matching nested quantum travel values as equal', () => {
  const base = populatedOnlineState();
  assert.equal(sameGameState(base, vehicleWith({ quantumTravel: populatedQuantumTravel() })), true);
});
