import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { backoffDelay, backoffSchedule, defaultBackoff, type BackoffOptions } from '../src/jobs/backoff.js';
import { JobQueue } from '../src/jobs/queue.js';
import { MemoryJobStore } from '../src/jobs/store/memory.js';
import { createManualClock } from '../src/shared/clock.js';

const options: BackoffOptions = { baseMs: 100, factor: 2, maxMs: 1000, jitter: 0 };

/** Runs fn with Math.random replaced by a fixed source, then restores it. */
async function withRandom<T>(value: number, fn: () => Promise<T>): Promise<T> {
  const original = Math.random;
  Math.random = () => value;
  try {
    return await fn();
  } finally {
    Math.random = original;
  }
}

describe('backoffDelay cap with jitter', () => {
  it('never returns more than maxMs when jitter pushes the capped delay up', () => {
    const jittered = { ...options, jitter: 0.5 };
    assert.equal(backoffDelay(5, jittered, () => 1), 1000);
  });

  it('stays at maxMs for every random value above one half once the cap is reached', () => {
    const jittered = { ...options, jitter: 0.5 };
    for (const value of [0.51, 0.75, 0.9, 0.99, 1]) {
      assert.equal(backoffDelay(6, jittered, () => value), 1000, `random() = ${value}`);
    }
  });

  it('caps every attempt past the cap with full jitter', () => {
    const jittered = { ...options, jitter: 1 };
    for (let attempt = 5; attempt <= 12; attempt += 1) {
      assert.equal(backoffDelay(attempt, jittered, () => 1), 1000, `attempt ${attempt}`);
    }
  });

  it('caps the delay with the default options when jitter is enabled', () => {
    const jittered = { ...defaultBackoff, jitter: 0.2 };
    assert.equal(backoffDelay(30, jittered, () => 0.9), defaultBackoff.maxMs);
  });

  it('caps the delay for very large attempt numbers', () => {
    const jittered = { ...options, jitter: 1 };
    assert.equal(backoffDelay(5000, jittered, () => 1), 1000);
    assert.equal(backoffDelay(Number.MAX_SAFE_INTEGER, jittered, () => 0.75), 1000);
  });

  it('keeps every jittered delay an integer between 0 and maxMs', () => {
    const jittered = { ...options, jitter: 0.7 };
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      for (let step = 0; step <= 20; step += 1) {
        const delay = backoffDelay(attempt, jittered, () => step / 20);
        assert.ok(Number.isInteger(delay), `attempt ${attempt}, random ${step / 20}: ${delay} is not an integer`);
        assert.ok(delay >= 0, `attempt ${attempt}, random ${step / 20}: ${delay} is below 0`);
        assert.ok(delay <= 1000, `attempt ${attempt}, random ${step / 20}: ${delay} is above maxMs`);
      }
    }
  });

  it('spreads the delay symmetrically around the capped value but lets the cap win', () => {
    const jittered = { ...options, jitter: 0.5 };
    assert.equal(backoffDelay(4, jittered, () => 0), 400);
    assert.equal(backoffDelay(4, jittered, () => 0.5), 800);
    assert.equal(backoffDelay(4, jittered, () => 1), 1000);
  });

  it('[keeps] spreads the delay symmetrically around the capped value below the cap', () => {
    const jittered = { ...options, jitter: 0.5 };
    assert.equal(backoffDelay(2, jittered, () => 0), 100);
    assert.equal(backoffDelay(2, jittered, () => 0.5), 200);
    assert.equal(backoffDelay(2, jittered, () => 1), 300);
  });

  it('[keeps] leaves the fixed-seed schedule for explicit options unchanged', () => {
    // explicit options, not the defaults: the default base delay is owned by another part of the suite
    const fixed = { baseMs: 1000, factor: 2, maxMs: 300000, jitter: 0 };
    assert.deepEqual(backoffSchedule(6, fixed), [1000, 2000, 4000, 8000, 16000]);
    assert.deepEqual(backoffSchedule(11, fixed).slice(7), [128000, 256000, 300000]);
    assert.deepEqual(backoffSchedule(1, fixed), []);
  });
});

describe('JobQueue retry delay cap', () => {
  it('schedules a retry no later than maxMs after the failure when jitter is on', async () => {
    const clock = createManualClock();
    const queue = new JobQueue({
      store: new MemoryJobStore(),
      clock,
      backoff: { baseMs: 1000, factor: 2, maxMs: 1000, jitter: 1 },
    });
    const attemptsAt: string[] = [];
    queue.register('flaky', async (_payload, ctx) => {
      attemptsAt.push(clock.now().toISOString());
      if (ctx.attempt < 3) {
        throw new Error(`attempt ${ctx.attempt} failed`);
      }
    });
    const { job } = await queue.enqueue('flaky', {}, { maxAttempts: 3 });
    await withRandom(1, () => queue.drain());
    assert.deepEqual(attemptsAt, [
      '2024-01-01T00:00:00.000Z',
      '2024-01-01T00:00:01.000Z',
      '2024-01-01T00:00:02.000Z',
    ]);
    const stored = await queue.getJob(job.id);
    assert.equal(stored?.status, 'succeeded');
    assert.equal(stored?.attempts, 3);
  });
});
