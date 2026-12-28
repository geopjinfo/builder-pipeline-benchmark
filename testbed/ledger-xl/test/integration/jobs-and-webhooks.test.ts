import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { JobQueue } from '../../src/jobs/queue.js';
import { SqliteJobStore } from '../../src/jobs/store/sqlite.js';
import { defaultSchedule, Scheduler } from '../../src/jobs/scheduler.js';
import { registerJobHandlers } from '../../src/modules/index.js';
import type { WebhookRequest } from '../../src/modules/webhooks/service.js';
import { silentLogger } from '../../src/shared/logger.js';
import { createAccount, createRecurringRule, createTestApp, createWebhook, type TestContext } from '../helpers.js';

/** The job layer end to end: scheduler -> queue (sqlite store) -> module handlers -> services. */
describe('jobs and webhooks', () => {
  let ctx: TestContext;
  let queue: JobQueue;

  beforeEach(async () => {
    ctx = await createTestApp();
    queue = new JobQueue({ store: new SqliteJobStore(ctx.db), clock: ctx.clock, logger: silentLogger });
    registerJobHandlers(queue, {
      db: ctx.db,
      clock: ctx.clock,
      logger: silentLogger,
      repos: ctx.app.repos,
      services: ctx.app.services,
      audit: ctx.app.audit,
      events: ctx.app.events,
      idempotency: ctx.app.idempotency,
    });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('registers the handlers of every module that has jobs', () => {
    assert.deepEqual(queue.registeredTypes(), ['recurring.materialize', 'webhooks.dispatch']);
  });

  it('materializes due rules and delivers the resulting events through the scheduled jobs', async () => {
    const sent: WebhookRequest[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 200 };
    });
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-05-01', amountCents: -9900, category: 'subscription' });
    await createWebhook(ctx, { events: ['recurring-rule.created', 'account.created'] });

    const scheduler = new Scheduler(queue, { clock: ctx.clock, entries: defaultSchedule });
    await scheduler.tick();
    assert.equal(await queue.drain(), 2);

    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers });
    assert.deepEqual(entries.json().data.map((row: { occurredAt: string }) => row.occurredAt), ['2024-06-01', '2024-05-01']);
    assert.deepEqual(sent.map((request) => request.headers['x-ledger-event']).sort(), ['account.created', 'recurring-rule.created']);
    assert.equal(ctx.app.events.unpublished().length, 0);

    const counts = await queue.store.countByStatus();
    assert.equal(counts.succeeded, 2);
    const again = await scheduler.tick();
    assert.deepEqual(again.enqueued, []);
  });

  it('records a dead job when a handler keeps failing and leaves the ledger untouched', async () => {
    ctx.app.services.webhooks.setTransport(async () => {
      throw new Error('socket hang up');
    });
    await createWebhook(ctx, { events: ['account.created'] });
    await createAccount(ctx);
    await queue.enqueue('webhooks.dispatch', { limit: 10 });
    assert.equal(await queue.drain(), 1);
    const hooks = await ctx.app.inject({ method: 'GET', url: '/webhooks', headers: ctx.headers });
    assert.equal(hooks.json().data[0].failureCount, 1);
    const deliveries = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hooks.json().data[0].id}/deliveries`, headers: ctx.headers });
    assert.equal(deliveries.json().data[0].status, 'failed');
    assert.equal(deliveries.json().data[0].lastError, 'socket hang up');
    assert.equal(ctx.app.events.unpublished().length, 0);
  });
});
