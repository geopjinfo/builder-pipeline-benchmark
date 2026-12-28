import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createRecurringRule, createTestApp, sampleRecurringRule, type TestContext } from '../helpers.js';

describe('recurring-rules routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a recurring-rule', async () => {
    const account = await createAccount(ctx);
    const created = await createRecurringRule(ctx, { accountId: account.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.accountId, account.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/recurring-rules', headers: ctx.headers, payload: { amountCents: "ten" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/recurring-rules', headers: ctx.headers, payload: { ...sampleRecurringRule({ accountId: account.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a recurring-rule by id and answers 404 for a missing one', async () => {
    const account = await createAccount(ctx);
    const created = await createRecurringRule(ctx, { accountId: account.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/recurring-rules/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/recurring-rules/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists recurringRules with pagination', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id });
    await createRecurringRule(ctx, { accountId: account.id, category: "Category 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/recurring-rules?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters recurringRules by cadence', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: "daily" });
    await createRecurringRule(ctx, { accountId: account.id, cadence: "weekly", category: "Category 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/recurring-rules?cadence=weekly', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].cadence, "weekly");
    const bad = await ctx.app.inject({ method: 'GET', url: '/recurring-rules?cadence=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('updates a recurring-rule and bumps updatedAt', async () => {
    const account = await createAccount(ctx);
    const created = await createRecurringRule(ctx, { accountId: account.id });
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/recurring-rules/${created.id}`, headers: ctx.headers, payload: { category: "Category 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().category, "Category 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {
    const account = await createAccount(ctx);
    const created = await createRecurringRule(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/recurring-rules/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a recurring-rule', async () => {
    const account = await createAccount(ctx);
    const created = await createRecurringRule(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/recurring-rules/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const account = await createAccount(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/batch', headers: ctx.headers, payload: [sampleRecurringRule({ accountId: account.id }), sampleRecurringRule({ accountId: account.id, category: "Category 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/batch', headers: ctx.headers, payload: [sampleRecurringRule({ accountId: account.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/recurring-rules', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/recurring-rules' });
    assert.equal(response.statusCode, 401);
  });

  it('materializes every occurrence up to the date and advances the rule', async () => {
    const account = await createAccount(ctx);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-04-01', amountCents: -120000, category: 'rent' });
    const run = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run`, headers: ctx.headers });
    assert.deepEqual(run.json(), { ruleId: rule.id, created: 3, nextRunOn: '2024-07-01' });
    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers });
    assert.deepEqual(entries.json().data.map((row: { occurredAt: string }) => row.occurredAt), ['2024-06-01', '2024-05-01', '2024-04-01']);
    const after = await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${rule.id}`, headers: ctx.headers });
    assert.equal(after.json().lastRunOn, '2024-06-01');
    assert.equal(after.json().runCount, 3);
    const again = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run`, headers: ctx.headers });
    assert.equal(again.json().created, 0);
  });

  it('runs only the active rules that are due', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-06-10' });
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-06-10', active: false });
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'daily', nextRunOn: '2024-07-01' });
    const run = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due', headers: ctx.headers });
    assert.deepEqual(run.json(), { asOf: '2024-06-15', rules: 1, entriesCreated: 1 });
  });

  it('clamps the day of month in a short month', async () => {
    const account = await createAccount(ctx);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-31' });
    const run = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run?asOf=2024-02-29`, headers: ctx.headers });
    assert.equal(run.json().created, 2);
    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers });
    assert.deepEqual(entries.json().data.map((row: { occurredAt: string }) => row.occurredAt), ['2024-02-29', '2024-01-31']);
  });
});
