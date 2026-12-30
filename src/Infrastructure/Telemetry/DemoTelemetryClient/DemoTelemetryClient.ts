import type { GameActionOutcome } from '../../../Core/Actions/ActionOutcome.js';
import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import { onlineGameState } from '../../../Core/Deck/GameState.js';
import type { QuantumTravelPhase, QuantumTravelState } from '../../../Core/Deck/VehicleGameState.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';
import type { TelemetryListener, TelemetrySession } from '../../../Core/Telemetry/TelemetryClient.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';

const DEFAULT_STEP_INTERVAL_MS = 500;

function travel(
  phase: QuantumTravelPhase,
  etaSeconds: number | null = null,
  remainingDistanceM: number | null = null,
): QuantumTravelState {
  return { phase, etaSeconds, remainingDistanceM };
}

const DEMO_STEPS: readonly OnlineGameState[] = [
  onlineGameState(
    { operatorMode: 'flight' },
    {
      gear: 'retracted',
      ifcsCoupled: true,
      hydrogenFuel: 0.98,
      quantumFuel: 0.9,
      quantumTravel: travel('off'),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'combat' },
    {
      gear: 'deploying',
      ifcsCoupled: false,
      hydrogenFuel: 0.95,
      quantumFuel: 0.86,
      quantumTravel: travel('idle'),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'scanning' },
    {
      gear: 'deployed',
      ifcsCoupled: true,
      hydrogenFuel: 0.92,
      quantumFuel: 0.82,
      quantumTravel: travel('aligning'),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'quantum-navigation' },
    {
      gear: 'deployed',
      ifcsCoupled: true,
      hydrogenFuel: 0.89,
      quantumFuel: 0.78,
      quantumTravel: travel('traveling', 42, 23_500_000),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'mining' },
    {
      gear: 'retracting',
      ifcsCoupled: false,
      hydrogenFuel: 0.86,
      quantumFuel: 0.74,
      quantumTravel: travel('traveling', 38, 21_000_000),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'turret' },
    {
      gear: 'retracted',
      ifcsCoupled: true,
      hydrogenFuel: 0.83,
      quantumFuel: 0.7,
      quantumTravel: travel('cooldown'),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'missile' },
    {
      gear: 'deployed',
      ifcsCoupled: true,
      hydrogenFuel: 0.8,
      quantumFuel: 0.66,
      quantumTravel: travel('traveling', 27, 15_100_000),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'refuel' },
    {
      gear: 'deployed',
      ifcsCoupled: false,
      hydrogenFuel: 0.77,
      quantumFuel: 0.62,
      quantumTravel: travel('idle'),
      doorsLocked: null,
    },
  ),
  onlineGameState(
    { operatorMode: 'salvage' },
    {
      gear: 'deploying',
      ifcsCoupled: true,
      hydrogenFuel: 0.74,
      quantumFuel: 0.58,
      quantumTravel: travel('off'),
      doorsLocked: null,
    },
  ),
  onlineGameState({ operatorMode: null }, null),
  onlineGameState(
    { operatorMode: 'flight' },
    {
      gear: 'deployed',
      ifcsCoupled: false,
      hydrogenFuel: 0.22,
      quantumFuel: 0.08,
      quantumTravel: travel('cooldown'),
      doorsLocked: null,
    },
  ),
  onlineGameState(null, null),
];

export default class DemoTelemetryClient implements TelemetryClient {
  private readonly scheduler: Scheduler;
  private readonly stepIntervalMs: number;

  constructor(scheduler: Scheduler, stepIntervalMs: number = DEFAULT_STEP_INTERVAL_MS) {
    if (!Number.isInteger(stepIntervalMs) || stepIntervalMs <= 0) {
      throw new Error(`Demo telemetry step interval must be a positive integer, got ${stepIntervalMs}.`);
    }
    this.scheduler = scheduler;
    this.stepIntervalMs = stepIntervalMs;
  }

  connect(listener: TelemetryListener): TelemetrySession {
    return new DemoTelemetrySession(this.scheduler, this.stepIntervalMs, listener);
  }

  triggerAction(): Promise<GameActionOutcome> {
    return Promise.resolve({ status: 'accepted' });
  }
}

class DemoTelemetrySession implements TelemetrySession {
  private readonly scheduler: Scheduler;
  private readonly stepIntervalMs: number;
  private readonly listener: TelemetryListener;
  private stepIndex = 0;
  private cancelScheduled: CancelScheduled | undefined;
  private closed = false;

  constructor(scheduler: Scheduler, stepIntervalMs: number, listener: TelemetryListener) {
    this.scheduler = scheduler;
    this.stepIntervalMs = stepIntervalMs;
    this.listener = listener;
    this.emitCurrentStep();
  }

  close(): void {
    this.closed = true;
    this.cancelScheduled?.();
    this.cancelScheduled = undefined;
  }

  private emitCurrentStep(): void {
    this.listener.onGameState(stepAt(this.stepIndex));
    this.scheduleNextStep();
  }

  private scheduleNextStep(): void {
    if (this.closed) {
      return;
    }
    this.cancelScheduled = this.scheduler.schedule(this.stepIntervalMs, () => {
      this.advanceStep();
    });
  }

  private advanceStep(): void {
    if (this.closed) {
      return;
    }
    this.stepIndex = (this.stepIndex + 1) % DEMO_STEPS.length;
    this.emitCurrentStep();
  }
}

function stepAt(index: number): OnlineGameState {
  const step = DEMO_STEPS[index];
  if (step === undefined) {
    throw new Error(`Demo telemetry has no step ${index}.`);
  }
  return step;
}
