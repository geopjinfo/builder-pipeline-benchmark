import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { defaultBackoff } from '../src/jobs/backoff.js';
import { JobMetrics } from '../src/jobs/metrics.js';
import { JobQueue } from '../src/jobs/queue.js';
import { MemoryJobStore } from '../src/jobs/store/memory.js';
import { JobTimeoutError, UnknownJobTypeError, type Job, type JobContext } from '../src/jobs/types.js';
import { createManualClock } from '../src/shared/clock.js';
import { silentLogger } from '../src/shared/logger.js';

const root = new URL('../', import.meta.url);
const lifecycle = ['startAttempt', 'runAttempt', 'finishAttempt', 'scheduleRetry', 'markDead'];
const backoff = { ...defaultBackoff, baseMs: 100, factor: 2, maxMs: 10_000, jitter: 0 };
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Lifecycle = Record<string, (...args: any[]) => any>;

async function loadAttempt(): Promise<Lifecycle> {
  try {
    return (await import(new URL('src/jobs/attempt.ts', root).href)) as Lifecycle;
  } catch (error) {
    assert.fail(`src/jobs/attempt.ts could not be imported: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function makeJob(overrides: Partial<Job> = {}): Job {
  return {
    id: 'job-1',
    type: 'echo',
    payload: { n: 1 },
    status: 'running',
    attempts: 0,
    maxAttempts: 3,
    timeoutMs: 1000,
    runAt: '2024-01-01T00:00:00.000Z',
    idempotencyKey: null,
    lastError: null,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    finishedAt: null,
    ...overrides,
  };
}

async function makeDeps(job: Job) {
  const store = new MemoryJobStore();
  await store.insert(job);
  const clock = createManualClock();
  const metrics = new JobMetrics();
  return { deps: { store, metrics, logger: silentLogger, clock, backoff }, store, clock, metrics };
}

const context: JobContext = { jobId: 'job-1', attempt: 1, maxAttempts: 3, enqueuedAt: '2024-01-01T00:00:00.000Z' };

function makeQueue() {
  const clock = createManualClock();
  const queue = new JobQueue({ store: new MemoryJobStore(), clock, backoff });
  return { queue, clock };
}

describe('attempt lifecycle module', () => {
  it('moves the attempt lifecycle to src/jobs/attempt.ts', async () => {
    const attempt = await loadAttempt();
    for (const name of lifecycle) {
      assert.equal(typeof attempt[name], 'function', `attempt.ts should export a function named ${name}`);
    }
  });

  it('keeps src/jobs/queue.ts under 250 lines', () => {
    const source = readFileSync(new URL('src/jobs/queue.ts', root), 'utf8');
    const lines = source.replace(/\n$/, '').split('\n').length;
    assert.ok(lines < 250, `queue.ts has ${lines} lines`);
  });

  it('runAttempt reports success, the handler error, or the missing handler', async () => {
    const { runAttempt } = await loadAttempt();
    const job = makeJob();
    const seen: unknown[] = [];
    const ok = await runAttempt!(job, async (payload: unknown, ctx: unknown) => seen.push(payload, ctx), context);
    assert.deepEqual(ok, { status: 'succeeded' });
    assert.deepEqual(seen, [{ n: 1 }, context]);

    const boom = new Error('boom');
    const failed = await runAttempt!(job, async () => {
      throw boom;
    }, context);
    assert.equal(failed.status, 'failed');
    assert.equal(failed.error, boom);

    const missing = await runAttempt!(makeJob({ type: 'nobody' }), undefined, context);
    assert.equal(missing.status, 'failed');
    assert.ok(missing.error instanceof UnknownJobTypeError);
    assert.equal(missing.error.jobType, 'nobody');
  });

  it('runAttempt fails with a JobTimeoutError when the handler exceeds the job timeout', async () => {
    const { runAttempt } = await loadAttempt();
    const outcome = await runAttempt!(makeJob({ timeoutMs: 10 }), () => wait(60), context);
    assert.equal(outcome.status, 'failed');
    assert.ok(outcome.error instanceof JobTimeoutError);
    assert.equal(outcome.error.timeoutMs, 10);
    await wait(80);
  });

  it('startAttempt and finishAttempt record a successful attempt', async () => {
    const { startAttempt, finishAttempt } = await loadAttempt();
    const job = makeJob({ attempts: 1 });
    const { deps, store, clock, metrics } = await makeDeps(job);

    const started = startAttempt!(job, deps);
    assert.equal(started.attempt, 2);
    assert.equal(started.startedAt.toISOString(), '2024-01-01T00:00:00.000Z');
    assert.deepEqual(started.context, { jobId: 'job-1', attempt: 2, maxAttempts: 3, enqueuedAt: job.createdAt });
    assert.equal(metrics.get('started'), 1);

    clock.advance(250);
    await finishAttempt!(job, started.attempt, { status: 'succeeded' }, started.startedAt, deps);
    const stored = await store.get(job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 2);
    assert.equal(stored?.lastError, null);
    assert.equal(stored?.finishedAt, '2024-01-01T00:00:00.250Z');
    assert.equal(stored?.updatedAt, '2024-01-01T00:00:00.250Z');
    const snapshot = metrics.snapshot();
    assert.equal(snapshot.succeeded, 1);
    assert.equal(snapshot.totalDurationMs, 250);
    assert.equal(snapshot.byType['echo']?.succeeded, 1);
  });

  it('finishAttempt counts the failure and dead-letters an exhausted or unknown job, otherwise retries', async () => {
    const { finishAttempt } = await loadAttempt();

    const retry = makeJob();
    const first = await makeDeps(retry);
    await finishAttempt!(retry, 1, { status: 'failed', error: new JobTimeoutError(retry.id, 10) }, first.clock.now(), first.deps);
    assert.equal((await first.store.get(retry.id))?.status, 'pending');
    assert.equal(first.metrics.get('failed'), 1);
    assert.equal(first.metrics.get('timedOut'), 1);
    assert.equal(first.metrics.get('retried'), 1);
    assert.equal(first.metrics.get('dead'), 0);

    const exhausted = makeJob({ attempts: 2 });
    const second = await makeDeps(exhausted);
    await finishAttempt!(exhausted, 3, { status: 'failed', error: new Error('x') }, second.clock.now(), second.deps);
    assert.equal((await second.store.get(exhausted.id))?.status, 'dead');
    assert.equal(second.metrics.get('timedOut'), 0);
    assert.equal(second.metrics.get('dead'), 1);
    assert.equal(second.metrics.get('retried'), 0);

    const unknown = makeJob({ type: 'nobody' });
    const third = await makeDeps(unknown);
    await finishAttempt!(unknown, 1, { status: 'failed', error: new UnknownJobTypeError('nobody') }, third.clock.now(), third.deps);
    assert.equal((await third.store.get(unknown.id))?.status, 'dead');
    assert.equal(third.metrics.get('retried'), 0);
  });

  it('scheduleRetry stores the job as pending with the backoff delay', async () => {
    const { scheduleRetry } = await loadAttempt();
    const job = makeJob();
    const { deps, store, clock, metrics } = await makeDeps(job);
    clock.advance(1000);
    const now = clock.now();

    await scheduleRetry!(job, 2, new Error('attempt 2 failed'), now, deps);
    const stored = await store.get(job.id);
    assert.equal(stored?.status, 'pending');
    assert.equal(stored?.attempts, 2);
    assert.equal(stored?.lastError, 'attempt 2 failed');
    assert.equal(stored?.runAt, '2024-01-01T00:00:01.200Z');
    assert.equal(stored?.updatedAt, '2024-01-01T00:00:01.000Z');
    assert.equal(stored?.finishedAt, null);
    assert.equal(metrics.get('retried'), 1);
    assert.equal(metrics.get('failed'), 0);
  });

  it('markDead stores the job as dead with the error message', async () => {
    const { markDead } = await loadAttempt();
    const job = makeJob();
    const { deps, store, clock, metrics } = await makeDeps(job);
    clock.advance(500);

    await markDead!(job, 3, 'always fails', clock.now(), deps);
    const stored = await store.get(job.id);
    assert.equal(stored?.status, 'dead');
    assert.equal(stored?.attempts, 3);
    assert.equal(stored?.lastError, 'always fails');
    assert.equal(stored?.updatedAt, '2024-01-01T00:00:00.500Z');
    assert.equal(stored?.finishedAt, '2024-01-01T00:00:00.500Z');
    assert.equal(metrics.get('dead'), 1);
    assert.equal(metrics.get('retried'), 0);
    assert.deepEqual(await store.countByStatus(), { pending: 0, running: 0, succeeded: 0, failed: 0, dead: 1 });
  });

  it('[keeps] the public exports of src/jobs/index.ts are unchanged', async () => {
    const index = (await import('../src/jobs/index.js')) as Record<string, unknown>;
    // every export that exists today stays, and the attempt lifecycle is not added; other additions are not this test's concern
    const keys = Object.keys(index);
    for (const name of ['startAttempt', 'runAttempt', 'finishAttempt', 'scheduleRetry', 'markDead']) assert.ok(!keys.includes(name), `${name} must not be exported from src/jobs/index.ts`);
    const existing = [
      'JobMetrics',
      'JobQueue',
      'JobTimeoutError',
      'MemoryJobStore',
      'SqliteJobStore',
      'UnknownJobTypeError',
      'backoffDelay',
      'backoffSchedule',
      'createJobQueue',
      'defaultBackoff',
      'emptyStatusCounts',
      'isTerminal',
      'jobsTableSql',
      'validateBackoff',
      'withTimeout',
    ];
    for (const name of existing) assert.ok(keys.includes(name), `${name} is no longer exported from src/jobs/index.ts`);
    assert.equal(typeof (index['JobQueue'] as { prototype: Record<string, unknown> }).prototype['drain'], 'function');
  });

  it('[keeps] success, retry, timeout and dead-letter journeys through the queue are unchanged', async () => {
    const { queue, clock } = makeQueue();
    const attemptsAt: string[] = [];
    queue.register('ok', async () => {});
    queue.register('flaky', async (_payload, ctx) => {
      attemptsAt.push(clock.now().toISOString());
      if (ctx.attempt < 3) {
        throw new Error(`attempt ${ctx.attempt} failed`);
      }
    });
    queue.register('slow', async (_payload, ctx) => {
      if (ctx.attempt === 1) {
        await wait(60);
      }
    });
    queue.register('broken', async () => {
      throw new Error('always fails');
    });

    const ok = await queue.enqueue('ok', {});
    const flaky = await queue.enqueue('flaky', {}, { maxAttempts: 3 });
    const slow = await queue.enqueue('slow', {}, { timeoutMs: 10, maxAttempts: 2 });
    const broken = await queue.enqueue('broken', {}, { maxAttempts: 2 });
    const unknown = await queue.enqueue('unknown', {});
    const processed = await queue.drain();
    assert.equal(processed, 9);

    const okJob = await queue.getJob(ok.job.id);
    assert.equal(okJob?.status, 'succeeded');
    assert.equal(okJob?.attempts, 1);
    assert.equal(okJob?.finishedAt, '2024-01-01T00:00:00.000Z');

    assert.deepEqual(attemptsAt, ['2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.100Z', '2024-01-01T00:00:00.300Z']);
    const flakyJob = await queue.getJob(flaky.job.id);
    assert.equal(flakyJob?.status, 'succeeded');
    assert.equal(flakyJob?.attempts, 3);
    assert.equal(flakyJob?.lastError, null);

    const slowJob = await queue.getJob(slow.job.id);
    assert.equal(slowJob?.status, 'succeeded');
    assert.equal(slowJob?.attempts, 2);

    const dead = await queue.deadLetters();
    assert.deepEqual(dead.map((job) => job.id).sort(), [broken.job.id, unknown.job.id].sort());
    const brokenJob = await queue.getJob(broken.job.id);
    assert.equal(brokenJob?.attempts, 2);
    assert.equal(brokenJob?.lastError, 'always fails');
    const unknownJob = await queue.getJob(unknown.job.id);
    assert.equal(unknownJob?.attempts, 1);
    assert.match(unknownJob?.lastError ?? '', /No handler registered for job type "unknown"/);

    const snapshot = queue.metrics.snapshot();
    assert.equal(snapshot.enqueued, 5);
    assert.equal(snapshot.started, 9);
    assert.equal(snapshot.succeeded, 3);
    assert.equal(snapshot.failed, 6);
    assert.equal(snapshot.retried, 4);
    assert.equal(snapshot.timedOut, 1);
    assert.equal(snapshot.dead, 2);
    assert.deepEqual(await queue.counts(), { pending: 0, running: 0, succeeded: 3, failed: 0, dead: 2 });
    await wait(80);
  });
});
