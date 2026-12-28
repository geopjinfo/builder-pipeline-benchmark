import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { MemoryJobStore } from '../../src/jobs/store/memory.js';
import { SqliteJobStore } from '../../src/jobs/store/sqlite.js';
import type { Job, JobStore } from '../../src/jobs/types.js';

function sampleJob(overrides: Partial<Job> = {}): Job {
  return {
    id: overrides.id ?? `job-${Math.random().toString(36).slice(2)}`,
    type: 'sample',
    payload: { value: 1, nested: { list: [1, 2] } },
    status: 'pending',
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

const implementations: Array<{ name: string; create: () => JobStore }> = [
  { name: 'MemoryJobStore', create: () => new MemoryJobStore() },
  { name: 'SqliteJobStore', create: () => new SqliteJobStore(new DatabaseSync(':memory:')) },
];

for (const { name, create } of implementations) {
  describe(name, () => {
    it('round-trips a job with its payload', async () => {
      const store = create();
      const job = sampleJob();
      await store.insert(job);
      assert.deepEqual(await store.get(job.id), job);
      assert.equal(await store.get('missing'), undefined);
    });

    it('enforces unique idempotency keys per type', async () => {
      const store = create();
      await store.insert(sampleJob({ idempotencyKey: 'k1' }));
      await assert.rejects(store.insert(sampleJob({ idempotencyKey: 'k1' })));
      await store.insert(sampleJob({ type: 'other', idempotencyKey: 'k1' }));
      const found = await store.findByIdempotencyKey('other', 'k1');
      assert.equal(found?.type, 'other');
      assert.equal(await store.findByIdempotencyKey('sample', 'nope'), undefined);
    });

    it('claims the earliest runnable job and marks it running', async () => {
      const store = create();
      await store.insert(sampleJob({ id: 'late', runAt: '2024-01-01T00:00:10.000Z' }));
      await store.insert(sampleJob({ id: 'early', runAt: '2024-01-01T00:00:01.000Z' }));
      await store.insert(sampleJob({ id: 'future', runAt: '2024-01-02T00:00:00.000Z' }));

      const first = await store.claimNext('2024-01-01T00:00:30.000Z');
      assert.equal(first?.id, 'early');
      assert.equal(first?.status, 'running');
      const second = await store.claimNext('2024-01-01T00:00:30.000Z');
      assert.equal(second?.id, 'late');
      assert.equal(await store.claimNext('2024-01-01T00:00:30.000Z'), undefined);
      assert.equal(await store.nextRunAt(), '2024-01-02T00:00:00.000Z');
    });

    it('updates and counts by status', async () => {
      const store = create();
      const job = sampleJob();
      await store.insert(job);
      await store.insert(sampleJob({ status: 'dead' }));
      await store.update({ ...job, status: 'succeeded', attempts: 1, finishedAt: '2024-01-01T00:00:05.000Z' });
      assert.deepEqual(await store.countByStatus(), { pending: 0, running: 0, succeeded: 1, failed: 0, dead: 1 });
      assert.equal((await store.listByStatus('dead')).length, 1);
      assert.equal(await store.nextRunAt(), undefined);
      await assert.rejects(store.update(sampleJob({ id: 'ghost' })));
    });

    it('clears all jobs', async () => {
      const store = create();
      await store.insert(sampleJob());
      await store.clear();
      assert.deepEqual(await store.countByStatus(), { pending: 0, running: 0, succeeded: 0, failed: 0, dead: 0 });
    });
  });
}
