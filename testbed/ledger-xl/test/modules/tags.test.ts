import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createEntry, createTag, createTestApp, sampleTag, type TestContext } from '../helpers.js';

describe('tags routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a tag', async () => {

    const created = await createTag(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/tags', headers: ctx.headers, payload: { name: "" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/tags', headers: ctx.headers, payload: { ...sampleTag(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a tag by id and answers 404 for a missing one', async () => {

    const created = await createTag(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/tags/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/tags/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/tags/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists tags with pagination', async () => {

    await createTag(ctx);
    await createTag(ctx, { name: "Name 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/tags?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('updates a tag and bumps updatedAt', async () => {

    const created = await createTag(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/tags/${created.id}`, headers: ctx.headers, payload: { name: "Name 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().name, "Name 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createTag(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/tags/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('refuses a duplicate name', async () => {

    const created = await createTag(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/tags', headers: ctx.headers, payload: { ...sampleTag(), name: created.name } });
    assert.equal(response.statusCode, 409);
  });

  it('deletes a tag', async () => {

    const created = await createTag(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/tags/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/tags/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: ctx.headers, payload: [sampleTag(), sampleTag({ name: "Name 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: ctx.headers, payload: [sampleTag(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/tags', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/tags' });
    assert.equal(response.statusCode, 401);
  });

  it('attaches and detaches an entry', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    const attached = await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(attached.statusCode, 201);
    const listed = await ctx.app.inject({ method: 'GET', url: `/tags/${tag.id}/entries`, headers: ctx.headers });
    assert.deepEqual(listed.json(), { data: [entry.id] });
    const removed = await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(removed.statusCode, 204);
    const again = await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers });
    assert.equal(again.statusCode, 404);
  });

  it('refuses to delete a tag that is attached', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 409);
  });
});
