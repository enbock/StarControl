import assert from 'node:assert/strict';
import test from 'node:test';
import SystemScheduler from './SystemScheduler.js';

const SHORT_DELAY_MS = 5;
const WAIT_AFTER_CANCEL_MS = 20;

test('schedule runs the function after the delay, not synchronously', async () => {
  const scheduler = new SystemScheduler();
  const order: string[] = [];
  const done = new Promise<void>((resolve) => {
    scheduler.schedule(SHORT_DELAY_MS, () => {
      order.push('scheduled');
      resolve();
    });
  });
  order.push('after schedule');

  await done;

  assert.deepEqual(order, ['after schedule', 'scheduled']);
});

test('cancel prevents the scheduled function from running', async () => {
  const scheduler = new SystemScheduler();
  let ran = false;
  const cancel = scheduler.schedule(SHORT_DELAY_MS, () => {
    ran = true;
  });

  cancel();

  await wait(WAIT_AFTER_CANCEL_MS);
  assert.equal(ran, false);
});

test('cancelling twice is harmless', async () => {
  const scheduler = new SystemScheduler();
  let ran = false;
  const cancel = scheduler.schedule(SHORT_DELAY_MS, () => {
    ran = true;
  });

  cancel();
  cancel();

  await wait(WAIT_AFTER_CANCEL_MS);
  assert.equal(ran, false);
});

test('cancel after the function ran does not affect a later schedule', async () => {
  const scheduler = new SystemScheduler();
  const ran: string[] = [];
  const firstRan = new Promise<void>((resolve) => {
    const cancelFirst = scheduler.schedule(SHORT_DELAY_MS, () => {
      ran.push('first');
      resolve();
      cancelFirst();
    });
  });
  await firstRan;

  const secondRan = new Promise<void>((resolve) => {
    scheduler.schedule(SHORT_DELAY_MS, () => {
      ran.push('second');
      resolve();
    });
  });
  await secondRan;

  assert.deepEqual(ran, ['first', 'second']);
});

test('schedule rejects a negative or non-finite delay', () => {
  const scheduler = new SystemScheduler();
  const invalidDelays: readonly number[] = [
    -1,
    -0.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  for (const delayMs of invalidDelays) {
    assert.throws(() => scheduler.schedule(delayMs, () => undefined), /Scheduled delay/);
  }
});

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}
