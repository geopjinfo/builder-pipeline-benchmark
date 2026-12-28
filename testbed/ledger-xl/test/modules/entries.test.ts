import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createTestApp, sampleEntry, type TestContext } from '../helpers.js';

describe('entries routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a entry', async () => {
    const account = await createAccount(ctx);
    const created = await createEntry(ctx, { accountId: account.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.accountId, account.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { amountCents: "ten" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { ...sampleEntry({ accountId: account.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a entry by id and answers 404 for a missing one', async () => {
    const account = await createAccount(ctx);
    const created = await createEntry(ctx, { accountId: account.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/entries/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/entries/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/entries/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists entries with pagination', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id });
    await createEntry(ctx, { accountId: account.id, category: "Category 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('updates a entry and bumps updatedAt', async () => {
    const account = await createAccount(ctx);
    const created = await createEntry(ctx, { accountId: account.id });
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/entries/${created.id}`, headers: ctx.headers, payload: { category: "Category 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().category, "Category 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {
    const account = await createAccount(ctx);
    const created = await createEntry(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/entries/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a entry', async () => {
    const account = await createAccount(ctx);
    const created = await createEntry(ctx, { accountId: account.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/entries/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/entries/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const account = await createAccount(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/entries/batch', headers: ctx.headers, payload: [sampleEntry({ accountId: account.id }), sampleEntry({ accountId: account.id, category: "Category 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/entries/batch', headers: ctx.headers, payload: [sampleEntry({ accountId: account.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/entries/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/entries', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/entries' });
    assert.equal(response.statusCode, 401);
  });

  it('rejects an entry on an unknown account', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId: '00000000-0000-4000-8000-000000000000' }) });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'accountId');
  });

  it('filters entries by date range and account', async () => {
    const account = await createAccount(ctx);
    const other = await createAccount(ctx, { name: 'Other' });
    await createEntry(ctx, { accountId: account.id, occurredAt: '2024-05-01' });
    await createEntry(ctx, { accountId: account.id, occurredAt: '2024-06-01' });
    await createEntry(ctx, { accountId: other.id, occurredAt: '2024-06-01' });
    const response = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}&from=2024-05-15&to=2024-06-30`, headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].occurredAt, '2024-06-01');
  });

  it('rejects a zero amount', async () => {
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId: account.id, amountCents: 0 }) });
    assert.equal(response.statusCode, 400);
  });
});
