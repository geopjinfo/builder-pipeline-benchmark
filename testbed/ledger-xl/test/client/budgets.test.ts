import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createBudget, createTestApp, sampleBudget, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('budgets client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a budget over HTTP', async () => {
    const created = await createBudget(ctx);
    const fetched = await client.budgets.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.budgets.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.budgets.delete(created.id);
    await assert.rejects(client.budgets.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createBudget(ctx);
    const inputs = [sampleBudget({ amountCents: 5000 })].map((input) => ({ ...input, ...({ categoryId: first.categoryId }) }));
    const created = await client.budgets.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.budgets.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

});
