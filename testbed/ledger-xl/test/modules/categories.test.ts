import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createCategory, createTestApp, sampleCategory, type TestContext } from '../helpers.js';

describe('categories routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a category', async () => {

    const created = await createCategory(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: { name: "" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: { ...sampleCategory(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a category by id and answers 404 for a missing one', async () => {

    const created = await createCategory(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/categories/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/categories/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/categories/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists categories with pagination', async () => {

    await createCategory(ctx);
    await createCategory(ctx, { name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/categories?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters categories by kind', async () => {

    await createCategory(ctx, { kind: "income" });
    await createCategory(ctx, { kind: "expense", name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/categories?kind=expense', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].kind, "expense");
    const bad = await ctx.app.inject({ method: 'GET', url: '/categories?kind=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('updates a category and bumps updatedAt', async () => {

    const created = await createCategory(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/categories/${created.id}`, headers: ctx.headers, payload: { name: "Name 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().name, "Name 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createCategory(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/categories/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('refuses a duplicate name', async () => {

    const created = await createCategory(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: { ...sampleCategory(), name: created.name } });
    assert.equal(response.statusCode, 409);
  });

  it('deletes a category', async () => {

    const created = await createCategory(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/categories/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/categories/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/categories/batch', headers: ctx.headers, payload: [sampleCategory(), sampleCategory({ name: "Name 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/categories/batch', headers: ctx.headers, payload: [sampleCategory(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/categories/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/categories', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/categories' });
    assert.equal(response.statusCode, 401);
  });

  it('nests a category under a parent and refuses an unknown parent', async () => {
    const parent = await createCategory(ctx, { name: 'Housing' });
    const child = await createCategory(ctx, { name: 'Rent', parentId: parent.id });
    assert.equal(child.parentId, parent.id);
    const bad = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: sampleCategory({ name: 'X', parentId: '00000000-0000-4000-8000-000000000000' }) });
    assert.equal(bad.statusCode, 400);
  });

  it('refuses to delete a category that has children', async () => {
    const parent = await createCategory(ctx, { name: 'Housing' });
    await createCategory(ctx, { name: 'Rent', parentId: parent.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/categories/${parent.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 409);
  });
});
