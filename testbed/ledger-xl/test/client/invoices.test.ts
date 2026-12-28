import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createInvoice, createTestApp, sampleInvoice, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('invoices client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a invoice over HTTP', async () => {
    const created = await createInvoice(ctx);
    const fetched = await client.invoices.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.invoices.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.invoices.delete(created.id);
    await assert.rejects(client.invoices.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createInvoice(ctx);
    const inputs = [sampleInvoice({ totalCents: 5000 })].map((input) => ({ ...input, ...({ counterpartyId: first.counterpartyId }) }));
    const created = await client.invoices.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.invoices.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('runs the issue transition through the client', async () => {
    const created = await createInvoice(ctx);
    const after = await client.invoices.issue(created.id);
    assert.equal(after.status, 'issued');
    await assert.rejects(client.invoices.issue(created.id), (error: unknown) => error instanceof ClientError && error.status === 409);
  });
});
