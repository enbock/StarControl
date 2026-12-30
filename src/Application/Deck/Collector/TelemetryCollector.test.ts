import assert from 'node:assert/strict';
import test from 'node:test';
import type { GameActionOutcome } from '../../../Core/Actions/ActionOutcome.js';
import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import { offlineGameState, onlineGameState } from '../../../Core/Deck/GameState.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';
import type {
  TelemetryCloseReason,
  TelemetryListener,
  TelemetrySession,
} from '../../../Core/Telemetry/TelemetryClient.js';
import ReconnectBackoff from '../../../Core/Time/ReconnectBackoff.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';
import TelemetryCollector from './TelemetryCollector.js';
import type { TelemetryStatus } from './TelemetryCollector.js';

interface ScheduledTask {
  readonly delayMs: number;
  readonly run: () => void;
  cancelled: boolean;
}

class ManualScheduler implements Scheduler {
  readonly tasks: ScheduledTask[] = [];
  runImmediately = false;

  schedule(delayMs: number, run: () => void): CancelScheduled {
    const task: ScheduledTask = { delayMs, run, cancelled: false };
    this.tasks.push(task);
    if (this.runImmediately) {
      task.run();
    }
    return () => {
      task.cancelled = true;
    };
  }
}

class FakeTelemetrySession implements TelemetrySession {
  readonly listener: TelemetryListener;
  closeCount = 0;
  failOnClose = false;

  constructor(listener: TelemetryListener) {
    this.listener = listener;
  }

  close(): void {
    this.closeCount += 1;
    if (this.failOnClose) {
      throw new Error('session close failed');
    }
  }

  emitGameState(state: OnlineGameState): void {
    this.listener.onGameState(state);
  }

  emitClosed(reason: TelemetryCloseReason): void {
    this.listener.onClosed(reason);
  }
}

class FakeTelemetryClient implements TelemetryClient {
  readonly sessions: FakeTelemetrySession[] = [];
  onConnect: ((listener: TelemetryListener) => void) | undefined;

  connect(listener: TelemetryListener): TelemetrySession {
    const session = new FakeTelemetrySession(listener);
    this.sessions.push(session);
    this.onConnect?.(listener);
    return session;
  }

  triggerAction(): Promise<GameActionOutcome> {
    return Promise.resolve({ status: 'accepted' });
  }
}

interface CollectorFixture {
  readonly client: FakeTelemetryClient;
  readonly store: DeckStateStore;
  readonly scheduler: ManualScheduler;
  readonly statuses: TelemetryStatus[];
  readonly collector: TelemetryCollector;
}

const ONLINE_STATE: OnlineGameState = onlineGameState(
  { operatorMode: 'flight' },
  {
    gear: 'deployed',
    ifcsCoupled: true,
    hydrogenFuel: 0.8,
    quantumFuel: 0.6,
    quantumTravel: { phase: 'off', etaSeconds: null, remainingDistanceM: null },
    doorsLocked: null,
  },
);

function createCollector(): CollectorFixture {
  const client = new FakeTelemetryClient();
  const store = new DeckStateStore();
  const scheduler = new ManualScheduler();
  const statuses: TelemetryStatus[] = [];
  const collector = new TelemetryCollector(
    client,
    store,
    new ReconnectBackoff(100, 400),
    scheduler,
    (status) => statuses.push(status),
  );
  return { client, store, scheduler, statuses, collector };
}

function sessionAt(client: FakeTelemetryClient, index: number): FakeTelemetrySession {
  const session = client.sessions[index];
  assert.ok(session !== undefined, `expected telemetry session ${index}`);
  return session;
}

function scheduledTaskAt(scheduler: ManualScheduler, index: number): ScheduledTask {
  const task = scheduler.tasks[index];
  assert.ok(task !== undefined, `expected scheduled task ${index}`);
  return task;
}

function runScheduledTask(scheduler: ManualScheduler, index: number): void {
  const task = scheduledTaskAt(scheduler, index);
  assert.equal(task.cancelled, false, `expected scheduled task ${index} to be pending`);
  task.run();
}

test('start connects once and reports no status before the first outcome', () => {
  const { client, statuses, collector } = createCollector();

  collector.start();
  collector.start();

  assert.equal(client.sessions.length, 1);
  assert.deepEqual(statuses, []);
});

test('the first frame stores the online game and reports online once', () => {
  const { client, store, statuses, collector } = createCollector();
  collector.start();

  sessionAt(client, 0).emitGameState(ONLINE_STATE);

  assert.equal(store.readState().revision, 1);
  assert.deepEqual(store.readState().game, ONLINE_STATE);
  assert.deepEqual(statuses, [{ online: true }]);
});

test('an identical frame adds no revision and no second status', () => {
  const { client, store, statuses, collector } = createCollector();
  collector.start();
  const session = sessionAt(client, 0);

  session.emitGameState(ONLINE_STATE);
  session.emitGameState(ONLINE_STATE);

  assert.equal(store.readState().revision, 1);
  assert.deepEqual(statuses, [{ online: true }]);
});

test('a close stores the offline game, reports the reason and schedules the first retry after 100 ms', () => {
  const { client, store, scheduler, statuses, collector } = createCollector();
  collector.start();
  const session = sessionAt(client, 0);
  session.emitGameState(ONLINE_STATE);

  session.emitClosed('unavailable');

  const game = store.readState().game;
  assert.equal(store.readState().revision, 2);
  assert.deepEqual(game, offlineGameState());
  assert.equal(Object.hasOwn(game, 'actor'), false);
  assert.equal(Object.hasOwn(game, 'vehicle'), false);
  assert.deepEqual(statuses, [{ online: true }, { online: false, reason: 'unavailable' }]);
  assert.equal(scheduler.tasks.length, 1);
  assert.equal(scheduledTaskAt(scheduler, 0).delayMs, 100);
});

test('retries open a new session and back off 100, 200, 400 and cap at 400 ms', () => {
  const { client, scheduler, collector } = createCollector();
  collector.start();

  sessionAt(client, 0).emitClosed('unavailable');
  runScheduledTask(scheduler, 0);
  assert.equal(client.sessions.length, 2);
  sessionAt(client, 1).emitClosed('unavailable');
  runScheduledTask(scheduler, 1);
  sessionAt(client, 2).emitClosed('unavailable');
  runScheduledTask(scheduler, 2);
  sessionAt(client, 3).emitClosed('unavailable');

  assert.equal(client.sessions.length, 4);
  assert.deepEqual(
    scheduler.tasks.map((task) => task.delayMs),
    [100, 200, 400, 400],
  );
});

test('a frame resets the backoff attempt counter', () => {
  const { client, scheduler, collector } = createCollector();
  collector.start();
  sessionAt(client, 0).emitClosed('unavailable');
  runScheduledTask(scheduler, 0);

  const second = sessionAt(client, 1);
  second.emitGameState(ONLINE_STATE);
  second.emitClosed('ended');

  assert.equal(scheduledTaskAt(scheduler, 1).delayMs, 100);
});

test('a repeated close reason is not reported again, a different reason is', () => {
  const { client, scheduler, statuses, collector } = createCollector();
  collector.start();
  sessionAt(client, 0).emitGameState(ONLINE_STATE);
  sessionAt(client, 0).emitClosed('unavailable');
  runScheduledTask(scheduler, 0);
  sessionAt(client, 1).emitClosed('unavailable');
  runScheduledTask(scheduler, 1);
  sessionAt(client, 2).emitClosed('ended');

  assert.deepEqual(statuses, [
    { online: true },
    { online: false, reason: 'unavailable' },
    { online: false, reason: 'ended' },
  ]);
});

test('late callbacks from a superseded session are ignored', () => {
  const { client, store, scheduler, statuses, collector } = createCollector();
  collector.start();
  const first = sessionAt(client, 0);
  first.emitClosed('unavailable');
  runScheduledTask(scheduler, 0);
  const revisionBefore = store.readState().revision;
  const statusesBefore = [...statuses];

  first.emitGameState(ONLINE_STATE);
  first.emitClosed('ended');

  assert.equal(store.readState().revision, revisionBefore);
  assert.deepEqual(store.readState().game, offlineGameState());
  assert.deepEqual(statuses, statusesBefore);
  assert.equal(scheduler.tasks.length, 1);
});

test('stop closes the active session and ignores later callbacks', () => {
  const { client, store, statuses, collector } = createCollector();
  collector.start();
  const session = sessionAt(client, 0);
  session.emitGameState(ONLINE_STATE);

  collector.stop();
  session.emitGameState(ONLINE_STATE);
  session.emitClosed('unavailable');

  assert.equal(session.closeCount, 1);
  assert.equal(store.readState().revision, 1);
  assert.deepEqual(store.readState().game, ONLINE_STATE);
  assert.deepEqual(statuses, [{ online: true }]);
});

test('stop cancels a pending retry and a stale timer run opens no session', () => {
  const { client, scheduler, statuses, collector } = createCollector();
  collector.start();
  sessionAt(client, 0).emitClosed('unavailable');
  const statusesBefore = [...statuses];

  collector.stop();
  const pending = scheduledTaskAt(scheduler, 0);
  pending.run();

  assert.equal(pending.cancelled, true);
  assert.equal(client.sessions.length, 1);
  assert.deepEqual(statuses, statusesBefore);
});

test('a game state emitted synchronously inside connect is applied', () => {
  const { client, store, scheduler, statuses, collector } = createCollector();
  client.onConnect = (listener) => {
    listener.onGameState(ONLINE_STATE);
  };

  collector.start();

  assert.equal(store.readState().revision, 1);
  assert.deepEqual(store.readState().game, ONLINE_STATE);
  assert.deepEqual(statuses, [{ online: true }]);
  assert.equal(scheduler.tasks.length, 0);
});

test('a session returned for an attempt stopped during connect is closed immediately', () => {
  const { client, statuses, collector } = createCollector();
  client.onConnect = () => {
    collector.stop();
  };

  collector.start();

  assert.equal(client.sessions.length, 1);
  assert.equal(sessionAt(client, 0).closeCount, 1);
  assert.deepEqual(statuses, []);
});

test('a session returned for an attempt superseded during connect is closed immediately', () => {
  const { client, scheduler, collector } = createCollector();
  scheduler.runImmediately = true;
  client.onConnect = (listener) => {
    if (client.sessions.length === 1) {
      listener.onClosed('unavailable');
    }
  };

  collector.start();

  assert.equal(client.sessions.length, 2);
  assert.equal(sessionAt(client, 0).closeCount, 1);
  assert.equal(sessionAt(client, 1).closeCount, 0);
});

test('a naturally closed session is closed once and its late callbacks schedule no further attempt', () => {
  const { client, scheduler, collector } = createCollector();
  collector.start();
  const first = sessionAt(client, 0);

  first.emitClosed('ended');

  assert.equal(first.closeCount, 1);
  assert.equal(scheduler.tasks.length, 1);
  runScheduledTask(scheduler, 0);
  first.emitGameState(ONLINE_STATE);
  first.emitClosed('unavailable');

  assert.equal(client.sessions.length, 2);
  assert.equal(first.closeCount, 1);
  assert.equal(scheduler.tasks.length, 1);
});

test('a throwing session close neither breaks the close handling nor stop', () => {
  const { client, scheduler, statuses, collector } = createCollector();
  collector.start();
  const first = sessionAt(client, 0);
  first.failOnClose = true;

  first.emitClosed('unavailable');

  assert.equal(first.closeCount, 1);
  assert.deepEqual(statuses, [{ online: false, reason: 'unavailable' }]);
  assert.equal(scheduledTaskAt(scheduler, 0).delayMs, 100);
  runScheduledTask(scheduler, 0);
  const second = sessionAt(client, 1);
  second.failOnClose = true;

  collector.stop();

  assert.equal(second.closeCount, 1);
});

test('the collector works without a status callback', () => {
  const client = new FakeTelemetryClient();
  const store = new DeckStateStore();
  const scheduler = new ManualScheduler();
  const collector = new TelemetryCollector(
    client,
    store,
    new ReconnectBackoff(100, 400),
    scheduler,
  );
  collector.start();

  const session = sessionAt(client, 0);
  session.emitGameState(ONLINE_STATE);
  session.emitClosed('unavailable');

  assert.equal(store.readState().revision, 2);
  assert.deepEqual(store.readState().game, offlineGameState());
  assert.equal(session.closeCount, 1);
  assert.equal(scheduledTaskAt(scheduler, 0).delayMs, 100);
});

test('a restarted collector reports its first status again and restarts the backoff', () => {
  const { client, scheduler, statuses, collector } = createCollector();
  collector.start();
  sessionAt(client, 0).emitClosed('unavailable');
  runScheduledTask(scheduler, 0);
  sessionAt(client, 1).emitClosed('unavailable');
  assert.equal(scheduledTaskAt(scheduler, 1).delayMs, 200);

  collector.stop();
  collector.start();
  sessionAt(client, 2).emitClosed('unavailable');

  assert.deepEqual(statuses, [
    { online: false, reason: 'unavailable' },
    { online: false, reason: 'unavailable' },
  ]);
  assert.equal(scheduledTaskAt(scheduler, 2).delayMs, 100);
});
