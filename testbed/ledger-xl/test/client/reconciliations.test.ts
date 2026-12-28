import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createReconciliation, createTestApp, sampleReconciliation, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('reconciliations client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a reconciliation over HTTP', async () => {
    const created = await createReconciliation(ctx);
    const fetched = await client.reconciliations.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.reconciliations.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.reconciliations.delete(created.id);
    await assert.rejects(client.reconciliations.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createReconciliation(ctx);
    const inputs = [sampleReconciliation({ asOf: "2024-06-02" })].map((input) => ({ ...input, ...({ accountId: first.accountId }) }));
    const created = await client.reconciliations.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.reconciliations.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('runs the complete transition through the client', async () => {
    const created = await createReconciliation(ctx);
    const after = await client.reconciliations.complete(created.id);
    assert.equal(after.status, 'completed');
    await assert.rejects(client.reconciliations.complete(created.id), (error: unknown) => error instanceof ClientError && error.status === 409);
  });
});
