import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createTestApp, sampleAccount, type TestContext } from '../helpers.js';

describe('accounts routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a account', async () => {

    const created = await createAccount(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: { name: "" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: { ...sampleAccount(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a account by id and answers 404 for a missing one', async () => {

    const created = await createAccount(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/accounts/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/accounts/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/accounts/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists accounts with pagination', async () => {

    await createAccount(ctx);
    await createAccount(ctx, { name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters accounts by type', async () => {

    await createAccount(ctx, { type: "asset" });
    await createAccount(ctx, { type: "liability", name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts?type=liability', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].type, "liability");
    const bad = await ctx.app.inject({ method: 'GET', url: '/accounts?type=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('updates a account and bumps updatedAt', async () => {

    const created = await createAccount(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/accounts/${created.id}`, headers: ctx.headers, payload: { name: "Name 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().name, "Name 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/accounts/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('refuses a duplicate name', async () => {

    const created = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: { ...sampleAccount(), name: created.name } });
    assert.equal(response.statusCode, 409);
  });

  it('deletes a account', async () => {

    const created = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/accounts/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/accounts/batch', headers: ctx.headers, payload: [sampleAccount(), sampleAccount({ name: "Name 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/accounts/batch', headers: ctx.headers, payload: [sampleAccount(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/accounts/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts' });
    assert.equal(response.statusCode, 401);
  });

  it('returns the balance of an account', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 100000 });
    await createEntry(ctx, { accountId: account.id, amountCents: -25050 });
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}/balance`, headers: ctx.headers });
    assert.deepEqual(response.json(), { accountId: account.id, currency: 'USD', balanceCents: 74950, entryCount: 2, asOf: '2024-06-15T12:00:00.000Z' });
  });

  it('refuses to delete an account with entries', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 409);
    assert.equal(response.json().error.code, 'has_dependents');
    assert.deepEqual(response.json().error.details, { entries: 1 });
  });

  it('records an audit row for every account mutation', async () => {
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'PATCH', url: `/accounts/${account.id}`, headers: ctx.headers, payload: { name: 'Renamed' } });
    await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
    const rows = ctx.app.audit.forEntity('account', account.id);
    assert.deepEqual(rows.map((row) => row.action), ['account.created', 'account.updated', 'account.deleted']);
    assert.equal(rows[0]?.actorKind, 'api-key');
  });

  it('refuses a viewer key on writes and allows it on reads', async () => {
    const account = await createAccount(ctx);
    const denied = await ctx.app.inject({ method: 'PATCH', url: `/accounts/${account.id}`, headers: ctx.as('viewer'), payload: { name: 'X' } });
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.json().error.code, 'forbidden');
    const allowed = await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}`, headers: ctx.as('viewer') });
    assert.equal(allowed.statusCode, 200);
  });
});
