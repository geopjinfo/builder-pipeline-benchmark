import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Entry } from '../src/api/repositories/entries.js';
import { createAccount, createEntry, createTestApp, type TestContext } from '../test/helpers.js';

interface ListBody {
  data: Entry[];
  pagination: { limit: number; offset: number; total: number; hasMore: boolean };
}

async function list(ctx: TestContext, query: string) {
  return ctx.app.inject({ method: 'GET', url: `/entries${query}`, headers: ctx.headers });
}

async function listed(ctx: TestContext, query: string): Promise<ListBody> {
  const response = await list(ctx, query);
  assert.equal(response.statusCode, 200, response.body);
  return response.json<ListBody>();
}

describe('GET /entries sorting', () => {
  let ctx: TestContext;
  let accountId: string;
  let ids: Record<string, string>;

  beforeEach(async () => {
    ctx = await createTestApp();
    accountId = (await createAccount(ctx)).id;
    ids = {};
    // created in this order, one minute apart, so createdAt is distinct and known
    const rows: Array<[string, number, string, string]> = [
      ['a', -5000, 'Rent', '2024-06-03'],
      ['b', 20, 'apple', '2024-06-01'],
      ['c', -100, 'cherry', '2024-06-03'],
      ['d', 7000, 'Banana', '2024-06-02'],
      ['e', -100, 'apple', '2024-06-05'],
    ];
    for (const [key, amountCents, category, occurredAt] of rows) {
      ids[key] = (await createEntry(ctx, accountId, { amountCents, category, occurredAt })).id;
      ctx.clock.advance(60_000);
    }
  });

  afterEach(async () => {
    await ctx.close();
  });

  const order = (body: ListBody) => body.data.map((e) => Object.entries(ids).find(([, id]) => id === e.id)?.[0]);

  it('[keeps] orders by occurredAt descending then createdAt descending without parameters', async () => {
    assert.deepEqual(order(await listed(ctx, '')), ['e', 'c', 'a', 'd', 'b']);
  });

  it('sorts by occurredAt ascending with createdAt ascending as the tiebreak', async () => {
    assert.deepEqual(order(await listed(ctx, '?sort=occurredAt&order=asc')), ['b', 'd', 'a', 'c', 'e']);
  });

  it('applies order=asc to the default key when sort is absent', async () => {
    assert.deepEqual(order(await listed(ctx, '?order=asc')), ['b', 'd', 'a', 'c', 'e']);
  });

  it('defaults to descending when only sort is given', async () => {
    assert.deepEqual(order(await listed(ctx, '?sort=amountCents')), ['d', 'b', 'e', 'c', 'a']);
  });

  it('sorts by amountCents as a number, ties broken by createdAt in the same direction', async () => {
    assert.deepEqual(order(await listed(ctx, '?sort=amountCents&order=asc')), ['a', 'c', 'e', 'b', 'd']);
    assert.deepEqual(order(await listed(ctx, '?sort=amountCents&order=desc')), ['d', 'b', 'e', 'c', 'a']);
  });

  it('sorts by category regardless of letter case', async () => {
    assert.deepEqual(order(await listed(ctx, '?sort=category&order=asc')), ['b', 'e', 'd', 'c', 'a']);
    assert.deepEqual(order(await listed(ctx, '?sort=category&order=desc')), ['a', 'c', 'd', 'e', 'b']);
  });

  it('sorts by createdAt in both directions', async () => {
    assert.deepEqual(order(await listed(ctx, '?sort=createdAt&order=asc')), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual(order(await listed(ctx, '?sort=createdAt')), ['e', 'd', 'c', 'b', 'a']);
  });

  it('keeps the sort across pages and leaves the pagination block unchanged', async () => {
    const first = await listed(ctx, '?sort=amountCents&order=asc&limit=2');
    const second = await listed(ctx, '?sort=amountCents&order=asc&limit=2&offset=2');
    const third = await listed(ctx, '?sort=amountCents&order=asc&limit=2&offset=4');
    assert.deepEqual([...order(first), ...order(second), ...order(third)], ['a', 'c', 'e', 'b', 'd']);
    assert.deepEqual(first.pagination, { limit: 2, offset: 0, total: 5, hasMore: true });
    assert.deepEqual(third.pagination, { limit: 2, offset: 4, total: 5, hasMore: false });
  });

  it('combines the sort with the filters', async () => {
    const body = await listed(ctx, '?sort=amountCents&order=asc&category=apple');
    assert.deepEqual(order(body), ['e', 'b']);
    assert.equal(body.pagination.total, 2);
    const ranged = await listed(ctx, '?sort=category&order=asc&from=2024-06-02&to=2024-06-03');
    assert.deepEqual(order(ranged), ['d', 'c', 'a']);
  });

  it('rejects a sort key that is not in the list, including column names and SQL', async () => {
    assert.equal((await list(ctx, '?sort=occurredAt')).statusCode, 200);
    for (const sort of ['occurred_at', 'id', 'memo', 'occurredAt;DROP TABLE entries', 'occurredAt DESC', 'OccurredAt']) {
      const response = await list(ctx, `?sort=${encodeURIComponent(sort)}`);
      assert.equal(response.statusCode, 400, sort);
      assert.equal(response.json().error.code, 'validation_error', sort);
      assert.equal(response.json().error.details[0].path, 'sort', sort);
    }
    const intact = ctx.db.prepare('SELECT COUNT(*) AS count FROM entries').get() as { count: number };
    assert.equal(Number(intact.count), 5);
  });

  it('rejects an order value other than asc or desc', async () => {
    assert.equal((await list(ctx, '?sort=category&order=asc')).statusCode, 200);
    for (const value of ['up', 'ASC', 'descending', '1']) {
      const response = await list(ctx, `?sort=category&order=${value}`);
      assert.equal(response.statusCode, 400, value);
      assert.equal(response.json().error.details[0].path, 'order', value);
    }
  });
});
