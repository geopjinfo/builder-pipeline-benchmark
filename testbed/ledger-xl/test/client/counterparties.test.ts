import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createCounterparty, createTestApp, sampleCounterparty, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('counterparties client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a counterparty over HTTP', async () => {
    const created = await createCounterparty(ctx);
    const fetched = await client.counterparties.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.counterparties.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.counterparties.delete(created.id);
    await assert.rejects(client.counterparties.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createCounterparty(ctx);
    const inputs = [sampleCounterparty({ name: "Name 2" })].map((input) => ({ ...input, ...({}) }));
    const created = await client.counterparties.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.counterparties.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a counterparty through the client', async () => {
    const created = await createCounterparty(ctx);
    const updated = await client.counterparties.update(created.id, { name: "Name 4" });
    assert.equal(updated.name, "Name 4");
  });

});
