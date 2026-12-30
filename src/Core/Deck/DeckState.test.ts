import assert from 'node:assert/strict';
import test from 'node:test';
import type DeckState from './DeckState.js';
import { createEmptyDeckState, isOnlineDeckState, type OnlineDeckState } from './DeckState.js';
import { offlineGameState, onlineGameState, type GameState } from './GameState.js';

function stateWithGame(game: GameState): DeckState {
  return { revision: 1, slots: createEmptyDeckState().slots, game };
}

function populatedOnlineState(): DeckState {
  return stateWithGame(
    onlineGameState(
      { operatorMode: 'flight' },
      { gear: 'deployed', ifcsCoupled: true, hydrogenFuel: 0.75, quantumFuel: 0.5, quantumTravel: null, doorsLocked: null },
    ),
  );
}

test('isOnlineDeckState accepts an online state and narrows it to the online game state', () => {
  const state = populatedOnlineState();
  assert.equal(isOnlineDeckState(state), true);
  if (!isOnlineDeckState(state)) {
    throw new Error('Expected an online deck state.');
  }
  const online: OnlineDeckState = state;
  assert.equal(online.game.connection, 'online');
  assert.equal(online.game.actor?.operatorMode, 'flight');
  assert.equal(online.game.vehicle?.hydrogenFuel, 0.75);
});

test('isOnlineDeckState rejects the empty deck state and an offline state', () => {
  assert.equal(isOnlineDeckState(createEmptyDeckState()), false);
  assert.equal(isOnlineDeckState(stateWithGame(offlineGameState())), false);
});
