import assert from 'node:assert/strict';
import test from 'node:test';
import { onlineGameState } from '../../../Core/Deck/GameState.js';
import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import type { QuantumTravelPhase, QuantumTravelState } from '../../../Core/Deck/VehicleGameState.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';
import type { TelemetryCloseReason, TelemetryListener } from '../../../Core/Telemetry/TelemetryClient.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';
import DemoTelemetryClient from './DemoTelemetryClient.js';

const SCRIPT_LENGTH = 12;

interface ScheduledTask {
  readonly delayMs: number;
  readonly run: () => void;
  cancelled: boolean;
}

class ManualScheduler implements Scheduler {
  readonly tasks: ScheduledTask[] = [];

  schedule(delayMs: number, run: () => void): CancelScheduled {
    const task: ScheduledTask = { delayMs, run, cancelled: false };
    this.tasks.push(task);
    return () => {
      task.cancelled = true;
    };
  }
}

class RecordingListener implements TelemetryListener {
  readonly states: OnlineGameState[] = [];
  readonly closedReasons: TelemetryCloseReason[] = [];
  stateHook: ((state: OnlineGameState) => void) | undefined;

  onGameState(state: OnlineGameState): void {
    this.states.push(state);
    this.stateHook?.(state);
  }

  onClosed(reason: TelemetryCloseReason): void {
    this.closedReasons.push(reason);
  }
}

function travel(
  phase: QuantumTravelPhase,
  etaSeconds: number | null = null,
  remainingDistanceM: number | null = null,
): QuantumTravelState {
  return { phase, etaSeconds, remainingDistanceM };
}

const EXPECTED_SCRIPT: readonly OnlineGameState[] = [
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

function scheduledTaskAt(scheduler: ManualScheduler, index: number): ScheduledTask {
  const task = scheduler.tasks[index];
  assert.ok(task !== undefined, `expected scheduled task ${index}`);
  return task;
}

function scriptStates(): OnlineGameState[] {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();
  new DemoTelemetryClient(scheduler).connect(listener);
  for (let step = 1; step < SCRIPT_LENGTH; step += 1) {
    scheduledTaskAt(scheduler, step - 1).run();
  }
  return listener.states;
}

test('constructor rejects a non-positive or non-integer step interval', () => {
  const scheduler = new ManualScheduler();
  const invalidIntervals: readonly number[] = [0, -500, 1.5, Number.NaN, Number.POSITIVE_INFINITY];
  for (const stepIntervalMs of invalidIntervals) {
    assert.throws(() => new DemoTelemetryClient(scheduler, stepIntervalMs), /step interval/);
  }
});

test('connect emits the first step synchronously and schedules the next one after the default interval', () => {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();

  new DemoTelemetryClient(scheduler).connect(listener);

  assert.deepEqual(listener.states, [EXPECTED_SCRIPT[0]]);
  assert.equal(scheduler.tasks.length, 1);
  assert.equal(scheduledTaskAt(scheduler, 0).delayMs, 500);
});

test('connect schedules the next step after the configured interval', () => {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();

  new DemoTelemetryClient(scheduler, 250).connect(listener);

  assert.equal(listener.states.length, 1);
  assert.equal(scheduledTaskAt(scheduler, 0).delayMs, 250);
});

test('the session emits the twelve scripted steps in order and wraps around to the first step', () => {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();

  new DemoTelemetryClient(scheduler).connect(listener);
  for (let step = 1; step <= SCRIPT_LENGTH; step += 1) {
    scheduledTaskAt(scheduler, step - 1).run();
  }

  assert.deepEqual(listener.states, [...EXPECTED_SCRIPT, EXPECTED_SCRIPT[0]]);
  assert.equal(scheduler.tasks.length, SCRIPT_LENGTH + 1);
  assert.deepEqual(
    scheduler.tasks.map((task) => task.delayMs),
    new Array<number>(SCRIPT_LENGTH + 1).fill(500),
  );
  assert.deepEqual(listener.closedReasons, []);
});

test('the script covers every operator mode, gear state, coupling value, fuel warning and quantum phase', () => {
  const states = scriptStates();

  assert.deepEqual(
    new Set(states.map((state) => (state.actor === null ? 'no-actor' : state.actor.operatorMode))),
    new Set([
      'no-actor',
      null,
      'flight',
      'combat',
      'turret',
      'missile',
      'scanning',
      'mining',
      'quantum-navigation',
      'refuel',
      'salvage',
    ]),
  );
  const vehicles = states.flatMap((state) => (state.vehicle === null ? [] : [state.vehicle]));
  assert.deepEqual(
    new Set(vehicles.map((vehicle) => vehicle.gear)),
    new Set(['retracted', 'deploying', 'deployed', 'retracting']),
  );
  assert.deepEqual(
    new Set(vehicles.map((vehicle) => vehicle.ifcsCoupled)),
    new Set([true, false]),
  );
  assert.ok(vehicles.some((vehicle) => vehicle.hydrogenFuel !== null && vehicle.hydrogenFuel <= 0.25));
  assert.ok(vehicles.some((vehicle) => vehicle.quantumFuel !== null && vehicle.quantumFuel <= 0.1));
  assert.deepEqual(
    new Set(vehicles.map((vehicle) => vehicle.quantumTravel?.phase ?? null)),
    new Set(['off', 'idle', 'aligning', 'traveling', 'cooldown']),
  );
  assert.deepEqual(new Set(vehicles.map((vehicle) => vehicle.doorsLocked)), new Set([null]));
  assert.equal(states.filter((state) => state.actor === null).length, 1);
  assert.equal(states.filter((state) => state.vehicle === null).length, 2);
});

test('closing the session cancels the pending step and silences later scheduled runs', () => {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();
  const session = new DemoTelemetryClient(scheduler).connect(listener);

  session.close();
  const pending = scheduledTaskAt(scheduler, 0);
  pending.run();
  session.close();

  assert.equal(pending.cancelled, true);
  assert.equal(listener.states.length, 1);
  assert.equal(scheduler.tasks.length, 1);
  assert.deepEqual(listener.closedReasons, []);
});

test('triggerAction accepts any action name and leaves the scripted demo steps untouched', async () => {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();
  const client: TelemetryClient = new DemoTelemetryClient(scheduler);
  client.connect(listener);

  assert.deepEqual(await client.triggerAction('v_toggle_landing_system'), { status: 'accepted' });
  assert.deepEqual(await client.triggerAction('v_ifcs_vector_decoupling_toggle'), { status: 'accepted' });
  assert.deepEqual(await client.triggerAction('v_action_without_a_catalog_entry'), { status: 'accepted' });

  assert.equal(scheduler.tasks.length, 1);
  assert.equal(listener.states.length, 1);
  for (let step = 1; step < SCRIPT_LENGTH; step += 1) {
    scheduledTaskAt(scheduler, step - 1).run();
  }
  assert.deepEqual(listener.states, EXPECTED_SCRIPT);
  assert.equal(scheduler.tasks.length, SCRIPT_LENGTH);
  assert.deepEqual(listener.closedReasons, []);
});

test('a listener that closes the session during an emission schedules no further step', () => {
  const scheduler = new ManualScheduler();
  const listener = new RecordingListener();
  const session = new DemoTelemetryClient(scheduler).connect(listener);
  listener.stateHook = () => {
    session.close();
  };

  scheduledTaskAt(scheduler, 0).run();
  scheduledTaskAt(scheduler, 0).run();

  assert.equal(scheduledTaskAt(scheduler, 0).cancelled, true);
  assert.equal(listener.states.length, 2);
  assert.equal(scheduler.tasks.length, 1);
  assert.deepEqual(listener.closedReasons, []);
});
