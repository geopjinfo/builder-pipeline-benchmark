import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createTag, createTestApp, sampleTag, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('tags client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a tag over HTTP', async () => {
    const created = await createTag(ctx);
    const fetched = await client.tags.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.tags.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.tags.delete(created.id);
    await assert.rejects(client.tags.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createTag(ctx);
    const inputs = [sampleTag({ name: "Name 2" })].map((input) => ({ ...input, ...({}) }));
    const created = await client.tags.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.tags.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a tag through the client', async () => {
    const created = await createTag(ctx);
    const updated = await client.tags.update(created.id, { name: "Name 4" });
    assert.equal(updated.name, "Name 4");
  });

});
