import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createTestApp, createTransfer, sampleTransfer, type TestContext } from '../helpers.js';

describe('transfers routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a transfer', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    const created = await createTransfer(ctx, { fromAccountId: fromAccount.id, toAccountId: toAccount.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.fromAccountId, fromAccount.id);
    assert.equal(created.toAccountId, toAccount.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { amountCents: "ten" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { ...sampleTransfer({ fromAccountId: fromAccount.id, toAccountId: toAccount.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a transfer by id and answers 404 for a missing one', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    const created = await createTransfer(ctx, { fromAccountId: fromAccount.id, toAccountId: toAccount.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/transfers/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/transfers/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/transfers/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists transfers with pagination', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    await createTransfer(ctx, { fromAccountId: fromAccount.id, toAccountId: toAccount.id });
    await createTransfer(ctx, { fromAccountId: fromAccount.id, toAccountId: toAccount.id, amountCents: 5000 });
    const response = await ctx.app.inject({ method: 'GET', url: '/transfers?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('rejects an empty update', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    const created = await createTransfer(ctx, { fromAccountId: fromAccount.id, toAccountId: toAccount.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/transfers/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a transfer', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    const created = await createTransfer(ctx, { fromAccountId: fromAccount.id, toAccountId: toAccount.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/transfers/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/transfers/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const fromAccount = await createAccount(ctx);
    const toAccount = await createAccount(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/transfers/batch', headers: ctx.headers, payload: [sampleTransfer({ fromAccountId: fromAccount.id, toAccountId: toAccount.id }), sampleTransfer({ fromAccountId: fromAccount.id, toAccountId: toAccount.id, amountCents: 5000 })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/transfers/batch', headers: ctx.headers, payload: [sampleTransfer({ fromAccountId: fromAccount.id, toAccountId: toAccount.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/transfers/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/transfers', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/transfers' });
    assert.equal(response.statusCode, 401);
  });

  it('writes a debit and a credit entry', async () => {
    const from = await createAccount(ctx);
    const to = await createAccount(ctx);
    const transfer = await createTransfer(ctx, { fromAccountId: from.id, toAccountId: to.id, amountCents: 1500, occurredAt: '2024-06-10' });
    const debit = await ctx.app.inject({ method: 'GET', url: `/entries/${transfer.debitEntryId}`, headers: ctx.headers });
    const credit = await ctx.app.inject({ method: 'GET', url: `/entries/${transfer.creditEntryId}`, headers: ctx.headers });
    assert.equal(debit.json().amountCents, -1500);
    assert.equal(debit.json().accountId, from.id);
    assert.equal(credit.json().amountCents, 1500);
    assert.equal(credit.json().category, 'transfer');
    const listed = await ctx.app.inject({ method: 'GET', url: `/accounts/${to.id}/transfers`, headers: ctx.headers });
    assert.equal(listed.json().pagination.total, 1);
  });

  it('refuses a transfer between currencies, to the same account, and beyond the balance of a strict account', async () => {
    const usd = await createAccount(ctx, { currency: 'USD' });
    const eur = await createAccount(ctx, { currency: 'EUR' });
    const strict = await createAccount(ctx, { allowNegative: false });
    const mismatch = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer({ fromAccountId: usd.id, toAccountId: eur.id }) });
    assert.equal(mismatch.statusCode, 422);
    assert.equal(mismatch.json().error.code, 'currency_mismatch');
    const same = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer({ fromAccountId: usd.id, toAccountId: usd.id }) });
    assert.equal(same.statusCode, 400);
    const short = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer({ fromAccountId: strict.id, toAccountId: usd.id, amountCents: 100 }) });
    assert.equal(short.statusCode, 422);
    assert.equal(short.json().error.code, 'insufficient_funds');
  });
});
