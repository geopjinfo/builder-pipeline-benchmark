import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { JobQueue } from '../src/jobs/queue.js';
import { JobMetrics } from '../src/jobs/metrics.js';
import { MemoryJobStore } from '../src/jobs/store/memory.js';
import { SqliteJobStore } from '../src/jobs/store/sqlite.js';
import type { Job, JobStore } from '../src/jobs/types.js';
import { createManualClock } from '../src/shared/clock.js';

const start = new Date('2024-01-01T00:00:00.000Z');
const backoff = { baseMs: 100, factor: 2, maxMs: 10_000, jitter: 0 };

const stores: Array<{ name: string; create: () => JobStore }> = [
  { name: 'MemoryJobStore', create: () => new MemoryJobStore() },
  { name: 'SqliteJobStore', create: () => new SqliteJobStore(new DatabaseSync(':memory:')) },
];

function job(overrides: Partial<Job>): Job {
  return {
    id: overrides.id ?? `job-${Math.random().toString(36).slice(2)}`,
    type: 'work',
    payload: {},
    status: 'running',
    attempts: 0,
    maxAttempts: 3,
    timeoutMs: 5_000,
    runAt: '2023-12-31T23:59:00.000Z',
    idempotencyKey: null,
    lastError: null,
    createdAt: '2023-12-31T23:59:00.000Z',
    updatedAt: '2023-12-31T23:59:00.000Z',
    finishedAt: null,
    ...overrides,
  };
}

async function setup(create: () => JobStore) {
  const store = create();
  const clock = createManualClock(start);
  const queue = new JobQueue({ store, clock, backoff });
  return { store, clock, queue };
}

for (const { name, create } of stores) {
  describe(`stale running jobs with ${name}`, () => {
    it('returns a stale running job to pending as a failed attempt with backoff', async () => {
      const { store, clock, queue } = await setup(create);
      // claimed at 23:59:00 with a 5 s timeout, so stale since 23:59:05; now is 00:00:00
      const stale = await store.insert(job({ attempts: 0 }));
      assert.equal(await queue.recoverStale(), 1);
      const after = await store.get(stale.id);
      assert.equal(after?.status, 'pending');
      assert.equal(after?.attempts, 1);
      assert.equal(after?.lastError, 'Attempt interrupted');
      assert.equal(after?.finishedAt, null);
      assert.equal(after?.runAt, new Date(clock.now().getTime() + 100).toISOString());
      assert.equal(after?.updatedAt, clock.now().toISOString());
    });

    it('leaves a running job alone while its timeout has not passed', async () => {
      const { store, queue } = await setup(create);
      const fresh = await store.insert(job({ updatedAt: '2023-12-31T23:59:58.000Z', timeoutMs: 5_000 }));
      const exact = await store.insert(job({ updatedAt: '2023-12-31T23:59:55.000Z', timeoutMs: 5_000 }));
      assert.equal(await queue.recoverStale(), 1);
      assert.equal((await store.get(fresh.id))?.status, 'running');
      assert.equal((await store.get(fresh.id))?.attempts, 0);
      assert.equal((await store.get(exact.id))?.status, 'pending', 'a job whose timeout ends exactly now is stale');
    });

    it('moves a stale job on its last attempt to the dead letters', async () => {
      const { store, clock, queue } = await setup(create);
      const last = await store.insert(job({ attempts: 2, maxAttempts: 3 }));
      assert.equal(await queue.recoverStale(), 1);
      const after = await store.get(last.id);
      assert.equal(after?.status, 'dead');
      assert.equal(after?.attempts, 3);
      assert.equal(after?.lastError, 'Attempt interrupted');
      assert.equal(after?.finishedAt, clock.now().toISOString());
      assert.deepEqual(await queue.deadLetters(), [after]);
    });

    it('does not touch pending, succeeded or dead jobs and returns 0 when nothing is stale', async () => {
      const { store, queue } = await setup(create);
      const pending = await store.insert(job({ status: 'pending', runAt: '2024-01-02T00:00:00.000Z' }));
      const succeeded = await store.insert(job({ status: 'succeeded', attempts: 1, finishedAt: '2023-12-31T23:59:30.000Z' }));
      const dead = await store.insert(job({ status: 'dead', attempts: 3, lastError: 'boom', finishedAt: '2023-12-31T23:59:30.000Z' }));
      assert.equal(await queue.recoverStale(), 0);
      assert.deepEqual(await store.get(pending.id), pending);
      assert.deepEqual(await store.get(succeeded.id), succeeded);
      assert.deepEqual(await store.get(dead.id), dead);
      assert.equal(queue.metrics.get('recovered'), 0);
    });

    it('recovers every stale job in one call', async () => {
      const { store, queue } = await setup(create);
      for (let i = 0; i < 3; i += 1) await store.insert(job({ id: `stale-${i}` }));
      await store.insert(job({ id: 'fresh', updatedAt: '2023-12-31T23:59:59.000Z' }));
      assert.equal(await queue.recoverStale(), 3);
      assert.equal((await store.listByStatus('running')).length, 1);
      assert.equal((await store.listByStatus('pending')).length, 3);
    });

    it('counts recovered, failed and retried or dead in the metrics', async () => {
      const { store, queue } = await setup(create);
      await store.insert(job({ attempts: 0 }));
      await store.insert(job({ attempts: 2, maxAttempts: 3 }));
      await queue.recoverStale();
      const snapshot = queue.metrics.snapshot();
      assert.equal(snapshot.recovered, 2);
      assert.equal(snapshot.failed, 2);
      assert.equal(snapshot.retried, 1);
      assert.equal(snapshot.dead, 1);
      assert.equal(snapshot.succeeded, 0);
      assert.equal(snapshot.started, 0);
    });

    it('runs a recovered job again through drain after its backoff delay', async () => {
      const { store, clock, queue } = await setup(create);
      let runs = 0;
      queue.register('work', async () => {
        runs += 1;
      });
      const stale = await store.insert(job({ attempts: 0 }));
      assert.equal(await store.claimNext(clock.now().toISOString()), undefined, 'a running job cannot be claimed');
      const processed = await queue.drain();
      assert.equal(processed, 1);
      assert.equal(runs, 1);
      const after = await store.get(stale.id);
      assert.equal(after?.status, 'succeeded');
      assert.equal(after?.attempts, 2);
      assert.ok(clock.now().getTime() >= start.getTime() + 100, 'drain waited for the backoff delay');
    });

    it('does not claim a recovered job before its retry time', async () => {
      const { store, clock, queue } = await setup(create);
      const stale = await store.insert(job({ attempts: 1, maxAttempts: 5 }));
      await queue.recoverStale();
      assert.equal(await store.claimNext(clock.now().toISOString()), undefined);
      clock.advance(200);
      assert.equal((await store.claimNext(clock.now().toISOString()))?.id, stale.id);
    });
  });
}

describe('stale running jobs and the queue lifecycle', () => {
  it('recovers stale jobs when the queue starts', async () => {
    const store = new MemoryJobStore();
    const queue = new JobQueue({ store, backoff, pollIntervalMs: 5 });
    let runs = 0;
    queue.register('work', async () => {
      runs += 1;
    });
    const stale = await store.insert(job({ attempts: 0, updatedAt: '2000-01-01T00:00:00.000Z', runAt: '2000-01-01T00:00:00.000Z', createdAt: '2000-01-01T00:00:00.000Z' }));
    queue.start();
    const deadline = Date.now() + 2_000;
    while (runs === 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
    await queue.stop();
    assert.equal(runs, 1);
    const after = await store.get(stale.id);
    assert.equal(after?.status, 'succeeded');
    assert.equal(after?.attempts, 2);
    assert.equal(queue.metrics.get('recovered'), 1);
  });

  it('exposes the recovered counter in the metrics snapshot and reset', () => {
    const metrics = new JobMetrics();
    assert.equal(metrics.snapshot().recovered, 0);
    metrics.increment('recovered');
    assert.equal(metrics.get('recovered'), 1);
    metrics.reset();
    assert.equal(metrics.snapshot().recovered, 0);
  });
});
