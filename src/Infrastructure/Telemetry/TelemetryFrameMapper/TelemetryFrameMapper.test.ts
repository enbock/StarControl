import assert from 'node:assert/strict';
import test from 'node:test';
import mapTelemetryFrame from './TelemetryFrameMapper.js';
import type { RawTelemetryFrame } from './TelemetryFrameMapper.js';
import { onlineGameState } from '../../../Core/Deck/GameState.js';
import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import type { OperatorMode } from '../../../Core/Deck/ActorGameState.js';
import type { GearDeployment, QuantumTravelPhase, QuantumTravelState } from '../../../Core/Deck/VehicleGameState.js';
import type VehicleGameState from '../../../Core/Deck/VehicleGameState.js';

function mapFrame(frame: RawTelemetryFrame): OnlineGameState {
  return mapTelemetryFrame(frame);
}

function mapActor(actor: unknown): OnlineGameState {
  return mapFrame({ actor });
}

function mapVehicle(vehicle: unknown): OnlineGameState {
  return mapFrame({ vehicle });
}

function mapFlight(flight: unknown): OnlineGameState {
  return mapVehicle({ state: { flight } });
}

function mapQuantumTravel(quantumTravel: unknown): OnlineGameState {
  return mapVehicle({ state: { quantum_travel: quantumTravel } });
}

function mapDoors(doors: unknown): OnlineGameState {
  return mapVehicle({ state: { doors } });
}

function actorWith(operatorMode: OperatorMode | null): OnlineGameState {
  return onlineGameState({ operatorMode }, null);
}

function vehicleWith(overrides: Partial<VehicleGameState>): OnlineGameState {
  return onlineGameState(null, {
    gear: null,
    ifcsCoupled: null,
    hydrogenFuel: null,
    quantumFuel: null,
    quantumTravel: null,
    doorsLocked: null,
    ...overrides,
  });
}

function travelWith(overrides: Partial<QuantumTravelState>): OnlineGameState {
  return vehicleWith({
    quantumTravel: { phase: null, etaSeconds: null, remainingDistanceM: null, ...overrides },
  });
}

test('maps an empty frame to an online state without actor or vehicle', () => {
  assert.deepEqual(mapFrame({}), onlineGameState(null, null));
});

test('maps non-object actor and vehicle frames to null', () => {
  assert.deepEqual(mapFrame({ actor: 'actor', vehicle: 7 }), onlineGameState(null, null));
  assert.deepEqual(mapFrame({ actor: [], vehicle: [] }), onlineGameState(null, null));
});

test('maps non-object root frames to an online state without actor or vehicle', () => {
  for (const frame of [null, undefined, 'frame', 7, []]) {
    assert.deepEqual(mapTelemetryFrame(frame as RawTelemetryFrame), onlineGameState(null, null), String(frame));
  }
});

test('maps a complete frame with actor and vehicle', () => {
  assert.deepEqual(
    mapFrame({
      actor: { state: { operator_mode: 'ACTOR_OPERATOR_MODE_QUANTUM_NAVIGATION' } },
      vehicle: {
        state: {
          flight: {
            state: { gear: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED' },
            settings: { ifcs_coupled: { active: true } },
            instruments: { hydrogen_fuel: 0.89, quantum_fuel: 0.78 },
          },
          quantum_travel: { state: 'QUANTUM_TRAVEL_STATE_TRAVELING', eta_seconds: 42, remaining_distance_m: 23500000 },
          doors: { open_state: 'DOOR_OPEN_STATE_CLOSED', lock_state: 'DOOR_LOCK_STATE_LOCKED' },
        },
      },
    }),
    onlineGameState(
      { operatorMode: 'quantum-navigation' },
      {
        gear: 'deployed',
        ifcsCoupled: true,
        hydrogenFuel: 0.89,
        quantumFuel: 0.78,
        quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 23500000 },
        doorsLocked: true,
      },
    ),
  );
});

test('maps every operator mode name', () => {
  const cases: readonly (readonly [string, OperatorMode])[] = [
    ['ACTOR_OPERATOR_MODE_FLIGHT', 'flight'],
    ['ACTOR_OPERATOR_MODE_COMBAT', 'combat'],
    ['ACTOR_OPERATOR_MODE_TURRET', 'turret'],
    ['ACTOR_OPERATOR_MODE_MISSILE', 'missile'],
    ['ACTOR_OPERATOR_MODE_SCANNING', 'scanning'],
    ['ACTOR_OPERATOR_MODE_MINING', 'mining'],
    ['ACTOR_OPERATOR_MODE_QUANTUM_NAVIGATION', 'quantum-navigation'],
    ['ACTOR_OPERATOR_MODE_REFUEL', 'refuel'],
    ['ACTOR_OPERATOR_MODE_SALVAGE', 'salvage'],
  ];

  for (const [name, operatorMode] of cases) {
    assert.deepEqual(mapActor({ state: { operator_mode: name } }), actorWith(operatorMode), name);
  }
});

test('maps unspecified, inactive, unknown and non-string operator modes to null', () => {
  for (const operatorMode of [
    'ACTOR_OPERATOR_MODE_UNSPECIFIED',
    'ACTOR_OPERATOR_MODE_INACTIVE',
    'ACTOR_OPERATOR_MODE_PILOT',
    'flight',
    8,
    null,
  ]) {
    assert.deepEqual(mapActor({ state: { operator_mode: operatorMode } }), actorWith(null), String(operatorMode));
  }
});

test('maps a present actor state without operator mode to a null operator mode', () => {
  assert.deepEqual(mapActor({ state: {} }), actorWith(null));
});

test('maps an absent actor state to a null operator mode', () => {
  assert.deepEqual(mapActor({}), actorWith(null));
  assert.deepEqual(mapActor({ state: 'state' }), actorWith(null));
});

test('maps an actor-only frame', () => {
  assert.deepEqual(
    mapFrame({ actor: { state: { operator_mode: 'ACTOR_OPERATOR_MODE_TURRET' } } }),
    actorWith('turret'),
  );
});

test('maps a vehicle-only frame', () => {
  assert.deepEqual(
    mapFrame({ vehicle: { state: { flight: { state: { gear: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED' } } } } }),
    vehicleWith({ gear: 'deployed' }),
  );
});

test('maps a present vehicle frame without state to a vehicle without values', () => {
  assert.deepEqual(mapVehicle({}), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: {} }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: 'state' }), vehicleWith({}));
});

test('maps an absent flight message to null flight values', () => {
  assert.deepEqual(mapFlight(undefined), vehicleWith({}));
  assert.deepEqual(mapFlight(null), vehicleWith({}));
  assert.deepEqual(mapFlight('flight'), vehicleWith({}));
  assert.deepEqual(mapFlight({}), vehicleWith({}));
});

test('maps every gear deployment state name', () => {
  const cases: readonly (readonly [string, GearDeployment])[] = [
    ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED', 'retracted'],
    ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYING', 'deploying'],
    ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED', 'deployed'],
    ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING', 'retracting'],
  ];

  for (const [name, gear] of cases) {
    assert.deepEqual(mapFlight({ state: { gear: name } }), vehicleWith({ gear }), name);
  }
});

test('maps unspecified, unknown and non-string gear to null', () => {
  for (const gear of ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_UNSPECIFIED', 'RETRACTED', 'deployed', 2, null, true, {}]) {
    assert.deepEqual(mapFlight({ state: { gear } }), vehicleWith({}), String(gear));
  }
});

test('maps an absent gear field to null', () => {
  assert.deepEqual(mapFlight({ state: {} }), vehicleWith({}));
  assert.deepEqual(mapFlight({ state: 'state' }), vehicleWith({}));
});

test('maps a present ifcs_coupled availability', () => {
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: { active: true } } }), vehicleWith({ ifcsCoupled: true }));
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: { active: false } } }), vehicleWith({ ifcsCoupled: false }));
});

test('maps a present ifcs_coupled message without active to false', () => {
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: {} } }), vehicleWith({ ifcsCoupled: false }));
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: { enabled: true } } }), vehicleWith({ ifcsCoupled: false }));
});

test('maps a non-boolean active flag to null', () => {
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: { active: 'true' } } }), vehicleWith({}));
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: { active: 1 } } }), vehicleWith({}));
});

test('maps an absent ifcs_coupled setting to null', () => {
  assert.deepEqual(mapFlight({ settings: {} }), vehicleWith({}));
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: null } }), vehicleWith({}));
  assert.deepEqual(mapFlight({ settings: { ifcs_coupled: 'coupled' } }), vehicleWith({}));
  assert.deepEqual(mapFlight({}), vehicleWith({}));
});

test('maps hydrogen_fuel from present instruments', () => {
  assert.deepEqual(mapFlight({ instruments: { hydrogen_fuel: 0.98 } }), vehicleWith({ hydrogenFuel: 0.98 }));
  assert.deepEqual(mapFlight({ instruments: { hydrogen_fuel: 0 } }), vehicleWith({ hydrogenFuel: 0 }));
});

test('maps a present instruments message without hydrogen_fuel to zero', () => {
  assert.deepEqual(mapFlight({ instruments: {} }), vehicleWith({ hydrogenFuel: 0 }));
  assert.deepEqual(mapFlight({ instruments: { quantum_fuel: 0.5 } }), vehicleWith({ hydrogenFuel: 0, quantumFuel: 0.5 }));
});

test('maps a non-numeric hydrogen_fuel to zero', () => {
  for (const hydrogenFuel of ['0.5', null, true, [0.5]]) {
    assert.deepEqual(
      mapFlight({ instruments: { hydrogen_fuel: hydrogenFuel } }),
      vehicleWith({ hydrogenFuel: 0 }),
      String(hydrogenFuel),
    );
  }
});

test('maps a non-finite hydrogen_fuel to null', () => {
  for (const hydrogenFuel of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.deepEqual(mapFlight({ instruments: { hydrogen_fuel: hydrogenFuel } }), vehicleWith({}), String(hydrogenFuel));
  }
});

test('maps an absent instruments message to null fuel values', () => {
  assert.deepEqual(mapFlight({}), vehicleWith({}));
  assert.deepEqual(mapFlight({ instruments: null }), vehicleWith({}));
  assert.deepEqual(mapFlight({ instruments: 'instruments' }), vehicleWith({}));
});

test('maps quantum_fuel absent to null and a reported zero to zero', () => {
  assert.deepEqual(mapFlight({ instruments: {} }), vehicleWith({ hydrogenFuel: 0 }));
  assert.deepEqual(mapFlight({ instruments: { quantum_fuel: 0 } }), vehicleWith({ hydrogenFuel: 0, quantumFuel: 0 }));
  assert.deepEqual(mapFlight({ instruments: { quantum_fuel: 0.9 } }), vehicleWith({ hydrogenFuel: 0, quantumFuel: 0.9 }));
});

test('maps a non-finite or non-numeric quantum_fuel to null', () => {
  for (const quantumFuel of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '0.5', null]) {
    assert.deepEqual(
      mapFlight({ instruments: { quantum_fuel: quantumFuel } }),
      vehicleWith({ hydrogenFuel: 0 }),
      String(quantumFuel),
    );
  }
});

test('maps every quantum travel phase name', () => {
  const cases: readonly (readonly [string, QuantumTravelPhase])[] = [
    ['QUANTUM_TRAVEL_STATE_OFF', 'off'],
    ['QUANTUM_TRAVEL_STATE_IDLE', 'idle'],
    ['QUANTUM_TRAVEL_STATE_ALIGNING', 'aligning'],
    ['QUANTUM_TRAVEL_STATE_TRAVELING', 'traveling'],
    ['QUANTUM_TRAVEL_STATE_COOLDOWN', 'cooldown'],
  ];

  for (const [name, phase] of cases) {
    assert.deepEqual(mapQuantumTravel({ state: name }), travelWith({ phase }), name);
  }
});

test('maps a present quantum_travel message without state to a null phase', () => {
  assert.deepEqual(mapQuantumTravel({}), travelWith({}));
  assert.deepEqual(mapQuantumTravel({ eta_seconds: 42 }), travelWith({ etaSeconds: 42 }));
});

test('maps an absent quantum_travel message to null', () => {
  assert.deepEqual(mapVehicle({ state: {} }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: { quantum_travel: null } }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: { quantum_travel: 'travel' } }), vehicleWith({}));
});

test('maps unspecified, unknown and non-string quantum travel phases to a null phase', () => {
  for (const state of ['QUANTUM_TRAVEL_STATE_UNSPECIFIED', 'QUANTUM_TRAVEL_STATE_SPOOLING', 'traveling', 4, null]) {
    assert.deepEqual(mapQuantumTravel({ state }), travelWith({}), String(state));
  }
});

test('maps quantum travel eta and remaining distance', () => {
  assert.deepEqual(
    mapQuantumTravel({ state: 'QUANTUM_TRAVEL_STATE_TRAVELING', eta_seconds: 42, remaining_distance_m: 23500000 }),
    travelWith({ phase: 'traveling', etaSeconds: 42, remainingDistanceM: 23500000 }),
  );
});

test('maps absent eta and remaining distance to null', () => {
  assert.deepEqual(mapQuantumTravel({ state: 'QUANTUM_TRAVEL_STATE_TRAVELING' }), travelWith({ phase: 'traveling' }));
});

test('maps non-finite or non-numeric eta and remaining distance to null', () => {
  for (const value of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '42', null]) {
    assert.deepEqual(
      mapQuantumTravel({ state: 'QUANTUM_TRAVEL_STATE_TRAVELING', eta_seconds: value, remaining_distance_m: value }),
      travelWith({ phase: 'traveling' }),
      String(value),
    );
  }
});

test('maps a locked and an unlocked doors lock state', () => {
  assert.deepEqual(mapDoors({ lock_state: 'DOOR_LOCK_STATE_LOCKED' }), vehicleWith({ doorsLocked: true }));
  assert.deepEqual(mapDoors({ lock_state: 'DOOR_LOCK_STATE_UNLOCKED' }), vehicleWith({ doorsLocked: false }));
});

test('maps unspecified, unknown and non-string doors lock states to null', () => {
  for (const lockState of [
    'DOOR_LOCK_STATE_UNSPECIFIED',
    'DOOR_LOCK_STATE_OPEN',
    'LOCKED',
    'locked',
    0,
    1,
    2,
    null,
    true,
    {},
  ]) {
    assert.deepEqual(mapDoors({ lock_state: lockState }), vehicleWith({}), String(lockState));
  }
});

test('maps a present doors message without lock_state to null', () => {
  assert.deepEqual(mapDoors({}), vehicleWith({}));
  assert.deepEqual(mapDoors({ open_state: 'DOOR_OPEN_STATE_CLOSED' }), vehicleWith({}));
});

test('maps an absent or non-record doors message to null', () => {
  assert.deepEqual(mapVehicle({}), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: {} }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: 'state' }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: { doors: null } }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: { doors: 'doors' } }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: { doors: [] } }), vehicleWith({}));
  assert.deepEqual(mapVehicle({ state: { doors: 7 } }), vehicleWith({}));
});

test('maps the doors lock state from a state without flight', () => {
  assert.deepEqual(
    mapVehicle({ state: { doors: { lock_state: 'DOOR_LOCK_STATE_LOCKED' } } }),
    vehicleWith({ doorsLocked: true }),
  );
  assert.deepEqual(
    mapVehicle({ state: { doors: { lock_state: 'DOOR_LOCK_STATE_UNLOCKED' } } }),
    vehicleWith({ doorsLocked: false }),
  );
});
