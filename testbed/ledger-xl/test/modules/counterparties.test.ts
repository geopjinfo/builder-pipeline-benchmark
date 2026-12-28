import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createCounterparty, createTestApp, sampleCounterparty, type TestContext } from '../helpers.js';

describe('counterparties routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a counterparty', async () => {

    const created = await createCounterparty(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: { name: "" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: { ...sampleCounterparty(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a counterparty by id and answers 404 for a missing one', async () => {

    const created = await createCounterparty(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/counterparties/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/counterparties/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/counterparties/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists counterparties with pagination', async () => {

    await createCounterparty(ctx);
    await createCounterparty(ctx, { name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/counterparties?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters counterparties by kind', async () => {

    await createCounterparty(ctx, { kind: "person" });
    await createCounterparty(ctx, { kind: "company", name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/counterparties?kind=company', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].kind, "company");
    const bad = await ctx.app.inject({ method: 'GET', url: '/counterparties?kind=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('updates a counterparty and bumps updatedAt', async () => {

    const created = await createCounterparty(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/counterparties/${created.id}`, headers: ctx.headers, payload: { name: "Name 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().name, "Name 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createCounterparty(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/counterparties/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('refuses a duplicate name', async () => {

    const created = await createCounterparty(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: { ...sampleCounterparty(), name: created.name } });
    assert.equal(response.statusCode, 409);
  });

  it('deletes a counterparty', async () => {

    const created = await createCounterparty(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/counterparties/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/counterparties/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/counterparties/batch', headers: ctx.headers, payload: [sampleCounterparty(), sampleCounterparty({ name: "Name 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/counterparties/batch', headers: ctx.headers, payload: [sampleCounterparty(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/counterparties/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/counterparties', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/counterparties' });
    assert.equal(response.statusCode, 401);
  });

  it('publishes a domain event when a counterparty is created', async () => {
    const created = await createCounterparty(ctx);
    const events = ctx.app.events.forEntity('counterparty', created.id);
    assert.deepEqual(events.map((event) => event.name), ['counterparty.created']);
  });

  it('rejects a malformed email', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: sampleCounterparty({ email: 'nope' }) });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, 'email');
  });
});
