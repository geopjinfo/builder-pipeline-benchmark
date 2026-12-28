import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createInvoice, createPayment, createTestApp, samplePayment, type TestContext } from '../helpers.js';

describe('payments routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a payment', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const created = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id });
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
    assert.equal(created.invoiceId, invoice.id);
    assert.equal(created.accountId, account.id);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { amountCents: "ten" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { ...samplePayment({ invoiceId: invoice.id, accountId: account.id }), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a payment by id and answers 404 for a missing one', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const created = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id });
    const found = await ctx.app.inject({ method: 'GET', url: `/payments/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/payments/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/payments/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists payments with pagination', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id });
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, paidOn: '2024-06-11' });
    const response = await ctx.app.inject({ method: 'GET', url: '/payments?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('filters payments by method', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, method: "transfer" });
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, method: "card", paidOn: '2024-06-11' });
    const response = await ctx.app.inject({ method: 'GET', url: '/payments?method=card', headers: ctx.headers });
    assert.equal(response.json().pagination.total, 1);
    assert.equal(response.json().data[0].method, "card");
    const bad = await ctx.app.inject({ method: 'GET', url: '/payments?method=bogus', headers: ctx.headers });
    assert.equal(bad.statusCode, 400);
  });

  it('rejects an empty update', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const created = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id });
    const response = await ctx.app.inject({ method: 'PATCH', url: `/payments/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a payment', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const created = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id });
    const response = await ctx.app.inject({ method: 'DELETE', url: `/payments/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/payments/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('fails a payment and refuses the transition twice', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const created = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id });
    const first = await ctx.app.inject({ method: 'POST', url: `/payments/${created.id}/fail`, headers: ctx.headers });
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().status, 'failed');
    const second = await ctx.app.inject({ method: 'POST', url: `/payments/${created.id}/fail`, headers: ctx.headers });
    assert.equal(second.statusCode, 409);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const ok = await ctx.app.inject({ method: 'POST', url: '/payments/batch', headers: ctx.headers, payload: [samplePayment({ invoiceId: invoice.id, accountId: account.id }), samplePayment({ invoiceId: invoice.id, accountId: account.id, paidOn: '2024-06-11' })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/payments/batch', headers: ctx.headers, payload: [samplePayment({ invoiceId: invoice.id, accountId: account.id }), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/payments/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/payments', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/payments' });
    assert.equal(response.statusCode, 401);
  });

  it('refuses a payment on a draft invoice', async () => {
    const invoice = await createInvoice(ctx);
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment({ invoiceId: invoice.id, accountId: account.id }) });
    assert.equal(response.statusCode, 409);
  });

  it('refuses a payment above the outstanding amount', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 1000 });
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment({ invoiceId: invoice.id, accountId: account.id, amountCents: 1500 }) });
    assert.equal(response.statusCode, 422);
    assert.equal(response.json().error.code, 'amount_exceeds_balance');
  });

  it('refuses a payment in another currency', async () => {
    const invoice = await createInvoice(ctx, { currency: 'EUR' });
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const account = await createAccount(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment({ invoiceId: invoice.id, accountId: account.id }) });
    assert.equal(response.statusCode, 422);
    assert.equal(response.json().error.code, 'currency_mismatch');
  });

  it('settles a payment, writes the entry and marks the invoice paid', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 2500 });
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const account = await createAccount(ctx);
    const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 2500 });
    const settled = await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });
    assert.equal(settled.statusCode, 200);
    assert.equal(settled.json().status, 'settled');
    const entry = await ctx.app.inject({ method: 'GET', url: `/entries/${settled.json().entryId}`, headers: ctx.headers });
    assert.equal(entry.json().amountCents, 2500);
    assert.equal(entry.json().counterpartyId, invoice.counterpartyId);
    const paid = await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers });
    assert.equal(paid.json().status, 'paid');
    const again = await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });
    assert.equal(again.statusCode, 409);
  });

  it('replays a create with the same Idempotency-Key and rejects another body', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 5000 });
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    const account = await createAccount(ctx);
    const payload = samplePayment({ invoiceId: invoice.id, accountId: account.id, amountCents: 4000 });
    const headers = { ...ctx.headers, 'idempotency-key': 'k-1' };
    const first = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload });
    const second = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload });
    assert.equal(first.statusCode, 201);
    assert.equal(second.statusCode, 201);
    assert.deepEqual(second.json(), first.json());
    assert.equal(second.headers['idempotency-replayed'], 'true');
    const list = await ctx.app.inject({ method: 'GET', url: '/payments', headers: ctx.headers });
    assert.equal(list.json().pagination.total, 1);
    const other = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload: { ...payload, amountCents: 1000 } });
    assert.equal(other.statusCode, 422);
    assert.equal(other.json().error.code, 'idempotency_mismatch');
  });
});
