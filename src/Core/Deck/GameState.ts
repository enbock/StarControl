import type ActorGameState from './ActorGameState.js';
import type VehicleGameState from './VehicleGameState.js';
import type { QuantumTravelState } from './VehicleGameState.js';

export interface OfflineGameState {
  readonly connection: 'offline';
}

export interface OnlineGameState {
  readonly connection: 'online';
  readonly actor: ActorGameState | null;
  readonly vehicle: VehicleGameState | null;
}

type GameState = OfflineGameState | OnlineGameState;

export type { GameState, GameState as default };

const offlineState: OfflineGameState = Object.freeze({ connection: 'offline' });

export function offlineGameState(): OfflineGameState {
  return offlineState;
}

export function onlineGameState(
  actor: ActorGameState | null,
  vehicle: VehicleGameState | null,
): OnlineGameState {
  return { connection: 'online', actor, vehicle };
}

export function sameGameState(a: GameState, b: GameState): boolean {
  switch (a.connection) {
    case 'offline':
      return b.connection === 'offline';
    case 'online':
      return b.connection === 'online' && sameOnlineGameState(a, b);
    default:
      return assertNeverConnection(a);
  }
}

function sameOnlineGameState(a: OnlineGameState, b: OnlineGameState): boolean {
  return sameActorGameState(a.actor, b.actor) && sameVehicleGameState(a.vehicle, b.vehicle);
}

function sameActorGameState(a: ActorGameState | null, b: ActorGameState | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return a.operatorMode === b.operatorMode;
}

function sameVehicleGameState(a: VehicleGameState | null, b: VehicleGameState | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return (
    a.gear === b.gear &&
    a.ifcsCoupled === b.ifcsCoupled &&
    a.hydrogenFuel === b.hydrogenFuel &&
    a.quantumFuel === b.quantumFuel &&
    a.doorsLocked === b.doorsLocked &&
    sameQuantumTravelState(a.quantumTravel, b.quantumTravel)
  );
}

function sameQuantumTravelState(a: QuantumTravelState | null, b: QuantumTravelState | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }
  return a.phase === b.phase && a.etaSeconds === b.etaSeconds && a.remainingDistanceM === b.remainingDistanceM;
}

function assertNeverConnection(value: never): never {
  throw new Error(`Unknown game state connection: ${String(value)}.`);
}
