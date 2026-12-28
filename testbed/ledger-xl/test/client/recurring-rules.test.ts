import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createRecurringRule, createTestApp, sampleRecurringRule, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('recurring-rules client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a recurring-rule over HTTP', async () => {
    const created = await createRecurringRule(ctx);
    const fetched = await client.recurringRules.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.recurringRules.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.recurringRules.delete(created.id);
    await assert.rejects(client.recurringRules.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createRecurringRule(ctx);
    const inputs = [sampleRecurringRule({ category: "Category 2" })].map((input) => ({ ...input, ...({ accountId: first.accountId }) }));
    const created = await client.recurringRules.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.recurringRules.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('updates a recurring-rule through the client', async () => {
    const created = await createRecurringRule(ctx);
    const updated = await client.recurringRules.update(created.id, { category: "Category 4" });
    assert.equal(updated.category, "Category 4");
  });

});
