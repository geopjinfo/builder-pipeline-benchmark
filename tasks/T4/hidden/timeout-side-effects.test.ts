import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createJobQueue, type JobQueue } from '../src/jobs/queue.js';
import { MemoryJobStore } from '../src/jobs/store/memory.js';
import { JobTimeoutError, type Job, type JobContext } from '../src/jobs/types.js';
import { createManualClock, type ManualClock } from '../src/shared/clock.js';

type SignalContext = JobContext & { signal?: AbortSignal };

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

function makeQueue(): { queue: JobQueue; clock: ManualClock } {
  const clock = createManualClock();
  const queue = createJobQueue({
    store: new MemoryJobStore(),
    clock,
    backoff: { baseMs: 100, factor: 2, maxMs: 10_000, jitter: 0 },
  });
  return { queue, clock };
}

interface TimedOutRun {
  queue: JobQueue;
  clock: ManualClock;
  job: Job;
  contexts: SignalContext[];
  sideEffects: number[];
  first: ReturnType<typeof deferred<string>>;
  afterTimeout: { job: Job; metrics: ReturnType<JobQueue['metrics']['snapshot']> };
}

/**
 * Runs one attempt of a job whose first invocation hangs on a promise the test controls,
 * so that it times out (10ms real timer) while the invocation is still pending.
 * The handler records its side effect only when its signal has not been aborted.
 */
async function runTimedOutAttempt(maxAttempts = 2): Promise<TimedOutRun> {
  const { queue, clock } = makeQueue();
  const contexts: SignalContext[] = [];
  const sideEffects: number[] = [];
  const first = deferred<string>();
  queue.register('notify', async (_payload, ctx) => {
    const context = ctx as SignalContext;
    contexts.push(context);
    let result = 'fast';
    if (context.attempt === 1) {
      result = await first.promise;
    }
    if (context.signal?.aborted) {
      return 'skipped';
    }
    sideEffects.push(context.attempt);
    return result;
  });
  const { job } = await queue.enqueue('notify', { to: 'ops' }, { timeoutMs: 10, maxAttempts });
  assert.equal(await queue.processOne(), true);
  const context = contexts[0];
  assert.ok(context, 'the handler should have been invoked');
  assert.ok(context.signal instanceof AbortSignal, 'handler context has no AbortSignal named signal');
  const stored = await queue.getJob(job.id);
  assert.ok(stored);
  return {
    queue,
    clock,
    job,
    contexts,
    sideEffects,
    first,
    afterTimeout: { job: stored, metrics: queue.metrics.snapshot() },
  };
}

describe('job timeout side effects', () => {
  // The queue's timeout timer may be unref'd; a blocked handler would otherwise let the event loop exit
  // before the timeout fires. Keep the loop alive for the duration of the suite.
  let keepAlive: NodeJS.Timeout;
  before(() => {
    keepAlive = setInterval(() => {}, 20);
  });
  after(() => {
    clearInterval(keepAlive);
  });

  it('passes an AbortSignal named signal in the handler context', async () => {
    const { queue } = makeQueue();
    let context: SignalContext | undefined;
    queue.register('ctx', async (_payload, ctx) => {
      context = ctx as SignalContext;
    });
    const { job } = await queue.enqueue('ctx', {}, { maxAttempts: 5 });
    await queue.drain();
    assert.ok(context, 'handler should run');
    assert.ok(context.signal instanceof AbortSignal, 'context.signal should be an AbortSignal');
    assert.equal(context.signal.aborted, false, 'a job that finishes in time is not aborted');
    const { signal: _signal, ...rest } = context;
    assert.deepEqual(rest, { jobId: job.id, attempt: 1, maxAttempts: 5, enqueuedAt: job.createdAt });
  });

  it('aborts the signal with a JobTimeoutError reason when the attempt times out', async () => {
    const run = await runTimedOutAttempt();
    const signal = run.contexts[0]!.signal!;
    assert.equal(signal.aborted, true, 'the signal should be aborted after the timeout');
    assert.ok(signal.reason instanceof JobTimeoutError, `reason should be a JobTimeoutError, got ${String(signal.reason)}`);
    assert.equal(run.afterTimeout.job.status, 'pending');
    assert.equal(run.afterTimeout.job.attempts, 1);
    assert.match(run.afterTimeout.job.lastError ?? '', /timed out/);
    run.first.resolve('late');
    await settle();
    await run.queue.drain();
  });

  it('ignores a late resolution: status, attempts, lastError and finishedAt stay as recorded by the timeout', async () => {
    const run = await runTimedOutAttempt();
    run.first.resolve('late');
    await settle();
    await settle();
    const after = await run.queue.getJob(run.job.id);
    assert.ok(after);
    assert.equal(after.status, run.afterTimeout.job.status);
    assert.equal(after.attempts, run.afterTimeout.job.attempts);
    assert.equal(after.lastError, run.afterTimeout.job.lastError);
    assert.equal(after.finishedAt, run.afterTimeout.job.finishedAt);
    assert.equal(after.finishedAt, null);
    assert.equal(after.status, 'pending');
    await run.queue.drain();
  });

  it('does not count the late result in the succeeded, failed or retried metrics', async () => {
    const run = await runTimedOutAttempt();
    const before = run.afterTimeout.metrics;
    run.first.resolve('late');
    await settle();
    await settle();
    const after = run.queue.metrics.snapshot();
    assert.equal(after.succeeded, before.succeeded, 'succeeded must not be incremented by the late result');
    assert.equal(after.failed, before.failed, 'failed must not be incremented by the late result');
    assert.equal(after.retried, before.retried, 'retried must not be incremented by the late result');
    assert.equal(after.timedOut, before.timedOut);
    assert.equal(after.byType['notify']?.succeeded ?? 0, before.byType['notify']?.succeeded ?? 0);
    await run.queue.drain();
  });

  it('counts timedOut and retried exactly once for a timed-out attempt', async () => {
    const run = await runTimedOutAttempt();
    run.first.resolve('late');
    await settle();
    await run.queue.drain();
    const metrics = run.queue.metrics.snapshot();
    assert.equal(metrics.timedOut, 1);
    assert.equal(metrics.retried, 1);
    assert.equal(metrics.succeeded, 1, 'only the retry succeeds');
    assert.equal(metrics.started, 2);
  });

  it('runs the retry after a timeout and lets it succeed with attempts going up by one per attempt', async () => {
    const run = await runTimedOutAttempt();
    run.first.resolve('late');
    await settle();
    assert.equal(await run.queue.drain(), 1, 'drain should run exactly the one retry');
    const stored = await run.queue.getJob(run.job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 2);
    assert.equal(stored?.lastError, null);
    assert.equal(stored?.finishedAt, run.clock.now().toISOString());
    assert.deepEqual(run.contexts.map((context) => context.attempt), [1, 2]);
    assert.equal(run.contexts[1]!.signal!.aborted, false, 'the retry gets a fresh, unaborted signal');
    assert.deepEqual(await run.queue.counts(), { pending: 0, running: 0, succeeded: 1, failed: 0, dead: 0 });
  });

  it('performs the side effect once when the handler respects the signal', async () => {
    const run = await runTimedOutAttempt();
    assert.deepEqual(run.sideEffects, [], 'the first invocation is still pending');
    run.first.resolve('late');
    await settle();
    await run.queue.drain();
    assert.deepEqual(run.sideEffects, [2], 'the notification must be sent exactly once, by the retry');
  });

  it('keeps the double side effect away even when the late invocation finishes after the retry started', async () => {
    const { queue } = makeQueue();
    const sideEffects: number[] = [];
    const contexts: SignalContext[] = [];
    const release = deferred();
    queue.register('notify', async (_payload, ctx) => {
      const context = ctx as SignalContext;
      contexts.push(context);
      if (context.attempt === 1) {
        // Only hang until the test releases it; a signal-aware handler also stops on abort.
        await Promise.race([release.promise, new Promise<void>((resolve) => context.signal?.addEventListener('abort', () => resolve(), { once: true }))]);
      }
      if (context.signal?.aborted) {
        return 'skipped';
      }
      sideEffects.push(context.attempt);
    });
    const { job } = await queue.enqueue('notify', {}, { timeoutMs: 10, maxAttempts: 3 });
    await queue.drain();
    release.resolve();
    await settle();
    await settle();
    assert.ok(contexts[0]?.signal instanceof AbortSignal, 'handler context has no AbortSignal named signal');
    assert.deepEqual(sideEffects, [2]);
    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 2);
    assert.equal(queue.metrics.get('timedOut'), 1);
    assert.equal(queue.metrics.get('retried'), 1);
    assert.equal(queue.metrics.get('succeeded'), 1);
  });

  it('moves a job that times out on every attempt to dead letters with one attempt recorded per timeout', async () => {
    const { queue } = makeQueue();
    const contexts: SignalContext[] = [];
    const hanging: Array<{ resolve: () => void }> = [];
    queue.register('stuck', async (_payload, ctx) => {
      contexts.push(ctx as SignalContext);
      const hang = deferred();
      hanging.push(hang);
      const signal = (ctx as SignalContext).signal;
      // Stop as soon as the attempt is aborted; otherwise wait for the test to release it.
      await Promise.race([
        hang.promise,
        new Promise<void>((resolve) => signal?.addEventListener('abort', () => resolve(), { once: true })),
      ]);
    });
    const { job } = await queue.enqueue('stuck', {}, { timeoutMs: 10, maxAttempts: 3 });
    await queue.drain();
    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'dead');
    assert.equal(stored?.attempts, 3);
    assert.match(stored?.lastError ?? '', /timed out/);
    assert.equal(contexts.length, 3);
    for (const context of contexts) {
      assert.ok(context.signal instanceof AbortSignal, 'every attempt gets a signal');
      assert.equal(context.signal.aborted, true);
      assert.ok(context.signal.reason instanceof JobTimeoutError);
    }
    assert.equal(queue.metrics.get('timedOut'), 3);
    assert.equal(queue.metrics.get('retried'), 2);
    assert.equal(queue.metrics.get('dead'), 1);
    assert.equal(queue.metrics.get('succeeded'), 0);
    for (const hang of hanging) hang.resolve();
    await settle();
    assert.equal((await queue.getJob(job.id))?.status, 'dead');
    assert.equal(queue.metrics.get('succeeded'), 0);
  });

  it('leaves ordinary success, error failure and maxAttempts behaviour unchanged and never aborts their signals', async () => {
    const { queue, clock } = makeQueue();
    const signals: Array<{ type: string; signal: AbortSignal | undefined }> = [];
    queue.register('ok', async (_payload, ctx) => {
      signals.push({ type: 'ok', signal: (ctx as SignalContext).signal });
    });
    queue.register('flaky', async (_payload, ctx) => {
      signals.push({ type: 'flaky', signal: (ctx as SignalContext).signal });
      if (ctx.attempt < 2) throw new Error(`attempt ${ctx.attempt} failed`);
    });
    queue.register('broken', async (_payload, ctx) => {
      signals.push({ type: 'broken', signal: (ctx as SignalContext).signal });
      throw new Error('always fails');
    });
    const ok = await queue.enqueue('ok', {});
    const flaky = await queue.enqueue('flaky', {}, { maxAttempts: 3 });
    const broken = await queue.enqueue('broken', {}, { maxAttempts: 2 });
    await queue.drain();

    const okJob = await queue.getJob(ok.job.id);
    assert.equal(okJob?.status, 'succeeded');
    assert.equal(okJob?.attempts, 1);
    assert.equal(okJob?.finishedAt, '2024-01-01T00:00:00.000Z');

    const flakyJob = await queue.getJob(flaky.job.id);
    assert.equal(flakyJob?.status, 'succeeded');
    assert.equal(flakyJob?.attempts, 2);
    assert.equal(flakyJob?.lastError, null);

    const brokenJob = await queue.getJob(broken.job.id);
    assert.equal(brokenJob?.status, 'dead');
    assert.equal(brokenJob?.attempts, 2);
    assert.equal(brokenJob?.lastError, 'always fails');

    assert.equal(clock.now().toISOString(), '2024-01-01T00:00:00.100Z', 'drain only advanced the manual clock by the backoff');
    assert.deepEqual(await queue.counts(), { pending: 0, running: 0, succeeded: 2, failed: 0, dead: 1 });
    assert.equal(queue.metrics.get('timedOut'), 0);
    assert.equal(queue.metrics.get('retried'), 2);
    assert.equal(queue.metrics.get('dead'), 1);
    assert.equal(queue.metrics.get('succeeded'), 2);
    assert.equal(queue.metrics.get('failed'), 3);
    assert.equal(signals.length, 5);
    for (const { type, signal } of signals) {
      assert.ok(signal instanceof AbortSignal, `${type} handler context has no AbortSignal`);
      assert.equal(signal.aborted, false, `${type} signal must not be aborted without a timeout`);
    }
  });
});
