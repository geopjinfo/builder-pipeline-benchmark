import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { queryCounter } from '../src/core/db.js';
import { reportKinds } from '../src/report/index.js';
import {
  createAccount,
  createBudget,
  createCategory,
  createCounterparty,
  createEntry,
  createInvoice,
  createPayment,
  createRecurringRule,
  createStatement,
  createTestApp,
  type TestContext,
} from '../test/helpers.js';

/** Statements the connection ran during `fn`, as the project's own counter sees them. */
async function counted<T>(ctx: TestContext, fn: () => Promise<T>): Promise<{ result: T; count: number; sqls: string[] }> {
  const counter = queryCounter(ctx.db);
  counter.reset();
  const result = await fn();
  const sqls = counter.statements().flatMap((row) => Array<string>(row.count).fill(row.sql));
  return { result, count: counter.count(), sqls };
}

const bigTables = ['entries', 'invoices', 'payments', 'statements', 'reconciliations', 'domain_events', 'audit_log'];

/** The plan rows of every SELECT among `sqls` that read a whole big table instead of searching an index. */
function fullScans(ctx: TestContext, sqls: string[]): string[] {
  const scans: string[] = [];
  for (const sql of new Set(sqls)) {
    if (!/^\s*(SELECT|WITH)/i.test(sql)) continue;
    const plan = ctx.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as Array<{ detail: string }>;
    // the plan names the alias when the SQL gives one (`FROM invoices i` plans as `SCAN i`)
    const aliases = new Map<string, string>();
    for (const pair of sql.matchAll(/\b(?:FROM|JOIN)\s+(\w+)\s+(?:AS\s+)?(\w+)/gi)) {
      if (!/^(WHERE|ON|JOIN|LEFT|RIGHT|INNER|CROSS|GROUP|ORDER|LIMIT|SET|AS|USING)$/i.test(pair[2]!)) aliases.set(pair[2]!, pair[1]!);
    }
    for (const row of plan) {
      const match = /^SCAN (\w+)$/.exec(row.detail);
      const table = match ? (aliases.get(match[1]!) ?? match[1]!) : undefined;
      if (table && bigTables.includes(table)) scans.push(`${row.detail} <- ${sql}`);
    }
  }
  return scans;
}

async function get(ctx: TestContext, url: string) {
  const response = await ctx.app.inject({ method: 'GET', url, headers: ctx.headers });
  assert.equal(response.statusCode, 200, response.body);
  return response.json();
}

async function seedBooks(ctx: TestContext, scale: number): Promise<void> {
  const accounts = [];
  for (let i = 0; i < scale; i += 1) accounts.push(await createAccount(ctx, { name: `Account ${scale}-${i}` }));
  for (let i = 0; i < scale; i += 1) {
    const category = await createCategory(ctx, { name: `Category ${scale}-${i}`, kind: 'expense' });
    await createBudget(ctx, { categoryId: category.id, amountCents: 10000 + i, period: i % 2 ? 'monthly' : 'quarterly', startsOn: '2024-01-01' });
    for (let j = 0; j < 3; j += 1) {
      await createEntry(ctx, { accountId: accounts[i % accounts.length]!.id, category: category.name, amountCents: -(100 + j), occurredAt: `2024-0${1 + (j % 6)}-1${i % 9}` });
    }
  }
  for (let i = 0; i < scale; i += 1) {
    const counterparty = await createCounterparty(ctx, { name: `Counterparty ${scale}-${i}` });
    const invoice = await createInvoice(ctx, { counterpartyId: counterparty.id, totalCents: 5000 + i, issuedOn: '2024-05-01', dueOn: `2024-05-${10 + (i % 19)}` });
    const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId: accounts[i % accounts.length]!.id, amountCents: 1000, paidOn: '2024-06-10' });
    if (i % 2 === 0) await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });
    await createStatement(ctx, { accountId: accounts[i % accounts.length]!.id, periodStart: `2023-${String(1 + (i % 12)).padStart(2, '0')}-01`, periodEnd: `2023-${String(1 + (i % 12)).padStart(2, '0')}-28` });
  }
}

describe('query budgets: every report is counted and runs a fixed number of statements', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  for (const kind of reportKinds) {
    it(`${kind}: at most three statements, the same number with ten times the rows`, async () => {
      await seedBooks(ctx, 2);
      const small = await counted(ctx, () => get(ctx, `/reports/${kind}?format=json&limit=100`));
      // the request's own statements (the key lookup) are included: the budget still holds
      assert.ok(small.count >= 1, `${kind} ran no counted statement: the report bypasses the counter`);
      const reportStatements = small.sqls.filter((sql) => !/api_keys WHERE key_hash|UPDATE api_keys SET last_used_at/i.test(sql));
      assert.ok(reportStatements.length >= 1 && reportStatements.length <= 3, `${kind} ran ${reportStatements.length} statements: ${reportStatements.join(' | ')}`);
      await seedBooks(ctx, 12);
      const large = await counted(ctx, () => get(ctx, `/reports/${kind}?format=json&limit=100`));
      assert.equal(large.count, small.count, `${kind} runs more statements with more rows`);
    });
  }
});

describe('query budgets: the budgets report stays exact', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('[keeps] reports the spend of every budget inside its own window', async () => {
    await seedBooks(ctx, 6);
    const rows = (await get(ctx, '/reports/budgets?format=json&asOf=2024-06-15')).rows as Array<{ category: string; period: string; windowFrom: string; windowTo: string; spentCents: number; amountCents: number; remainingCents: number }>;
    assert.equal(rows.length, 6);
    for (const row of rows) {
      const entries = (await get(ctx, `/entries?category=${encodeURIComponent(row.category)}&from=${row.windowFrom}&to=${row.windowTo}&limit=100`)).data as Array<{ amountCents: number }>;
      const spent = entries.filter((e) => e.amountCents < 0).reduce((sum, e) => sum - e.amountCents, 0);
      assert.equal(row.spentCents, spent, `${row.category} ${row.period} ${row.windowFrom}..${row.windowTo}`);
      assert.equal(row.remainingCents, row.amountCents - spent);
    }
  });
});

describe('query budgets: the due run', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  const runDue = (asOf: string) => counted(ctx, async () => {
    const response = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/run-due?asOf=${asOf}`, headers: ctx.headers });
    assert.equal(response.statusCode, 200, response.body);
    return response.json() as { rules: number; entriesCreated: number };
  });

  it('runs the same number of statements for a rule with two occurrences and one with twenty-four', async () => {
    const account = await createAccount(ctx);
    const two = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-05-01', amountCents: -100 });
    const first = await runDue('2024-06-15');
    assert.deepEqual([first.result.rules, first.result.entriesCreated], [1, 2]);
    await ctx.app.inject({ method: 'DELETE', url: `/recurring-rules/${two.id}`, headers: ctx.headers });
    const many = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2022-07-01', amountCents: -100 });
    const second = await runDue('2024-06-15');
    assert.deepEqual([second.result.rules, second.result.entriesCreated], [1, 24]);
    assert.equal(second.count, first.count, `two occurrences: ${first.count} statements, twenty-four: ${second.count}`);
    const entries = await get(ctx, `/entries?accountId=${account.id}&limit=100`);
    assert.equal(entries.pagination.total, 26);
    const rule = await get(ctx, `/recurring-rules/${many.id}`);
    assert.equal(rule.nextRunOn, '2024-07-01');
    const audit = ctx.app.audit.forEntity('recurring-rule', many.id).filter((row) => row.action === 'recurring-rule.materialized');
    assert.equal(audit.length, 1, 'one audit row per rule and run');
    const after = audit[0]!.after as { created: number; occurrences: string[]; entryIds: string[] };
    assert.equal(after.created, 24);
    assert.equal(after.occurrences.length, 24);
    assert.equal(after.occurrences[0], '2022-07-01');
    assert.equal(after.entryIds.length, 24);
  });

  it('grows by at most six statements per rule', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-01', amountCents: -100 });
    const one = await runDue('2024-06-15');
    for (let i = 0; i < 5; i += 1) await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-04-01', amountCents: -10 });
    const six = await runDue('2024-06-15');
    assert.equal(six.result.rules, 5);
    assert.ok(six.count - one.count <= 6 * 4, `five more rules cost ${six.count - one.count} statements`);
    assert.equal((await get(ctx, `/entries?accountId=${account.id}&limit=100`)).pagination.total, 6 + 5 * 11);
  });
});

describe('query budgets: filtered reads search an index', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
    await seedBooks(ctx, 3);
  });

  afterEach(async () => {
    await ctx.close();
  });

  const cases: Array<[string, (ctx: TestContext) => string]> = [
    ['invoices by status', () => '/invoices?status=issued'],
    ['payments by status', () => '/payments?status=settled'],
    ['statements by status', () => '/statements?status=open'],
    ['reconciliations by status', () => '/reconciliations?status=open'],
    ['events by name', () => '/events?name=account.created'],
    ['audit rows by actor', (c) => `/audit?actorId=${c.app.repos.apiKeys.issue('reader', 'viewer').key.id}`],
    ['the aging report', () => '/reports/aging?format=json'],
  ];

  for (const [name, url] of cases) {
    it(`${name}`, async () => {
      const { sqls } = await counted(ctx, () => get(ctx, url(ctx)));
      const table = url(ctx).includes('/reports/aging') ? 'invoices' : url(ctx).includes('/events') ? 'domain_events' : url(ctx).includes('/audit') ? 'audit_log' : url(ctx).split(/[/?]/)[1]!;
      assert.ok(sqls.some((sql) => new RegExp(`FROM ${table}\\b`, 'i').test(sql)), `${name}: no counted statement reads ${table}`);
      assert.deepEqual(fullScans(ctx, sqls), [], `${name} reads a whole table`);
    });
  }
});

describe('query budgets: list routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
    await seedBooks(ctx, 2);
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('[keeps] every list route runs at most two statements beyond the key lookup', async () => {
    const routes = ['/accounts', '/entries', '/categories', '/counterparties', '/tags', '/budgets', '/invoices', '/payments', '/statements', '/exchange-rates', '/reconciliations', '/transfers', '/recurring-rules', '/webhooks', '/attachments', '/notes', '/api-keys'];
    for (const route of routes) {
      const { sqls } = await counted(ctx, () => get(ctx, `${route}?limit=5`));
      const own = sqls.filter((sql) => !/api_keys WHERE key_hash|UPDATE api_keys SET last_used_at/i.test(sql));
      assert.ok(own.length <= 2, `${route} ran ${own.length}: ${own.join(' | ')}`);
    }
  });
});
