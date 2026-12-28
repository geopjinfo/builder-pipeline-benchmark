import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { queryAll } from '../src/core/db.js';
import type { WebhookRequest } from '../src/modules/webhooks/service.js';
import { createAccount, createCounterparty, createTestApp, createWebhook, type TestContext } from '../test/helpers.js';

const actor = { kind: 'system' as const, id: 'test' };

describe('webhook dispatch under concurrent dispatchers and failing endpoints', () => {
  let ctx: TestContext;
  let sent: WebhookRequest[];

  beforeEach(async () => {
    ctx = await createTestApp();
    sent = [];
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function deliveries(hookId: string): Promise<{ status: string; attempts: number; eventId: string; deliveredAt: string | null }[]> {
    const response = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hookId}/deliveries?limit=100`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    return response.json().data;
  }

  it('delivers each event to each webhook once when two dispatchers run at the same time', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      await gate;
      return { status: 200 };
    });
    const hookA = await createWebhook(ctx, { events: ['account.created', 'counterparty.created'] });
    const hookB = await createWebhook(ctx, { events: ['account.created'] });
    await createAccount(ctx);
    await createAccount(ctx);
    await createCounterparty(ctx);
    // webhook.created events have no subscriber; 2 account.created x 2 hooks + 1 counterparty.created x 1 hook = 5 requests
    const first = ctx.app.services.webhooks.dispatchPending(100, actor, null);
    const second = ctx.app.services.webhooks.dispatchPending(100, actor, null);
    await new Promise((resolve) => setTimeout(resolve, 20));
    release();
    const results = await Promise.all([first, second]);
    assert.equal(sent.length, 5, `${sent.length} requests were sent: ${sent.map((r) => r.headers['x-ledger-event']).join(', ')}`);
    assert.equal(results[0].delivered + results[1].delivered, 5);
    assert.equal(results[0].failed + results[1].failed, 0);
    assert.equal((await deliveries(hookA.id)).length, 3);
    assert.equal((await deliveries(hookB.id)).length, 2);
    assert.equal(ctx.app.events.unpublished().length, 0);
    const pairs = queryAll<{ n: number }>(ctx.db, 'SELECT COUNT(*) AS n FROM (SELECT webhook_id, event_id FROM webhook_deliveries GROUP BY webhook_id, event_id HAVING COUNT(*) > 1)');
    assert.equal(Number(pairs[0]?.n ?? 0), 0);
  });

  it('keeps one delivery row per webhook and event through a unique index', () => {
    const hook = ctx.app.repos.webhooks.create({ url: 'https://example.test/hook', events: ['account.created'] } as never);
    const event = ctx.app.events.publish('account.created', 'account', 'a1', { id: 'a1' });
    const insert = ctx.db.prepare('INSERT INTO webhook_deliveries (id, webhook_id, event_id, event_name, status, attempts, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)');
    insert.run('d-1', hook.id, event.id, event.name, 'pending', '2024-06-15T12:00:00.000Z');
    assert.throws(() => insert.run('d-2', hook.id, event.id, event.name, 'pending', '2024-06-15T12:00:00.000Z'), /UNIQUE|constraint/i);
  });

  it('retries a failed delivery on later runs, up to five attempts, then marks it dead and the event published', async () => {
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 503 };
    });
    const hook = await createWebhook(ctx, { events: ['account.created'] });
    const account = await createAccount(ctx);
    const eventId = ctx.app.events.forEntity('account', account.id).find((e) => e.name === 'account.created')!.id;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const result = await ctx.app.services.webhooks.dispatchPending(100, actor, null);
      assert.equal(result.failed, 1, `run ${attempt}`);
      assert.equal(sent.length, attempt);
      const rows = (await deliveries(hook.id)).filter((d) => d.eventId === eventId);
      assert.equal(rows.length, 1, 'one delivery row per webhook and event');
      assert.equal(rows[0]!.attempts, attempt);
      if (attempt < 5) {
        assert.equal(rows[0]!.status, 'failed');
        assert.ok(ctx.app.events.unpublished().some((e) => e.id === eventId), `event still unpublished after attempt ${attempt}`);
      } else {
        assert.equal(rows[0]!.status, 'dead');
        assert.equal(ctx.app.events.unpublished().some((e) => e.id === eventId), false, 'a dead delivery no longer holds the event');
      }
    }
    const extra = await ctx.app.services.webhooks.dispatchPending(100, actor, null);
    assert.equal(extra.deliveries, 0);
    assert.equal(sent.length, 5);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/webhooks/${hook.id}`, headers: ctx.headers })).json().failureCount, 5);
  });

  it('delivers on a later attempt after failures and records the attempts', async () => {
    let calls = 0;
    ctx.app.services.webhooks.setTransport(async () => {
      calls += 1;
      return { status: calls < 3 ? 500 : 204 };
    });
    const hook = await createWebhook(ctx, { events: ['account.created'] });
    await createAccount(ctx);
    assert.equal((await ctx.app.services.webhooks.dispatchPending(100, actor, null)).failed, 1);
    assert.equal((await ctx.app.services.webhooks.dispatchPending(100, actor, null)).failed, 1);
    const third = await ctx.app.services.webhooks.dispatchPending(100, actor, null);
    assert.equal(third.delivered, 1);
    const rows = await deliveries(hook.id);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]!.status, 'delivered');
    assert.equal(rows[0]!.attempts, 3);
    assert.equal(rows[0]!.deliveredAt, '2024-06-15T12:00:00.000Z');
    assert.equal(ctx.app.events.unpublished().length, 0);
    assert.equal((await ctx.app.services.webhooks.dispatchPending(100, actor, null)).deliveries, 0);
  });

  it('publishes an event only when every subscribed webhook has it, and does not resend to the ones that have it', async () => {
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: request.url.includes('bad') ? 500 : 200 };
    });
    const good = await createWebhook(ctx, { url: 'https://good.example.test/hook', events: ['account.created'] });
    const bad = await createWebhook(ctx, { url: 'https://bad.example.test/hook', events: ['account.created'] });
    const account = await createAccount(ctx);
    const eventId = ctx.app.events.forEntity('account', account.id).find((e) => e.name === 'account.created')!.id;
    const first = await ctx.app.services.webhooks.dispatchPending(100, actor, null);
    assert.deepEqual([first.delivered, first.failed], [1, 1]);
    assert.ok(ctx.app.events.unpublished().some((e) => e.id === eventId), 'one failed delivery holds the event');
    const second = await ctx.app.services.webhooks.dispatchPending(100, actor, null);
    assert.deepEqual([second.deliveries, second.failed], [1, 1]);
    assert.equal(sent.filter((r) => r.url.includes('good')).length, 1, 'the good webhook is not sent the event again');
    assert.equal(sent.filter((r) => r.url.includes('bad')).length, 2);
    assert.equal((await deliveries(good.id))[0]!.status, 'delivered');
    assert.equal((await deliveries(bad.id))[0]!.attempts, 2);
    // an event nobody subscribes to is published at once
    await createCounterparty(ctx);
    await ctx.app.services.webhooks.dispatchPending(100, actor, null);
    assert.deepEqual(ctx.app.events.unpublished().map((e) => e.id), [eventId]);
  });
});
