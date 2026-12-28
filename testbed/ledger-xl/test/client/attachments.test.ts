import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createAttachment, createTestApp, sampleAttachment, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('attachments client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a attachment over HTTP', async () => {
    const created = await createAttachment(ctx);
    const fetched = await client.attachments.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.attachments.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.attachments.delete(created.id);
    await assert.rejects(client.attachments.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createAttachment(ctx);
    const inputs = [sampleAttachment({ fileName: "FileName 2" })].map((input) => ({ ...input, ...({}) }));
    const created = await client.attachments.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.attachments.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a attachment through the client', async () => {
    const created = await createAttachment(ctx);
    const updated = await client.attachments.update(created.id, { fileName: "FileName 4" });
    assert.equal(updated.fileName, "FileName 4");
  });

});
