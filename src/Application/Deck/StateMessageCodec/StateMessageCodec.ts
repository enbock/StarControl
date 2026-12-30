import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import type ActorGameState from '../../../Core/Deck/ActorGameState.js';
import type { OperatorMode } from '../../../Core/Deck/ActorGameState.js';
import type VehicleGameState from '../../../Core/Deck/VehicleGameState.js';
import type { GearDeployment, QuantumTravelPhase, QuantumTravelState } from '../../../Core/Deck/VehicleGameState.js';
import type GameState from '../../../Core/Deck/GameState.js';
import {
  offlineGameState,
  onlineGameState,
  type OfflineGameState,
  type OnlineGameState,
} from '../../../Core/Deck/GameState.js';

export interface StateMessage {
  readonly type: 'state';
  readonly state: DeckState;
}

const operatorModes: readonly OperatorMode[] = [
  'flight',
  'combat',
  'turret',
  'missile',
  'scanning',
  'mining',
  'quantum-navigation',
  'refuel',
  'salvage',
];

const gearDeployments: readonly GearDeployment[] = ['retracted', 'deploying', 'deployed', 'retracting'];

const quantumTravelPhases: readonly QuantumTravelPhase[] = ['off', 'idle', 'aligning', 'traveling', 'cooldown'];

export default class StateMessageCodec {
  encode(state: DeckState): string {
    return JSON.stringify({
      type: 'state',
      state: { revision: state.revision, slots: [...state.slots], game: encodeGameState(state.game) },
    });
  }

  decode(text: string): StateMessage {
    const value = parseJson(text);
    if (!isRecord(value)) {
      throw new Error('State message must be a JSON object.');
    }
    if (value.type !== 'state') {
      throw new Error('State message field "type" must be "state".');
    }
    return { type: 'state', state: parseState(value.state) };
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error('State message is not valid JSON.', { cause: error });
  }
}

function encodeGameState(game: GameState): Record<string, unknown> {
  if (game.connection === 'offline') {
    return { connection: 'offline' };
  }
  return {
    connection: 'online',
    actor: encodeActorGameState(game.actor),
    vehicle: encodeVehicleGameState(game.vehicle),
  };
}

function encodeActorGameState(actor: ActorGameState | null): Record<string, unknown> | null {
  if (actor === null) {
    return null;
  }
  return { operatorMode: actor.operatorMode };
}

function encodeVehicleGameState(vehicle: VehicleGameState | null): Record<string, unknown> | null {
  if (vehicle === null) {
    return null;
  }
  return {
    gear: vehicle.gear,
    ifcsCoupled: vehicle.ifcsCoupled,
    hydrogenFuel: vehicle.hydrogenFuel,
    quantumFuel: vehicle.quantumFuel,
    quantumTravel: encodeQuantumTravelState(vehicle.quantumTravel),
    doorsLocked: vehicle.doorsLocked,
  };
}

function encodeQuantumTravelState(quantumTravel: QuantumTravelState | null): Record<string, unknown> | null {
  if (quantumTravel === null) {
    return null;
  }
  return {
    phase: quantumTravel.phase,
    etaSeconds: quantumTravel.etaSeconds,
    remainingDistanceM: quantumTravel.remainingDistanceM,
  };
}

function parseState(value: unknown): DeckState {
  if (!isRecord(value)) {
    throw new Error('State message field "state" must be an object.');
  }
  return {
    revision: parseRevision(value.revision),
    slots: parseSlots(value.slots),
    game: parseGameState(value.game),
  };
}

function parseRevision(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('State message field "revision" must be a non-negative safe integer.');
  }
  return value;
}

function parseSlots(value: unknown): SlotAssignment[] {
  if (!Array.isArray(value)) {
    throw new Error('State message field "slots" must be an array.');
  }
  if (value.length !== DeckLayout.slotCount) {
    throw new Error(`State message field "slots" must contain ${DeckLayout.slotCount} entries.`);
  }
  return value.map(parseSlotAssignment);
}

function parseSlotAssignment(entry: unknown, index: number): SlotAssignment {
  if (!isSlotAssignment(entry)) {
    throw new Error(`State message slot ${index} must be null or a non-empty string.`);
  }
  return entry;
}

function isSlotAssignment(value: unknown): value is SlotAssignment {
  return value === null || (typeof value === 'string' && value.length > 0);
}

function parseGameState(value: unknown): GameState {
  if (!isRecord(value)) {
    throw new Error('State message field "game" must be an object.');
  }
  if (value.connection === 'offline') {
    return parseOfflineGameState(value);
  }
  if (value.connection === 'online') {
    return parseOnlineGameState(value);
  }
  throw new Error('State message field "game.connection" must be "offline" or "online".');
}

function parseOfflineGameState(value: Record<string, unknown>): OfflineGameState {
  if (Object.hasOwn(value, 'actor') || Object.hasOwn(value, 'vehicle')) {
    throw new Error('State message offline game state must not carry "actor" or "vehicle".');
  }
  return offlineGameState();
}

function parseOnlineGameState(value: Record<string, unknown>): OnlineGameState {
  if (!Object.hasOwn(value, 'actor') || !Object.hasOwn(value, 'vehicle')) {
    throw new Error('State message online game state must carry "actor" and "vehicle".');
  }
  return onlineGameState(parseActorGameState(value.actor), parseVehicleGameState(value.vehicle));
}

function parseActorGameState(value: unknown): ActorGameState | null {
  if (value === null) {
    return null;
  }
  if (!isRecord(value)) {
    throw new Error('State message field "game.actor" must be null or an object.');
  }
  return { operatorMode: parseOperatorMode(value.operatorMode) };
}

function parseOperatorMode(value: unknown): OperatorMode | null {
  if (value === null) {
    return null;
  }
  if (isOneOf(value, operatorModes)) {
    return value;
  }
  throw new Error('State message field "game.actor.operatorMode" is not a known operator mode.');
}

function parseVehicleGameState(value: unknown): VehicleGameState | null {
  if (value === null) {
    return null;
  }
  if (!isRecord(value)) {
    throw new Error('State message field "game.vehicle" must be null or an object.');
  }
  return {
    gear: parseGearDeployment(value.gear),
    ifcsCoupled: parseIfcsCoupled(value.ifcsCoupled),
    hydrogenFuel: parseFiniteNumber(value.hydrogenFuel, 'game.vehicle.hydrogenFuel'),
    quantumFuel: parseFiniteNumber(value.quantumFuel, 'game.vehicle.quantumFuel'),
    quantumTravel: parseQuantumTravelState(value.quantumTravel),
    doorsLocked: parseDoorsLocked(value.doorsLocked),
  };
}

function parseGearDeployment(value: unknown): GearDeployment | null {
  if (value === null) {
    return null;
  }
  if (isOneOf(value, gearDeployments)) {
    return value;
  }
  throw new Error('State message field "game.vehicle.gear" is not a known gear deployment state.');
}

function parseIfcsCoupled(value: unknown): boolean | null {
  if (value === null || typeof value === 'boolean') {
    return value;
  }
  throw new Error('State message field "game.vehicle.ifcsCoupled" must be null or a boolean.');
}

function parseDoorsLocked(value: unknown): boolean | null {
  if (value === null || typeof value === 'boolean') {
    return value;
  }
  throw new Error('State message field "game.vehicle.doorsLocked" must be null or a boolean.');
}

function parseFiniteNumber(value: unknown, field: string): number | null {
  if (value === null) {
    return null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  throw new Error(`State message field "${field}" must be null or a finite number.`);
}

function parseQuantumTravelState(value: unknown): QuantumTravelState | null {
  if (value === null) {
    return null;
  }
  if (!isRecord(value)) {
    throw new Error('State message field "game.vehicle.quantumTravel" must be null or an object.');
  }
  return {
    phase: parseQuantumTravelPhase(value.phase),
    etaSeconds: parseFiniteNumber(value.etaSeconds, 'game.vehicle.quantumTravel.etaSeconds'),
    remainingDistanceM: parseFiniteNumber(value.remainingDistanceM, 'game.vehicle.quantumTravel.remainingDistanceM'),
  };
}

function parseQuantumTravelPhase(value: unknown): QuantumTravelPhase | null {
  if (value === null) {
    return null;
  }
  if (isOneOf(value, quantumTravelPhases)) {
    return value;
  }
  throw new Error('State message field "game.vehicle.quantumTravel.phase" is not a known quantum travel phase.');
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
