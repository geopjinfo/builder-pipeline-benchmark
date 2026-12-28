import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAttachment, createCounterparty, createTestApp, sampleAttachment, type TestContext } from '../helpers.js';

describe('attachments routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a attachment', async () => {

    const created = await createAttachment(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: { entityType: "bogus" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: { ...sampleAttachment(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a attachment by id and answers 404 for a missing one', async () => {

    const created = await createAttachment(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/attachments/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/attachments/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/attachments/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists attachments with pagination', async () => {

    await createAttachment(ctx);
    await createAttachment(ctx, { fileName: "FileName 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/attachments?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters attachments by entityType', async () => {

    await createAttachment(ctx, { entityType: "entry" });
    await createAttachment(ctx, { entityType: "invoice", fileName: "FileName 2" });
    const response = await ctx.app.inject({ method: 'GET', url: '/attachments?entityType=invoice', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].entityType, "invoice");
    const bad = await ctx.app.inject({ method: 'GET', url: '/attachments?entityType=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('updates a attachment and bumps updatedAt', async () => {

    const created = await createAttachment(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/attachments/${created.id}`, headers: ctx.headers, payload: { fileName: "FileName 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().fileName, "FileName 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createAttachment(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/attachments/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a attachment', async () => {

    const created = await createAttachment(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/attachments/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/attachments/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/attachments/batch', headers: ctx.headers, payload: [sampleAttachment(), sampleAttachment({ fileName: "FileName 2" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/attachments/batch', headers: ctx.headers, payload: [sampleAttachment(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/attachments/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/attachments', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/attachments' });
    assert.equal(response.statusCode, 401);
  });

  it('lists the attachments of one entity', async () => {
    const counterparty = await createCounterparty(ctx);
    await createAttachment(ctx, { entityType: 'counterparty', entityId: counterparty.id, fileName: 'a.pdf' });
    ctx.clock.advance(1000);
    await createAttachment(ctx, { entityType: 'counterparty', entityId: counterparty.id, fileName: 'b.pdf' });
    await createAttachment(ctx, { entityType: 'invoice', entityId: counterparty.id, fileName: 'c.pdf' });
    const response = await ctx.app.inject({ method: 'GET', url: `/attachments/by-entity/counterparty/${counterparty.id}`, headers: ctx.headers });
    assert.equal(response.json().pagination.total, 2);
    assert.deepEqual(response.json().data.map((row: { fileName: string }) => row.fileName), ['b.pdf', 'a.pdf']);
  });

  it('rejects a malformed digest and an oversized file', async () => {
    const digest = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ sha256: 'xyz' }) });
    assert.equal(digest.statusCode, 400);
    assert.equal(digest.json().error.details[0].path, 'sha256');
    const size = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ sizeBytes: 10485761 }) });
    assert.equal(size.statusCode, 400);
  });
});
