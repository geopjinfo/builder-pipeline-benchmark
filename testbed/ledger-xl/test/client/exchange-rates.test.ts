import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createExchangeRate, createTestApp, sampleExchangeRate, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('exchange-rates client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a exchange-rate over HTTP', async () => {
    const created = await createExchangeRate(ctx);
    const fetched = await client.exchangeRates.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.exchangeRates.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.exchangeRates.delete(created.id);
    await assert.rejects(client.exchangeRates.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createExchangeRate(ctx);
    const inputs = [sampleExchangeRate({ asOf: "2024-06-02" })].map((input) => ({ ...input, ...({}) }));
    const created = await client.exchangeRates.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.exchangeRates.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a exchange-rate through the client', async () => {
    const created = await createExchangeRate(ctx);
    const updated = await client.exchangeRates.update(created.id, { source: "Source 4" });
    assert.equal(updated.source, "Source 4");
  });

});
