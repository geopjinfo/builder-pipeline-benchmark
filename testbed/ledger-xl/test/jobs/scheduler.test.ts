import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JobQueue } from '../../src/jobs/queue.js';
import { defaultSchedule, periodKey, Scheduler } from '../../src/jobs/scheduler.js';
import { createManualClock } from '../../src/shared/clock.js';

describe('scheduler', () => {
  it('derives the period key from the clock', () => {
    const now = new Date('2024-06-15T12:34:56.000Z');
    assert.equal(periodKey('minute', now), '2024-06-15T12:34');
    assert.equal(periodKey('hour', now), '2024-06-15T12');
    assert.equal(periodKey('day', now), '2024-06-15');
  });

  it('enqueues each entry once per period and again when the period changes', async () => {
    const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
    const queue = new JobQueue({ clock });
    const runs: string[] = [];
    queue.register('recurring.materialize', async (payload: { asOf?: string }) => {
      runs.push(`materialize:${payload.asOf}`);
    });
    queue.register('webhooks.dispatch', async () => {
      runs.push('dispatch');
    });
    const scheduler = new Scheduler(queue, { clock, entries: defaultSchedule });

    const first = await scheduler.tick();
    assert.deepEqual(first.enqueued, ['recurring.materialize', 'webhooks.dispatch']);
    assert.deepEqual(first.periodKeys, { 'recurring.materialize': '2024-06-15', 'webhooks.dispatch': '2024-06-15T12:00' });
    const second = await scheduler.tick();
    assert.deepEqual(second.enqueued, []);
    assert.deepEqual(second.skipped, ['recurring.materialize', 'webhooks.dispatch']);

    clock.advance(60_000);
    const third = await scheduler.tick();
    assert.deepEqual(third.enqueued, ['webhooks.dispatch']);

    assert.equal(await queue.drain(), 3);
    assert.deepEqual(runs, ['materialize:2024-06-15', 'dispatch', 'dispatch']);
  });

  it('refuses a schedule that lists one job type twice', () => {
    const queue = new JobQueue();
    assert.throws(() => new Scheduler(queue, { entries: [{ type: 'a', period: 'day' }, { type: 'a', period: 'hour' }] }), /listed twice/);
  });

  it('starts and stops the interval', async () => {
    const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
    const queue = new JobQueue({ clock });
    queue.register('tick', async () => {});
    const scheduler = new Scheduler(queue, { clock, entries: [{ type: 'tick', period: 'minute' }] });
    scheduler.start(60_000);
    assert.equal(scheduler.isRunning(), true);
    scheduler.start(60_000);
    scheduler.stop();
    assert.equal(scheduler.isRunning(), false);
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal((await queue.store.countByStatus()).pending, 1);
  });
});
