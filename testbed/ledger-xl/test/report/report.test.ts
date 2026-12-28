import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { openMemoryDatabase, type Database } from '../../src/core/db.js';
import { runMigrations } from '../../src/core/migrations.js';
import { categoryTotals, monthlySummary, topAccounts } from '../../src/report/queries.js';
import { formatMoney, formatMonth, formatSignedMoney, renderCsv, renderReport, renderTable, truncate } from '../../src/report/report.js';
import type { ReportMeta } from '../../src/report/report.js';
import { seedLedger } from '../helpers.js';

const meta: ReportMeta = { generatedAt: '2024-07-01T00:00:00.000Z', database: 'test.db' };

describe('report queries', () => {
  let db: Database;

  before(() => {
    db = openMemoryDatabase();
    runMigrations(db);
    seedLedger(db);
  });

  after(() => {
    db.close();
  });

  it('summarises by month', () => {
    const rows = monthlySummary(db);
    assert.deepEqual(rows.map((row) => row.month), ['2024-04', '2024-05', '2024-06']);
    assert.deepEqual(rows[0], { month: '2024-04', incomeCents: 300000, expenseCents: 124550, netCents: 175450, entryCount: 3 });
  });

  it('limits the month range', () => {
    const rows = monthlySummary(db, { from: '2024-05', to: '2024-05' });
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.entryCount, 4);
  });

  it('totals by category with shares', () => {
    const rows = categoryTotals(db);
    assert.equal(rows[0]?.category, 'salary');
    assert.equal(rows[0]?.totalCents, 900000);
    const shares = rows.reduce((sum, row) => sum + row.shareOfTotal, 0);
    assert.ok(Math.abs(shares - 1) < 1e-9);
    const dining = rows.find((row) => row.category === 'dining');
    assert.equal(dining?.totalCents, -17500);
    assert.equal(dining?.entryCount, 2);
  });

  it('ranks accounts by absolute balance', () => {
    const rows = topAccounts(db, { limit: 10 });
    assert.deepEqual(rows.map((row) => row.name), ['Checking', 'Credit Card']);
    assert.equal(rows[0]?.balanceCents, 655450);
    assert.equal(rows[1]?.balanceCents, -26499);
    assert.equal(topAccounts(db, { limit: 1 }).length, 1);
    assert.equal(topAccounts(db, { limit: 10, currency: 'EUR' }).length, 0);
  });

  it('includes accounts without entries in range', () => {
    const rows = topAccounts(db, { limit: 10, from: '2024-06', to: '2024-06' });
    assert.equal(rows.length, 2);
    assert.equal(rows[0]?.balanceCents, 300000);
    assert.equal(rows[1]?.entryCount, 1);
  });
});

describe('report rendering', () => {
  it('formats money and months', () => {
    assert.equal(formatMoney(123456789), '1,234,567.89');
    assert.equal(formatMoney(-5), '-0.05');
    assert.equal(formatMoney(100, 'EUR'), '1.00 EUR');
    assert.equal(formatSignedMoney(250), '+2.50');
    assert.equal(formatMonth('2024-02'), 'February 2024');
    assert.equal(formatMonth('garbage'), 'garbage');
    assert.equal(truncate('abcdef', 4), 'abc…');
  });

  it('renders aligned tables', () => {
    const table = renderTable(
      [
        { header: 'Name', align: 'left' },
        { header: 'Amount', align: 'right' },
      ],
      [
        ['Rent', '1,200.00'],
        ['Groceries', '45.50'],
      ],
    );
    assert.deepEqual(table.split('\n'), [
      'Name         Amount',
      '---------  --------',
      'Rent       1,200.00',
      'Groceries     45.50',
    ]);
  });

  it('escapes csv cells', () => {
    const csv = renderCsv(['a', 'b'], [['plain', 'has,comma'], ['quote"d', 5]]);
    assert.equal(csv, 'a,b\nplain,"has,comma"\n"quote""d",5');
  });

  it('renders the monthly report as text with totals', () => {
    const text = renderReport(
      {
        kind: 'monthly',
        meta: { ...meta, from: '2024-04', to: '2024-05' },
        rows: [
          { month: '2024-04', incomeCents: 300000, expenseCents: 124550, netCents: 175450, entryCount: 3 },
          { month: '2024-05', incomeCents: 300000, expenseCents: 131499, netCents: 168501, entryCount: 4 },
        ],
      },
      'text',
    );
    assert.match(text, /^Monthly summary\nPeriod: April 2024 to May 2024/);
    assert.match(text, /April 2024\s+3,000\.00\s+1,245\.50\s+\+1,754\.50\s+3/);
    assert.match(text, /Total income: {3}6,000\.00/);
    assert.match(text, /Average net: {4}\+1,719\.76/);
  });

  it('renders json with computed totals', () => {
    const json = JSON.parse(
      renderReport(
        {
          kind: 'categories',
          meta,
          rows: [
            { category: 'salary', totalCents: 900000, entryCount: 3, shareOfTotal: 0.75 },
            { category: 'rent', totalCents: -240000, entryCount: 2, shareOfTotal: 0.2 },
          ],
        },
        'json',
      ),
    );
    assert.equal(json.kind, 'categories');
    assert.deepEqual(json.totals, { categories: 2, inflowCents: 900000, outflowCents: -240000, entryCount: 5 });
    assert.equal(json.rows[1].shareOfTotal, 0.2);
  });

  it('renders the accounts report in every format', () => {
    const report = {
      kind: 'accounts' as const,
      meta: { ...meta, limit: 5, currency: 'USD' },
      rows: [
        { accountId: 'a1', name: 'Checking', type: 'asset', currency: 'USD', balanceCents: 655450, entryCount: 6 },
        { accountId: 'a2', name: 'Card', type: 'liability', currency: 'USD', balanceCents: -26499, entryCount: 3 },
      ],
    };
    const text = renderReport(report, 'text');
    assert.match(text, /Currency: USD/);
    assert.match(text, /1 {2}Checking {2}asset {6}6,554\.50 USD {8}6/);
    assert.match(text, /Accounts shown: 2 \(limit 5\)/);
    assert.match(text, /Liability total: -264\.99/);

    const csv = renderReport(report, 'csv');
    assert.equal(csv.split('\n')[0], 'rank,account_id,name,type,currency,balance_cents,entry_count');
    assert.equal(csv.split('\n')[2], '2,a2,Card,liability,USD,-26499,3');

    const json = JSON.parse(renderReport(report, 'json'));
    assert.equal(json.totals.balanceCents, 628951);
  });

  it('prints a notice for empty reports', () => {
    assert.match(renderReport({ kind: 'monthly', meta, rows: [] }, 'text'), /No entries found/);
    assert.match(renderReport({ kind: 'categories', meta, rows: [] }, 'text'), /No categorised entries/);
    assert.match(renderReport({ kind: 'accounts', meta, rows: [] }, 'text'), /No accounts found/);
    assert.equal(renderReport({ kind: 'monthly', meta, rows: [] }, 'csv'), 'month,income_cents,expense_cents,net_cents,entry_count');
  });
});
