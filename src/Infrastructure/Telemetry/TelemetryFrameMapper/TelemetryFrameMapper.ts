import type ActorGameState from '../../../Core/Deck/ActorGameState.js';
import type { OperatorMode } from '../../../Core/Deck/ActorGameState.js';
import type VehicleGameState from '../../../Core/Deck/VehicleGameState.js';
import type { GearDeployment, QuantumTravelPhase, QuantumTravelState } from '../../../Core/Deck/VehicleGameState.js';
import { onlineGameState, type OnlineGameState } from '../../../Core/Deck/GameState.js';

export interface RawTelemetryFrame {
  readonly actor?: RawActorFrame | null;
  readonly vehicle?: RawVehicleFrame | null;
}

export interface RawActorFrame {
  readonly state?: RawActorStateFrame | null;
}

export interface RawActorStateFrame {
  readonly operator_mode?: unknown;
}

export interface RawVehicleFrame {
  readonly state?: RawVehicleStateFrame | null;
}

export interface RawVehicleStateFrame {
  readonly flight?: RawFlightFrame | null;
  readonly quantum_travel?: RawQuantumTravelFrame | null;
}

export interface RawFlightFrame {
  readonly state?: RawFlightStateFrame | null;
  readonly settings?: RawFlightSettingsFrame | null;
  readonly instruments?: RawFlightInstrumentsFrame | null;
}

export interface RawFlightStateFrame {
  readonly gear?: unknown;
}

export interface RawFlightSettingsFrame {
  readonly ifcs_coupled?: RawIfcsCoupledFrame | null;
}

export interface RawIfcsCoupledFrame {
  readonly active?: unknown;
}

export interface RawFlightInstrumentsFrame {
  readonly hydrogen_fuel?: unknown;
  readonly quantum_fuel?: unknown;
}

export interface RawQuantumTravelFrame {
  readonly state?: unknown;
  readonly eta_seconds?: unknown;
  readonly remaining_distance_m?: unknown;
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

export default function mapTelemetryFrame(frame: RawTelemetryFrame): OnlineGameState {
  return onlineGameState(mapActor(frame.actor), mapVehicle(frame.vehicle));
}

function mapActor(actor: unknown): ActorGameState | null {
  const actorFrame = readRecord(actor);
  if (actorFrame === null) {
    return null;
  }
  const state = readRecord(actorFrame.state);
  return { operatorMode: state === null ? null : mapOperatorMode(state.operator_mode) };
}

function mapVehicle(vehicle: unknown): VehicleGameState | null {
  const vehicleFrame = readRecord(vehicle);
  if (vehicleFrame === null) {
    return null;
  }
  const state = readRecord(vehicleFrame.state);
  const flight = readRecord(state?.flight);
  return {
    gear: mapGear(flight),
    ifcsCoupled: mapIfcsCoupled(flight),
    hydrogenFuel: mapHydrogenFuel(flight),
    quantumFuel: mapQuantumFuel(flight),
    quantumTravel: mapQuantumTravel(state?.quantum_travel),
  };
}

function mapGear(flight: Record<string, unknown> | null): GearDeployment | null {
  const flightState = readRecord(flight?.state);
  return flightState === null ? null : mapEnumName(flightState.gear, gearDeployments);
}

function mapIfcsCoupled(flight: Record<string, unknown> | null): boolean | null {
  const coupled = readRecord(readRecord(flight?.settings)?.ifcs_coupled);
  return coupled === null ? null : mapActiveFlag(coupled.active);
}

function mapActiveFlag(active: unknown): boolean | null {
  if (active === undefined) {
    return false;
  }
  return typeof active === 'boolean' ? active : null;
}

function mapHydrogenFuel(flight: Record<string, unknown> | null): number | null {
  const instruments = readRecord(flight?.instruments);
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
  const instruments = readRecord(flight?.instruments);
  return instruments === null ? null : mapFiniteNumber(instruments.quantum_fuel);
}

function mapQuantumTravel(quantumTravel: unknown): QuantumTravelState | null {
  const travel = readRecord(quantumTravel);
  if (travel === null) {
    return null;
  }
  return {
    phase: mapEnumName(travel.state, quantumTravelPhases),
    etaSeconds: mapFiniteNumber(travel.eta_seconds),
    remainingDistanceM: mapFiniteNumber(travel.remaining_distance_m),
  };
}

function mapOperatorMode(operatorMode: unknown): OperatorMode | null {
  return mapEnumName(operatorMode, operatorModes);
}

function mapFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function mapEnumName<T extends string>(value: unknown, names: ReadonlyMap<string, T>): T | null {
  if (typeof value !== 'string') {
    return null;
  }
  return names.get(value) ?? null;
}

function readRecord(value: unknown): Record<string, unknown> | null {
  return isRecord(value) ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
