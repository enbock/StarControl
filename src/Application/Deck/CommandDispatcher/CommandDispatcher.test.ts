import assert from 'node:assert/strict';
import test from 'node:test';
import type { GameActionOutcome, GameActionRefusal } from '../../../Core/Actions/ActionOutcome.js';
import CommandCatalog from '../../../Core/Actions/CommandCatalog.js';
import DECK_COMMANDS from '../../../Core/Actions/DeckCommands.js';
import type GameActionName from '../../../Core/Actions/GameActionName.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import { offlineGameState, onlineGameState } from '../../../Core/Deck/GameState.js';
import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';
import type { TelemetrySession } from '../../../Core/Telemetry/TelemetryClient.js';
import CommandDispatcher from './CommandDispatcher.js';

type TriggerScript =
  | { readonly kind: 'outcome'; readonly outcome: GameActionOutcome }
  | { readonly kind: 'sync-throw' }
  | { readonly kind: 'rejection' };

class FakeTelemetryClient implements TelemetryClient {
  readonly actionNames: GameActionName[] = [];
  private readonly script: TriggerScript;

  constructor(script: TriggerScript = { kind: 'outcome', outcome: { status: 'accepted' } }) {
    this.script = script;
  }

  connect(): TelemetrySession {
    throw new Error('connect is not used by the dispatcher.');
  }

  triggerAction(actionName: GameActionName): Promise<GameActionOutcome> {
    this.actionNames.push(actionName);
    switch (this.script.kind) {
      case 'outcome':
        return Promise.resolve(this.script.outcome);
      case 'sync-throw':
        throw new Error('triggerAction failed synchronously.');
      case 'rejection':
        return Promise.reject(new Error('triggerAction rejected.'));
    }
  }
}

const ONLINE_GAME: OnlineGameState = onlineGameState(null, null);

function onlineStore(): DeckStateStore {
  const store = new DeckStateStore();
  store.changeGame(ONLINE_GAME);
  return store;
}

function createDispatcher(store: DeckStateStore, telemetryClient: FakeTelemetryClient): CommandDispatcher {
  return new CommandDispatcher(new CommandCatalog(DECK_COMMANDS), store, telemetryClient);
}

test('a mapped command triggers the game action once and returns the outcome unchanged', async () => {
  const telemetryClient = new FakeTelemetryClient();
  const dispatcher = createDispatcher(onlineStore(), telemetryClient);

  const outcome = await dispatcher.dispatch('gear-toggle');

  assert.deepEqual(outcome, { status: 'accepted' });
  assert.deepEqual(telemetryClient.actionNames, ['v_toggle_landing_system']);
});

test('a refused game action is returned unchanged with one trigger call', async () => {
  const refusals: readonly GameActionRefusal[] = [
    'unknown-action',
    'not-available',
    'blocked',
    'rate-limited',
    'failed',
  ];

  for (const reason of refusals) {
    const outcome: GameActionOutcome = { status: 'refused', reason };
    const telemetryClient = new FakeTelemetryClient({ kind: 'outcome', outcome });
    const dispatcher = createDispatcher(onlineStore(), telemetryClient);

    assert.deepEqual(await dispatcher.dispatch('decouple-toggle'), outcome, reason);
    assert.deepEqual(telemetryClient.actionNames, ['v_ifcs_vector_decoupling_toggle'], reason);
  }
});

test('an unknown command is refused as unknown-command without touching the game', async () => {
  const telemetryClient = new FakeTelemetryClient();
  const dispatcher = createDispatcher(onlineStore(), telemetryClient);

  const outcome = await dispatcher.dispatch('no-such-command');

  assert.deepEqual(outcome, { status: 'refused', reason: 'unknown-command' });
  assert.deepEqual(telemetryClient.actionNames, []);
});

test('an unknown command is refused as unknown-command while offline', async () => {
  const telemetryClient = new FakeTelemetryClient();
  const store = new DeckStateStore();
  store.changeGame(offlineGameState());
  const dispatcher = createDispatcher(store, telemetryClient);

  const outcome = await dispatcher.dispatch('no-such-command');

  assert.deepEqual(outcome, { status: 'refused', reason: 'unknown-command' });
  assert.deepEqual(telemetryClient.actionNames, []);
});

test('a mapped command is refused as offline while the store is offline', async () => {
  const telemetryClient = new FakeTelemetryClient();
  const dispatcher = createDispatcher(new DeckStateStore(), telemetryClient);

  const outcome = await dispatcher.dispatch('gear-toggle');

  assert.deepEqual(outcome, { status: 'refused', reason: 'offline' });
  assert.deepEqual(telemetryClient.actionNames, []);
});

test('a synchronously throwing trigger is refused as failed', async () => {
  const telemetryClient = new FakeTelemetryClient({ kind: 'sync-throw' });
  const dispatcher = createDispatcher(onlineStore(), telemetryClient);

  const outcome = await dispatcher.dispatch('gear-toggle');

  assert.deepEqual(outcome, { status: 'refused', reason: 'failed' });
  assert.deepEqual(telemetryClient.actionNames, ['v_toggle_landing_system']);
});

test('a rejecting trigger is refused as failed', async () => {
  const telemetryClient = new FakeTelemetryClient({ kind: 'rejection' });
  const dispatcher = createDispatcher(onlineStore(), telemetryClient);

  const outcome = await dispatcher.dispatch('gear-toggle');

  assert.deepEqual(outcome, { status: 'refused', reason: 'failed' });
  assert.deepEqual(telemetryClient.actionNames, ['v_toggle_landing_system']);
});
