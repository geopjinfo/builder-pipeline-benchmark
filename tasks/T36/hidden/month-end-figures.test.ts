import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { DatabaseSync } from 'node:sqlite';
import { runCli } from '../src/report/cli.js';
import {
  createAccount, createBudget, createCategory, createEntry, createExchangeRate, createRecurringRule, createTestApp, type TestContext,
} from '../test/helpers.js';

/** The CLI closes the database it opens; the test context closes its own, so the CLI gets a view that does not. */
function shared(db: DatabaseSync): DatabaseSync {
  return new Proxy(db, {
    get(target, key) {
      if (key === 'close') return () => undefined;
      const value = Reflect.get(target, key) as unknown;
      return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });
}

describe('month-end figures', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function get(url: string): Promise<{ statusCode: number; json: () => any }> {
    const response = await ctx.app.inject({ method: 'GET', url, headers: ctx.headers });
    return { statusCode: response.statusCode, json: () => response.json() };
  }

  async function cli(args: string[]): Promise<{ code: number; out: string; err: string }> {
    const out: string[] = [];
    const err: string[] = [];
    const code = await runCli(args, { stdout: (t) => out.push(t), stderr: (t) => err.push(t), openDatabase: () => shared(ctx.db), clock: ctx.clock });
    return { code, out: out.join(''), err: err.join('') };
  }

  async function entryDates(accountId: string): Promise<string[]> {
    const page = await get(`/entries?accountId=${accountId}&limit=50`);
    assert.equal(page.statusCode, 200, JSON.stringify(page.json()));
    return (page.json().data as Array<{ occurredAt: string }>).map((e) => e.occurredAt).sort();
  }

  async function runDue(asOf: string): Promise<any> {
    const response = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/run-due?asOf=${asOf}`, headers: ctx.headers });
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  }

  // --- the rent rule

  it('keeps a monthly rule on the day it started and returns to it after a short month', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-31', amountCents: -120000, category: 'Rent' });
    await runDue('2024-06-30');
    assert.deepEqual(await entryDates(account.id), ['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30', '2024-05-31', '2024-06-30']);
  });

  it('keeps the thirtieth through February and April', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-30', amountCents: -500, category: 'Rent' });
    await runDue('2024-05-31');
    assert.deepEqual(await entryDates(account.id), ['2024-01-30', '2024-02-29', '2024-03-30', '2024-04-30', '2024-05-30']);
  });

  it('takes the day of a rule that starts on a leap day as its day', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-02-29', amountCents: -500, category: 'Rent' });
    await runDue('2025-03-31');
    assert.deepEqual((await entryDates(account.id)).slice(-4), ['2024-12-29', '2025-01-29', '2025-02-28', '2025-03-29']);
  });

  it('follows the day of a new next run date after an edit, and runs one rule at a time the same way', async () => {
    const account = await createAccount(ctx);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-31', amountCents: -500, category: 'Rent' });
    await runDue('2024-03-15');
    const patched = await ctx.app.inject({ method: 'PATCH', url: `/recurring-rules/${rule.id}`, headers: ctx.headers, payload: { nextRunOn: '2024-05-31' } });
    assert.equal(patched.statusCode, 200, patched.body);
    const single = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run?asOf=2024-08-31`, headers: ctx.headers });
    assert.equal(single.statusCode, 200, single.body);
    assert.equal(single.json().nextRunOn, '2024-09-30');
    assert.deepEqual(await entryDates(account.id), ['2024-01-31', '2024-02-29', '2024-05-31', '2024-06-30', '2024-07-31', '2024-08-31']);
  });

  it('[keeps] daily and weekly rules are unchanged', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-02-26', amountCents: -100, category: 'Coffee' });
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'daily', nextRunOn: '2024-02-28', amountCents: -1, category: 'Tick' });
    await runDue('2024-03-04');
    assert.deepEqual(await entryDates(account.id), ['2024-02-26', '2024-02-28', '2024-02-29', '2024-03-01', '2024-03-02', '2024-03-03', '2024-03-04', '2024-03-04']);
  });

  // --- the travel budget

  async function travelBudget(): Promise<{ budgetId: string; eur: string; usd: string }> {
    const category = await createCategory(ctx, { name: 'Travel', kind: 'expense' });
    const budget = await createBudget(ctx, { categoryId: category.id, currency: 'EUR', amountCents: 500000, period: 'monthly', startsOn: '2024-06-01' });
    const eur = await createAccount(ctx, { currency: 'EUR' });
    const usd = await createAccount(ctx, { currency: 'USD' });
    return { budgetId: budget.id, eur: eur.id, usd: usd.id };
  }

  it('counts spend from an account in another currency at the rate of its day, in the budget currency', async () => {
    const { budgetId, eur, usd } = await travelBudget();
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 901000 });
    await createEntry(ctx, { accountId: eur, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-03' });
    await createEntry(ctx, { accountId: usd, amountCents: -20000, category: 'Travel', occurredAt: '2024-06-05' });
    const usage = await get(`/budgets/${budgetId}/usage?asOf=2024-06-15`);
    assert.equal(usage.statusCode, 200);
    assert.equal(usage.json().currency, 'EUR');
    assert.equal(usage.json().spentCents, 28020);
    assert.equal(usage.json().remainingCents, 471980);
    assert.equal(usage.json().ratio, 0.056);
  });

  it('uses the most recent rate on or before each entry date, not one rate for the period', async () => {
    const { budgetId, usd } = await travelBudget();
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-05-01', rateMicros: 900000 });
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-10', rateMicros: 950000 });
    await createEntry(ctx, { accountId: usd, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-05' });
    await createEntry(ctx, { accountId: usd, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-12' });
    const usage = await get(`/budgets/${budgetId}/usage?asOf=2024-06-15`);
    assert.equal(usage.json().spentCents, 18500);
  });

  it('converts through the other direction of the pair when only that one is stored', async () => {
    const { budgetId, usd } = await travelBudget();
    await createExchangeRate(ctx, { base: 'EUR', quote: 'USD', asOf: '2024-06-01', rateMicros: 1110000 });
    await createEntry(ctx, { accountId: usd, amountCents: -20000, category: 'Travel', occurredAt: '2024-06-05' });
    const usage = await get(`/budgets/${budgetId}/usage?asOf=2024-06-15`);
    assert.equal(usage.json().spentCents, 18018);
  });

  it('refuses the usage with exchange_rate_missing when an entry has no rate on or before its day', async () => {
    const { budgetId, usd } = await travelBudget();
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-10', rateMicros: 950000 });
    await createEntry(ctx, { accountId: usd, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-05' });
    const usage = await get(`/budgets/${budgetId}/usage?asOf=2024-06-15`);
    assert.equal(usage.statusCode, 422);
    assert.equal(usage.json().error.code, 'exchange_rate_missing');
    assert.deepEqual(usage.json().error.details, { from: 'USD', to: 'EUR', asOf: '2024-06-05' });
  });

  it('[keeps] a budget whose spend is all in its own currency is unchanged', async () => {
    const { budgetId, eur } = await travelBudget();
    await createEntry(ctx, { accountId: eur, amountCents: -12500, category: 'Travel', occurredAt: '2024-06-03' });
    await createEntry(ctx, { accountId: eur, amountCents: 999, category: 'Travel', occurredAt: '2024-06-04' });
    const usage = await get(`/budgets/${budgetId}/usage?asOf=2024-06-15`);
    assert.equal(usage.json().spentCents, 12500);
    assert.equal(usage.json().ratio, 0.025);
  });

  it('shows the same converted spend in the budgets report', async () => {
    const { eur, usd } = await travelBudget();
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 901000 });
    await createEntry(ctx, { accountId: eur, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-03' });
    await createEntry(ctx, { accountId: usd, amountCents: -20000, category: 'Travel', occurredAt: '2024-06-05' });
    const report = await cli(['budgets', '--as-of', '2024-06-15', '--format', 'json']);
    assert.equal(report.code, 0, report.err);
    const row = JSON.parse(report.out).rows.find((r: any) => r.category === 'Travel');
    assert.equal(row.currency, 'EUR');
    assert.equal(row.spentCents, 28020);
    assert.equal(row.remainingCents, 471980);
  });

  it('fails the budgets report when a rate is missing, naming the pair and the day', async () => {
    const { usd } = await travelBudget();
    await createEntry(ctx, { accountId: usd, amountCents: -20000, category: 'Travel', occurredAt: '2024-06-05' });
    const report = await cli(['budgets', '--as-of', '2024-06-15', '--format', 'json']);
    assert.equal(report.code, 1);
    assert.match(report.err, /Report failed/);
    assert.match(report.err, /USD\/EUR/);
    assert.match(report.err, /2024-06-05/);
  });

  // --- the conversion route

  it('converts through the inverse of a stored rate and reports the rate it used', async () => {
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 901000 });
    const direct = await get('/exchange-rates/convert?from=USD&to=EUR&amountCents=10000&asOf=2024-06-15');
    assert.equal(direct.json().convertedCents, 9010);
    const inverse = await get('/exchange-rates/convert?from=EUR&to=USD&amountCents=10000&asOf=2024-06-15');
    assert.equal(inverse.statusCode, 200, JSON.stringify(inverse.json()));
    assert.equal(inverse.json().rateMicros, 1109878);
    assert.equal(inverse.json().rateAsOf, '2024-06-01');
    assert.equal(inverse.json().convertedCents, 11099);
  });

  it('takes the most recent rate of either direction, and the stored direction on a tie', async () => {
    await createExchangeRate(ctx, { base: 'EUR', quote: 'USD', asOf: '2024-05-20', rateMicros: 1100000 });
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 901000 });
    const newerInverse = await get('/exchange-rates/convert?from=EUR&to=USD&amountCents=10000&asOf=2024-06-15');
    assert.equal(newerInverse.json().rateMicros, 1109878);
    assert.equal(newerInverse.json().rateAsOf, '2024-06-01');
    await createExchangeRate(ctx, { base: 'EUR', quote: 'USD', asOf: '2024-06-01', rateMicros: 1120000 });
    const tie = await get('/exchange-rates/convert?from=EUR&to=USD&amountCents=10000&asOf=2024-06-15');
    assert.equal(tie.json().rateMicros, 1120000);
    assert.equal(tie.json().convertedCents, 11200);
    const before = await get('/exchange-rates/convert?from=EUR&to=USD&amountCents=10000&asOf=2024-05-01');
    assert.equal(before.statusCode, 404);
  });

  // --- the cash flow report

  it('converts every entry into the requested currency at the rate of its day', async () => {
    const usd = await createAccount(ctx, { currency: 'USD' });
    const eur = await createAccount(ctx, { currency: 'EUR' });
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 900000 });
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-07-01', rateMicros: 950000 });
    await createEntry(ctx, { accountId: usd.id, amountCents: 300000, category: 'Salary', occurredAt: '2024-06-01' });
    await createEntry(ctx, { accountId: eur.id, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-05' });
    await createEntry(ctx, { accountId: usd.id, amountCents: -20000, category: 'Travel', occurredAt: '2024-07-03' });
    const report = await cli(['cashflow', '--currency', 'EUR', '--format', 'json']);
    assert.equal(report.code, 0, report.err);
    const rows = JSON.parse(report.out).rows;
    assert.deepEqual(rows.map((r: any) => [r.month, r.inflowCents, r.outflowCents, r.netCents, r.closingCents]), [
      ['2024-06', 270000, 10000, 260000, 260000],
      ['2024-07', 0, 19000, -19000, 241000],
    ]);
    const inUsd = await cli(['cashflow', '--currency', 'USD', '--format', 'json']);
    assert.deepEqual(JSON.parse(inUsd.out).rows.map((r: any) => [r.month, r.inflowCents, r.outflowCents]), [['2024-06', 300000, 11111], ['2024-07', 0, 20000]]);
  });

  it('refuses a cash flow over several currencies when no currency is requested, and keeps a single currency as it was', async () => {
    const usd = await createAccount(ctx, { currency: 'USD' });
    const eur = await createAccount(ctx, { currency: 'EUR' });
    await createEntry(ctx, { accountId: usd.id, amountCents: 300000, category: 'Salary', occurredAt: '2024-06-01' });
    const single = await cli(['cashflow', '--format', 'json']);
    assert.equal(single.code, 0, single.err);
    assert.deepEqual(JSON.parse(single.out).rows.map((r: any) => [r.month, r.inflowCents, r.netCents]), [['2024-06', 300000, 300000]]);
    await createEntry(ctx, { accountId: eur.id, amountCents: -10000, category: 'Travel', occurredAt: '2024-06-05' });
    const mixed = await cli(['cashflow', '--format', 'json']);
    assert.equal(mixed.code, 1);
    assert.match(mixed.err, /Report failed/);
    assert.match(mixed.err, /EUR/);
    assert.match(mixed.err, /USD/);
    assert.match(mixed.err, /--currency/);
  });

  it('fails the cash flow report when the requested currency has no rate for an entry day', async () => {
    const usd = await createAccount(ctx, { currency: 'USD' });
    await createEntry(ctx, { accountId: usd.id, amountCents: 300000, category: 'Salary', occurredAt: '2024-06-01' });
    const report = await cli(['cashflow', '--currency', 'EUR', '--format', 'json']);
    assert.equal(report.code, 1);
    assert.match(report.err, /USD\/EUR/);
    assert.match(report.err, /2024-06-01/);
  });
});
