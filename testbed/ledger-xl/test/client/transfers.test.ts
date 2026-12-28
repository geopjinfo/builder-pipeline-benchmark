import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createTransfer, createTestApp, sampleTransfer, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('transfers client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a transfer over HTTP', async () => {
    const created = await createTransfer(ctx);
    const fetched = await client.transfers.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.transfers.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.transfers.delete(created.id);
    await assert.rejects(client.transfers.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createTransfer(ctx);
    const inputs = [sampleTransfer({ amountCents: 5000 })].map((input) => ({ ...input, ...({ fromAccountId: first.fromAccountId, toAccountId: first.toAccountId }) }));
    const created = await client.transfers.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.transfers.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

});
