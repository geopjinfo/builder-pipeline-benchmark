import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { appliedVersions, migrations, runMigrations } from '../src/api/migrations.js';
import type { Entry } from '../src/api/repositories/entries.js';
import { categoryTotals, monthlySummary, topAccounts } from '../src/report/queries.js';
import { createAccount, createEntry, createTestApp, type TestContext } from '../test/helpers.js';

interface TransferBody {
  id: string;
  from: Entry;
  to: Entry;
}

async function post(ctx: TestContext, payload: Record<string, unknown>) {
  return ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload });
}

async function transfer(ctx: TestContext, payload: Record<string, unknown>): Promise<TransferBody> {
  const response = await post(ctx, payload);
  assert.equal(response.statusCode, 201, response.body);
  return response.json<TransferBody>();
}

async function balance(ctx: TestContext, accountId: string): Promise<number> {
  const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${accountId}/balance`, headers: ctx.headers });
  return response.json<{ balanceCents: number }>().balanceCents;
}

function entryCount(ctx: TestContext): number {
  return Number((ctx.db.prepare('SELECT COUNT(*) AS count FROM entries').get() as { count: number }).count);
}

describe('transfers between accounts', () => {
  let ctx: TestContext;
  let checking: string;
  let savings: string;

  beforeEach(async () => {
    ctx = await createTestApp();
    checking = (await createAccount(ctx, { name: 'Checking' })).id;
    savings = (await createAccount(ctx, { name: 'Savings' })).id;
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates two linked entries and moves the balance', async () => {
    await createEntry(ctx, checking, { amountCents: 100000, category: 'salary', occurredAt: '2024-06-01' });
    const body = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 25000, occurredAt: '2024-06-10', memo: 'rainy day' });
    assert.match(body.id, /^[0-9a-f-]{36}$/);
    assert.equal(body.from.accountId, checking);
    assert.equal(body.from.amountCents, -25000);
    assert.equal(body.to.accountId, savings);
    assert.equal(body.to.amountCents, 25000);
    for (const leg of [body.from, body.to]) {
      assert.equal(leg.category, 'transfer');
      assert.equal(leg.memo, 'rainy day');
      assert.equal(leg.occurredAt, '2024-06-10');
      assert.equal(leg.transferId, body.id);
    }
    assert.notEqual(body.from.id, body.to.id);
    assert.equal(await balance(ctx, checking), 75000);
    assert.equal(await balance(ctx, savings), 25000);
    assert.equal(entryCount(ctx), 3);
  });

  it('rejects an invalid transfer and writes nothing', async () => {
    const base = { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' };
    const same = await post(ctx, { ...base, toAccountId: checking });
    assert.equal(same.statusCode, 400);
    assert.equal(same.json().error.code, 'validation_error');
    for (const amountCents of [0, -500, 12.5]) {
      const response = await post(ctx, { ...base, amountCents });
      assert.equal(response.statusCode, 400, String(amountCents));
      assert.equal(response.json().error.details[0].path, 'amountCents');
    }
    const unknown = await post(ctx, { ...base, fromAccountId: '00000000-0000-4000-8000-000000000000' });
    assert.equal(unknown.statusCode, 400);
    assert.equal(unknown.json().error.code, 'validation_error');
    assert.equal(unknown.json().error.details[0].path, 'fromAccountId');
    const extra = await post(ctx, { ...base, category: 'fees' });
    assert.equal(extra.statusCode, 400);
    const date = await post(ctx, { ...base, occurredAt: '10/06/2024' });
    assert.equal(date.statusCode, 400);
    assert.equal(entryCount(ctx), 0);
  });

  it('refuses a transfer between accounts of different currencies', async () => {
    const euro = (await createAccount(ctx, { name: 'Euro', currency: 'EUR' })).id;
    const response = await post(ctx, { fromAccountId: checking, toAccountId: euro, amountCents: 500, occurredAt: '2024-06-10' });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.equal(entryCount(ctx), 0);
  });

  it('fetches a transfer by id and answers 404 or 400 otherwise', async () => {
    const created = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' });
    const response = await ctx.app.inject({ method: 'GET', url: `/transfers/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/transfers/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.deepEqual(missing.json(), { error: { code: 'not_found', message: 'Transfer 00000000-0000-4000-8000-000000000000 not found' } });
    const malformed = await ctx.app.inject({ method: 'GET', url: '/transfers/nope', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('deletes a transfer with both entries and restores the balances', async () => {
    const created = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/transfers/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    assert.equal(entryCount(ctx), 0);
    assert.equal(await balance(ctx, checking), 0);
    assert.equal(await balance(ctx, savings), 0);
    const again = await ctx.app.inject({ method: 'DELETE', url: `/transfers/${created.id}`, headers: ctx.headers });
    assert.equal(again.statusCode, 404);
    const leg = await ctx.app.inject({ method: 'GET', url: `/entries/${created.from.id}`, headers: ctx.headers });
    assert.equal(leg.statusCode, 404);
  });

  it('refuses to delete one leg of a transfer on its own', async () => {
    const created = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' });
    for (const leg of [created.from, created.to]) {
      const response = await ctx.app.inject({ method: 'DELETE', url: `/entries/${leg.id}`, headers: ctx.headers });
      assert.equal(response.statusCode, 409);
      assert.deepEqual(response.json(), { error: { code: 'conflict', message: `Entry belongs to transfer ${created.id}` } });
    }
    assert.equal(entryCount(ctx), 2);
  });

  it('allows a memo change on a leg but no other change', async () => {
    const created = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' });
    const memo = await ctx.app.inject({ method: 'PATCH', url: `/entries/${created.to.id}`, headers: ctx.headers, payload: { memo: 'moved' } });
    assert.equal(memo.statusCode, 200);
    assert.equal(memo.json().memo, 'moved');
    assert.equal(memo.json().transferId, created.id);
    for (const payload of [{ amountCents: 100 }, { accountId: checking }, { category: 'fees' }, { occurredAt: '2024-06-11' }, { memo: 'x', amountCents: 100 }]) {
      const response = await ctx.app.inject({ method: 'PATCH', url: `/entries/${created.to.id}`, headers: ctx.headers, payload });
      assert.equal(response.statusCode, 409, JSON.stringify(payload));
      assert.equal(response.json().error.message, `Entry belongs to transfer ${created.id}`);
    }
    const after = await ctx.app.inject({ method: 'GET', url: `/entries/${created.to.id}`, headers: ctx.headers });
    assert.equal(after.json().amountCents, 500);
  });

  it('carries transferId on every entry response and lists both legs', async () => {
    const plain = await createEntry(ctx, checking, { amountCents: 100 });
    assert.equal(plain.transferId, null);
    const created = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' });
    const list = await ctx.app.inject({ method: 'GET', url: '/entries?category=transfer', headers: ctx.headers });
    const legs = list.json<{ data: Entry[] }>().data;
    assert.equal(legs.length, 2);
    assert.ok(legs.every((leg) => leg.transferId === created.id));
    const one = await ctx.app.inject({ method: 'GET', url: `/entries/${plain.id}`, headers: ctx.headers });
    assert.equal(one.json().transferId, null);
  });

  it('keeps transfers out of the monthly and categories reports but in the account balances', async () => {
    await createEntry(ctx, checking, { amountCents: 100000, category: 'salary', occurredAt: '2024-06-01' });
    await createEntry(ctx, checking, { amountCents: -3000, category: 'groceries', occurredAt: '2024-06-02' });
    await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 40000, occurredAt: '2024-06-03' });
    assert.deepEqual(monthlySummary(ctx.db), [{ month: '2024-06', incomeCents: 100000, expenseCents: 3000, netCents: 97000, entryCount: 2 }]);
    assert.deepEqual(categoryTotals(ctx.db).map((row) => row.category).sort(), ['groceries', 'salary']);
    const accounts = topAccounts(ctx.db, { limit: 10 });
    assert.equal(accounts.find((row) => row.name === 'Checking')?.balanceCents, 57000);
    assert.equal(accounts.find((row) => row.name === 'Savings')?.balanceCents, 40000);
    assert.equal(accounts.find((row) => row.name === 'Savings')?.entryCount, 1);
  });

  it('requires an API key on the transfer routes', async () => {
    const created = await transfer(ctx, { fromAccountId: checking, toAccountId: savings, amountCents: 500, occurredAt: '2024-06-10' });
    assert.equal((await ctx.app.inject({ method: 'POST', url: '/transfers', payload: {} })).statusCode, 401);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/transfers/${created.id}` })).statusCode, 401);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/transfers/${created.id}` })).statusCode, 401);
  });

  it('adds the transfer link with a new migration and leaves existing entries unlinked', () => {
    const db = openMemoryDatabase();
    runMigrations(db, migrations.filter((m) => m.version <= 4));
    const now = '2024-06-01T00:00:00.000Z';
    db.prepare('INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      '11111111-1111-4111-8111-111111111111', 'Old', 'asset', 'USD', now, now,
    );
    db.prepare(
      'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run('00000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 100, 'misc', null, '2024-05-01', now, now);
    assert.ok(runMigrations(db).includes(5));
    assert.ok(appliedVersions(db).includes(5));
    const columns = db.prepare('PRAGMA table_info(entries)').all() as Array<{ name: string; notnull: number }>;
    const column = columns.find((c) => c.name === 'transfer_id');
    assert.ok(column, 'entries has a transfer_id column');
    assert.equal(column?.notnull, 0);
    assert.equal((db.prepare('SELECT transfer_id FROM entries').get() as { transfer_id: string | null }).transfer_id, null);
    db.close();
  });
});
