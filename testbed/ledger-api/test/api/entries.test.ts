import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createTestApp, type TestContext } from '../helpers.js';

describe('entries routes', () => {
  let ctx: TestContext;
  let accountId: string;

  beforeEach(async () => {
    ctx = await createTestApp();
    accountId = (await createAccount(ctx)).id;
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates an entry', async () => {
    const entry = await createEntry(ctx, accountId, { amountCents: -4550, category: 'groceries', memo: 'Weekly shop' });
    assert.equal(entry.accountId, accountId);
    assert.equal(entry.amountCents, -4550);
    assert.equal(entry.category, 'groceries');
    assert.equal(entry.memo, 'Weekly shop');
    assert.equal(entry.occurredAt, '2024-06-01');
  });

  it('defaults memo to null', async () => {
    const entry = await createEntry(ctx, accountId);
    assert.equal(entry.memo, null);
  });

  it('rejects a zero amount', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: ctx.headers,
      payload: { accountId, amountCents: 0, category: 'misc', occurredAt: '2024-06-01' },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'amountCents');
  });

  it('rejects a fractional amount', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: ctx.headers,
      payload: { accountId, amountCents: 10.5, category: 'misc', occurredAt: '2024-06-01' },
    });
    assert.equal(response.statusCode, 400);
  });

  it('rejects a malformed date', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: ctx.headers,
      payload: { accountId, amountCents: 100, category: 'misc', occurredAt: '06/01/2024' },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'occurredAt');
  });

  it('rejects an unknown account', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: ctx.headers,
      payload: {
        accountId: '00000000-0000-4000-8000-000000000000',
        amountCents: 100,
        category: 'misc',
        occurredAt: '2024-06-01',
      },
    });
    assert.equal(response.statusCode, 400);
    assert.deepEqual(response.json().error.details, [{ path: 'accountId', message: 'account does not exist' }]);
  });

  it('lists entries with default pagination', async () => {
    for (let index = 0; index < 25; index += 1) {
      await createEntry(ctx, accountId, { occurredAt: `2024-05-${String((index % 28) + 1).padStart(2, '0')}` });
    }
    const response = await ctx.app.inject({ method: 'GET', url: '/entries', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 20);
    assert.deepEqual(body.pagination, { limit: 20, offset: 0, total: 25, hasMore: true });
  });

  it('pages with limit and offset', async () => {
    for (let index = 0; index < 5; index += 1) {
      await createEntry(ctx, accountId, { occurredAt: `2024-06-0${index + 1}` });
    }
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?limit=2&offset=4', headers: ctx.headers });
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 2, offset: 4, total: 5, hasMore: false });
    assert.equal(body.data[0].occurredAt, '2024-06-01');
  });

  it('orders entries newest first', async () => {
    await createEntry(ctx, accountId, { occurredAt: '2024-01-05' });
    await createEntry(ctx, accountId, { occurredAt: '2024-03-05' });
    await createEntry(ctx, accountId, { occurredAt: '2024-02-05' });
    const response = await ctx.app.inject({ method: 'GET', url: '/entries', headers: ctx.headers });
    const dates = response.json().data.map((entry: { occurredAt: string }) => entry.occurredAt);
    assert.deepEqual(dates, ['2024-03-05', '2024-02-05', '2024-01-05']);
  });

  it('rejects a limit above the maximum', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?limit=500', headers: ctx.headers });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'limit');
  });

  it('rejects a negative offset', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?offset=-1', headers: ctx.headers });
    assert.equal(response.statusCode, 400);
  });

  it('filters by account, category and date range', async () => {
    const other = await createAccount(ctx, { name: 'Card', type: 'liability' });
    await createEntry(ctx, accountId, { category: 'rent', occurredAt: '2024-04-01' });
    await createEntry(ctx, accountId, { category: 'food', occurredAt: '2024-05-01' });
    await createEntry(ctx, other.id, { category: 'food', occurredAt: '2024-05-02' });
    await createEntry(ctx, accountId, { category: 'food', occurredAt: '2024-07-01' });

    const byAccount = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${other.id}`, headers: ctx.headers });
    assert.equal(byAccount.json().pagination.total, 1);

    const byCategory = await ctx.app.inject({ method: 'GET', url: '/entries?category=food', headers: ctx.headers });
    assert.equal(byCategory.json().pagination.total, 3);

    const byRange = await ctx.app.inject({
      method: 'GET',
      url: '/entries?from=2024-05-01&to=2024-05-31',
      headers: ctx.headers,
    });
    assert.equal(byRange.json().pagination.total, 2);
  });

  it('rejects an inverted date range', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/entries?from=2024-06-01&to=2024-05-01',
      headers: ctx.headers,
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].message, 'from must not be after to');
  });

  it('gets an entry by id', async () => {
    const entry = await createEntry(ctx, accountId);
    const response = await ctx.app.inject({ method: 'GET', url: `/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), entry);
  });

  it('returns 404 for a missing entry', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/entries/00000000-0000-4000-8000-000000000000',
      headers: ctx.headers,
    });
    assert.equal(response.statusCode, 404);
    assert.equal(response.json().error.message, 'Entry 00000000-0000-4000-8000-000000000000 not found');
  });

  it('updates an entry and clears the memo with null', async () => {
    const entry = await createEntry(ctx, accountId, { memo: 'before' });
    ctx.clock.advance(1000);
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/entries/${entry.id}`,
      headers: ctx.headers,
      payload: { amountCents: 2500, memo: null },
    });
    assert.equal(response.statusCode, 200);
    const updated = response.json();
    assert.equal(updated.amountCents, 2500);
    assert.equal(updated.memo, null);
    assert.equal(updated.category, entry.category);
    assert.equal(updated.updatedAt, '2024-06-15T12:00:01.000Z');
  });

  it('rejects moving an entry to an unknown account', async () => {
    const entry = await createEntry(ctx, accountId);
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/entries/${entry.id}`,
      headers: ctx.headers,
      payload: { accountId: '00000000-0000-4000-8000-000000000000' },
    });
    assert.equal(response.statusCode, 400);
  });

  it('deletes an entry', async () => {
    const entry = await createEntry(ctx, accountId);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const again = await ctx.app.inject({ method: 'DELETE', url: `/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(again.statusCode, 404);
  });
});
