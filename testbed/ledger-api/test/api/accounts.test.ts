import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createTestApp, type TestContext } from '../helpers.js';

describe('accounts routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates an account with defaults', async () => {
    const account = await createAccount(ctx);
    assert.match(account.id, /^[0-9a-f-]{36}$/);
    assert.equal(account.name, 'Checking');
    assert.equal(account.type, 'asset');
    assert.equal(account.currency, 'USD');
    assert.equal(account.createdAt, '2024-06-15T12:00:00.000Z');
  });

  it('rejects an invalid account body', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/accounts',
      headers: ctx.headers,
      payload: { name: '', type: 'savings', currency: 'us' },
    });
    assert.equal(response.statusCode, 400);
    const body = response.json();
    assert.equal(body.error.code, 'validation_error');
    const paths = body.error.details.map((issue: { path: string }) => issue.path).sort();
    assert.deepEqual(paths, ['currency', 'currency', 'name', 'type']);
  });

  it('rejects unknown fields', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/accounts',
      headers: ctx.headers,
      payload: { name: 'X', type: 'asset', balance: 10 },
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('rejects duplicate names', async () => {
    await createAccount(ctx, { name: 'Savings' });
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/accounts',
      headers: ctx.headers,
      payload: { name: 'Savings', type: 'asset' },
    });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, 'conflict');
  });

  it('lists accounts sorted by name', async () => {
    await createAccount(ctx, { name: 'Zeta' });
    await createAccount(ctx, { name: 'Alpha', type: 'expense' });
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.total, 2);
    assert.deepEqual(body.data.map((account: { name: string }) => account.name), ['Alpha', 'Zeta']);
  });

  it('filters accounts by type', async () => {
    await createAccount(ctx, { name: 'Rent', type: 'expense' });
    await createAccount(ctx, { name: 'Cash', type: 'asset' });
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts?type=expense', headers: ctx.headers });
    assert.equal(response.json().total, 1);
    assert.equal(response.json().data[0].name, 'Rent');
  });

  it('rejects an invalid type filter', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts?type=bogus', headers: ctx.headers });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
  });

  it('gets an account by id', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), account);
  });

  it('returns 404 for a missing account', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/accounts/00000000-0000-4000-8000-000000000000',
      headers: ctx.headers,
    });
    assert.equal(response.statusCode, 404);
    assert.equal(response.json().error.code, 'not_found');
  });

  it('rejects a malformed account id', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts/not-a-uuid', headers: ctx.headers });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'id');
  });

  it('updates an account and bumps updatedAt', async () => {
    const account = await createAccount(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/accounts/${account.id}`,
      headers: ctx.headers,
      payload: { name: 'Main Checking', currency: 'EUR' },
    });
    assert.equal(response.statusCode, 200);
    const updated = response.json();
    assert.equal(updated.name, 'Main Checking');
    assert.equal(updated.currency, 'EUR');
    assert.equal(updated.type, 'asset');
    assert.equal(updated.updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(updated.createdAt, account.createdAt);
  });

  it('rejects an empty update', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/accounts/${account.id}`,
      headers: ctx.headers,
      payload: {},
    });
    assert.equal(response.statusCode, 400);
  });

  it('rejects renaming to an existing name', async () => {
    const first = await createAccount(ctx, { name: 'First' });
    await createAccount(ctx, { name: 'Second' });
    const response = await ctx.app.inject({
      method: 'PATCH',
      url: `/accounts/${first.id}`,
      headers: ctx.headers,
      payload: { name: 'Second' },
    });
    assert.equal(response.statusCode, 409);
  });

  it('deletes an empty account', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    assert.equal(response.body, '');
    const lookup = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('refuses to delete an account with entries', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, account.id);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 409);
    assert.deepEqual(response.json().error.details, { entryCount: 1 });
  });
});
