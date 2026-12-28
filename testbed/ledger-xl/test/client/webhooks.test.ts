import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createWebhook, createTestApp, sampleWebhook, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('webhooks client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a webhook over HTTP', async () => {
    const created = await createWebhook(ctx);
    const fetched = await client.webhooks.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.webhooks.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.webhooks.delete(created.id);
    await assert.rejects(client.webhooks.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createWebhook(ctx);
    const inputs = [sampleWebhook({  })].map((input) => ({ ...input, ...({}) }));
    const created = await client.webhooks.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.webhooks.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

});
