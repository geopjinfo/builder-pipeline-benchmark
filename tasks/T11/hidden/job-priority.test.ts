import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { JobQueue, type JobQueueOptions } from '../src/jobs/queue.js';
import { MemoryJobStore } from '../src/jobs/store/memory.js';
import { SqliteJobStore } from '../src/jobs/store/sqlite.js';
import type { EnqueueOptions, Job, JobStore } from '../src/jobs/types.js';
import { createManualClock } from '../src/shared/clock.js';

type PriorityJob = Job & { priority: number };
type PriorityOptions = EnqueueOptions & { priority?: number };

const stores: Array<{ name: string; create: () => JobStore }> = [
  { name: 'MemoryJobStore', create: () => new MemoryJobStore() },
  { name: 'SqliteJobStore', create: () => new SqliteJobStore(new DatabaseSync(':memory:')) },
];

function makeQueue(store: JobStore, overrides: JobQueueOptions = {}) {
  const clock = createManualClock();
  const queue = new JobQueue({ store, clock, backoff: { baseMs: 100, factor: 2, maxMs: 10_000, jitter: 0 }, ...overrides });
  return { queue, clock };
}

function sampleJob(overrides: Partial<PriorityJob> = {}): Job {
  return {
    id: overrides.id ?? `job-${Math.random().toString(36).slice(2)}`,
    type: 'sample',
    payload: { value: 1 },
    status: 'pending',
    attempts: 0,
    maxAttempts: 3,
    timeoutMs: 1000,
    priority: 5,
    runAt: '2024-01-01T00:00:00.000Z',
    idempotencyKey: null,
    lastError: null,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    finishedAt: null,
    ...overrides,
  } as Job;
}

function priorityOf(job: Job | undefined): number | undefined {
  return (job as PriorityJob | undefined)?.priority;
}

async function claimOrder(store: JobStore, now: string): Promise<string[]> {
  const ids: string[] = [];
  for (;;) {
    const job = await store.claimNext(now);
    if (!job) {
      return ids;
    }
    ids.push(job.id);
  }
}

describe('job priority', () => {
  it('defaults the priority to 5 on the job record', async () => {
    const { queue } = makeQueue(new MemoryJobStore());
    queue.register('p', async () => {});
    const { job } = await queue.enqueue('p', {});
    assert.equal(priorityOf(job), 5);
    assert.equal(priorityOf(await queue.getJob(job.id)), 5);
  });

  it('stores the given priority on the job record in both stores', async () => {
    for (const { name, create } of stores) {
      const { queue } = makeQueue(create());
      queue.register('p', async () => {});
      const low = await queue.enqueue('p', {}, { priority: 0 } as PriorityOptions);
      const high = await queue.enqueue('p', {}, { priority: 9 } as PriorityOptions);
      assert.equal(priorityOf(low.job), 0, name);
      assert.equal(priorityOf(high.job), 9, name);
      assert.equal(priorityOf(await queue.getJob(low.job.id)), 0, name);
      assert.equal(priorityOf(await queue.getJob(high.job.id)), 9, name);
    }
  });

  it('rejects a priority outside 0 to 9 or a non-integer with a RangeError and stores no job', async () => {
    const { queue } = makeQueue(new MemoryJobStore());
    queue.register('p', async () => {});
    for (const priority of [10, -1, 2.5, Number.NaN]) {
      await assert.rejects(queue.enqueue('p', {}, { priority } as PriorityOptions), RangeError, String(priority));
    }
    assert.deepEqual(await queue.counts(), { pending: 0, running: 0, succeeded: 0, failed: 0, dead: 0 });
    assert.equal(queue.metrics.get('enqueued'), 0);
  });

  it('claims due jobs by priority, then runAt, then insert order in the memory store', async () => {
    const store = new MemoryJobStore();
    await store.insert(sampleJob({ id: 'normal-first', runAt: '2024-01-01T00:00:05.000Z' }));
    await store.insert(sampleJob({ id: 'low', priority: 1, runAt: '2024-01-01T00:00:00.000Z' }));
    await store.insert(sampleJob({ id: 'high-late', priority: 9, runAt: '2024-01-01T00:00:20.000Z' }));
    await store.insert(sampleJob({ id: 'high-early', priority: 9, runAt: '2024-01-01T00:00:10.000Z' }));
    await store.insert(sampleJob({ id: 'normal-second', runAt: '2024-01-01T00:00:05.000Z' }));
    await store.insert(sampleJob({ id: 'high-future', priority: 9, runAt: '2024-01-02T00:00:00.000Z' }));

    assert.deepEqual(await claimOrder(store, '2024-01-01T00:00:30.000Z'), [
      'high-early',
      'high-late',
      'normal-first',
      'normal-second',
      'low',
    ]);
  });

  it('claims due jobs by priority, then runAt, then insert order in the sqlite store', async () => {
    const store = new SqliteJobStore(new DatabaseSync(':memory:'));
    const at = (second: number) => `2024-01-01T00:00:${String(second).padStart(2, '0')}.000Z`;
    await store.insert(sampleJob({ id: 'normal-first', runAt: at(5), createdAt: at(0) }));
    await store.insert(sampleJob({ id: 'low', priority: 1, runAt: at(0), createdAt: at(1) }));
    await store.insert(sampleJob({ id: 'high-late', priority: 9, runAt: at(20), createdAt: at(2) }));
    await store.insert(sampleJob({ id: 'high-early', priority: 9, runAt: at(10), createdAt: at(3) }));
    await store.insert(sampleJob({ id: 'normal-second', runAt: at(5), createdAt: at(4) }));
    await store.insert(sampleJob({ id: 'high-future', priority: 9, runAt: '2024-01-02T00:00:00.000Z', createdAt: at(5) }));

    assert.deepEqual(await claimOrder(store, at(30)), ['high-early', 'high-late', 'normal-first', 'normal-second', 'low']);
    assert.equal(priorityOf(await store.get('high-early')), 9);
  });

  it('runs a higher-priority due job before a lower one enqueued earlier through the queue', async () => {
    for (const { name, create } of stores) {
      const { queue, clock } = makeQueue(create());
      const seen: string[] = [];
      queue.register<{ name: string }>('p', async (payload) => {
        seen.push(payload.name);
      });
      await queue.enqueue('p', { name: 'low' }, { priority: 1 } as PriorityOptions);
      clock.advance(1);
      await queue.enqueue('p', { name: 'default' });
      clock.advance(1);
      await queue.enqueue('p', { name: 'high' }, { priority: 9 } as PriorityOptions);
      clock.advance(1);
      await queue.enqueue('p', { name: 'default-later' });
      const processed = await queue.drain();
      assert.equal(processed, 4, name);
      assert.deepEqual(seen, ['high', 'default', 'default-later', 'low'], name);
      assert.equal(queue.metrics.get('enqueued'), 4, name);
      assert.equal(queue.metrics.get('succeeded'), 4, name);
    }
  });

  it('[keeps] does not run a higher-priority job that is not due before a due lower-priority job', async () => {
    for (const { name, create } of stores) {
      const { queue, clock } = makeQueue(create());
      const seen: string[] = [];
      queue.register<{ name: string }>('p', async (payload) => {
        seen.push(payload.name);
      });
      await queue.enqueue('p', { name: 'high-later' }, { priority: 9, delayMs: 5_000 } as PriorityOptions);
      clock.advance(1);
      await queue.enqueue('p', { name: 'low-now' }, { priority: 1 } as PriorityOptions);
      assert.equal(await queue.processOne(), true, name);
      assert.deepEqual(seen, ['low-now'], name);
      assert.equal(await queue.processOne(), false, name);
      clock.advance(5_000);
      assert.equal(await queue.processOne(), true, name);
      assert.deepEqual(seen, ['low-now', 'high-later'], name);
    }
  });

  it('adds the priority column to a jobs table created without it and reads old rows as priority 5', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec(`
      CREATE TABLE jobs (
        id TEXT PRIMARY KEY, type TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL, timeout_ms INTEGER NOT NULL,
        run_at TEXT NOT NULL, idempotency_key TEXT, last_error TEXT, created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL, finished_at TEXT
      );
      CREATE UNIQUE INDEX jobs_idempotency_idx ON jobs (type, idempotency_key);
      CREATE INDEX jobs_status_run_at_idx ON jobs (status, run_at);
    `);
    db.prepare(
      `INSERT INTO jobs (id, type, payload, status, attempts, max_attempts, timeout_ms, run_at, created_at, updated_at)
       VALUES ('old', 'sample', '{"value":1}', 'pending', 0, 3, 1000, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z')`,
    ).run();

    const store = new SqliteJobStore(db);
    const columns = db.prepare('PRAGMA table_info(jobs)').all() as Array<{ name: string }>;
    assert.ok(columns.some((column) => column.name === 'priority'));
    assert.equal(priorityOf(await store.get('old')), 5);
    await store.insert(sampleJob({ id: 'urgent', priority: 9, createdAt: '2024-01-01T00:00:01.000Z' }));
    assert.equal(priorityOf(await store.get('urgent')), 9);
    assert.deepEqual(await claimOrder(store, '2024-01-01T00:00:30.000Z'), ['urgent', 'old']);
  });

  it('keeps the priority when a dead job is revived with retryDead', async () => {
    for (const { name, create } of stores) {
      const { queue } = makeQueue(create());
      queue.register('boom', async () => {
        throw new Error('nope');
      });
      const { job } = await queue.enqueue('boom', {}, { priority: 8, maxAttempts: 1 } as PriorityOptions);
      await queue.drain();
      assert.equal((await queue.getJob(job.id))?.status, 'dead', name);
      const revived = await queue.retryDead(job.id);
      assert.equal(revived?.status, 'pending', name);
      assert.equal(priorityOf(revived), 8, name);
      assert.equal(priorityOf(await queue.getJob(job.id)), 8, name);
    }
  });

  it('returns the existing job with its original priority on a duplicate idempotency key', async () => {
    for (const { name, create } of stores) {
      const { queue } = makeQueue(create());
      queue.register('once', async () => {});
      const first = await queue.enqueue('once', { n: 1 }, { idempotencyKey: 'order-1', priority: 3 } as PriorityOptions);
      const second = await queue.enqueue('once', { n: 2 }, { idempotencyKey: 'order-1', priority: 9 } as PriorityOptions);
      assert.equal(second.created, false, name);
      assert.equal(second.job.id, first.job.id, name);
      assert.equal(priorityOf(second.job), 3, name);
      assert.equal(priorityOf(await queue.getJob(first.job.id)), 3, name);
      assert.equal(queue.metrics.get('deduplicated'), 1, name);
      assert.equal((await queue.counts()).pending, 1, name);
    }
  });
});
