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
}
