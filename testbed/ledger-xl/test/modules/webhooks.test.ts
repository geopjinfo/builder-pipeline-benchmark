import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createCounterparty, createTestApp, createWebhook, sampleWebhook, type TestContext } from '../helpers.js';
import { createHmac } from 'node:crypto';
import type { WebhookRequest } from '../../src/modules/webhooks/service.js';

describe('webhooks routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a webhook', async () => {

    const created = await createWebhook(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/webhooks', headers: ctx.headers, payload: { url: "nope" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/webhooks', headers: ctx.headers, payload: { ...sampleWebhook(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a webhook by id and answers 404 for a missing one', async () => {

    const created = await createWebhook(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/webhooks/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/webhooks/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/webhooks/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists webhooks with pagination', async () => {

    await createWebhook(ctx);
    await createWebhook(ctx, {  });
    const response = await ctx.app.inject({ method: 'GET', url: '/webhooks?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('rejects an empty update', async () => {

    const created = await createWebhook(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/webhooks/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a webhook', async () => {

    const created = await createWebhook(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/webhooks/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/webhooks/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/webhooks/batch', headers: ctx.headers, payload: [sampleWebhook(), sampleWebhook({  })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/webhooks/batch', headers: ctx.headers, payload: [sampleWebhook(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/webhooks/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/webhooks', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/webhooks' });
    assert.equal(response.statusCode, 401);
  });

  it('delivers subscribed events with a valid signature and marks them published', async () => {
    const sent: WebhookRequest[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 204 };
    });
    const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
    await createWebhook(ctx, { events: ['account.created'] });
    const counterparty = await createCounterparty(ctx);
    const dispatch = await ctx.app.inject({ method: 'POST', url: '/webhooks/dispatch', headers: ctx.headers });
    assert.deepEqual(dispatch.json(), { events: 1, deliveries: 1, delivered: 1, failed: 0 });
    assert.equal(sent.length, 1);
    const request = sent[0]!;
    assert.equal(request.url, hook.url);
    assert.equal(JSON.parse(request.body).entityId, counterparty.id);
    const expected = `sha256=${createHmac('sha256', hook.secret).update(`${request.headers['x-ledger-timestamp']}.${request.body}`).digest('hex')}`;
    assert.equal(request.headers['x-ledger-signature'], expected);
    assert.equal(ctx.app.events.unpublished().length, 0);
    const deliveries = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hook.id}/deliveries`, headers: ctx.headers });
    assert.equal(deliveries.json().data[0].status, 'delivered');
    assert.equal(deliveries.json().data[0].responseStatus, 204);
  });

  it('records a failed delivery and counts the failure on the webhook', async () => {
    ctx.app.services.webhooks.setTransport(async () => ({ status: 500 }));
    const hook = await createWebhook(ctx, { events: ['webhook.ping'] });
    const ping = await ctx.app.inject({ method: 'POST', url: `/webhooks/${hook.id}/ping`, headers: ctx.headers });
    assert.equal(ping.json().status, 'failed');
    assert.equal(ping.json().lastError, 'HTTP 500');
    const after = await ctx.app.inject({ method: 'GET', url: `/webhooks/${hook.id}`, headers: ctx.headers });
    assert.equal(after.json().failureCount, 1);
  });

  it('skips inactive webhooks', async () => {
    const sent: WebhookRequest[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 200 };
    });
    await createWebhook(ctx, { events: ['counterparty.created'], active: false });
    await createCounterparty(ctx);
    const dispatch = await ctx.app.inject({ method: 'POST', url: '/webhooks/dispatch', headers: ctx.headers });
    assert.deepEqual(dispatch.json(), { events: 1, deliveries: 0, delivered: 0, failed: 0 });
    assert.equal(sent.length, 0);
  });
});
