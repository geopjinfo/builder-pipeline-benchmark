import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createTestApp, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('api-keys client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('issues, lists, gets and revokes a key over HTTP', async () => {
    const issued = await client.apiKeys.create({ name: 'reporting', role: 'viewer' });
    assert.match(issued.secret, /^[A-Za-z0-9_-]{20,}$/);
    const fetched = await client.apiKeys.get(issued.id);
    assert.equal(fetched.role, 'viewer');
    assert.equal('secret' in fetched, false);
    const page = await client.apiKeys.list({ role: 'viewer' });
    assert.equal(page.pagination.total, 1);
    await client.apiKeys.revoke(issued.id);
    const viewer = new LedgerClient({ baseUrl: client.http['baseUrl' as never] as string, apiKey: issued.secret });
    await assert.rejects(viewer.accounts.list(), (error: unknown) => error instanceof ClientError && error.status === 401);
  });

  it('refuses to revoke the key that makes the request', async () => {
    const me = ctx.app.repos.apiKeys.findBySecret(ctx.secret)!;
    await assert.rejects(client.apiKeys.revoke(me.id), (error: unknown) => error instanceof ClientError && error.status === 409);
  });
});
