import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase, type Database } from '../src/api/db.js';
import { runMigrations } from '../src/api/migrations.js';
import { runCli } from '../src/report/cli.js';
import { categoryTotals, monthlySummary, topAccounts } from '../src/report/queries.js';
import { createManualClock } from '../src/shared/clock.js';
import { seedLedger } from '../test/helpers.js';

const euro = '33333333-3333-4333-8333-333333333333';

function mixedDatabase(): Database {
  const db = openMemoryDatabase();
  runMigrations(db);
  seedLedger(db);
  const now = '2024-06-01T00:00:00.000Z';
  db.prepare('INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(euro, 'Euro Wallet', 'asset', 'EUR', now, now);
  const insert = db.prepare(
    'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  insert.run('00000000-0000-4000-8000-000000000201', euro, 50000, 'salary', null, '2024-05-03', now, now);
  insert.run('00000000-0000-4000-8000-000000000202', euro, -1250, 'dining', null, '2024-05-20', now, now);
  return db;
}

function usdOnlyDatabase(): Database {
  const db = openMemoryDatabase();
  runMigrations(db);
  seedLedger(db);
  return db;
}

function capture(open: () => Database) {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (text: string) => out.push(text),
      stderr: (text: string) => err.push(text),
      openDatabase: open,
      clock: createManualClock(new Date('2024-07-01T00:00:00.000Z')),
    },
  };
}

describe('reports over more than one currency', () => {
  it('filters the monthly summary by currency', () => {
    const db = mixedDatabase();
    const usd = monthlySummary(db, { currency: 'USD' });
    assert.deepEqual(usd.find((row) => row.month === '2024-05'), { month: '2024-05', incomeCents: 300000, expenseCents: 131499, netCents: 168501, entryCount: 4 });
    const eur = monthlySummary(db, { currency: 'EUR' });
    assert.deepEqual(eur, [{ month: '2024-05', incomeCents: 50000, expenseCents: 1250, netCents: 48750, entryCount: 2 }]);
    db.close();
  });

  it('filters the category totals by currency and computes shares within it', () => {
    const db = mixedDatabase();
    const eur = categoryTotals(db, { currency: 'EUR' });
    assert.deepEqual(eur.map((row) => [row.category, row.totalCents, row.entryCount]), [['salary', 50000, 1], ['dining', -1250, 1]]);
    assert.ok(Math.abs((eur[0]?.shareOfTotal ?? 0) - 50000 / 51250) < 1e-9);
    const usd = categoryTotals(db, { currency: 'USD' });
    assert.equal(usd.find((row) => row.category === 'dining')?.totalCents, -17500);
    db.close();
  });

  it('refuses a monthly report over mixed currencies without --currency', async () => {
    const { io, out, err } = capture(mixedDatabase);
    const code = await runCli(['monthly'], io);
    assert.equal(code, 1);
    assert.deepEqual(out, []);
    assert.equal(err.join(''), 'Report failed: entries in more than one currency (EUR, USD); use --currency\n');
  });

  it('refuses a categories report over mixed currencies without --currency', async () => {
    const { io, out, err } = capture(mixedDatabase);
    const code = await runCli(['categories', '--format', 'json'], io);
    assert.equal(code, 1);
    assert.deepEqual(out, []);
    assert.match(err.join(''), /entries in more than one currency \(EUR, USD\); use --currency/);
  });

  it('[keeps] still renders the accounts report over mixed currencies without --currency', async () => {
    const { io, out, err } = capture(mixedDatabase);
    const code = await runCli(['accounts', '--format', 'json'], io);
    assert.equal(code, 0, err.join(''));
    const body = JSON.parse(out.join('')) as { rows: Array<{ name: string; currency: string }> };
    assert.deepEqual(body.rows.map((row) => row.currency).sort(), ['EUR', 'USD', 'USD']);
  });

  it('[keeps] renders a single-currency ledger without --currency as before', async () => {
    const { io, out, err } = capture(usdOnlyDatabase);
    const code = await runCli(['monthly'], io);
    assert.equal(code, 0, err.join(''));
    const text = out.join('');
    assert.match(text, /^Monthly summary\nPeriod: all time\nGenerated: 2024-07-01T00:00:00.000Z\n\n/);
    assert.doesNotMatch(text, /Currency:/);
    assert.match(text, /Entries: +9\n/);
  });

  it('prints a Currency line and counts one currency in the monthly text report', async () => {
    const { io, out, err } = capture(mixedDatabase);
    const code = await runCli(['monthly', '--currency', 'eur'], io);
    assert.equal(code, 0, err.join(''));
    const lines = out.join('').split('\n');
    assert.equal(lines[0], 'Monthly summary');
    assert.equal(lines[1], 'Currency: EUR');
    assert.equal(lines[2], 'Period: all time');
    assert.match(out.join(''), /May 2024 +500\.00 +12\.50 +\+487\.50 +2\n/);
    assert.match(out.join(''), /Months: +1\n/);
  });

  it('carries the currency in the json meta and filters the rows', async () => {
    const { io, out } = capture(mixedDatabase);
    const code = await runCli(['categories', '--currency', 'EUR', '--format', 'json'], io);
    assert.equal(code, 0);
    const body = JSON.parse(out.join('')) as { meta: { currency?: string }; rows: Array<{ category: string }> };
    assert.equal(body.meta.currency, 'EUR');
    assert.deepEqual(body.rows.map((row) => row.category), ['salary', 'dining']);
  });

  it('filters the csv categories report by currency', async () => {
    const { io, out } = capture(mixedDatabase);
    const code = await runCli(['categories', '--currency', 'USD', '--format', 'csv'], io);
    assert.equal(code, 0);
    const lines = out.join('').trim().split('\n');
    assert.equal(lines[0], 'category,total_cents,entry_count,share_of_total');
    assert.ok(lines.some((line) => line.startsWith('salary,900000,3,')));
    assert.ok(lines.some((line) => line.startsWith('dining,-17500,2,')));
  });

  it('judges the mix inside the selected period only', async () => {
    const db = mixedDatabase();
    // the EUR entries are in May 2024; April has USD only
    assert.deepEqual(monthlySummary(db, { from: '2024-04', to: '2024-04' }).map((row) => row.month), ['2024-04']);
    assert.throws(() => monthlySummary(db, { from: '2024-05', to: '2024-05' }), /entries in more than one currency \(EUR, USD\)/);
    const { io, out } = capture(() => db);
    assert.equal(await runCli(['categories', '--from', '2024-04', '--to', '2024-04', '--format', 'json'], io), 0);
    assert.equal((JSON.parse(out.join('')) as { rows: unknown[] }).rows.length, 3);
  });

  it('renders an empty report for a currency without accounts', async () => {
    const { io, out } = capture(mixedDatabase);
    const code = await runCli(['monthly', '--currency', 'GBP'], io);
    assert.equal(code, 0);
    assert.match(out.join(''), /Currency: GBP\n/);
    assert.match(out.join(''), /No entries found for the selected period\./);
    const db = mixedDatabase();
    assert.deepEqual(topAccounts(db, { limit: 10, currency: 'GBP' }), []);
    db.close();
  });
});
