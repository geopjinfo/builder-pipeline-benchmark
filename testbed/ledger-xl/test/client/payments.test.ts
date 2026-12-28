import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createPayment, createTestApp, samplePayment, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('payments client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a payment over HTTP', async () => {
    const created = await createPayment(ctx);
    const fetched = await client.payments.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.payments.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.payments.delete(created.id);
    await assert.rejects(client.payments.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createPayment(ctx);
    const inputs = [samplePayment({ paidOn: '2024-06-11' })].map((input) => ({ ...input, ...({ invoiceId: first.invoiceId, accountId: first.accountId }) }));
    const created = await client.payments.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.payments.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('runs the fail transition through the client', async () => {
    const created = await createPayment(ctx);
    const after = await client.payments.fail(created.id);
    assert.equal(after.status, 'failed');
    await assert.rejects(client.payments.fail(created.id), (error: unknown) => error instanceof ClientError && error.status === 409);
  });
});
