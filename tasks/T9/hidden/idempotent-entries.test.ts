import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { migrations, runMigrations } from '../src/api/migrations.js';
import type { Entry } from '../src/api/repositories/entries.js';
import { createAccount, createTestApp, type TestContext } from '../test/helpers.js';

const hour = 60 * 60 * 1000;

interface Created {
  status: number;
  replayed: string | undefined;
  body: Entry;
}

async function post(ctx: TestContext, payload: Record<string, unknown>, headers: Record<string, string> = {}): Promise<Created> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/entries',
    headers: { ...ctx.headers, ...headers },
    payload,
  });
  const replayed = response.headers['idempotent-replayed'];
  return {
    status: response.statusCode,
    replayed: Array.isArray(replayed) ? replayed[0] : replayed,
    body: response.json<Entry>(),
  };
}

async function entryCount(ctx: TestContext, headers: Record<string, string> = ctx.headers): Promise<number> {
  const response = await ctx.app.inject({ method: 'GET', url: '/entries', headers });
  assert.equal(response.statusCode, 200);
  return response.json<{ pagination: { total: number } }>().pagination.total;
}

describe('POST /entries with Idempotency-Key', () => {
  let ctx: TestContext;
  let payload: Record<string, unknown>;

  beforeEach(async () => {
    ctx = await createTestApp();
    const accountId = (await createAccount(ctx)).id;
    payload = { accountId, amountCents: -4550, category: 'groceries', occurredAt: '2024-06-01' };
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('[keeps] creates an entry without the header as before', async () => {
    const first = await post(ctx, payload);
    assert.equal(first.status, 201);
    assert.equal(first.replayed, undefined);
    assert.equal(first.body.amountCents, -4550);
    const second = await post(ctx, payload);
    assert.equal(second.status, 201);
    assert.equal(second.replayed, undefined);
    assert.notEqual(second.body.id, first.body.id);
    assert.equal(await entryCount(ctx), 2);
  });

  it('creates the entry on the first request with a key and stores the key', async () => {
    const first = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(first.status, 201);
    assert.equal(first.replayed, undefined);
    assert.equal(first.body.amountCents, -4550);
    assert.equal(await entryCount(ctx), 1);
    const row = ctx.db.prepare('SELECT COUNT(*) AS count FROM idempotency_keys').get() as { count: number };
    assert.equal(Number(row.count), 1);
  });

  it('replays the stored response with status 200 and Idempotent-Replayed: true', async () => {
    const first = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    const second = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(second.status, 200);
    assert.equal(second.replayed, 'true');
    assert.deepEqual(second.body, first.body);
  });

  it('creates nothing on a replay', async () => {
    await post(ctx, payload, { 'idempotency-key': 'order-1' });
    await post(ctx, payload, { 'idempotency-key': 'order-1' });
    await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(await entryCount(ctx), 1);
  });

  it('rejects the same key with a different body as a 422 idempotency_conflict', async () => {
    await post(ctx, payload, { 'idempotency-key': 'order-1' });
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: { ...ctx.headers, 'idempotency-key': 'order-1' },
      payload: { ...payload, amountCents: -9999 },
    });
    assert.equal(response.statusCode, 422);
    assert.equal(response.headers['idempotent-replayed'], undefined);
    const body = response.json<{ error: { code: string; message: string } }>();
    assert.equal(body.error.code, 'idempotency_conflict');
    assert.equal(typeof body.error.message, 'string');
    assert.deepEqual(Object.keys(body), ['error']);
  });

  it('creates nothing on a conflict', async () => {
    await post(ctx, payload, { 'idempotency-key': 'order-1' });
    const conflict = await post(ctx, { ...payload, category: 'dining' }, { 'idempotency-key': 'order-1' });
    assert.equal(conflict.status, 422);
    assert.equal(await entryCount(ctx), 1);
  });

  it('scopes keys to the API key that sent them', async () => {
    const other = ctx.app.repos.apiKeys.issue('other');
    const otherHeaders = { 'x-api-key': other.secret, 'idempotency-key': 'order-1' };
    const first = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(first.status, 201);
    const replay = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(replay.status, 200);

    const second = await post(ctx, payload, otherHeaders);
    assert.equal(second.status, 201);
    assert.equal(second.replayed, undefined);
    assert.notEqual(second.body.id, first.body.id);
    assert.equal(await entryCount(ctx), 2);

    const otherReplay = await post(ctx, payload, otherHeaders);
    assert.equal(otherReplay.status, 200);
    assert.deepEqual(otherReplay.body, second.body);
    assert.equal(await entryCount(ctx), 2);
  });

  it('still replays a key that is less than 24 hours old', async () => {
    const first = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    ctx.clock.advance(23 * hour + 59 * 60 * 1000);
    const replay = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(replay.status, 200);
    assert.equal(replay.replayed, 'true');
    assert.deepEqual(replay.body, first.body);
    assert.equal(await entryCount(ctx), 1);
  });

  it('treats a key as new after 24 hours', async () => {
    const first = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    const replay = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(replay.status, 200);

    ctx.clock.advance(24 * hour + 1);
    const again = await post(ctx, { ...payload, amountCents: -100 }, { 'idempotency-key': 'order-1' });
    assert.equal(again.status, 201, 'an expired key must not conflict');
    assert.equal(again.replayed, undefined);
    assert.notEqual(again.body.id, first.body.id);
    assert.equal(await entryCount(ctx), 2);

    const replayAgain = await post(ctx, { ...payload, amountCents: -100 }, { 'idempotency-key': 'order-1' });
    assert.equal(replayAgain.status, 200);
    assert.deepEqual(replayAgain.body, again.body);
  });

  it('rejects a key longer than 128 characters with a validation_error', async () => {
    const accepted = await post(ctx, payload, { 'idempotency-key': 'k'.repeat(128) });
    assert.equal(accepted.status, 201);
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: { ...ctx.headers, 'idempotency-key': 'k'.repeat(129) },
      payload,
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json<{ error: { code: string } }>().error.code, 'validation_error');
    assert.equal(await entryCount(ctx), 1);
  });

  it('stores nothing for a failed request, so the key can be used again', async () => {
    const failed = await ctx.app.inject({
      method: 'POST',
      url: '/entries',
      headers: { ...ctx.headers, 'idempotency-key': 'order-1' },
      payload: { ...payload, amountCents: 0 },
    });
    assert.equal(failed.statusCode, 400);
    const created = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(created.status, 201);
    assert.equal(created.replayed, undefined);
    const replay = await post(ctx, payload, { 'idempotency-key': 'order-1' });
    assert.equal(replay.status, 200);
    assert.deepEqual(replay.body, created.body);
    assert.equal(await entryCount(ctx), 1);
  });

  it('adds a migration that creates the idempotency_keys table', () => {
    const db = openMemoryDatabase();
    runMigrations(db);
    assert.equal(migrations.length, 5);
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as Array<{
      name: string;
    }>).map((row) => row.name);
    assert.ok(tables.includes('idempotency_keys'), `tables: ${tables.join(', ')}`);
    db.close();
  });
});
