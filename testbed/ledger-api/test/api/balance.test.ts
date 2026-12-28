import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createTestApp, type TestContext } from '../helpers.js';

describe('GET /accounts/:id/balance', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('returns zero for an account without entries', async () => {
    const account = await createAccount(ctx, { currency: 'GBP' });
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}/balance`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      accountId: account.id,
      currency: 'GBP',
      balanceCents: 0,
      entryCount: 0,
      asOf: '2024-06-15T12:00:00.000Z',
    });
  });

  it('sums signed amounts', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, account.id, { amountCents: 100000 });
    await createEntry(ctx, account.id, { amountCents: -25050 });
    await createEntry(ctx, account.id, { amountCents: -4950 });
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}/balance`, headers: ctx.headers });
    assert.equal(response.json().balanceCents, 70000);
    assert.equal(response.json().entryCount, 3);
  });

  it('only counts the requested account', async () => {
    const first = await createAccount(ctx, { name: 'First' });
    const second = await createAccount(ctx, { name: 'Second' });
    await createEntry(ctx, first.id, { amountCents: 500 });
    await createEntry(ctx, second.id, { amountCents: 900 });
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${second.id}/balance`, headers: ctx.headers });
    assert.equal(response.json().balanceCents, 900);
  });

  it('returns 404 for an unknown account', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/accounts/00000000-0000-4000-8000-000000000000/balance',
      headers: ctx.headers,
    });
    assert.equal(response.statusCode, 404);
  });

  it('reflects deleted entries', async () => {
    const account = await createAccount(ctx);
    const entry = await createEntry(ctx, account.id, { amountCents: 1234 });
    await ctx.app.inject({ method: 'DELETE', url: `/entries/${entry.id}`, headers: ctx.headers });
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}/balance`, headers: ctx.headers });
    assert.equal(response.json().balanceCents, 0);
  });
});
