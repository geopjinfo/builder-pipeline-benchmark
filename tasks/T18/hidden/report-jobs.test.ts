import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { appliedVersions, runMigrations } from '../src/api/migrations.js';
import { JobQueue } from '../src/jobs/queue.js';
import { createAccount, createEntry, createTestApp, seedLedger, type TestContext } from '../test/helpers.js';

interface Status {
  id: string;
  status: string;
  kind: string;
  format: string;
  requestedAt: string;
  finishedAt: string | null;
  error: string | null;
}

async function queue(ctx: TestContext, payload: Record<string, unknown>) {
  return ctx.app.inject({ method: 'POST', url: '/reports', headers: ctx.headers, payload });
}

async function queued(ctx: TestContext, payload: Record<string, unknown>): Promise<Status> {
  const response = await queue(ctx, payload);
  assert.equal(response.statusCode, 202, response.body);
  return response.json<Status>();
}

async function status(ctx: TestContext, id: string): Promise<Status> {
  const response = await ctx.app.inject({ method: 'GET', url: `/reports/${id}`, headers: ctx.headers });
  assert.equal(response.statusCode, 200, response.body);
  return response.json<Status>();
}

async function output(ctx: TestContext, id: string) {
  return ctx.app.inject({ method: 'GET', url: `/reports/${id}/output`, headers: ctx.headers });
}

function jobRows(ctx: TestContext): Array<{ type: string; status: string }> {
  return ctx.db.prepare('SELECT type, status FROM jobs').all() as Array<{ type: string; status: string }>;
}

describe('background reports', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
    seedLedger(ctx.db);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('rejects an invalid report request and queues nothing', async () => {
    const kind = await queue(ctx, { kind: 'yearly' });
    assert.equal(kind.statusCode, 400);
    assert.equal(kind.json().error.code, 'validation_error');
    const format = await queue(ctx, { kind: 'monthly', format: 'xml' });
    assert.equal(format.statusCode, 400);
    const range = await queue(ctx, { kind: 'monthly', from: '2024-06', to: '2024-01' });
    assert.equal(range.statusCode, 400);
    const month = await queue(ctx, { kind: 'monthly', from: '2024-6' });
    assert.equal(month.statusCode, 400);
    const extra = await queue(ctx, { kind: 'monthly', db: '/etc/passwd' });
    assert.equal(extra.statusCode, 400);
    const limit = await queue(ctx, { kind: 'accounts', limit: 0 });
    assert.equal(limit.statusCode, 400);
    assert.equal(jobRows(ctx).length, 0);
  });

  it('answers 202 with a queued report and reads the same status back', async () => {
    const created = await queued(ctx, { kind: 'monthly' });
    assert.equal(created.status, 'queued');
    assert.equal(created.kind, 'monthly');
    assert.equal(created.format, 'text');
    assert.equal(created.requestedAt, '2024-06-15T12:00:00.000Z');
    const read = await status(ctx, created.id);
    assert.equal(read.status, 'queued');
    assert.equal(read.kind, 'monthly');
    assert.equal(read.format, 'text');
    assert.equal(read.requestedAt, created.requestedAt);
    assert.equal(read.finishedAt, null);
    assert.equal(read.error, null);
  });

  it('answers 409 for the output of a report that is not finished', async () => {
    const created = await queued(ctx, { kind: 'monthly' });
    const response = await output(ctx, created.id);
    assert.equal(response.statusCode, 409);
    assert.deepEqual(response.json(), { error: { code: 'conflict', message: `Report ${created.id} is not finished` } });
  });

  it('stores one job of the report type in the shared database and does not start the queue', async () => {
    assert.ok(ctx.app.jobs instanceof JobQueue);
    assert.equal(ctx.app.jobs.isRunning(), false);
    assert.equal(ctx.app.jobs.hasHandler('report.render'), true);
    await queued(ctx, { kind: 'categories' });
    const rows = jobRows(ctx);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.type, 'report.render');
    assert.equal(rows[0]?.status, 'pending');
  });

  it('renders the text report when the queue drains and serves it as text/plain', async () => {
    const created = await queued(ctx, { kind: 'monthly' });
    ctx.clock.set(new Date('2024-06-15T12:05:00.000Z'));
    const processed = await ctx.app.jobs.drain();
    assert.equal(processed, 1);
    const read = await status(ctx, created.id);
    assert.equal(read.status, 'done');
    assert.equal(read.finishedAt, '2024-06-15T12:05:00.000Z');
    assert.equal(read.error, null);
    const response = await output(ctx, created.id);
    assert.equal(response.statusCode, 200);
    assert.match(String(response.headers['content-type']), /^text\/plain/);
    assert.match(response.body, /^Monthly summary\n/);
    assert.match(response.body, /April 2024/);
    assert.match(response.body, /Total income: +9,000\.00/);
  });

  it('serves a json report as application/json with the report payload', async () => {
    const created = await queued(ctx, { kind: 'categories', format: 'json' });
    await ctx.app.jobs.drain();
    const response = await output(ctx, created.id);
    assert.equal(response.statusCode, 200);
    assert.match(String(response.headers['content-type']), /^application\/json/);
    const body = JSON.parse(response.body) as { kind: string; rows: Array<{ category: string }>; totals: { categories: number } };
    assert.equal(body.kind, 'categories');
    assert.equal(body.totals.categories, 4);
    assert.deepEqual(body.rows.map((row) => row.category).sort(), ['dining', 'groceries', 'rent', 'salary']);
  });

  it('serves a csv report as text/csv', async () => {
    const created = await queued(ctx, { kind: 'accounts', format: 'csv', limit: 1 });
    await ctx.app.jobs.drain();
    const response = await output(ctx, created.id);
    assert.equal(response.statusCode, 200);
    assert.match(String(response.headers['content-type']), /^text\/csv/);
    const lines = response.body.trimEnd().split('\n');
    assert.equal(lines[0], 'rank,account_id,name,type,currency,balance_cents,entry_count');
    assert.equal(lines.length, 2);
    assert.match(lines[1] ?? '', /^1,[0-9a-f-]+,Checking,asset,USD,655450,6$/);
  });

  it('applies the month range and the currency filter like the CLI', async () => {
    const monthly = await queued(ctx, { kind: 'monthly', format: 'json', from: '2024-05', to: '2024-05' });
    const accounts = await queued(ctx, { kind: 'accounts', format: 'json', currency: 'EUR' });
    await ctx.app.jobs.drain();
    const monthlyBody = JSON.parse((await output(ctx, monthly.id)).body) as { rows: Array<{ month: string; entryCount: number }> };
    assert.deepEqual(monthlyBody.rows, [{ month: '2024-05', incomeCents: 300000, expenseCents: 131499, netCents: 168501, entryCount: 4 }]);
    const accountsBody = JSON.parse((await output(ctx, accounts.id)).body) as { rows: unknown[] };
    assert.deepEqual(accountsBody.rows, []);
  });

  it('renders every queued report in one drain, each with its own output', async () => {
    const first = await queued(ctx, { kind: 'monthly', format: 'json' });
    const second = await queued(ctx, { kind: 'accounts', format: 'json' });
    assert.equal(await ctx.app.jobs.drain(), 2);
    const a = JSON.parse((await output(ctx, first.id)).body) as { kind: string };
    const b = JSON.parse((await output(ctx, second.id)).body) as { kind: string };
    assert.equal(a.kind, 'monthly');
    assert.equal(b.kind, 'accounts');
    assert.equal((await status(ctx, first.id)).status, 'done');
    assert.equal((await status(ctx, second.id)).status, 'done');
  });

  it('includes entries created through the API in a report rendered later', async () => {
    const account = await createAccount(ctx, { name: 'Wallet' });
    await createEntry(ctx, account.id, { amountCents: -999, category: 'coffee', occurredAt: '2024-06-14' });
    const created = await queued(ctx, { kind: 'categories', format: 'json' });
    await ctx.app.jobs.drain();
    const body = JSON.parse((await output(ctx, created.id)).body) as { rows: Array<{ category: string; totalCents: number }> };
    assert.ok(body.rows.some((row) => row.category === 'coffee' && row.totalCents === -999));
  });

  it('answers 404 for an unknown report and 400 for a malformed id on both routes', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000';
    const statusResponse = await ctx.app.inject({ method: 'GET', url: `/reports/${unknown}`, headers: ctx.headers });
    assert.equal(statusResponse.statusCode, 404);
    assert.deepEqual(statusResponse.json(), { error: { code: 'not_found', message: `Report ${unknown} not found` } });
    const outputResponse = await output(ctx, unknown);
    assert.equal(outputResponse.statusCode, 404);
    assert.equal(outputResponse.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/reports/nope', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
    assert.equal(malformed.json().error.code, 'validation_error');
  });

  it('requires an API key on the three report routes', async () => {
    const created = await queued(ctx, { kind: 'monthly' });
    const post = await ctx.app.inject({ method: 'POST', url: '/reports', payload: { kind: 'monthly' } });
    assert.equal(post.statusCode, 401);
    const get = await ctx.app.inject({ method: 'GET', url: `/reports/${created.id}` });
    assert.equal(get.statusCode, 401);
    const out = await ctx.app.inject({ method: 'GET', url: `/reports/${created.id}/output` });
    assert.equal(out.statusCode, 401);
  });

  it('creates the report storage with a new migration', () => {
    const db = openMemoryDatabase();
    const ran = runMigrations(db);
    assert.ok(ran.includes(5));
    assert.ok(appliedVersions(db).includes(5));
    const table = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reports'").get();
    assert.ok(table, 'a reports table exists');
    db.close();
  });
});
