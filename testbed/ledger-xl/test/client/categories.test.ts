import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createCategory, createTestApp, sampleCategory, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('categories client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a category over HTTP', async () => {
    const created = await createCategory(ctx);
    const fetched = await client.categories.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.categories.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.categories.delete(created.id);
    await assert.rejects(client.categories.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createCategory(ctx);
    const inputs = [sampleCategory({ name: "Name 2" })].map((input) => ({ ...input, ...({}) }));
    const created = await client.categories.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.categories.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a category through the client', async () => {
    const created = await createCategory(ctx);
    const updated = await client.categories.update(created.id, { name: "Name 4" });
    assert.equal(updated.name, "Name 4");
  });

});
