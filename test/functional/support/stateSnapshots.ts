import type { OperatorMode } from '../../../src/Core/Deck/ActorGameState.js';
import DeckLayout from '../../../src/Core/Deck/DeckLayout.js';
import type { GameState, OfflineGameState, OnlineGameState } from '../../../src/Core/Deck/GameState.js';
import type {
  GearDeployment,
  QuantumTravelState,
} from '../../../src/Core/Deck/VehicleGameState.js';

export interface StateSnapshotOptions {
  readonly revision?: number;
  readonly slots?: readonly (string | null)[];
}

export interface OnlineStateSnapshotOptions extends StateSnapshotOptions {
  readonly doorsLocked?: boolean | null;
  readonly gear?: GearDeployment | null;
  readonly hydrogenFuel?: number | null;
  readonly ifcsCoupled?: boolean | null;
  readonly operatorMode?: OperatorMode | null;
  readonly quantumFuel?: number | null;
  readonly quantumTravel?: QuantumTravelState | null;
  readonly withVehicle?: boolean;
}

export interface SnapshotState<Game extends GameState> {
  readonly revision: number;
  readonly slots: readonly (string | null)[];
  readonly game: Game;
}

export interface StateSnapshotMessage<Game extends GameState = GameState> {
  readonly type: 'state';
  readonly state: SnapshotState<Game>;
}

export type OfflineStateSnapshot = StateSnapshotMessage<OfflineGameState>;
export type OnlineStateSnapshot = StateSnapshotMessage<OnlineGameState>;

const DEFAULT_REVISION = 0;
const DEFAULT_DOORS_LOCKED: boolean | null = null;
const DEFAULT_GEAR: GearDeployment = 'deployed';
const DEFAULT_HYDROGEN_FUEL = 0.9;
const DEFAULT_IFCS_COUPLED = true;
const DEFAULT_OPERATOR_MODE: OperatorMode | null = null;
const DEFAULT_QUANTUM_FUEL = 0.5;

export function emptySlots(): (string | null)[] {
  return new Array<string | null>(DeckLayout.slotCount).fill(null);
}

export function offlineStateSnapshot(options: StateSnapshotOptions = {}): OfflineStateSnapshot {
  return {
    type: 'state',
    state: {
      revision: options.revision ?? DEFAULT_REVISION,
      slots: snapshotSlots(options.slots),
      game: { connection: 'offline' },
    },
  };
}

export function onlineStateSnapshot(options: OnlineStateSnapshotOptions = {}): OnlineStateSnapshot {
  return {
    type: 'state',
    state: {
      revision: options.revision ?? DEFAULT_REVISION,
      slots: snapshotSlots(options.slots),
      game: {
        connection: 'online',
        actor: { operatorMode: options.operatorMode ?? DEFAULT_OPERATOR_MODE },
        vehicle:
          options.withVehicle === false
            ? null
            : {
                gear: options.gear === undefined ? DEFAULT_GEAR : options.gear,
                ifcsCoupled: options.ifcsCoupled === undefined ? DEFAULT_IFCS_COUPLED : options.ifcsCoupled,
                hydrogenFuel:
                  options.hydrogenFuel === undefined ? DEFAULT_HYDROGEN_FUEL : options.hydrogenFuel,
                quantumFuel:
                  options.quantumFuel === undefined ? DEFAULT_QUANTUM_FUEL : options.quantumFuel,
                quantumTravel: options.quantumTravel ?? null,
                doorsLocked:
                  options.doorsLocked === undefined ? DEFAULT_DOORS_LOCKED : options.doorsLocked,
              },
      },
    },
  };
}

export function stateMessageText(message: StateSnapshotMessage): string {
  return JSON.stringify(message);
}

function snapshotSlots(slots: readonly (string | null)[] | undefined): (string | null)[] {
  const resolved = slots ?? emptySlots();
  if (resolved.length !== DeckLayout.slotCount) {
    throw new Error(
      `A state snapshot requires ${DeckLayout.slotCount} slots, received ${resolved.length}.`,
    );
  }
  return [...resolved];
}
