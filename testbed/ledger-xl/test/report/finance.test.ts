import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { agingBucket, budgetVsActual, budgetWindow, cashflow, counterpartyBalances, invoiceAging } from '../../src/report/finance-queries.js';
import { buildReport, parseArgs, renderReport } from '../../src/report/index.js';
import { createAccount, createBudget, createCategory, createCounterparty, createEntry, createInvoice, createPayment, createTestApp, createTransfer, type TestContext } from '../helpers.js';

describe('finance reports', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function issue(id: string): Promise<void> {
    const response = await ctx.app.inject({ method: 'POST', url: `/invoices/${id}/issue`, headers: ctx.headers });
    assert.equal(response.statusCode, 200);
  }

  it('buckets issued invoices by days overdue and sums what is still owed', async () => {
    const acme = await createCounterparty(ctx, { name: 'Acme' });
    const account = await createAccount(ctx);
    const current = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 10000, issuedOn: '2024-06-01', dueOn: '2024-06-30' });
    const late = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 5000, issuedOn: '2024-04-01', dueOn: '2024-04-30' });
    const veryLate = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 2000, issuedOn: '2024-01-01', dueOn: '2024-02-01' });
    await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 999, issuedOn: '2024-01-01', dueOn: '2024-02-01' });
    await issue(current.id);
    await issue(late.id);
    await issue(veryLate.id);
    const payment = await createPayment(ctx, { invoiceId: late.id, accountId: account.id, amountCents: 1500 });
    await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });

    const aging = invoiceAging(ctx.db, '2024-06-15');
    assert.deepEqual(aging.rows.map((row) => [row.number, row.daysOverdue, row.bucket, row.outstandingCents]), [
      [veryLate.number, 135, '90+', 2000],
      [late.number, 46, '31-60', 3500],
      [current.number, -15, 'current', 10000],
    ]);
    assert.deepEqual(aging.buckets.map((b) => [b.bucket, b.invoiceCount, b.outstandingCents]), [
      ['current', 1, 10000],
      ['1-30', 0, 0],
      ['31-60', 1, 3500],
      ['61-90', 0, 0],
      ['90+', 1, 2000],
    ]);
    assert.equal(agingBucket(0), 'current');
    assert.equal(agingBucket(30), '1-30');
    assert.equal(agingBucket(61), '61-90');
  });

  it('compares budgets with the spend of the period that contains the date', async () => {
    const groceries = await createCategory(ctx, { name: 'Groceries', kind: 'expense' });
    const travel = await createCategory(ctx, { name: 'Travel', kind: 'expense' });
    const account = await createAccount(ctx);
    await createBudget(ctx, { categoryId: groceries.id, amountCents: 40000, period: 'monthly', startsOn: '2024-01-01' });
    await createBudget(ctx, { categoryId: travel.id, amountCents: 300000, period: 'yearly', startsOn: '2024-01-01' });
    await createBudget(ctx, { categoryId: travel.id, amountCents: 1, period: 'monthly', startsOn: '2023-01-01', endsOn: '2023-12-31' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -15000, occurredAt: '2024-06-02' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -5000, occurredAt: '2024-05-31' });
    await createEntry(ctx, { accountId: account.id, category: 'Travel', amountCents: -90000, occurredAt: '2024-03-10' });

    const rows = budgetVsActual(ctx.db, '2024-06-15');
    assert.deepEqual(rows.map((row) => [row.category, row.windowFrom, row.windowTo, row.spentCents, row.remainingCents, row.ratio]), [
      ['Groceries', '2024-06-01', '2024-06-30', 15000, 25000, 0.375],
      ['Travel', '2024-01-01', '2024-12-31', 90000, 210000, 0.3],
    ]);
    assert.deepEqual(budgetWindow('2024-01-15', 'quarterly', '2024-06-15'), { from: '2024-04-15', to: '2024-07-14' });
  });

  it('reports cash flow per month with transfers kept apart', async () => {
    const checking = await createAccount(ctx, { name: 'Checking' });
    const savings = await createAccount(ctx, { name: 'Savings' });
    await createEntry(ctx, { accountId: checking.id, category: 'salary', amountCents: 300000, occurredAt: '2024-05-01' });
    await createEntry(ctx, { accountId: checking.id, category: 'rent', amountCents: -120000, occurredAt: '2024-05-02' });
    await createTransfer(ctx, { fromAccountId: checking.id, toAccountId: savings.id, amountCents: 50000, occurredAt: '2024-05-03' });
    await createEntry(ctx, { accountId: checking.id, category: 'salary', amountCents: 300000, occurredAt: '2024-06-01' });

    const rows = cashflow(ctx.db);
    assert.deepEqual(rows, [
      { month: '2024-05', inflowCents: 300000, outflowCents: 120000, transfersCents: 50000, netCents: 180000, closingCents: 180000 },
      { month: '2024-06', inflowCents: 300000, outflowCents: 0, transfersCents: 0, netCents: 300000, closingCents: 480000 },
    ]);
    const june = cashflow(ctx.db, { from: '2024-06' });
    assert.equal(june[0]?.closingCents, 480000);
  });

  it('ranks counterparties by what they still owe', async () => {
    const acme = await createCounterparty(ctx, { name: 'Acme' });
    const bob = await createCounterparty(ctx, { name: 'Bob', kind: 'person' });
    const account = await createAccount(ctx);
    const big = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 20000 });
    const small = await createInvoice(ctx, { counterpartyId: bob.id, totalCents: 3000 });
    await issue(big.id);
    await issue(small.id);
    const payment = await createPayment(ctx, { invoiceId: small.id, accountId: account.id, amountCents: 3000 });
    await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });

    const rows = counterpartyBalances(ctx.db, 10);
    assert.deepEqual(rows.map((row) => [row.name, row.invoicedCents, row.paidCents, row.outstandingCents, row.openInvoices, row.entryCount]), [
      ['Acme', 20000, 0, 20000, 1, 0],
      ['Bob', 3000, 3000, 0, 0, 1],
    ]);
    assert.equal(counterpartyBalances(ctx.db, 1).length, 1);
  });

  it('renders the new kinds in every format through buildReport', async () => {
    const acme = await createCounterparty(ctx, { name: 'Acme' });
    const invoice = await createInvoice(ctx, { counterpartyId: acme.id, totalCents: 10000, issuedOn: '2024-05-01', dueOn: '2024-05-20' });
    await issue(invoice.id);
    for (const kind of ['aging', 'budgets', 'cashflow', 'counterparties'] as const) {
      const report = buildReport(ctx.db, parseArgs([kind, '--as-of', '2024-06-15', '--db', 'x.db']), ctx.clock);
      for (const format of ['text', 'json', 'csv'] as const) {
        const output = renderReport(report, format);
        assert.ok(output.length > 0, `${kind} ${format}`);
      }
    }
    const aging = buildReport(ctx.db, parseArgs(['aging', '--as-of', '2024-06-15', '--db', 'x.db']), ctx.clock);
    assert.match(renderReport(aging, 'text'), /Invoice aging as of 2024-06-15/);
    assert.match(renderReport(aging, 'csv'), new RegExp(`${invoice.number},Acme,USD,2024-05-20,26,1-30,10000,0,10000`));
    assert.throws(() => parseArgs(['aging', '--as-of', 'yesterday']), /asOf/);
  });
});
