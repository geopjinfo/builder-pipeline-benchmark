import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { backoffDelay, backoffSchedule, validateBackoff } from '../../src/jobs/backoff.js';
import { JobMetrics } from '../../src/jobs/metrics.js';
import { withTimeout } from '../../src/jobs/timeout.js';
import { JobTimeoutError } from '../../src/jobs/types.js';

describe('backoff', () => {
  const options = { baseMs: 100, factor: 2, maxMs: 1000, jitter: 0 };

  it('grows exponentially and caps at maxMs', () => {
    assert.equal(backoffDelay(1, options), 100);
    assert.equal(backoffDelay(2, options), 200);
    assert.equal(backoffDelay(4, options), 800);
    assert.equal(backoffDelay(5, options), 1000);
    assert.equal(backoffDelay(0, options), 0);
  });

  it('applies bounded jitter', () => {
    const jittered = { ...options, jitter: 0.5 };
    assert.equal(backoffDelay(2, jittered, () => 1), 300);
    assert.equal(backoffDelay(2, jittered, () => 0), 100);
    assert.equal(backoffDelay(2, jittered, () => 0.5), 200);
  });

  it('builds a schedule of delays between attempts', () => {
    assert.deepEqual(backoffSchedule(4, options), [100, 200, 400]);
    assert.deepEqual(backoffSchedule(1, options), []);
  });

  it('validates options', () => {
    assert.throws(() => validateBackoff({ ...options, factor: 0.5 }), RangeError);
    assert.throws(() => validateBackoff({ ...options, maxMs: 10 }), RangeError);
    assert.throws(() => validateBackoff({ ...options, jitter: 2 }), RangeError);
    assert.doesNotThrow(() => validateBackoff(options));
  });
});

describe('withTimeout', () => {
  it('resolves when the promise settles in time', async () => {
    assert.equal(await withTimeout(Promise.resolve(42), 50, 'j'), 42);
  });

  it('rejects with JobTimeoutError when it does not', async () => {
    const slow = new Promise<void>((resolve) => setTimeout(resolve, 50));
    await assert.rejects(withTimeout(slow, 5, 'j'), JobTimeoutError);
    await slow;
  });

  it('skips the timer when the timeout is not positive', async () => {
    assert.equal(await withTimeout(Promise.resolve('x'), 0, 'j'), 'x');
  });
});

describe('JobMetrics', () => {
  it('tracks counters and per-type durations', () => {
    const metrics = new JobMetrics();
    metrics.increment('enqueued', 3);
    metrics.recordStart('a');
    metrics.recordSuccess('a', 20);
    metrics.recordStart('b');
    metrics.recordFailure('b', 5);
    const snapshot = metrics.snapshot();
    assert.equal(snapshot.enqueued, 3);
    assert.equal(snapshot.started, 2);
    assert.equal(snapshot.totalDurationMs, 25);
    assert.deepEqual(snapshot.byType['a'], { started: 1, succeeded: 1, failed: 0, totalDurationMs: 20 });
    metrics.reset();
    assert.equal(metrics.get('enqueued'), 0);
    assert.deepEqual(metrics.snapshot().byType, {});
  });
});
