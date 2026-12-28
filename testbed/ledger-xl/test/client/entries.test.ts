import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createEntry, createTestApp, sampleEntry, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('entries client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a entry over HTTP', async () => {
    const created = await createEntry(ctx);
    const fetched = await client.entries.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.entries.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.entries.delete(created.id);
    await assert.rejects(client.entries.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createEntry(ctx);
    const inputs = [sampleEntry({ category: "Category 2" })].map((input) => ({ ...input, ...({ accountId: first.accountId }) }));
    const created = await client.entries.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.entries.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a entry through the client', async () => {
    const created = await createEntry(ctx);
    const updated = await client.entries.update(created.id, { category: "Category 4" });
    assert.equal(updated.category, "Category 4");
  });

});
