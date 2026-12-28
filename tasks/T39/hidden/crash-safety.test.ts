import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { JobQueue } from '../src/jobs/queue.js';
import { defaultSchedule, Scheduler } from '../src/jobs/scheduler.js';
import { MemoryJobStore } from '../src/jobs/store/memory.js';
import { SqliteJobStore } from '../src/jobs/store/sqlite.js';
import type { JobStore } from '../src/jobs/types.js';
import { registerJobHandlers } from '../src/modules/index.js';
import type { WebhookRequest } from '../src/modules/webhooks/service.js';
import { createManualClock } from '../src/shared/clock.js';
import { silentLogger } from '../src/shared/logger.js';
import { createAccount, createCounterparty, createRecurringRule, createTestApp, createWebhook, type TestContext } from '../test/helpers.js';

const stores: Array<{ name: string; create: () => JobStore }> = [
  { name: 'memory store', create: () => new MemoryJobStore() },
  { name: 'sqlite store', create: () => new SqliteJobStore(new DatabaseSync(':memory:')) },
];

/** A queue on a manual clock: 1 s job timeout, 250 ms poll interval, no jitter. */
function makeQueue(store: JobStore) {
  const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
  const queue = new JobQueue({ store, clock, logger: silentLogger, timeoutMs: 1000, pollIntervalMs: 250, backoff: { baseMs: 10, factor: 2, maxMs: 100, jitter: 0 } });
  return { queue, clock };
}

describe('jobs: a worker that dies', () => {
  for (const { name, create } of stores) {
    it(`runs a job again once it has been held for longer than its timeout, as the next attempt (${name})`, async () => {
      const store = create();
      const { queue, clock } = makeQueue(store);
      let runs = 0;
      queue.register('work', async () => {
        runs += 1;
      });
      const { job } = await queue.enqueue('work', { n: 1 });
      // the worker claims the job and is killed before it finishes
      const claimed = await store.claimNext(clock.now().toISOString());
      assert.equal(claimed?.id, job.id);
      assert.equal((await queue.counts()).running, 1);

      clock.advance(1000);
      assert.equal(await queue.processOne(), false, 'the job is still inside its timeout');
      assert.equal(runs, 0);

      clock.advance(251);
      assert.equal(await queue.processOne(), true, 'the job is run again once it has been held for longer than its timeout');
      assert.equal(runs, 1);
      const after = await queue.getJob(job.id);
      assert.equal(after?.status, 'succeeded');
      assert.equal(after?.attempts, 2, 'the lost run counts as an attempt');
      const counts = await queue.counts();
      assert.equal(counts.running, 0);
      assert.equal(counts.succeeded, 1);
    });
  }

  it('[keeps] leaves a job with a live worker alone', async () => {
    const store = new MemoryJobStore();
    const { queue, clock } = makeQueue(store);
    let runs = 0;
    queue.register('work', async () => {
      runs += 1;
    });
    await queue.enqueue('work', {});
    await store.claimNext(clock.now().toISOString());
    clock.advance(600);
    assert.equal(await queue.processOne(), false);
    assert.equal(await queue.drain({ maxJobs: 1 }), 0);
    assert.equal(runs, 0);
    assert.equal((await queue.counts()).running, 1);
  });

  it('moves a job whose worker dies on every run to the dead letters instead of running it forever', async () => {
    const store = new SqliteJobStore(new DatabaseSync(':memory:'));
    const { queue, clock } = makeQueue(store);
    let runs = 0;
    queue.register('work', async () => {
      runs += 1;
    });
    const { job } = await queue.enqueue('work', {}, { maxAttempts: 2 });
    await store.claimNext(clock.now().toISOString()); // lost run 1
    clock.advance(1251);
    // a second worker takes it and dies too, before the first lost run could be processed by a queue
    const second = await store.claimNext(clock.now().toISOString());
    assert.equal(second?.id, job.id, 'the store hands a lost job to the next worker');
    clock.advance(1251);
    await queue.drain();
    const after = await queue.getJob(job.id);
    assert.equal(after?.status, 'dead');
    assert.equal(after?.attempts, 2);
    assert.ok(after?.lastError, 'the dead letter says why');
    assert.equal(runs, 0);
    assert.equal((await queue.counts()).running, 0);
  });

  for (const { name, create } of stores) {
    it(`creates one job when two enqueues with the same idempotency key race (${name})`, async () => {
      const { queue } = makeQueue(create());
      let runs = 0;
      queue.register('once', async () => {
        runs += 1;
      });
      const results = await Promise.all([
        queue.enqueue('once', { n: 1 }, { idempotencyKey: 'tick-1' }),
        queue.enqueue('once', { n: 2 }, { idempotencyKey: 'tick-1' }),
        queue.enqueue('once', { n: 3 }, { idempotencyKey: 'tick-1' }),
      ]);
      assert.equal(results.filter((r) => r.created).length, 1);
      assert.equal(new Set(results.map((r) => r.job.id)).size, 1);
      await queue.drain();
      assert.equal(runs, 1);
      assert.equal((await queue.counts()).succeeded, 1);
    });
  }
});

describe('webhooks: deliveries survive failures and restarts', () => {
  let ctx: TestContext;
  let sent: WebhookRequest[];
  let statusFor: (url: string) => number | Error;

  beforeEach(async () => {
    ctx = await createTestApp();
    sent = [];
    statusFor = () => 200;
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      const outcome = statusFor(request.url);
      if (outcome instanceof Error) throw outcome;
      return { status: outcome };
    });
  });

  afterEach(async () => {
    await ctx.close();
  });

  const dispatch = async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/webhooks/dispatch', headers: ctx.headers });
    assert.equal(response.statusCode, 200, response.body);
    return response.json() as { events: number; deliveries: number; delivered: number; failed: number };
  };
  const sentTo = (url: string) => sent.filter((r) => r.url === url).length;
  const deliveriesOf = async (hookId: string) => {
    const response = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hookId}/deliveries?limit=100`, headers: ctx.headers });
    return response.json().data as Array<{ eventId: string; status: string; attempts: number }>;
  };

  it('keeps an event unpublished while one subscriber has not received it, and sends it only to that subscriber next time', async () => {
    const a = await createWebhook(ctx, { url: 'https://a.example/hook', events: ['counterparty.created'] });
    const b = await createWebhook(ctx, { url: 'https://b.example/hook', events: ['counterparty.created'] });
    const counterparty = await createCounterparty(ctx);
    statusFor = (url) => (url.startsWith('https://b.') ? 503 : 200);
    assert.deepEqual(await dispatch(), { events: 1, deliveries: 2, delivered: 1, failed: 1 });
    assert.equal(ctx.app.events.unpublished().length, 1, 'the event waits for the failed subscriber');

    statusFor = () => 200;
    assert.deepEqual(await dispatch(), { events: 1, deliveries: 1, delivered: 1, failed: 0 });
    assert.equal(sentTo(a.url), 1, 'the subscriber that had it is not sent a second copy');
    assert.equal(sentTo(b.url), 2);
    assert.equal(ctx.app.events.unpublished().length, 0);
    const event = ctx.app.events.forEntity('counterparty', counterparty.id)[0]!;
    const rows = (await deliveriesOf(b.id)).filter((row) => row.eventId === event.id);
    assert.equal(rows.length, 1, 'one delivery row per subscriber and event');
    assert.equal(rows[0]?.status, 'delivered');
    assert.equal(rows[0]?.attempts, 2);
  });

  it('retries a failed delivery on later runs up to five attempts, then gives up and lets the event complete', async () => {
    const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
    const counterparty = await createCounterparty(ctx);
    statusFor = () => 500;
    for (let run = 1; run <= 5; run += 1) {
      const result = await dispatch();
      assert.equal(result.failed, 1, `run ${run} retries the delivery`);
      assert.equal(ctx.app.events.unpublished().length, run < 5 ? 1 : 0, `after run ${run}`);
    }
    assert.deepEqual(await dispatch(), { events: 0, deliveries: 0, delivered: 0, failed: 0 });
    await dispatch();
    assert.equal(sentTo(hook.url), 5, 'five attempts, not six');
    const event = ctx.app.events.forEntity('counterparty', counterparty.id)[0]!;
    const rows = (await deliveriesOf(hook.id)).filter((row) => row.eventId === event.id);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.status, 'failed');
    assert.equal(rows[0]?.attempts, 5);
    const after = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hook.id}`, headers: ctx.headers });
    assert.equal(after.json().failureCount, 5);
  });

  it('finishes a delivery a dead worker left pending instead of sending a second copy', async () => {
    const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
    const counterparty = await createCounterparty(ctx);
    const event = ctx.app.events.forEntity('counterparty', counterparty.id)[0]!;
    // the previous worker wrote the delivery row and was killed before the request went out
    ctx.app.repos.webhooks.createDelivery(hook.id, event.id, event.name);
    assert.deepEqual(await dispatch(), { events: 1, deliveries: 1, delivered: 1, failed: 0 });
    assert.equal(sentTo(hook.url), 1);
    const rows = (await deliveriesOf(hook.id)).filter((row) => row.eventId === event.id);
    assert.equal(rows.length, 1, 'the pending row is finished, no second row');
    assert.equal(rows[0]?.status, 'delivered');
    assert.equal(rows[0]?.attempts, 1);
    assert.equal(ctx.app.events.unpublished().length, 0);
  });

  it('[keeps] never sends a published event again', async () => {
    const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
    await createCounterparty(ctx);
    await dispatch();
    await dispatch();
    await dispatch();
    assert.equal(sentTo(hook.url), 1);
  });

  it('delivers a republished event again to every subscriber, once', async () => {
    const a = await createWebhook(ctx, { url: 'https://a.example/hook', events: ['counterparty.created'] });
    const b = await createWebhook(ctx, { url: 'https://b.example/hook', events: ['counterparty.created'] });
    const counterparty = await createCounterparty(ctx);
    await dispatch();
    const event = ctx.app.events.forEntity('counterparty', counterparty.id)[0]!;
    const republish = await ctx.app.inject({ method: 'POST', url: `/events/${event.id}/republish`, headers: ctx.headers });
    assert.equal(republish.statusCode, 200, republish.body);
    assert.equal(ctx.app.events.unpublished().length, 1);
    assert.deepEqual(await dispatch(), { events: 1, deliveries: 2, delivered: 2, failed: 0 });
    assert.equal(sentTo(a.url), 2);
    assert.equal(sentTo(b.url), 2);
    assert.equal(ctx.app.events.unpublished().length, 0);
    await dispatch();
    assert.equal(sent.length, 4, 'the second round is sent once');
    const rows = (await deliveriesOf(a.id)).filter((row) => row.eventId === event.id);
    assert.equal(rows.length, 1, 'the new round replaces the earlier delivery row');
    assert.equal(rows[0]?.status, 'delivered');
  });

  it('does not let a deactivated subscriber hold an event back', async () => {
    await createWebhook(ctx, { url: 'https://a.example/hook', events: ['counterparty.created'] });
    const b = await createWebhook(ctx, { url: 'https://b.example/hook', events: ['counterparty.created'] });
    await createCounterparty(ctx);
    statusFor = (url) => (url.startsWith('https://b.') ? new Error('socket hang up') : 200);
    await dispatch();
    assert.equal(ctx.app.events.unpublished().length, 1);
    const off = await ctx.app.inject({ method: 'PATCH', url: `/webhooks/${b.id}`, headers: ctx.headers, payload: { active: false } });
    assert.equal(off.statusCode, 200, off.body);
    assert.deepEqual(await dispatch(), { events: 1, deliveries: 0, delivered: 0, failed: 0 });
    assert.equal(ctx.app.events.unpublished().length, 0);
    assert.equal(sentTo(b.url), 1);
  });
});

describe('the dispatch and materialize jobs through the queue', () => {
  let ctx: TestContext;
  let queue: JobQueue;
  let store: SqliteJobStore;
  let sent: WebhookRequest[];
  let statusFor: (url: string) => number;

  beforeEach(async () => {
    ctx = await createTestApp();
    store = new SqliteJobStore(ctx.db);
    queue = new JobQueue({ store, clock: ctx.clock, logger: silentLogger, timeoutMs: 1000, pollIntervalMs: 250, backoff: { baseMs: 10, factor: 2, maxMs: 100, jitter: 0 } });
    registerJobHandlers(queue, { db: ctx.db, clock: ctx.clock, logger: silentLogger, repos: ctx.app.repos, services: ctx.app.services, audit: ctx.app.audit, events: ctx.app.events, idempotency: ctx.app.idempotency });
    sent = [];
    statusFor = () => 200;
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: statusFor(request.url) };
    });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('runs a dispatch job whose worker died again, and each subscriber still receives each event once', async () => {
    const a = await createWebhook(ctx, { url: 'https://a.example/hook', events: ['counterparty.created'] });
    const b = await createWebhook(ctx, { url: 'https://b.example/hook', events: ['counterparty.created'] });
    await createCounterparty(ctx);
    const { job } = await queue.enqueue('webhooks.dispatch', { limit: 10 });
    await store.claimNext(ctx.clock.now().toISOString()); // the worker dies holding the job
    ctx.clock.advance(1251);
    assert.equal(await queue.processOne(), true);
    assert.equal(sent.filter((r) => r.url === a.url).length, 1);
    assert.equal(sent.filter((r) => r.url === b.url).length, 1);
    assert.equal(ctx.app.events.unpublished().length, 0);
    const after = await queue.getJob(job.id);
    assert.equal(after?.status, 'succeeded');
    assert.equal(after?.attempts, 2);
  });

  it('delivers to an endpoint that comes back on a later scheduled run', async () => {
    const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
    await createCounterparty(ctx);
    statusFor = () => 502;
    const scheduler = new Scheduler(queue, { clock: ctx.clock, entries: defaultSchedule });
    await scheduler.tick();
    await queue.drain();
    assert.equal(sent.length, 1);
    assert.equal(ctx.app.events.unpublished().length, 1);

    statusFor = () => 200;
    ctx.clock.advance(60_000);
    const tick = await scheduler.tick();
    assert.ok(tick.enqueued.includes('webhooks.dispatch'));
    await queue.drain();
    assert.equal(sent.filter((r) => r.url === hook.url).length, 2);
    assert.equal(ctx.app.events.unpublished().length, 0);
    const deliveries = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hook.id}/deliveries`, headers: ctx.headers });
    assert.deepEqual(deliveries.json().data.map((row: { status: string; attempts: number }) => [row.status, row.attempts]), [['delivered', 2]]);
  });

  it('[keeps] materializes a day once even when the job for that day is enqueued twice', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-06-01', amountCents: -500 });
    await queue.enqueue('recurring.materialize', { asOf: '2024-06-15' });
    await queue.enqueue('recurring.materialize', { asOf: '2024-06-15' });
    assert.equal(await queue.drain(), 2);
    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers });
    assert.equal(entries.json().pagination.total, 1);
    const again = new Scheduler(queue, { clock: ctx.clock, entries: defaultSchedule });
    await again.tick();
    const restarted = new Scheduler(queue, { clock: ctx.clock, entries: defaultSchedule });
    assert.deepEqual((await restarted.tick()).enqueued, []);
  });
});
