import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createCounterparty, createInvoice, createPayment, createReconciliation, createStatement, createTestApp, type TestContext } from '../helpers.js';

/** The long chain: invoice -> issue -> payment -> settle -> entry -> statement -> reconciliation, with the audit trail. */
describe('invoice lifecycle', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function post(url: string, payload?: Record<string, unknown>): Promise<{ statusCode: number; json: () => any }> {
    const response = payload === undefined
      ? await ctx.app.inject({ method: 'POST', url, headers: ctx.headers })
      : await ctx.app.inject({ method: 'POST', url, headers: ctx.headers, payload });
    return { statusCode: response.statusCode, json: () => response.json() };
  }

  it('settles an invoice in two payments and closes the books for the month', async () => {
    const acme = await createCounterparty(ctx, { name: 'Acme' });
    const checking = await createAccount(ctx, { name: 'Checking' });
    const invoice = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 10000, issuedOn: '2024-06-01', dueOn: '2024-06-30' });

    assert.equal((await post(`/invoices/${invoice.id}/issue`)).statusCode, 200);
    const first = await createPayment(ctx, { invoiceId: invoice.id, accountId: checking.id, amountCents: 6000, paidOn: '2024-06-05' });
    const second = await createPayment(ctx, { invoiceId: invoice.id, accountId: checking.id, amountCents: 4000, paidOn: '2024-06-12' });

    const settledFirst = await post(`/payments/${first.id}/settle`);
    assert.equal(settledFirst.statusCode, 200);
    let balance = (await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}/balance`, headers: ctx.headers })).json();
    assert.deepEqual([balance.status, balance.paidCents, balance.outstandingCents], ['issued', 6000, 4000]);

    const settledSecond = await post(`/payments/${second.id}/settle`);
    assert.equal(settledSecond.statusCode, 200);
    balance = (await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}/balance`, headers: ctx.headers })).json();
    assert.deepEqual([balance.status, balance.paidCents, balance.outstandingCents], ['paid', 10000, 0]);

    const account = (await ctx.app.inject({ method: 'GET', url: `/accounts/${checking.id}/balance`, headers: ctx.headers })).json();
    assert.equal(account.balanceCents, 10000);
    assert.equal(account.entryCount, 2);

    const statement = await createStatement(ctx, { accountId: checking.id, periodStart: '2024-06-01', periodEnd: '2024-06-30' });
    assert.deepEqual([statement.openingCents, statement.closingCents, statement.entryCount], [0, 10000, 2]);
    assert.equal((await post(`/statements/${statement.id}/close`)).statusCode, 200);

    const reconciliation = await createReconciliation(ctx, { accountId: checking.id, statementId: statement.id, asOf: '2024-06-30', expectedCents: 10000 });
    assert.equal(reconciliation.status, 'matched');
    assert.equal(reconciliation.differenceCents, 0);
    assert.equal((await post(`/reconciliations/${reconciliation.id}/complete`)).statusCode, 200);

    const trail = ctx.app.audit.forEntity('invoice', invoice.id).map((row) => row.action);
    assert.deepEqual(trail, ['invoice.created', 'invoice.issued']);
    const paymentTrail = ctx.app.audit.forEntity('payment', first.id).map((row) => row.action);
    assert.deepEqual(paymentTrail, ['payment.created', 'payment.settled']);
    const events = ctx.app.events.unpublished().map((event) => event.name);
    assert.ok(events.includes('payment.settled'));
    assert.ok(events.includes('invoice.issued'));
  });

  it('refuses to overpay across two pending payments once the first settles', async () => {
    const acme = await createCounterparty(ctx);
    const account = await createAccount(ctx);
    const invoice = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 5000 });
    await post(`/invoices/${invoice.id}/issue`);
    const a = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 5000 });
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 5000 });
    assert.equal((await post(`/payments/${a.id}/settle`)).statusCode, 200);
    const third = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { invoiceId: invoice.id, accountId: account.id, amountCents: 1, paidOn: '2024-06-15', method: 'cash' } });
    assert.equal(third.statusCode, 409);
  });

  it('voids a draft invoice and refuses payments afterwards', async () => {
    const acme = await createCounterparty(ctx);
    const account = await createAccount(ctx);
    const invoice = await createInvoice(ctx, { counterpartyId: acme.id });
    assert.equal((await post(`/invoices/${invoice.id}/void`)).statusCode, 200);
    const payment = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { invoiceId: invoice.id, accountId: account.id, amountCents: 100, paidOn: '2024-06-15', method: 'cash' } });
    assert.equal(payment.statusCode, 409);
    assert.equal((await post(`/invoices/${invoice.id}/issue`)).statusCode, 409);
  });
});
