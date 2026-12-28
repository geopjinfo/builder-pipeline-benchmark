import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClientError, LedgerClient } from '../../src/client/index.js';
import { createStatement, createTestApp, sampleStatement, type TestContext } from '../helpers.js';
import { listenAndConnect } from './listen.js';

describe('statements client', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    client = await listenAndConnect(ctx);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gets, lists and deletes a statement over HTTP', async () => {
    const created = await createStatement(ctx);
    const fetched = await client.statements.get(created.id);
    assert.deepEqual(fetched, created);
    const page = await client.statements.list({ limit: 5 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, created.id);
    await client.statements.delete(created.id);
    await assert.rejects(client.statements.get(created.id), (error: unknown) => error instanceof ClientError && error.status === 404 && error.code === 'not_found');
  });

  it('creates a batch through the client', async () => {
    const first = await createStatement(ctx);
    const inputs = [sampleStatement({ periodStart: '2024-07-01', periodEnd: '2024-07-31' })].map((input) => ({ ...input, ...({ accountId: first.accountId }) }));
    const created = await client.statements.createMany(inputs as never);
    assert.equal(created.length, 1);
    assert.notEqual(created[0]?.id, first.id);
  });

  it('maps a validation failure to a ClientError', async () => {
    await assert.rejects(client.statements.create({} as never), (error: unknown) => error instanceof ClientError && error.status === 400 && error.code === 'validation_error');
  });

  it('runs the close transition through the client', async () => {
    const created = await createStatement(ctx);
    const after = await client.statements.close(created.id);
    assert.equal(after.status, 'closed');
    await assert.rejects(client.statements.close(created.id), (error: unknown) => error instanceof ClientError && error.status === 409);
  });
});
