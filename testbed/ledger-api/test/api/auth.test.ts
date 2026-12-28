import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createTestApp, type TestContext } from '../helpers.js';

describe('API key authentication', () => {
  let ctx: TestContext;

  before(async () => {
    ctx = await createTestApp();
  });

  after(async () => {
    await ctx.close();
  });

  it('rejects requests without a key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts' });
    assert.equal(response.statusCode, 401);
    assert.deepEqual(response.json(), {
      error: { code: 'unauthorized', message: 'Missing x-api-key header' },
    });
  });

  it('rejects unknown keys', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'nope' } });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, 'unauthorized');
    assert.equal(response.json().error.message, 'Invalid API key');
  });

  it('accepts a valid key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
  });

  it('records last use of the key', async () => {
    await ctx.app.inject({ method: 'GET', url: '/accounts', headers: ctx.headers });
    const [key] = ctx.app.repos.apiKeys.list();
    assert.equal(key?.lastUsedAt, '2024-06-15T12:00:00.000Z');
  });

  it('rejects revoked keys', async () => {
    const issued = ctx.app.repos.apiKeys.issue('temporary');
    assert.equal(ctx.app.repos.apiKeys.revoke(issued.key.id), true);
    assert.equal(ctx.app.repos.apiKeys.revoke(issued.key.id), false);
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/accounts',
      headers: { 'x-api-key': issued.secret },
    });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.message, 'API key has been revoked');
  });

  it('does not store the secret in clear text', () => {
    const row = ctx.db.prepare('SELECT key_hash FROM api_keys LIMIT 1').get() as { key_hash: string };
    assert.notEqual(row.key_hash, ctx.secret);
    assert.match(row.key_hash, /^[0-9a-f]{64}$/);
  });
});
