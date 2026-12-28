import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createCounterparty, createEntry, createTestApp, type TestContext } from '../helpers.js';

describe('reports over HTTP', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('lists the kinds and renders a report in json, csv and text', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 5000, occurredAt: '2024-06-01', category: 'salary' });
    const kinds = await ctx.app.inject({ method: 'GET', url: '/reports', headers: ctx.headers });
    assert.equal(kinds.statusCode, 200);
    assert.ok(kinds.json().data.some((row: { kind: string }) => row.kind === 'cashflow'));
    const json = await ctx.app.inject({ method: 'GET', url: '/reports/monthly', headers: ctx.headers });
    assert.equal(json.statusCode, 200);
    assert.match(json.headers['content-type'] as string, /application\/json/);
    assert.equal(json.json().rows[0].incomeCents, 5000);
    const csv = await ctx.app.inject({ method: 'GET', url: '/reports/cashflow?format=csv&from=2024-06', headers: ctx.headers });
    assert.match(csv.headers['content-type'] as string, /text\/csv/);
    assert.match(csv.body, /2024-06,5000,0,0,5000,5000/);
    const text = await ctx.app.inject({ method: 'GET', url: '/reports/aging?format=text&asOf=2024-06-15', headers: ctx.headers });
    assert.match(text.body, /Invoice aging as of 2024-06-15/);
  });

  it('validates the kind and the query and requires reports:read', async () => {
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/reports/nope', headers: ctx.headers })).statusCode, 400);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/reports/monthly?from=June', headers: ctx.headers })).statusCode, 400);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/reports/monthly', headers: ctx.as('viewer') })).statusCode, 200);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/reports/monthly' })).statusCode, 401);
  });
});

describe('events over HTTP', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('lists, filters, counts and republishes outbox events', async () => {
    const counterparty = await createCounterparty(ctx);
    await createAccount(ctx);
    const all = await ctx.app.inject({ method: 'GET', url: '/events', headers: ctx.headers });
    assert.equal(all.json().pagination.total, 2);
    const named = await ctx.app.inject({ method: 'GET', url: '/events?name=counterparty.created', headers: ctx.headers });
    assert.equal(named.json().data.length, 1);
    const forEntity = await ctx.app.inject({ method: 'GET', url: `/events/for/counterparty/${counterparty.id}`, headers: ctx.headers });
    assert.equal(forEntity.json().data[0].name, 'counterparty.created');
    const id = named.json().data[0].id;
    ctx.app.events.markPublished(id);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/events?unpublished=true', headers: ctx.headers })).json().pagination.total, 1);
    const stats = await ctx.app.inject({ method: 'GET', url: '/events/stats', headers: ctx.headers });
    assert.deepEqual(stats.json(), { total: 2, unpublished: 1 });
    const republished = await ctx.app.inject({ method: 'POST', url: `/events/${id}/republish`, headers: ctx.headers });
    assert.equal(republished.statusCode, 200);
    assert.equal(republished.json().publishedAt, null);
    assert.equal((await ctx.app.inject({ method: 'POST', url: '/events/nope/republish', headers: ctx.headers })).statusCode, 404);
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/events/${id}/republish`, headers: ctx.as('viewer') })).statusCode, 403);
  });
});
