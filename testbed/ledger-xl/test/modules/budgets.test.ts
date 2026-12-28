import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createBudget, createCategory, createEntry, createTestApp, sampleBudget, type TestContext } from '../helpers.js';

describe('budgets routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a budget', async () => {
    const category = await createCategory(ctx);
    const created = await createBudget(ctx, { categoryId: category.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.categoryId, category.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/budgets', headers: ctx.headers, payload: { period: "bogus" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const category = await createCategory(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/budgets', headers: ctx.headers, payload: { ...sampleBudget({ categoryId: category.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a budget by id and answers 404 for a missing one', async () => {
    const category = await createCategory(ctx);
    const created = await createBudget(ctx, { categoryId: category.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/budgets/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/budgets/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/budgets/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists budgets with pagination', async () => {
    const category = await createCategory(ctx);
    await createBudget(ctx, { categoryId: category.id });
    await createBudget(ctx, { categoryId: category.id, amountCents: 5000 });
    const response = await ctx.app.inject({ method: 'GET', url: '/budgets?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters budgets by period', async () => {
    const category = await createCategory(ctx);
    await createBudget(ctx, { categoryId: category.id, period: "monthly" });
    await createBudget(ctx, { categoryId: category.id, period: "quarterly", amountCents: 5000 });
    const response = await ctx.app.inject({ method: 'GET', url: '/budgets?period=quarterly', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].period, "quarterly");
    const bad = await ctx.app.inject({ method: 'GET', url: '/budgets?period=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('rejects an empty update', async () => {
    const category = await createCategory(ctx);
    const created = await createBudget(ctx, { categoryId: category.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/budgets/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a budget', async () => {
    const category = await createCategory(ctx);
    const created = await createBudget(ctx, { categoryId: category.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/budgets/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/budgets/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const category = await createCategory(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/budgets/batch', headers: ctx.headers, payload: [sampleBudget({ categoryId: category.id }), sampleBudget({ categoryId: category.id, amountCents: 5000 })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/budgets/batch', headers: ctx.headers, payload: [sampleBudget({ categoryId: category.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/budgets/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/budgets', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/budgets' });
    assert.equal(response.statusCode, 401);
  });

  it('reports usage for the current period', async () => {
    const category = await createCategory(ctx, { name: 'Groceries', kind: 'expense' });
    const account = await createAccount(ctx);
    const budget = await createBudget(ctx, { categoryId: category.id, amountCents: 50000, period: 'monthly', startsOn: '2024-01-01' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -12000, occurredAt: '2024-06-03' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -8000, occurredAt: '2024-05-30' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: 500, occurredAt: '2024-06-04' });
    const response = await ctx.app.inject({ method: 'GET', url: `/budgets/${budget.id}/usage`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { budgetId: budget.id, period: { from: '2024-06-01', to: '2024-06-30' }, currency: 'USD', amountCents: 50000, spentCents: 12000, remainingCents: 38000, ratio: 0.24 });
  });

  it('rejects an end date before the start date', async () => {
    const category = await createCategory(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/budgets', headers: ctx.headers, payload: sampleBudget({ categoryId: category.id, startsOn: '2024-03-01', endsOn: '2024-02-01' }) });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'endsOn');
  });
});
