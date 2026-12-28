import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createReconciliation, createTestApp, sampleReconciliation, type TestContext } from '../helpers.js';

describe('reconciliations routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a reconciliation', async () => {
    const account = await createAccount(ctx);
    const created = await createReconciliation(ctx, { accountId: account.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.accountId, account.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/reconciliations', headers: ctx.headers, payload: { asOf: "June 2024" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/reconciliations', headers: ctx.headers, payload: { ...sampleReconciliation({ accountId: account.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a reconciliation by id and answers 404 for a missing one', async () => {
    const account = await createAccount(ctx);
    const created = await createReconciliation(ctx, { accountId: account.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/reconciliations/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/reconciliations/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/reconciliations/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists reconciliations with pagination', async () => {
    const account = await createAccount(ctx);
    await createReconciliation(ctx, { accountId: account.id });
    await createReconciliation(ctx, { accountId: account.id, asOf: "2024-06-02" });
    const response = await ctx.app.inject({ method: 'GET', url: '/reconciliations?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('rejects an empty update', async () => {
    const account = await createAccount(ctx);
    const created = await createReconciliation(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/reconciliations/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a reconciliation', async () => {
    const account = await createAccount(ctx);
    const created = await createReconciliation(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/reconciliations/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/reconciliations/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('completes a reconciliation and refuses the transition twice', async () => {
    const account = await createAccount(ctx);
    const created = await createReconciliation(ctx, { accountId: account.id });
    const first = await ctx.app.inject({ method: 'POST', url: `/reconciliations/${created.id}/complete`, headers: ctx.headers });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().status, 'completed');
    const second = await ctx.app.inject({ method: 'POST', url: `/reconciliations/${created.id}/complete`, headers: ctx.headers });
    assert.equal(second.statusCode, 409);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const account = await createAccount(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/reconciliations/batch', headers: ctx.headers, payload: [sampleReconciliation({ accountId: account.id }), sampleReconciliation({ accountId: account.id, asOf: "2024-06-02" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/reconciliations/batch', headers: ctx.headers, payload: [sampleReconciliation({ accountId: account.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/reconciliations/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/reconciliations', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/reconciliations' });
    assert.equal(response.statusCode, 401);
  });

  it('computes the difference against the ledger and refreshes it', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 5000, occurredAt: '2024-06-01' });
    await createEntry(ctx, { accountId: account.id, amountCents: 100, occurredAt: '2024-06-20' });
    const rec = await createReconciliation(ctx, { accountId: account.id, asOf: '2024-06-15', expectedCents: 4000 });
    assert.equal(rec.actualCents, 5000);
    assert.equal(rec.differenceCents, -1000);
    assert.equal(rec.status, 'open');
    await createEntry(ctx, { accountId: account.id, amountCents: -1000, occurredAt: '2024-06-10' });
    const refreshed = await ctx.app.inject({ method: 'POST', url: `/reconciliations/${rec.id}/refresh`, headers: ctx.headers });
    assert.equal(refreshed.json().differenceCents, 0);
    assert.equal(refreshed.json().status, 'matched');
  });

  it('rejects a reconciliation against a statement that does not exist', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/reconciliations', headers: ctx.headers, payload: sampleReconciliation({ accountId: account.id, statementId: '00000000-0000-4000-8000-000000000000' }) });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'statementId');
  });
});
