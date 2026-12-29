import assert from 'node:assert/strict';
import test from 'node:test';
import ReconnectBackoff from '../../../Core/Time/ReconnectBackoff.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';
import type StateStreamConnection from '../../../Core/Web/StateStreamConnection.js';
import StateStreamLink from './StateStreamLink.js';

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

class FakeStateStreamConnection implements StateStreamConnection {
  readonly calls: string[] = [];
  closeCount = 0;
  private openListener: (() => void) | undefined;
  private messageListener: ((text: string) => void) | undefined;
  private closeListener: (() => void) | undefined;

  onOpen(listener: () => void): void {
    this.calls.push('onOpen');
    this.openListener = listener;
  }

  onMessage(listener: (text: string) => void): void {
    this.calls.push('onMessage');
    this.messageListener = listener;
  }

  onClose(listener: () => void): void {
    this.calls.push('onClose');
    this.closeListener = listener;
  }

  connect(): void {
    this.calls.push('connect');
  }

  close(): void {
    this.closeCount += 1;
  }

  emitOpen(): void {
    assert.ok(this.openListener !== undefined, 'expected the link to register an open listener');
    this.openListener();
  }

  emitMessage(text: string): void {
    assert.ok(this.messageListener !== undefined, 'expected the link to register a message listener');
    this.messageListener(text);
  }

  emitClose(): void {
    assert.ok(this.closeListener !== undefined, 'expected the link to register a close listener');
    this.closeListener();
  }
}

interface LinkFixture {
  readonly connections: FakeStateStreamConnection[];
  readonly scheduler: ManualScheduler;
  readonly received: string[];
  readonly link: StateStreamLink;
}

function createLink(): LinkFixture {
  const connections: FakeStateStreamConnection[] = [];
  const scheduler = new ManualScheduler();
  const received: string[] = [];
  const link = new StateStreamLink({
    createConnection: () => {
      const connection = new FakeStateStreamConnection();
      connections.push(connection);
      return connection;
    },
    backoff: new ReconnectBackoff(250, 2000),
    scheduler,
  });
  link.onMessage((text) => received.push(text));
  return { connections, scheduler, received, link };
}

function connectionAt(connections: readonly FakeStateStreamConnection[], index: number): FakeStateStreamConnection {
  const connection = connections[index];
  assert.ok(connection !== undefined, `expected connection ${index}`);
  return connection;
}

function scheduledTaskAt(scheduler: ManualScheduler, index: number): ScheduledTask {
  const task = scheduler.tasks[index];
  assert.ok(task !== undefined, `expected scheduled task ${index}`);
  return task;
}

function runScheduledTask(scheduler: ManualScheduler, index: number): void {
  scheduledTaskAt(scheduler, index).run();
}

test('start creates one connection, registers its listeners before connect and only connects once', () => {
  const { connections, link } = createLink();

  link.start();

  assert.equal(connections.length, 1);
  assert.deepEqual(connectionAt(connections, 0).calls, ['onOpen', 'onMessage', 'onClose', 'connect']);
});

test('a text message reaches every listener and a second start opens no second connection', () => {
  const { connections, link, received } = createLink();
  const extra: string[] = [];
  link.onMessage((text) => extra.push(text));

  link.start();
  link.start();
  connectionAt(connections, 0).emitMessage('snapshot');

  assert.equal(connections.length, 1);
  assert.deepEqual(received, ['snapshot']);
  assert.deepEqual(extra, ['snapshot']);
});

test('a close schedules retries after 250, 500, 1000, 2000 and 2000 ms and each retry opens a new connection', () => {
  const { connections, scheduler, link } = createLink();
  link.start();

  for (const expectedConnections of [2, 3, 4, 5]) {
    connectionAt(connections, expectedConnections - 2).emitClose();
    runScheduledTask(scheduler, expectedConnections - 2);
    assert.equal(connections.length, expectedConnections);
  }
  connectionAt(connections, 4).emitClose();

  assert.deepEqual(
    scheduler.tasks.map((task) => task.delayMs),
    [250, 500, 1000, 2000, 2000],
  );
});

test('an open resets the attempt counter so the next close schedules 250 ms again', () => {
  const { connections, scheduler, link } = createLink();
  link.start();
  connectionAt(connections, 0).emitClose();
  runScheduledTask(scheduler, 0);

  connectionAt(connections, 1).emitOpen();
  connectionAt(connections, 1).emitClose();

  assert.equal(scheduledTaskAt(scheduler, 1).delayMs, 250);
});

test('messages, opens and closes of a superseded connection are ignored', () => {
  const { connections, scheduler, link, received } = createLink();
  link.start();
  connectionAt(connections, 0).emitOpen();
  connectionAt(connections, 0).emitClose();
  runScheduledTask(scheduler, 0);
  connectionAt(connections, 1).emitClose();
  runScheduledTask(scheduler, 1);

  connectionAt(connections, 0).emitOpen();
  connectionAt(connections, 0).emitMessage('stale');
  connectionAt(connections, 0).emitClose();
  connectionAt(connections, 2).emitClose();

  assert.deepEqual(received, []);
  assert.deepEqual(
    scheduler.tasks.map((task) => task.delayMs),
    [250, 500, 1000],
  );
});

test('stop closes the current connection and ignores its later events', () => {
  const { connections, scheduler, link, received } = createLink();
  link.start();
  const connection = connectionAt(connections, 0);

  link.stop();

  connection.emitMessage('late');
  connection.emitClose();
  assert.equal(connection.closeCount, 1);
  assert.deepEqual(received, []);
  assert.equal(scheduler.tasks.length, 0);
});

test('stop cancels a pending retry and running the cancelled retry opens nothing', () => {
  const { connections, scheduler, link } = createLink();
  link.start();
  connectionAt(connections, 0).emitClose();

  link.stop();
  const pending = scheduledTaskAt(scheduler, 0);
  pending.run();

  assert.equal(pending.cancelled, true);
  assert.equal(connections.length, 1);
  assert.equal(scheduler.tasks.length, 1);
});

test('a cancelled retry of an earlier run opens no connection after a restart', () => {
  const { connections, scheduler, link } = createLink();
  link.start();
  connectionAt(connections, 0).emitClose();

  link.stop();
  link.start();
  scheduledTaskAt(scheduler, 0).run();

  assert.equal(connections.length, 2);
  assert.equal(scheduler.tasks.length, 1);
});

test('stop before start does nothing', () => {
  const { connections, scheduler, link } = createLink();

  link.stop();

  assert.equal(connections.length, 0);
  assert.equal(scheduler.tasks.length, 0);
});

test('a throwing message listener propagates while the connection stays current', () => {
  const { connections, scheduler, link, received } = createLink();
  link.onMessage(() => {
    throw new Error('decode failed');
  });
  link.start();
  const connection = connectionAt(connections, 0);

  assert.throws(() => connection.emitMessage('first'), /decode failed/);
  assert.throws(() => connection.emitMessage('second'), /decode failed/);
  connection.emitClose();

  assert.deepEqual(received, ['first', 'second']);
  assert.equal(scheduler.tasks.length, 1);
});
