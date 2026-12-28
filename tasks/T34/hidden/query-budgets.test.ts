import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { queryCounter, type Database } from '../src/core/db.js';
import { budgetVsActual } from '../src/report/finance-queries.js';
import { createAccount, createBudget, createCategory, createCounterparty, createEntry, createRecurringRule, createTestApp, createWebhook, type TestContext } from '../test/helpers.js';

const actor = { kind: 'system' as const, id: 'budget-test' };

/** Counts statement executions of code that uses `db.prepare` directly (the report module). */
function countingDb(db: Database): { db: Database; executions: () => number } {
  let executions = 0;
  const proxy = new Proxy(db, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === 'prepare') {
        return (sql: string) => {
          const statement = target.prepare(sql);
          return new Proxy(statement, {
            get(st, method) {
              const fn = Reflect.get(st, method, st);
              if (method === 'all' || method === 'get' || method === 'run') {
                return (...args: unknown[]) => {
                  executions += 1;
                  return (fn as (...a: unknown[]) => unknown).apply(st, args);
                };
              }
              return typeof fn === 'function' ? (fn as () => unknown).bind(st) : fn;
            },
          });
        };
      }
      return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
    },
  });
  return { db: proxy, executions: () => executions };
}

describe('query budgets', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('runs the due rules within 1 + rules x (2 + 2 x occurrences) statements and counts every occurrence once', async () => {
    const account = await createAccount(ctx, { allowNegative: true });
    const rules = [];
    for (let i = 0; i < 4; i += 1) rules.push(await createRecurringRule(ctx, { accountId: account.id, cadence: 'daily', nextRunOn: '2024-06-10', category: `R${i}` }));
    const counter = queryCounter(ctx.db);
    counter.reset();
    const result = ctx.app.services.recurringRules.runDue('2024-06-15', actor, null);
    const statements = counter.count();
    assert.deepEqual([result.rules, result.entriesCreated], [4, 24]);
    const budget = 1 + 4 * (2 + 2 * 6);
    assert.ok(statements <= budget, `run-due used ${statements} statements; the budget for 4 rules with 6 occurrences each is ${budget}:\n${counter.statements().map((s) => `${s.count}x ${s.sql.slice(0, 90)}`).join('\n')}`);
    for (const rule of rules) {
      const after = (await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${rule.id}`, headers: ctx.headers })).json();
      assert.deepEqual([after.nextRunOn, after.lastRunOn, after.runCount], ['2024-06-16', '2024-06-15', 6]);
    }
    const audit = (await ctx.app.inject({ method: 'GET', url: `/audit/recurring-rule/${rules[0]!.id}`, headers: ctx.headers })).json().data;
    assert.equal(audit.filter((row: { action: string }) => row.action === 'recurring-rule.materialized').length, 6);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}&limit=100`, headers: ctx.headers })).json().pagination.total, 24);
  });

  it('materializes a rule in one transaction, so a failure midway leaves no entry and does not advance the rule', async () => {
    const account = await createAccount(ctx, { allowNegative: true });
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'daily', nextRunOn: '2024-06-10' });
    ctx.db.exec("CREATE TRIGGER block_june_13 BEFORE INSERT ON entries WHEN NEW.occurred_at = '2024-06-13' BEGIN SELECT RAISE(ABORT, 'storage refused the row'); END");
    const run = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run?asOf=2024-06-15`, headers: ctx.headers });
    assert.equal(run.statusCode, 500);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers })).json().pagination.total, 0);
    const after = (await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${rule.id}`, headers: ctx.headers })).json();
    assert.deepEqual([after.nextRunOn, after.runCount, after.lastRunOn], ['2024-06-10', 0, null]);
    ctx.db.exec('DROP TRIGGER block_june_13');
    const again = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run?asOf=2024-06-15`, headers: ctx.headers });
    assert.equal(again.json().created, 6);
  });

  it('dispatches webhooks within 3 + events + webhooks + 2 x deliveries statements', async () => {
    ctx.app.services.webhooks.setTransport(async (request) => ({ status: request.url.includes('flaky') ? 500 : 200 }));
    const hooks = [await createWebhook(ctx, { url: 'https://a.example.test/hook', events: ['counterparty.created'] }), await createWebhook(ctx, { url: 'https://b.example.test/hook', events: ['counterparty.created'] }), await createWebhook(ctx, { url: 'https://flaky.example.test/hook', events: ['counterparty.created'] })];
    await ctx.app.services.webhooks.dispatchPending(100, actor, null); // drains the webhook.created events
    for (let i = 0; i < 4; i += 1) await createCounterparty(ctx);
    const counter = queryCounter(ctx.db);
    counter.reset();
    const result = await ctx.app.services.webhooks.dispatchPending(100, actor, null);
    const statements = counter.count();
    assert.deepEqual(result, { events: 4, deliveries: 12, delivered: 8, failed: 4 });
    const budget = 3 + 4 + 3 + 2 * 12;
    assert.ok(statements <= budget, `dispatch used ${statements} statements; the budget for 4 events, 3 webhooks and 12 deliveries is ${budget}:\n${counter.statements().map((s) => `${s.count}x ${s.sql.slice(0, 90)}`).join('\n')}`);
    const flaky = (await ctx.app.inject({ method: 'GET', url: `/webhooks/${hooks[2]!.id}`, headers: ctx.headers })).json();
    assert.equal(flaky.failureCount, 4);
    const good = (await ctx.app.inject({ method: 'GET', url: `/webhooks/${hooks[0]!.id}`, headers: ctx.headers })).json();
    assert.equal(good.failureCount, 0);
    assert.equal(good.lastDeliveredAt, '2024-06-15T12:00:00.000Z');
    const deliveries = (await ctx.app.inject({ method: 'GET', url: `/webhooks/${hooks[2]!.id}/deliveries`, headers: ctx.headers })).json().data;
    assert.equal(deliveries.length, 4);
    assert.deepEqual([deliveries[0].status, deliveries[0].attempts, deliveries[0].lastError], ['failed', 1, 'HTTP 500']);
    assert.equal(ctx.app.events.unpublished().length, 0);
  });

  it('computes budget versus actual in at most two statement executions for any number of budgets', async () => {
    const account = await createAccount(ctx, { allowNegative: true });
    for (let i = 0; i < 6; i += 1) {
      const category = await createCategory(ctx, { name: `Cat ${i}`, kind: 'expense' });
      await createBudget(ctx, { categoryId: category.id, amountCents: 10000, period: 'monthly', startsOn: '2024-01-01' });
      await createEntry(ctx, { accountId: account.id, category: `Cat ${i}`, amountCents: -(i + 1) * 100, occurredAt: '2024-06-05' });
      await createEntry(ctx, { accountId: account.id, category: `Cat ${i}`, amountCents: -5000, occurredAt: '2024-05-05' });
    }
    const counting = countingDb(ctx.db);
    const rows = budgetVsActual(counting.db as never, '2024-06-15');
    assert.ok(counting.executions() <= 2, `budgetVsActual executed ${counting.executions()} statements for 6 budgets; the budget is 2`);
    assert.equal(rows.length, 6);
    assert.deepEqual(rows.map((row) => row.spentCents), [100, 200, 300, 400, 500, 600]);
    assert.deepEqual(rows.map((row) => row.category), ['Cat 0', 'Cat 1', 'Cat 2', 'Cat 3', 'Cat 4', 'Cat 5']);
    assert.equal(rows[0]!.remainingCents, 9900);
  });

  it('records the three budgets in CONVENTIONS.md section 6', () => {
    const doc = readFileSync(fileURLToPath(new URL('../docs/CONVENTIONS.md', import.meta.url)), 'utf8');
    const section = doc.slice(doc.indexOf('## 6.'), doc.indexOf('## 7.'));
    assert.match(section, /run-due/);
    assert.match(section, /dispatch/);
    assert.match(section, /budget/i);
  });
});
