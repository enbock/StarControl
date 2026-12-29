import type GameActionName from '../Actions/GameActionName.js';
import type { GameActionOutcome } from '../Actions/ActionOutcome.js';
import type { OnlineGameState } from '../Deck/GameState.js';

export type TelemetryCloseReason = 'unauthorized' | 'unavailable' | 'rate-limited' | 'ended' | 'error';

export interface TelemetryListener {
  onGameState(state: OnlineGameState): void;
  onClosed(reason: TelemetryCloseReason): void;
}

export interface TelemetrySession {
  close(): void;
}

export default interface TelemetryClient {
  connect(listener: TelemetryListener): TelemetrySession;
  triggerAction(actionName: GameActionName): Promise<GameActionOutcome>;
}
