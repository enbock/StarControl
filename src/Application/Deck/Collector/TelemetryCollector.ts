import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import { offlineGameState } from '../../../Core/Deck/GameState.js';
import type DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';
import type {
  TelemetryCloseReason,
  TelemetryListener,
  TelemetrySession,
} from '../../../Core/Telemetry/TelemetryClient.js';
import type ReconnectBackoff from '../../../Core/Time/ReconnectBackoff.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';

export type TelemetryStatus =
  | { readonly online: true }
  | { readonly online: false; readonly reason: TelemetryCloseReason };

export default class TelemetryCollector {
  private readonly client: TelemetryClient;
  private readonly store: DeckStateStore;
  private readonly backoff: ReconnectBackoff;
  private readonly scheduler: Scheduler;
  private readonly onStatusChange: (status: TelemetryStatus) => void;
  private running = false;
  private generation = 0;
  private activeAttemptId: number | undefined;
  private attempt = 0;
  private session: TelemetrySession | undefined;
  private cancelRetry: CancelScheduled | undefined;
  private lastStatus: TelemetryStatus | undefined;

  constructor(
    client: TelemetryClient,
    store: DeckStateStore,
    backoff: ReconnectBackoff,
    scheduler: Scheduler,
    onStatusChange: (status: TelemetryStatus) => void = () => undefined,
  ) {
    this.client = client;
    this.store = store;
    this.backoff = backoff;
    this.scheduler = scheduler;
    this.onStatusChange = onStatusChange;
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.attempt = 0;
    this.lastStatus = undefined;
    this.connect();
  }

  stop(): void {
    this.running = false;
    this.activeAttemptId = undefined;
    this.cancelRetry?.();
    this.cancelRetry = undefined;
    const session = this.session;
    this.session = undefined;
    closeSessionQuietly(session);
  }

  private connect(): void {
    const attemptId = ++this.generation;
    this.activeAttemptId = attemptId;
    const listener: TelemetryListener = {
      onGameState: (state) => this.handleGameState(attemptId, state),
      onClosed: (reason) => this.handleClosed(attemptId, reason),
    };
    const session = this.client.connect(listener);
    if (this.activeAttemptId !== attemptId) {
      session.close();
      return;
    }
    this.session = session;
  }

  private handleGameState(attemptId: number, state: OnlineGameState): void {
    if (this.activeAttemptId !== attemptId) {
      return;
    }
    this.attempt = 0;
    this.store.changeGame(state);
    this.reportStatus({ online: true });
  }

  private handleClosed(attemptId: number, reason: TelemetryCloseReason): void {
    if (this.activeAttemptId !== attemptId) {
      return;
    }
    this.activeAttemptId = undefined;
    const session = this.session;
    this.session = undefined;
    closeSessionQuietly(session);
    this.store.changeGame(offlineGameState());
    this.reportStatus({ online: false, reason });
    this.scheduleRetry(attemptId);
  }

  private scheduleRetry(attemptId: number): void {
    const delayMs = this.backoff.delayFor(this.attempt);
    this.attempt += 1;
    this.cancelRetry = this.scheduler.schedule(delayMs, () => {
      this.retry(attemptId);
    });
  }

  private retry(attemptId: number): void {
    if (!this.running || attemptId !== this.generation) {
      return;
    }
    this.cancelRetry = undefined;
    this.connect();
  }

  private reportStatus(status: TelemetryStatus): void {
    if (sameTelemetryStatus(this.lastStatus, status)) {
      return;
    }
    this.lastStatus = status;
    this.onStatusChange(status);
  }
}

function sameTelemetryStatus(previous: TelemetryStatus | undefined, next: TelemetryStatus): boolean {
  if (previous === undefined) {
    return false;
  }
  if (previous.online) {
    return next.online;
  }
  return !next.online && previous.reason === next.reason;
}

function closeSessionQuietly(session: TelemetrySession | undefined): void {
  try {
    session?.close();
  } catch {}
}
