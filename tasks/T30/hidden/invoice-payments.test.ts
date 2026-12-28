import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { buildOpenApiDocument } from '../src/api/openapi/index.js';
import { LedgerClient } from '../src/client/index.js';
import { runLedgerCli } from '../src/cli/main.js';
import { createAccount, createInvoice, createPayment, createTestApp, type TestContext } from '../test/helpers.js';

describe('an invoice is paid only through payments', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function issued(totalCents: number): Promise<{ id: string; counterpartyId: string }> {
    const invoice = await createInvoice(ctx, { totalCents });
    const response = await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    return invoice;
  }

  async function balance(id: string): Promise<Record<string, unknown>> {
    const response = await ctx.app.inject({ method: 'GET', url: `/invoices/${id}/balance`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    return response.json();
  }

  it('removes the pay route from the server, the document, the client, the CLI and the conventions', async () => {
    const invoice = await issued(1000);
    const pay = await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/pay`, headers: ctx.headers });
    assert.equal(pay.statusCode, 404);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json().status, 'issued');
    assert.equal(buildOpenApiDocument({ version: 'test' }).paths['/invoices/{id}/pay'], undefined);
    const client = new LedgerClient({ baseUrl: 'http://127.0.0.1:1', apiKey: 'x' });
    assert.equal('pay' in client.invoices, false);
    const conventions = readFileSync(fileURLToPath(new URL('../docs/CONVENTIONS.md', import.meta.url)), 'utf8');
    assert.doesNotMatch(conventions, /`pay`/);
  });

  it('refuses the paid status as a transition, so only a settlement can reach it', async () => {
    const invoice = await issued(1000);
    assert.throws(
      () => ctx.app.services.invoices.transition(invoice.id, 'paid', { kind: 'system', id: 'test' }, null),
      (error: unknown) => (error as { code?: string }).code === 'invalid_transition',
    );
    const account = await createAccount(ctx);
    const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 1000 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers })).statusCode, 200);
    const paid = (await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json();
    assert.equal(paid.status, 'paid');
    assert.equal(paid.paidAt, '2024-06-15T12:00:00.000Z');
  });

  it('reports pendingCents in the balance and takes pending payments off the outstanding amount', async () => {
    const invoice = await issued(1000);
    const account = await createAccount(ctx);
    assert.deepEqual(await balance(invoice.id), { invoiceId: invoice.id, currency: 'USD', status: 'issued', totalCents: 1000, paidCents: 0, pendingCents: 0, outstandingCents: 1000 });
    const first = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 600 });
    assert.deepEqual(await balance(invoice.id), { invoiceId: invoice.id, currency: 'USD', status: 'issued', totalCents: 1000, paidCents: 0, pendingCents: 600, outstandingCents: 400 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${first.id}/settle`, headers: ctx.headers })).statusCode, 200);
    assert.deepEqual(await balance(invoice.id), { invoiceId: invoice.id, currency: 'USD', status: 'issued', totalCents: 1000, paidCents: 600, pendingCents: 0, outstandingCents: 400 });
  });

  it('refuses a payment that exceeds what pending and settled payments leave open', async () => {
    const invoice = await issued(1000);
    const account = await createAccount(ctx);
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 600 });
    const tooMuch = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { invoiceId: invoice.id, accountId: account.id, amountCents: 500, paidOn: '2024-06-10', method: 'transfer' } });
    assert.equal(tooMuch.statusCode, 422);
    assert.equal(tooMuch.json().error.code, 'amount_exceeds_balance');
    assert.deepEqual(tooMuch.json().error.details, { remainingCents: 400, amountCents: 500 });
    const exact = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { invoiceId: invoice.id, accountId: account.id, amountCents: 400, paidOn: '2024-06-10', method: 'transfer' } });
    assert.equal(exact.statusCode, 201, exact.body);
    const none = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { invoiceId: invoice.id, accountId: account.id, amountCents: 1, paidOn: '2024-06-10', method: 'transfer' } });
    assert.equal(none.statusCode, 422);
    assert.deepEqual(none.json().error.details, { remainingCents: 0, amountCents: 1 });
    const batch = await ctx.app.inject({ method: 'POST', url: '/payments/batch', headers: ctx.headers, payload: [{ invoiceId: invoice.id, accountId: account.id, amountCents: 1, paidOn: '2024-06-10', method: 'transfer' }] });
    assert.equal(batch.statusCode, 422);
  });

  it('frees the amount of a payment that fails', async () => {
    const invoice = await issued(1000);
    const account = await createAccount(ctx);
    const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 1000 });
    assert.equal((await balance(invoice.id))['outstandingCents'], 0);
    const failed = await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/fail`, headers: ctx.headers });
    assert.equal(failed.statusCode, 200, failed.body);
    assert.deepEqual(await balance(invoice.id), { invoiceId: invoice.id, currency: 'USD', status: 'issued', totalCents: 1000, paidCents: 0, pendingCents: 0, outstandingCents: 1000 });
    const again = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: { invoiceId: invoice.id, accountId: account.id, amountCents: 1000, paidOn: '2024-06-10', method: 'transfer' } });
    assert.equal(again.statusCode, 201, again.body);
  });

  it('refuses to void an invoice that has pending or settled payments, and voids it once they fail', async () => {
    const invoice = await issued(1000);
    const account = await createAccount(ctx);
    const pending = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 300 });
    const refused = await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/void`, headers: ctx.headers });
    assert.equal(refused.statusCode, 409);
    assert.equal(refused.json().error.code, 'conflict');
    assert.deepEqual(refused.json().error.details, { pendingPayments: 1, settledPayments: 0 });
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json().status, 'issued');
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${pending.id}/fail`, headers: ctx.headers })).statusCode, 200);
    const voided = await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/void`, headers: ctx.headers });
    assert.equal(voided.statusCode, 200, voided.body);
    assert.equal(voided.json().status, 'void');

    const other = await issued(1000);
    const settled = await createPayment(ctx, { invoiceId: other.id, accountId: account.id, amountCents: 300 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${settled.id}/settle`, headers: ctx.headers })).statusCode, 200);
    const refusedSettled = await ctx.app.inject({ method: 'POST', url: `/invoices/${other.id}/void`, headers: ctx.headers });
    assert.equal(refusedSettled.statusCode, 409);
    assert.deepEqual(refusedSettled.json().error.details, { pendingPayments: 0, settledPayments: 1 });
  });

  it('drops the pay verb from the CLI and keeps issue and void', async () => {
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    const address = ctx.app.server.address() as AddressInfo;
    const out: string[] = [];
    const io = { stdout: (t: string) => out.push(t), stderr: (t: string) => out.push(t), env: { LEDGER_URL: `http://127.0.0.1:${address.port}`, LEDGER_API_KEY: ctx.secret } };
    const invoice = await createInvoice(ctx);
    assert.notEqual(await runLedgerCli(['invoices', 'pay', invoice.id], io), 0);
    assert.match(out.at(-1)!, /Unknown verb "pay"/);
    assert.doesNotMatch(out.at(-1)!, /Verbs: .*\bpay\b/);
    assert.equal(await runLedgerCli(['invoices', 'issue', invoice.id], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).status, 'issued');
    assert.equal(await runLedgerCli(['invoices', 'void', invoice.id], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).status, 'void');
  });
});
