import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createStatement, createTestApp, sampleStatement, type TestContext } from '../helpers.js';

describe('statements routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a statement', async () => {
    const account = await createAccount(ctx);
    const created = await createStatement(ctx, { accountId: account.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.accountId, account.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: { periodStart: "June 2024" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: { ...sampleStatement({ accountId: account.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a statement by id and answers 404 for a missing one', async () => {
    const account = await createAccount(ctx);
    const created = await createStatement(ctx, { accountId: account.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/statements/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/statements/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/statements/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists statements with pagination', async () => {
    const account = await createAccount(ctx);
    await createStatement(ctx, { accountId: account.id });
    await createStatement(ctx, { accountId: account.id, periodStart: '2024-07-01', periodEnd: '2024-07-31' });
    const response = await ctx.app.inject({ method: 'GET', url: '/statements?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('rejects an empty update', async () => {
    const account = await createAccount(ctx);
    const created = await createStatement(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/statements/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a statement', async () => {
    const account = await createAccount(ctx);
    const created = await createStatement(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/statements/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/statements/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('closes a statement and refuses the transition twice', async () => {
    const account = await createAccount(ctx);
    const created = await createStatement(ctx, { accountId: account.id });
    const first = await ctx.app.inject({ method: 'POST', url: `/statements/${created.id}/close`, headers: ctx.headers });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().status, 'closed');
    const second = await ctx.app.inject({ method: 'POST', url: `/statements/${created.id}/close`, headers: ctx.headers });
    assert.equal(second.statusCode, 409);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const account = await createAccount(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/statements/batch', headers: ctx.headers, payload: [sampleStatement({ accountId: account.id }), sampleStatement({ accountId: account.id, periodStart: '2024-07-01', periodEnd: '2024-07-31' })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/statements/batch', headers: ctx.headers, payload: [sampleStatement({ accountId: account.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/statements/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/statements', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/statements' });
    assert.equal(response.statusCode, 401);
  });

  it('freezes opening and closing balances and lists the lines', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 10000, occurredAt: '2024-04-20', category: 'salary' });
    await createEntry(ctx, { accountId: account.id, amountCents: -3000, occurredAt: '2024-05-05', category: 'rent' });
    await createEntry(ctx, { accountId: account.id, amountCents: -500, occurredAt: '2024-05-20', category: 'dining', memo: 'a, b' });
    await createEntry(ctx, { accountId: account.id, amountCents: 700, occurredAt: '2024-06-01', category: 'refund' });
    const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    assert.equal(statement.openingCents, 10000);
    assert.equal(statement.closingCents, 6500);
    assert.equal(statement.entryCount, 2);
    const lines = await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}/lines`, headers: ctx.headers });
    assert.deepEqual(lines.json().data.map((line: { runningCents: number }) => line.runningCents), [7000, 6500]);
    const csv = await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}/csv`, headers: ctx.headers });
    assert.equal(csv.headers['content-type'], 'text/csv; charset=utf-8');
    assert.equal(csv.body, 'occurred_at,category,memo,amount_cents,running_cents\n2024-05-05,rent,,-3000,7000\n2024-05-20,dining,"a, b",-500,6500\n');
  });

  it('refuses an overlapping period for the same account', async () => {
    const account = await createAccount(ctx);
    const first = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    const response = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: sampleStatement({ accountId: account.id, periodStart: '2024-05-31', periodEnd: '2024-06-30' }) });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, 'period_overlap');
    assert.equal(response.json().error.details.overlappingId, first.id);
    const other = await createAccount(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: sampleStatement({ accountId: other.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' }) });
    assert.equal(ok.statusCode, 201);
  });

  it('refreshes an open statement and refuses to refresh a closed one', async () => {
    const account = await createAccount(ctx);
    const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    await createEntry(ctx, { accountId: account.id, amountCents: -3000, occurredAt: '2024-05-05' });
    const refreshed = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/refresh`, headers: ctx.headers });
    assert.equal(refreshed.json().closingCents, -3000);
    await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/close`, headers: ctx.headers });
    const denied = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/refresh`, headers: ctx.headers });
    assert.equal(denied.statusCode, 409);
  });
});
