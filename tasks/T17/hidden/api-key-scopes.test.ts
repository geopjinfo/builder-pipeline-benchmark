import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp } from '../src/api/app.js';
import { openMemoryDatabase } from '../src/api/db.js';
import { migrations, runMigrations } from '../src/api/migrations.js';
import type { ApiKey } from '../src/api/repositories/api-keys.js';
import { silentLogger } from '../src/shared/logger.js';
import { createAccount, createTestApp, type TestContext } from '../test/helpers.js';

interface Issued extends ApiKey {
  secret: string;
}

async function issue(ctx: TestContext, payload: Record<string, unknown>, headers = ctx.headers) {
  return ctx.app.inject({ method: 'POST', url: '/api-keys', headers, payload });
}

async function issued(ctx: TestContext, payload: Record<string, unknown>): Promise<Issued> {
  const response = await issue(ctx, payload);
  assert.equal(response.statusCode, 201, response.body);
  return response.json<Issued>();
}

describe('API key scopes and management', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('issues a key with its secret once and lists keys without secrets or hashes', async () => {
    const key = await issued(ctx, { name: 'reporting', scope: 'read' });
    assert.match(key.secret, /^lk_/);
    assert.equal(key.name, 'reporting');
    assert.equal(key.scope, 'read');
    assert.equal(key.revokedAt, null);
    assert.ok(!('keyHash' in key) && !('key_hash' in key));
    const list = await ctx.app.inject({ method: 'GET', url: '/api-keys', headers: ctx.headers });
    assert.equal(list.statusCode, 200);
    const body = list.json<{ data: ApiKey[]; total: number }>();
    assert.equal(body.total, 2);
    assert.ok(body.data.some((k) => k.id === key.id && k.scope === 'read' && k.name === 'reporting'));
    assert.ok(!list.body.includes(key.secret), 'the secret is not in the list');
    assert.ok(!list.body.includes(ctx.secret));
    assert.ok(!/secret|keyHash|key_hash/.test(list.body), 'no secret or hash field in the list');
  });

  it('issues a write key by default and the new key works', async () => {
    const key = await issued(ctx, { name: 'ops' });
    assert.equal(key.scope, 'write');
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/accounts',
      headers: { 'x-api-key': key.secret },
      payload: { name: 'Savings', type: 'asset' },
    });
    assert.equal(response.statusCode, 201);
  });

  it('lets a read key call GET routes', async () => {
    const account = await createAccount(ctx);
    const key = await issued(ctx, { name: 'viewer', scope: 'read' });
    const headers = { 'x-api-key': key.secret };
    for (const url of ['/accounts', `/accounts/${account.id}`, `/accounts/${account.id}/balance`, '/entries']) {
      const response = await ctx.app.inject({ method: 'GET', url, headers });
      assert.equal(response.statusCode, 200, url);
    }
  });

  it('refuses write requests from a read key with 403 forbidden and changes nothing', async () => {
    const account = await createAccount(ctx);
    const key = await issued(ctx, { name: 'viewer', scope: 'read' });
    const headers = { 'x-api-key': key.secret };
    const post = await ctx.app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'Savings', type: 'asset' } });
    assert.equal(post.statusCode, 403);
    assert.deepEqual(post.json(), { error: { code: 'forbidden', message: 'This API key is read-only' } });
    const patch = await ctx.app.inject({ method: 'PATCH', url: `/accounts/${account.id}`, headers, payload: { name: 'Other' } });
    assert.equal(patch.statusCode, 403);
    const del = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers });
    assert.equal(del.statusCode, 403);
    const list = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: ctx.headers });
    assert.equal(list.json().total, 1);
    assert.equal(list.json().data[0].name, 'Checking');
  });

  it('refuses every key-management request from a read key', async () => {
    const key = await issued(ctx, { name: 'viewer', scope: 'read' });
    const headers = { 'x-api-key': key.secret };
    const list = await ctx.app.inject({ method: 'GET', url: '/api-keys', headers });
    assert.equal(list.statusCode, 403);
    assert.deepEqual(list.json(), { error: { code: 'forbidden', message: 'This API key cannot manage keys' } });
    const create = await issue(ctx, { name: 'escalate', scope: 'write' }, headers);
    assert.equal(create.statusCode, 403);
    assert.equal(create.json().error.message, 'This API key cannot manage keys');
    const revoke = await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${key.id}`, headers });
    assert.equal(revoke.statusCode, 403);
    assert.equal(ctx.app.repos.apiKeys.count(), 2);
  });

  it('answers 401 before any scope check for a missing, unknown or revoked key', async () => {
    const key = await issued(ctx, { name: 'viewer', scope: 'read' });
    const revoke = await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${key.id}`, headers: ctx.headers });
    assert.equal(revoke.statusCode, 204);
    const revoked = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: { 'x-api-key': key.secret }, payload: { name: 'X', type: 'asset' } });
    assert.equal(revoked.statusCode, 401);
    assert.equal(revoked.json().error.message, 'API key has been revoked');
    const missing = await ctx.app.inject({ method: 'GET', url: '/api-keys' });
    assert.equal(missing.statusCode, 401);
    const unknown = await ctx.app.inject({ method: 'GET', url: '/api-keys', headers: { 'x-api-key': 'lk_nope' } });
    assert.equal(unknown.statusCode, 401);
    assert.equal(unknown.json().error.message, 'Invalid API key');
  });

  it('revokes a key: 204, the key stops working, the list shows revokedAt', async () => {
    const key = await issued(ctx, { name: 'temp' });
    ctx.clock.set(new Date('2024-06-16T08:00:00.000Z'));
    const revoke = await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${key.id}`, headers: ctx.headers });
    assert.equal(revoke.statusCode, 204);
    assert.equal(revoke.body, '');
    const use = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': key.secret } });
    assert.equal(use.statusCode, 401);
    assert.equal(use.json().error.message, 'API key has been revoked');
    const list = await ctx.app.inject({ method: 'GET', url: '/api-keys', headers: ctx.headers });
    const shown = list.json<{ data: ApiKey[] }>().data.find((k) => k.id === key.id);
    assert.equal(shown?.revokedAt, '2024-06-16T08:00:00.000Z');
  });

  it('answers 409 for a second revoke, 404 for an unknown id and 400 for a malformed id', async () => {
    const key = await issued(ctx, { name: 'temp' });
    await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${key.id}`, headers: ctx.headers });
    const again = await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${key.id}`, headers: ctx.headers });
    assert.equal(again.statusCode, 409);
    assert.equal(again.json().error.code, 'conflict');
    const unknown = await ctx.app.inject({ method: 'DELETE', url: '/api-keys/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(unknown.statusCode, 404);
    assert.deepEqual(unknown.json(), { error: { code: 'not_found', message: 'API key 00000000-0000-4000-8000-000000000000 not found' } });
    const malformed = await ctx.app.inject({ method: 'DELETE', url: '/api-keys/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
    assert.equal(malformed.json().error.code, 'validation_error');
  });

  it('lets a write key revoke itself, after which it is rejected', async () => {
    const key = await issued(ctx, { name: 'self' });
    const headers = { 'x-api-key': key.secret };
    const revoke = await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${key.id}`, headers });
    assert.equal(revoke.statusCode, 204);
    const next = await ctx.app.inject({ method: 'GET', url: '/accounts', headers });
    assert.equal(next.statusCode, 401);
  });

  it('validates the key request body', async () => {
    const empty = await issue(ctx, { name: '   ' });
    assert.equal(empty.statusCode, 400);
    assert.equal(empty.json().error.code, 'validation_error');
    const scope = await issue(ctx, { name: 'x', scope: 'admin' });
    assert.equal(scope.statusCode, 400);
    assert.equal(scope.json().error.details[0].path, 'scope');
    const extra = await issue(ctx, { name: 'x', secret: 'mine' });
    assert.equal(extra.statusCode, 400);
    assert.equal(ctx.app.repos.apiKeys.count(), 1);
  });

  it('carries the scope on the ApiKey record in the repository', () => {
    const read = ctx.app.repos.apiKeys.issue('r', 'read');
    assert.equal(read.key.scope, 'read');
    assert.equal(ctx.app.repos.apiKeys.findBySecret(read.secret)?.scope, 'read');
    assert.equal(ctx.app.repos.apiKeys.findById(read.key.id)?.scope, 'read');
    assert.ok(ctx.app.repos.apiKeys.list().every((k) => k.scope === 'read' || k.scope === 'write'));
  });

  it('keeps keys issued before the migration working as write keys', async () => {
    const db = openMemoryDatabase();
    runMigrations(db, migrations.filter((m) => m.version <= 4));
    const columns = db.prepare('PRAGMA table_info(api_keys)').all() as Array<{ name: string }>;
    assert.ok(!columns.some((c) => c.name === 'scope'), 'the base schema has no scope column');
    const secret = 'lk_legacy_secret_value';
    const { createHash } = await import('node:crypto');
    db.prepare('INSERT INTO api_keys (id, key_hash, name, created_at) VALUES (?, ?, ?, ?)').run(
      '33333333-3333-4333-8333-333333333333',
      createHash('sha256').update(secret).digest('hex'),
      'legacy',
      '2024-01-01T00:00:00.000Z',
    );
    const app = buildApp({ db, logger: silentLogger });
    await app.ready();
    assert.equal(app.repos.apiKeys.findById('33333333-3333-4333-8333-333333333333')?.scope, 'write');
    const response = await app.inject({ method: 'POST', url: '/accounts', headers: { 'x-api-key': secret }, payload: { name: 'A', type: 'asset' } });
    assert.equal(response.statusCode, 201);
    await app.close();
    db.close();
  });

  it('[keeps] serves /health without a key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/health' });
    assert.equal(response.statusCode, 200);
  });
});
