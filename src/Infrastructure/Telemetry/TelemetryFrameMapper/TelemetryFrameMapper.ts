import type ActorGameState from '../../../Core/Deck/ActorGameState.js';
import type { OperatorMode } from '../../../Core/Deck/ActorGameState.js';
import type VehicleGameState from '../../../Core/Deck/VehicleGameState.js';
import type { GearDeployment, QuantumTravelPhase, QuantumTravelState } from '../../../Core/Deck/VehicleGameState.js';
import { onlineGameState, type OnlineGameState } from '../../../Core/Deck/GameState.js';

export interface RawTelemetryFrame {
  readonly actor?: unknown;
  readonly vehicle?: unknown;
}

const gearDeployments = new Map<string, GearDeployment>([
  ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED', 'retracted'],
  ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYING', 'deploying'],
  ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED', 'deployed'],
  ['VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTING', 'retracting'],
]);

const quantumTravelPhases = new Map<string, QuantumTravelPhase>([
  ['QUANTUM_TRAVEL_STATE_OFF', 'off'],
  ['QUANTUM_TRAVEL_STATE_IDLE', 'idle'],
  ['QUANTUM_TRAVEL_STATE_ALIGNING', 'aligning'],
  ['QUANTUM_TRAVEL_STATE_TRAVELING', 'traveling'],
  ['QUANTUM_TRAVEL_STATE_COOLDOWN', 'cooldown'],
]);

const operatorModes = new Map<string, OperatorMode>([
  ['ACTOR_OPERATOR_MODE_FLIGHT', 'flight'],
  ['ACTOR_OPERATOR_MODE_COMBAT', 'combat'],
  ['ACTOR_OPERATOR_MODE_TURRET', 'turret'],
  ['ACTOR_OPERATOR_MODE_MISSILE', 'missile'],
  ['ACTOR_OPERATOR_MODE_SCANNING', 'scanning'],
  ['ACTOR_OPERATOR_MODE_MINING', 'mining'],
  ['ACTOR_OPERATOR_MODE_QUANTUM_NAVIGATION', 'quantum-navigation'],
  ['ACTOR_OPERATOR_MODE_REFUEL', 'refuel'],
  ['ACTOR_OPERATOR_MODE_SALVAGE', 'salvage'],
]);

const doorLockStates = new Map<string, boolean>([
  ['DOOR_LOCK_STATE_UNLOCKED', false],
  ['DOOR_LOCK_STATE_LOCKED', true],
]);

export default function mapTelemetryFrame(frame: RawTelemetryFrame): OnlineGameState {
  if (!isRecord(frame)) {
    return onlineGameState(null, null);
  }
  return onlineGameState(mapActor(frame.actor), mapVehicle(frame.vehicle));
}

function mapActor(actor: unknown): ActorGameState | null {
  if (!isRecord(actor)) {
    return null;
  }
  const state = readRecordField(actor, 'state');
  return { operatorMode: state === null ? null : mapOperatorMode(state.operator_mode) };
}

function mapVehicle(vehicle: unknown): VehicleGameState | null {
  if (!isRecord(vehicle)) {
    return null;
  }
  const state = readRecordField(vehicle, 'state');
  const flight = readRecordField(state, 'flight');
  return {
    gear: mapGear(flight),
    ifcsCoupled: mapIfcsCoupled(flight),
    hydrogenFuel: mapHydrogenFuel(flight),
    quantumFuel: mapQuantumFuel(flight),
    quantumTravel: mapQuantumTravel(readRecordField(state, 'quantum_travel')),
    doorsLocked: mapDoorsLocked(state),
  };
}

function mapGear(flight: Record<string, unknown> | null): GearDeployment | null {
  const flightState = readRecordField(flight, 'state');
  return flightState === null ? null : mapEnumName(flightState.gear, gearDeployments);
}

function mapIfcsCoupled(flight: Record<string, unknown> | null): boolean | null {
  const coupled = readRecordField(readRecordField(flight, 'settings'), 'ifcs_coupled');
  return coupled === null ? null : mapActiveFlag(coupled.active);
}

function mapActiveFlag(active: unknown): boolean | null {
  if (active === undefined) {
    return false;
  }
  return typeof active === 'boolean' ? active : null;
}

function mapHydrogenFuel(flight: Record<string, unknown> | null): number | null {
  const instruments = readRecordField(flight, 'instruments');
  if (instruments === null) {
    return null;
  }
  const fuel = instruments.hydrogen_fuel;
  if (typeof fuel !== 'number') {
    return 0;
  }
  return Number.isFinite(fuel) ? fuel : null;
}

function mapQuantumFuel(flight: Record<string, unknown> | null): number | null {
  const instruments = readRecordField(flight, 'instruments');
  return instruments === null ? null : mapFiniteNumber(instruments.quantum_fuel);
}

function mapQuantumTravel(quantumTravel: unknown): QuantumTravelState | null {
  if (!isRecord(quantumTravel)) {
    return null;
  }
  return {
    phase: mapEnumName(quantumTravel.state, quantumTravelPhases),
    etaSeconds: mapFiniteNumber(quantumTravel.eta_seconds),
    remainingDistanceM: mapFiniteNumber(quantumTravel.remaining_distance_m),
  };
}

function mapDoorsLocked(state: Record<string, unknown> | null): boolean | null {
  const doors = readRecordField(state, 'doors');
  return doors === null ? null : mapEnumName(doors.lock_state, doorLockStates);
}

function mapOperatorMode(operatorMode: unknown): OperatorMode | null {
  return mapEnumName(operatorMode, operatorModes);
}

function mapFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function mapEnumName<T>(value: unknown, names: ReadonlyMap<string, T>): T | null {
  if (typeof value !== 'string') {
    return null;
  }
  return names.get(value) ?? null;
}

function readRecordField(
  record: Record<string, unknown> | null,
  field: string,
): Record<string, unknown> | null {
  const value = record === null ? undefined : record[field];
  return isRecord(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
