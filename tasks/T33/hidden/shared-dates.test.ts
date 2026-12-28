import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openMemoryDatabase, queryAll, queryOne } from '../src/core/db.js';
import { migrations, runMigrations } from '../src/core/migrations.js';
import { budgetWindow } from '../src/report/index.js';
import { createAccount, createBudget, createCategory, createEntry, createRecurringRule, createTestApp, type TestContext } from '../test/helpers.js';

const srcDir = fileURLToPath(new URL('../src/', import.meta.url));

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path));
    else if (name.endsWith('.ts')) out.push(path);
  }
  return out;
}

describe('one date module', () => {
  it('exports the calendar helpers from src/shared/dates.ts with clamped month arithmetic', async () => {
    const dates = await import('../src/shared/dates.js');
    assert.equal(dates.isoDate(2024, 2, 30), '2024-03-01');
    assert.equal(dates.isoDate(2024, 13, 1), '2025-01-01');
    assert.equal(dates.addDays('2024-02-28', 2), '2024-03-01');
    assert.equal(dates.addDays('2024-01-01', -1), '2023-12-31');
    assert.equal(dates.addMonths('2024-01-31', 1), '2024-02-29');
    assert.equal(dates.addMonths('2024-01-31', 2), '2024-03-31');
    assert.equal(dates.addMonths('2024-11-30', 3), '2025-02-28');
    assert.equal(dates.daysBetween('2024-01-01', '2024-03-01'), 60);
    assert.equal(dates.daysBetween('2024-03-01', '2024-01-01'), -60);
    assert.deepEqual(dates.periodWindow('2024-01-15', 3, '2024-06-15'), { from: '2024-04-15', to: '2024-07-14' });
    assert.deepEqual(dates.periodWindow('2024-01-01', 1, '2023-06-01'), { from: '2024-01-01', to: '2024-01-31' });
    assert.equal(dates.nextOccurrence('2024-02-29', 'daily', 29), '2024-03-01');
    assert.equal(dates.nextOccurrence('2024-02-29', 'weekly', 29), '2024-03-07');
    assert.equal(dates.nextOccurrence('2024-02-29', 'monthly', 31), '2024-03-31');
    assert.equal(dates.nextOccurrence('2024-03-31', 'monthly', 31), '2024-04-30');
    assert.equal(dates.nextOccurrence('2024-04-30', 'monthly', 30), '2024-05-30');
  });

  it('keeps every Date computation in src/shared/dates.ts and removes the module-local copies', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(srcDir)) {
      const relative = file.slice(srcDir.length);
      if (relative === 'shared/dates.ts') continue;
      const source = readFileSync(file, 'utf8');
      for (const [index, line] of source.split('\n').entries()) {
        if (/Date\.UTC\(|getUTCDate\(|setUTCDate\(|\$\{[^}]*\}T00:00:00/.test(line)) offenders.push(`${relative}:${index + 1}: ${line.trim()}`);
      }
    }
    assert.deepEqual(offenders, []);
    assert.equal(existsSync(join(srcDir, 'modules/budgets/period.ts')), false, 'src/modules/budgets/period.ts is gone');
    assert.equal(existsSync(join(srcDir, 'modules/recurring-rules/cadence.ts')), false, 'src/modules/recurring-rules/cadence.ts is gone');
    const shared = readFileSync(join(srcDir, 'shared/dates.ts'), 'utf8').trimEnd().split('\n');
    assert.ok(shared.length <= 100, `src/shared/dates.ts has ${shared.length} lines; the budget is 100`);
  });
});

describe('monthly rules keep their anchor day', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('materializes a rule anchored on the 31st on the last day of short months and returns to the 31st', async () => {
    const account = await createAccount(ctx);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-31' });
    assert.equal(rule.anchorDay, 31);
    const run = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run?asOf=2024-05-01`, headers: ctx.headers });
    assert.equal(run.statusCode, 200, run.body);
    assert.equal(run.json().created, 4);
    assert.equal(run.json().nextRunOn, '2024-05-31');
    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}&limit=10`, headers: ctx.headers });
    assert.deepEqual(entries.json().data.map((row: { occurredAt: string }) => row.occurredAt).sort(), ['2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30']);
    const weekly = await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-02-27' });
    const weeklyRun = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${weekly.id}/run?asOf=2024-03-06`, headers: ctx.headers });
    assert.deepEqual([weeklyRun.json().created, weeklyRun.json().nextRunOn], [2, '2024-03-12']);
  });

  it('derives anchorDay from nextRunOn, refuses it as input, and fills it for existing rows by migration 19', async () => {
    const account = await createAccount(ctx);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-06-30' });
    assert.equal(rule.anchorDay, 30);
    const moved = await ctx.app.inject({ method: 'PATCH', url: `/recurring-rules/${rule.id}`, headers: ctx.headers, payload: { nextRunOn: '2024-07-15' } });
    assert.equal(moved.statusCode, 200, moved.body);
    assert.equal(moved.json().anchorDay, 15);
    const rejected = await ctx.app.inject({ method: 'PATCH', url: `/recurring-rules/${rule.id}`, headers: ctx.headers, payload: { anchorDay: 3 } });
    assert.equal(rejected.statusCode, 400);
    assert.equal(rejected.json().error.code, 'validation_error');

    const db = openMemoryDatabase();
    runMigrations(db, migrations.filter((m) => m.version < 19));
    db.exec(`INSERT INTO accounts (id, name, type, currency, allow_negative, created_at, updated_at) VALUES ('a1', 'A', 'asset', 'USD', 1, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z')`);
    db.exec(`INSERT INTO recurring_rules (id, account_id, amount_cents, category, memo, cadence, next_run_on, counterparty_id, active, last_run_on, run_count, created_at, updated_at) VALUES ('r1', 'a1', 100, 'c', NULL, 'monthly', '2024-01-31', NULL, 1, NULL, 0, '2024-01-01T00:00:00.000Z', '2024-01-01T00:00:00.000Z')`);
    const applied = runMigrations(db);
    assert.ok(applied.includes(19), 'migration 19 applies on top of the shipped ones');
    const columns = queryAll<{ name: string }>(db, 'PRAGMA table_info(recurring_rules)').map((c) => c.name);
    assert.ok(columns.includes('anchor_day'), 'recurring_rules.anchor_day exists');
    assert.equal(Number(queryOne<{ anchor_day: number }>(db, 'SELECT anchor_day FROM recurring_rules WHERE id = ?', ['r1'])?.anchor_day), 31);
    db.close();
  });

  it('[keeps] budget windows and the report window stay the same', async () => {
    const category = await createCategory(ctx, { name: 'Groceries', kind: 'expense' });
    const account = await createAccount(ctx);
    const budget = await createBudget(ctx, { categoryId: category.id, amountCents: 50000, period: 'quarterly', startsOn: '2024-01-15' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -12000, occurredAt: '2024-04-15' });
    await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -8000, occurredAt: '2024-04-14' });
    const usage = await ctx.app.inject({ method: 'GET', url: `/budgets/${budget.id}/usage`, headers: ctx.headers });
    assert.deepEqual(usage.json().period, { from: '2024-04-15', to: '2024-07-14' });
    assert.equal(usage.json().spentCents, 12000);
    assert.deepEqual(budgetWindow('2024-01-15', 'monthly', '2024-03-05'), { from: '2024-02-15', to: '2024-03-14' });
  });
});
