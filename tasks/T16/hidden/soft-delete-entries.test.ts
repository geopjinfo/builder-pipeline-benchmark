import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { appliedVersions, migrations, runMigrations } from '../src/api/migrations.js';
import type { Entry } from '../src/api/repositories/entries.js';
import { categoryTotals, monthlySummary, topAccounts } from '../src/report/queries.js';
import { createAccount, createEntry, createTestApp, type TestContext } from '../test/helpers.js';

interface ListBody {
  data: Entry[];
  pagination: { total: number };
}

async function list(ctx: TestContext, query = ''): Promise<ListBody> {
  const response = await ctx.app.inject({ method: 'GET', url: `/entries${query}`, headers: ctx.headers });
  assert.equal(response.statusCode, 200);
  return response.json<ListBody>();
}

async function del(ctx: TestContext, id: string): Promise<number> {
  const response = await ctx.app.inject({ method: 'DELETE', url: `/entries/${id}`, headers: ctx.headers });
  return response.statusCode;
}

async function balance(ctx: TestContext, accountId: string): Promise<{ balanceCents: number; entryCount: number }> {
  const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${accountId}/balance`, headers: ctx.headers });
  assert.equal(response.statusCode, 200);
  const body = response.json<{ balanceCents: number; entryCount: number }>();
  return { balanceCents: body.balanceCents, entryCount: body.entryCount };
}

function rowCount(ctx: TestContext): number {
  return Number((ctx.db.prepare('SELECT COUNT(*) AS count FROM entries').get() as { count: number }).count);
}

describe('soft delete of entries', () => {
  let ctx: TestContext;
  let accountId: string;

  beforeEach(async () => {
    ctx = await createTestApp();
    accountId = (await createAccount(ctx)).id;
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('keeps the row and records deletedAt when an entry is deleted', async () => {
    const entry = await createEntry(ctx, accountId);
    ctx.clock.set(new Date('2024-06-16T09:00:00.000Z'));
    assert.equal(await del(ctx, entry.id), 204);
    assert.equal(rowCount(ctx), 1);
    const row = ctx.db.prepare('SELECT deleted_at FROM entries WHERE id = ?').get(entry.id) as { deleted_at: string | null };
    assert.equal(row.deleted_at, '2024-06-16T09:00:00.000Z');
  });

  it('answers 404 for GET and PATCH on a deleted entry', async () => {
    const entry = await createEntry(ctx, accountId);
    await del(ctx, entry.id);
    const get = await ctx.app.inject({ method: 'GET', url: `/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(get.statusCode, 404);
    assert.equal(get.json().error.code, 'not_found');
    const patch = await ctx.app.inject({ method: 'PATCH', url: `/entries/${entry.id}`, headers: ctx.headers, payload: { memo: 'x' } });
    assert.equal(patch.statusCode, 404);
    assert.equal(rowCount(ctx), 1);
  });

  it('[keeps] answers 404 for a second DELETE of the same entry', async () => {
    const entry = await createEntry(ctx, accountId);
    assert.equal(await del(ctx, entry.id), 204);
    assert.equal(await del(ctx, entry.id), 404);
  });

  it('excludes deleted entries from the list and its total but keeps them in the table', async () => {
    const kept = await createEntry(ctx, accountId, { occurredAt: '2024-06-02' });
    const gone = await createEntry(ctx, accountId, { occurredAt: '2024-06-03' });
    await del(ctx, gone.id);
    const body = await list(ctx);
    assert.deepEqual(body.data.map((e) => e.id), [kept.id]);
    assert.equal(body.pagination.total, 1);
    assert.equal(rowCount(ctx), 2);
  });

  it('lists deleted entries with their deletedAt when includeDeleted=true', async () => {
    const kept = await createEntry(ctx, accountId, { occurredAt: '2024-06-02' });
    const gone = await createEntry(ctx, accountId, { occurredAt: '2024-06-03' });
    ctx.clock.set(new Date('2024-06-16T09:00:00.000Z'));
    await del(ctx, gone.id);
    const body = await list(ctx, '?includeDeleted=true');
    assert.equal(body.pagination.total, 2);
    const byId = new Map(body.data.map((e) => [e.id, e]));
    assert.equal(byId.get(gone.id)?.deletedAt, '2024-06-16T09:00:00.000Z');
    assert.equal(byId.get(kept.id)?.deletedAt, null);
    const explicitFalse = await list(ctx, '?includeDeleted=false');
    assert.equal(explicitFalse.pagination.total, 1);
  });

  it('accepts includeDeleted=true and rejects any other value than true or false', async () => {
    const ok = await ctx.app.inject({ method: 'GET', url: '/entries?includeDeleted=true', headers: ctx.headers });
    assert.equal(ok.statusCode, 200);
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?includeDeleted=maybe', headers: ctx.headers });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
  });

  it('restores a deleted entry and lists it again', async () => {
    const entry = await createEntry(ctx, accountId, { amountCents: -700 });
    await del(ctx, entry.id);
    ctx.clock.set(new Date('2024-06-17T10:00:00.000Z'));
    const response = await ctx.app.inject({ method: 'POST', url: `/entries/${entry.id}/restore`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const restored = response.json<Entry>();
    assert.equal(restored.id, entry.id);
    assert.equal(restored.deletedAt, null);
    assert.equal(restored.amountCents, -700);
    assert.equal(restored.updatedAt, '2024-06-17T10:00:00.000Z');
    const body = await list(ctx);
    assert.deepEqual(body.data.map((e) => e.id), [entry.id]);
    const get = await ctx.app.inject({ method: 'GET', url: `/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(get.statusCode, 200);
  });

  it('answers 404 when restoring an entry that is not deleted or does not exist', async () => {
    const entry = await createEntry(ctx, accountId);
    const live = await ctx.app.inject({ method: 'POST', url: `/entries/${entry.id}/restore`, headers: ctx.headers });
    assert.equal(live.statusCode, 404);
    assert.equal(live.json().error.code, 'not_found');
    assert.equal(live.json().error.message, `Entry ${entry.id} not found`);
    const missing = await ctx.app.inject({
      method: 'POST',
      url: '/entries/00000000-0000-4000-8000-000000000000/restore',
      headers: ctx.headers,
    });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.message, 'Entry 00000000-0000-4000-8000-000000000000 not found');
  });

  it('excludes deleted entries from the balance and counts them again after restore', async () => {
    const entry = await createEntry(ctx, accountId, { amountCents: 1234 });
    await createEntry(ctx, accountId, { amountCents: 100 });
    await del(ctx, entry.id);
    assert.deepEqual(await balance(ctx, accountId), { balanceCents: 100, entryCount: 1 });
    const restore = await ctx.app.inject({ method: 'POST', url: `/entries/${entry.id}/restore`, headers: ctx.headers });
    assert.equal(restore.statusCode, 200);
    assert.deepEqual(await balance(ctx, accountId), { balanceCents: 1334, entryCount: 2 });
  });

  it('still refuses to delete an account whose only entries are deleted', async () => {
    const entry = await createEntry(ctx, accountId);
    await del(ctx, entry.id);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${accountId}`, headers: ctx.headers });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, 'conflict');
    assert.deepEqual(response.json().error.details, { entryCount: 1 });
    const lookup = await ctx.app.inject({ method: 'GET', url: `/accounts/${accountId}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 200);
  });

  it('excludes deleted entries from the monthly, categories and accounts reports', async () => {
    await createEntry(ctx, accountId, { amountCents: 5000, category: 'salary', occurredAt: '2024-06-01' });
    const gone = await createEntry(ctx, accountId, { amountCents: -2000, category: 'rent', occurredAt: '2024-06-02' });
    await del(ctx, gone.id);
    assert.equal(rowCount(ctx), 2);
    const monthly = monthlySummary(ctx.db);
    assert.deepEqual(monthly, [{ month: '2024-06', incomeCents: 5000, expenseCents: 0, netCents: 5000, entryCount: 1 }]);
    const categories = categoryTotals(ctx.db);
    assert.deepEqual(categories.map((row) => row.category), ['salary']);
    const accounts = topAccounts(ctx.db, { limit: 10 });
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0]?.balanceCents, 5000);
    assert.equal(accounts[0]?.entryCount, 1);
  });

  it('returns deletedAt null on created and fetched live entries', async () => {
    const entry = await createEntry(ctx, accountId);
    assert.equal(entry.deletedAt, null);
    const get = await ctx.app.inject({ method: 'GET', url: `/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(get.json().deletedAt, null);
  });

  it('adds migration 5 with a nullable deleted_at column and leaves existing rows live', () => {
    const db = openMemoryDatabase();
    runMigrations(db, migrations.filter((m) => m.version <= 4));
    const now = '2024-06-01T00:00:00.000Z';
    db.prepare('INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      '11111111-1111-4111-8111-111111111111', 'Old', 'asset', 'USD', now, now,
    );
    db.prepare(
      'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run('00000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 100, 'misc', null, '2024-05-01', now, now);
    const ran = runMigrations(db);
    assert.ok(ran.includes(5), 'migration 5 runs on an upgraded database');
    assert.ok(appliedVersions(db).includes(5));
    const columns = (db.prepare('PRAGMA table_info(entries)').all() as Array<{ name: string; notnull: number }>);
    const deleted = columns.find((c) => c.name === 'deleted_at');
    assert.ok(deleted, 'entries has a deleted_at column');
    assert.equal(deleted?.notnull, 0);
    const row = db.prepare('SELECT deleted_at FROM entries').get() as { deleted_at: string | null };
    assert.equal(row.deleted_at, null);
    db.close();
  });
});
