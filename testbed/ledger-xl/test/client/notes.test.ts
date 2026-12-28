import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createNote, createTestApp, sampleNote, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('notes client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a note over HTTP', async () => {
    const created = await createNote(ctx);
    const fetched = await client.notes.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.notes.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.notes.delete(created.id);
    await assert.rejects(client.notes.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createNote(ctx);
    const inputs = [sampleNote({ body: "Body 2" })].map((input) => ({ ...input, ...({}) }));
    const created = await client.notes.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.notes.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a note through the client', async () => {
    const created = await createNote(ctx);
    const updated = await client.notes.update(created.id, { body: "Body 4" });
    assert.equal(updated.body, "Body 4");
  });

});
