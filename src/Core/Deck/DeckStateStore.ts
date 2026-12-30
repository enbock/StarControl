import DeckLayout from './DeckLayout.js';
import type DeckState from './DeckState.js';
import {
  createEmptyDeckState,
  type DeckStateListener,
  type SlotAssignment,
  type Unsubscribe,
} from './DeckState.js';
import type ActorGameState from './ActorGameState.js';
import type VehicleGameState from './VehicleGameState.js';
import type { QuantumTravelState } from './VehicleGameState.js';
import { offlineGameState, sameGameState, type GameState } from './GameState.js';

interface Subscription {
  readonly listener: DeckStateListener;
}

export default class DeckStateStore {
  private state: DeckState = createEmptyDeckState();
  private readonly subscriptions = new Set<Subscription>();

  readState(): DeckState {
    return this.state;
  }

  changeSlots(slots: readonly SlotAssignment[]): void {
    assertValidSlots(slots);
    const nextState = createState(this.state.revision + 1, slots, this.state.game);
    this.state = nextState;
    notify(this.subscriptions, nextState);
  }

  changeGame(game: GameState): void {
    assertValidGameState(game);
    if (sameGameState(this.state.game, game)) {
      return;
    }
    const nextState = Object.freeze({
      revision: this.state.revision + 1,
      slots: this.state.slots,
      game: freezeGameState(game),
    });
    this.state = nextState;
    notify(this.subscriptions, nextState);
  }

  subscribe(listener: DeckStateListener): Unsubscribe {
    const subscription: Subscription = { listener };
    this.subscriptions.add(subscription);
    return () => {
      this.subscriptions.delete(subscription);
    };
  }
}

function createState(revision: number, slots: readonly SlotAssignment[], game: GameState): DeckState {
  return Object.freeze({ revision, slots: Object.freeze([...slots]), game });
}

function notify(subscriptions: ReadonlySet<Subscription>, state: DeckState): void {
  const failures = collectListenerFailures(subscriptions, state);
  if (failures.length > 0) {
    throw new AggregateError(failures, `${failures.length} deck state listener(s) failed.`);
  }
}

function collectListenerFailures(subscriptions: ReadonlySet<Subscription>, state: DeckState): unknown[] {
  const failures: unknown[] = [];
  for (const subscription of [...subscriptions]) {
    try {
      subscription.listener(state);
    } catch (error) {
      failures.push(error);
    }
  }
  return failures;
}

function assertValidSlots(slots: readonly SlotAssignment[]): void {
  if (slots.length !== DeckLayout.slotCount) {
    throw new Error(`Deck state requires ${DeckLayout.slotCount} slots, received ${slots.length}.`);
  }
  const invalidIndex = slots.findIndex(isInvalidAssignment);
  if (invalidIndex !== -1) {
    throw new Error(`Slot ${invalidIndex} must be null or a non-empty button type id.`);
  }
}

function isInvalidAssignment(assignment: SlotAssignment): boolean {
  return assignment !== null && (typeof assignment !== 'string' || assignment.length === 0);
}

function assertValidGameState(game: unknown): void {
  if (!isRecord(game)) {
    throw new Error('Game state must be an object.');
  }
  if (game.connection === 'offline') {
    if (Object.hasOwn(game, 'actor') || Object.hasOwn(game, 'vehicle')) {
      throw new Error('Offline game state must not carry "actor" or "vehicle".');
    }
    return;
  }
  if (game.connection === 'online') {
    assertOwnNullableObject(game, 'actor');
    assertOwnNullableObject(game, 'vehicle');
    return;
  }
  throw new Error('Game state field "connection" must be "offline" or "online".');
}

function assertOwnNullableObject(game: Record<string, unknown>, key: string): void {
  if (!Object.hasOwn(game, key)) {
    throw new Error(`Online game state must carry "${key}".`);
  }
  const value = game[key];
  if (value !== null && !isRecord(value)) {
    throw new Error(`Online game state field "${key}" must be null or an object.`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function freezeGameState(game: GameState): GameState {
  if (game.connection === 'offline') {
    return offlineGameState();
  }
  return Object.freeze({
    connection: 'online',
    actor: freezeActorGameState(game.actor),
    vehicle: freezeVehicleGameState(game.vehicle),
  });
}

function freezeActorGameState(actor: ActorGameState | null): ActorGameState | null {
  if (actor === null) {
    return null;
  }
  return Object.freeze({ operatorMode: actor.operatorMode });
}

function freezeVehicleGameState(vehicle: VehicleGameState | null): VehicleGameState | null {
  if (vehicle === null) {
    return null;
  }
  return Object.freeze({
    gear: vehicle.gear,
    ifcsCoupled: vehicle.ifcsCoupled,
    hydrogenFuel: vehicle.hydrogenFuel,
    quantumFuel: vehicle.quantumFuel,
    quantumTravel: freezeQuantumTravelState(vehicle.quantumTravel),
    doorsLocked: vehicle.doorsLocked,
  });
}

function freezeQuantumTravelState(quantumTravel: QuantumTravelState | null): QuantumTravelState | null {
  if (quantumTravel === null) {
    return null;
  }
  return Object.freeze({
    phase: quantumTravel.phase,
    etaSeconds: quantumTravel.etaSeconds,
    remainingDistanceM: quantumTravel.remainingDistanceM,
  });
}
