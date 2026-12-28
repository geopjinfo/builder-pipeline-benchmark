import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createNote, createTestApp, sampleNote, type TestContext } from '../helpers.js';

describe('notes routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a note', async () => {

    const created = await createNote(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.headers, payload: { entityType: "bogus" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.headers, payload: { ...sampleNote(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a note by id and answers 404 for a missing one', async () => {

    const created = await createNote(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/notes/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/notes/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/notes/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists notes with pagination', async () => {

    await createNote(ctx);
    await createNote(ctx, { body: "Body 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/notes?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters notes by entityType', async () => {

    await createNote(ctx, { entityType: "account" });
    await createNote(ctx, { entityType: "entry", body: "Body 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/notes?entityType=entry', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].entityType, "entry");
    const bad = await ctx.app.inject({ method: 'GET', url: '/notes?entityType=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('updates a note and bumps updatedAt', async () => {

    const created = await createNote(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/notes/${created.id}`, headers: ctx.headers, payload: { body: "Body 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().body, "Body 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createNote(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/notes/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a note', async () => {

    const created = await createNote(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/notes/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/notes/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/notes/batch', headers: ctx.headers, payload: [sampleNote(), sampleNote({ body: "Body 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/notes/batch', headers: ctx.headers, payload: [sampleNote(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/notes/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/notes', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/notes' });
    assert.equal(response.statusCode, 401);
  });

  it('records the key that wrote the note and lists pinned notes first', async () => {
    const account = await createAccount(ctx);
    const first = await createNote(ctx, { entityType: 'account', entityId: account.id, body: 'first' });
    assert.equal(first.authorKeyId, ctx.app.repos.apiKeys.findBySecret(ctx.secret)?.id);
    await createNote(ctx, { entityType: 'account', entityId: account.id, body: 'second', pinned: true });
    const response = await ctx.app.inject({ method: 'GET', url: `/notes?entityType=account&entityId=${account.id}`, headers: ctx.headers });
    assert.deepEqual(response.json().data.map((row: { body: string }) => row.body), ['second', 'first']);
  });
});
