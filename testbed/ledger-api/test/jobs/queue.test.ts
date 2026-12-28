import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JobQueue, type JobQueueOptions } from '../../src/jobs/queue.js';
import { MemoryJobStore } from '../../src/jobs/store/memory.js';
import { JobTimeoutError } from '../../src/jobs/types.js';
import { createManualClock } from '../../src/shared/clock.js';

function makeQueue(overrides: JobQueueOptions = {}, useSystemClock = false) {
  const clock = createManualClock();
  const queue = new JobQueue({
    store: new MemoryJobStore(),
    ...(useSystemClock ? {} : { clock }),
    backoff: { baseMs: 100, factor: 2, maxMs: 10_000, jitter: 0 },
    ...overrides,
  });
  return { queue, clock };
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('JobQueue', () => {
  it('runs an enqueued job through drain', async () => {
    const { queue } = makeQueue();
    const seen: unknown[] = [];
    queue.register<{ id: number }>('echo', async (payload) => {
      seen.push(payload.id);
    });
    const { job, created } = await queue.enqueue('echo', { id: 7 });
    assert.equal(created, true);
    assert.equal(job.status, 'pending');

    const processed = await queue.drain();
    assert.equal(processed, 1);
    assert.deepEqual(seen, [7]);
    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 1);
    assert.equal(stored?.finishedAt, '2024-01-01T00:00:00.000Z');
  });

  it('passes a context to the handler', async () => {
    const { queue } = makeQueue();
    let context: unknown;
    queue.register('ctx', async (_payload, ctx) => {
      context = ctx;
    });
    const { job } = await queue.enqueue('ctx', {}, { maxAttempts: 5 });
    await queue.drain();
    assert.deepEqual(context, { jobId: job.id, attempt: 1, maxAttempts: 5, enqueuedAt: job.createdAt });
  });

  it('deduplicates by idempotency key', async () => {
    const { queue } = makeQueue();
    let runs = 0;
    queue.register('once', async () => {
      runs += 1;
    });
    const first = await queue.enqueue('once', { n: 1 }, { idempotencyKey: 'order-1' });
    const second = await queue.enqueue('once', { n: 2 }, { idempotencyKey: 'order-1' });
    const other = await queue.enqueue('once', { n: 3 }, { idempotencyKey: 'order-2' });
    assert.equal(second.created, false);
    assert.equal(second.job.id, first.job.id);
    assert.equal(other.created, true);
    await queue.drain();
    assert.equal(runs, 2);
    assert.equal(queue.metrics.get('deduplicated'), 1);
  });

  it('scopes idempotency keys per type', async () => {
    const { queue } = makeQueue();
    queue.register('a', async () => {});
    queue.register('b', async () => {});
    const a = await queue.enqueue('a', {}, { idempotencyKey: 'k' });
    const b = await queue.enqueue('b', {}, { idempotencyKey: 'k' });
    assert.notEqual(a.job.id, b.job.id);
    assert.equal(b.created, true);
  });

  it('retries with exponential backoff', async () => {
    const { queue, clock } = makeQueue();
    const attemptsAt: string[] = [];
    queue.register('flaky', async (_payload, ctx) => {
      attemptsAt.push(clock.now().toISOString());
      if (ctx.attempt < 3) {
        throw new Error(`attempt ${ctx.attempt} failed`);
      }
    });
    const { job } = await queue.enqueue('flaky', {}, { maxAttempts: 3 });
    await queue.drain();

    assert.deepEqual(attemptsAt, [
      '2024-01-01T00:00:00.000Z',
      '2024-01-01T00:00:00.100Z',
      '2024-01-01T00:00:00.300Z',
    ]);
    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 3);
    assert.equal(stored?.lastError, null);
    assert.equal(queue.metrics.get('retried'), 2);
  });

  it('moves a job to dead letters after max attempts', async () => {
    const { queue } = makeQueue();
    queue.register('broken', async () => {
      throw new Error('always fails');
    });
    const { job } = await queue.enqueue('broken', {}, { maxAttempts: 2 });
    await queue.drain();

    const dead = await queue.deadLetters();
    assert.equal(dead.length, 1);
    assert.equal(dead[0]?.id, job.id);
    assert.equal(dead[0]?.lastError, 'always fails');
    assert.equal(dead[0]?.attempts, 2);
    assert.equal(queue.metrics.get('dead'), 1);
    assert.equal(queue.metrics.get('failed'), 2);
    assert.deepEqual(await queue.counts(), { pending: 0, running: 0, succeeded: 0, failed: 0, dead: 1 });
  });

  it('dead-letters jobs without a handler without retrying', async () => {
    const { queue } = makeQueue();
    const { job } = await queue.enqueue('unknown', {});
    await queue.drain();
    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'dead');
    assert.equal(stored?.attempts, 1);
    assert.match(stored?.lastError ?? '', /No handler registered/);
  });

  it('times out a slow handler and retries it', async () => {
    const { queue } = makeQueue();
    queue.register('slow', async (_payload, ctx) => {
      if (ctx.attempt === 1) {
        await wait(60);
      }
    });
    const { job } = await queue.enqueue('slow', {}, { timeoutMs: 10, maxAttempts: 2 });
    await queue.drain();

    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 2);
    assert.equal(queue.metrics.get('timedOut'), 1);
    await wait(80);
  });

  it('uses the per-type handler options as defaults', async () => {
    const { queue } = makeQueue({ maxAttempts: 3, timeoutMs: 1000 });
    queue.register('custom', async () => {}, { maxAttempts: 7, timeoutMs: 50 });
    queue.register('plain', async () => {});
    const custom = await queue.enqueue('custom', {});
    const plain = await queue.enqueue('plain', {});
    assert.equal(custom.job.maxAttempts, 7);
    assert.equal(custom.job.timeoutMs, 50);
    assert.equal(plain.job.maxAttempts, 3);
    assert.equal(plain.job.timeoutMs, 1000);
  });

  it('honours delayMs and runs jobs in runAt order', async () => {
    const { queue, clock } = makeQueue();
    const order: string[] = [];
    queue.register<{ name: string }>('ordered', async (payload) => {
      order.push(payload.name);
    });
    await queue.enqueue('ordered', { name: 'later' }, { delayMs: 5000 });
    await queue.enqueue('ordered', { name: 'now' });
    await queue.enqueue('ordered', { name: 'soon' }, { delayMs: 1000 });

    assert.equal(await queue.processOne(), true);
    assert.deepEqual(order, ['now']);
    assert.equal(await queue.processOne(), false);

    await queue.drain();
    assert.deepEqual(order, ['now', 'soon', 'later']);
    assert.equal(clock.now().toISOString(), '2024-01-01T00:00:05.000Z');
  });

  it('refuses to register the same type twice', () => {
    const { queue } = makeQueue();
    queue.register('dup', async () => {});
    assert.throws(() => queue.register('dup', async () => {}), /already registered/);
    assert.deepEqual(queue.registeredTypes(), ['dup']);
    assert.equal(queue.unregister('dup'), true);
    assert.equal(queue.hasHandler('dup'), false);
  });

  it('can revive a dead job', async () => {
    const { queue } = makeQueue();
    let shouldFail = true;
    queue.register('revive', async () => {
      if (shouldFail) {
        throw new Error('down');
      }
    });
    const { job } = await queue.enqueue('revive', {}, { maxAttempts: 1 });
    await queue.drain();
    assert.equal((await queue.getJob(job.id))?.status, 'dead');

    shouldFail = false;
    const revived = await queue.retryDead(job.id);
    assert.equal(revived?.status, 'pending');
    assert.equal(revived?.attempts, 0);
    assert.equal(await queue.retryDead(job.id), undefined);
    await queue.drain();
    assert.equal((await queue.getJob(job.id))?.status, 'succeeded');
  });

  it('processes jobs in the background when started', async () => {
    const { queue } = makeQueue({ pollIntervalMs: 5, concurrency: 2 }, true);
    const done: number[] = [];
    queue.register<{ n: number }>('bg', async (payload) => {
      done.push(payload.n);
    });
    queue.start();
    assert.equal(queue.isRunning(), true);
    await queue.enqueue('bg', { n: 1 });
    await queue.enqueue('bg', { n: 2 });
    for (let i = 0; i < 50 && done.length < 2; i += 1) {
      await wait(5);
    }
    await queue.stop();
    assert.equal(queue.isRunning(), false);
    assert.deepEqual(done.sort(), [1, 2]);
  });

  it('records per-type metrics', async () => {
    const { queue } = makeQueue();
    queue.register('ok', async () => {});
    queue.register('bad', async () => {
      throw new Error('x');
    });
    await queue.enqueue('ok', {});
    await queue.enqueue('bad', {}, { maxAttempts: 1 });
    await queue.drain();
    const snapshot = queue.metrics.snapshot();
    assert.equal(snapshot.enqueued, 2);
    assert.equal(snapshot.started, 2);
    assert.equal(snapshot.byType['ok']?.succeeded, 1);
    assert.equal(snapshot.byType['bad']?.failed, 1);
  });

  it('exposes a JobTimeoutError with the timeout', () => {
    const error = new JobTimeoutError('abc', 250);
    assert.equal(error.timeoutMs, 250);
    assert.equal(error.name, 'JobTimeoutError');
    assert.match(error.message, /abc/);
  });
});
