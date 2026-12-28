import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createCounterparty, createInvoice, createTestApp, sampleInvoice, type TestContext } from '../helpers.js';

describe('invoices routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a invoice', async () => {
    const counterparty = await createCounterparty(ctx);
    const created = await createInvoice(ctx, { counterpartyId: counterparty.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.counterpartyId, counterparty.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/invoices', headers: ctx.headers, payload: { number: "" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const counterparty = await createCounterparty(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/invoices', headers: ctx.headers, payload: { ...sampleInvoice({ counterpartyId: counterparty.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a invoice by id and answers 404 for a missing one', async () => {
    const counterparty = await createCounterparty(ctx);
    const created = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/invoices/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/invoices/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/invoices/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists invoices with pagination', async () => {
    const counterparty = await createCounterparty(ctx);
    await createInvoice(ctx, { counterpartyId: counterparty.id });
    await createInvoice(ctx, { counterpartyId: counterparty.id, totalCents: 5000 });
    const response = await ctx.app.inject({ method: 'GET', url: '/invoices?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('rejects an empty update', async () => {
    const counterparty = await createCounterparty(ctx);
    const created = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/invoices/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('refuses a duplicate number', async () => {
    const counterparty = await createCounterparty(ctx);
    const created = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const response = await ctx.app.inject({ method: 'POST', url: '/invoices', headers: ctx.headers, payload: { ...sampleInvoice({ counterpartyId: counterparty.id }), number: created.number } });
    assert.equal(response.statusCode, 409);
  });

  it('deletes a invoice', async () => {
    const counterparty = await createCounterparty(ctx);
    const created = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/invoices/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/invoices/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('issues a invoice and refuses the transition twice', async () => {
    const counterparty = await createCounterparty(ctx);
    const created = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const first = await ctx.app.inject({ method: 'POST', url: `/invoices/${created.id}/issue`, headers: ctx.headers });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().status, 'issued');
    const second = await ctx.app.inject({ method: 'POST', url: `/invoices/${created.id}/issue`, headers: ctx.headers });
    assert.equal(second.statusCode, 409);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const counterparty = await createCounterparty(ctx);
    const ok = await ctx.app.inject({ method: 'POST', url: '/invoices/batch', headers: ctx.headers, payload: [sampleInvoice({ counterpartyId: counterparty.id }), sampleInvoice({ counterpartyId: counterparty.id, totalCents: 5000 })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/invoices/batch', headers: ctx.headers, payload: [sampleInvoice({ counterpartyId: counterparty.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/invoices/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/invoices', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/invoices' });
    assert.equal(response.statusCode, 401);
  });

  it('refuses to change an issued invoice', async () => {
    const invoice = await createInvoice(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/invoices/${invoice.id}`, headers: ctx.headers, payload: { totalCents: 100 } });
    assert.equal(response.statusCode, 409);
  });

  it('lists overdue invoices', async () => {
    const late = await createInvoice(ctx, { issuedOn: '2024-05-01', dueOn: '2024-05-31' });
    await ctx.app.inject({ method: 'POST', url: `/invoices/${late.id}/issue`, headers: ctx.headers });
    await createInvoice(ctx, { issuedOn: '2024-05-01', dueOn: '2024-05-31' });
    const response = await ctx.app.inject({ method: 'GET', url: '/invoices/overdue', headers: ctx.headers });
    assert.deepEqual(response.json().data.map((row: { id: string }) => row.id), [late.id]);
  });

  it('reports the balance with no payments', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 12000 });
    const response = await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}/balance`, headers: ctx.headers });
    assert.deepEqual(response.json(), { invoiceId: invoice.id, currency: 'USD', status: 'draft', totalCents: 12000, paidCents: 0, outstandingCents: 12000 });
  });
});
