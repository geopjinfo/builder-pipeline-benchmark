import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { runMigrations } from '../src/api/migrations.js';
import { categoryTotals, monthlySummary, topAccounts } from '../src/report/queries.js';
import { contentTypeFor, renderReport, reportTitle, type Report, type ReportMeta } from '../src/report/report.js';
import { seedLedger } from '../test/helpers.js';

const meta: ReportMeta = { generatedAt: '2024-07-01T00:00:00.000Z', database: 'test.db' };

// Captured from the code before the split; every output must stay byte-for-byte identical.
const expected: Record<string, Record<string, string>> = {
  "monthly": {
    "text": "Monthly summary\nPeriod: April 2024 to June 2024\nGenerated: 2024-07-01T00:00:00.000Z\n\nMonth         Income  Expenses        Net  Entries\n----------  --------  --------  ---------  -------\nApril 2024  3,000.00  1,245.50  +1,754.50        3\nMay 2024    3,000.00  1,314.99  +1,685.01        4\nJune 2024   3,000.00    150.00  +2,850.00        2\n\nTotal income:   9,000.00\nTotal expenses: 2,710.49\nNet:            +6,289.51\nEntries:        9\nMonths:         3\nAverage net:    +2,096.50",
    "json": "{\n  \"kind\": \"monthly\",\n  \"meta\": {\n    \"generatedAt\": \"2024-07-01T00:00:00.000Z\",\n    \"database\": \"test.db\",\n    \"from\": \"2024-04\",\n    \"to\": \"2024-06\"\n  },\n  \"totals\": {\n    \"incomeCents\": 900000,\n    \"expenseCents\": 271049,\n    \"netCents\": 628951,\n    \"entryCount\": 9,\n    \"months\": 3\n  },\n  \"rows\": [\n    {\n      \"month\": \"2024-04\",\n      \"incomeCents\": 300000,\n      \"expenseCents\": 124550,\n      \"netCents\": 175450,\n      \"entryCount\": 3\n    },\n    {\n      \"month\": \"2024-05\",\n      \"incomeCents\": 300000,\n      \"expenseCents\": 131499,\n      \"netCents\": 168501,\n      \"entryCount\": 4\n    },\n    {\n      \"month\": \"2024-06\",\n      \"incomeCents\": 300000,\n      \"expenseCents\": 15000,\n      \"netCents\": 285000,\n      \"entryCount\": 2\n    }\n  ]\n}",
    "csv": "month,income_cents,expense_cents,net_cents,entry_count\n2024-04,300000,124550,175450,3\n2024-05,300000,131499,168501,4\n2024-06,300000,15000,285000,2"
  },
  "categories": {
    "text": "Totals by category\nPeriod: all time\nGenerated: 2024-07-01T00:00:00.000Z\n\nCategory       Total  Entries  Share\n---------  ---------  -------  -----\nsalary     +9,000.00        3  76.9%\nrent       -2,400.00        2  20.5%\ndining       -175.00        2   1.5%\ngroceries    -135.49        2   1.2%\n\nCategories:       4\nInflow total:     9,000.00\nOutflow total:    -2,710.49\nLargest category: salary (+9,000.00)",
    "json": "{\n  \"kind\": \"categories\",\n  \"meta\": {\n    \"generatedAt\": \"2024-07-01T00:00:00.000Z\",\n    \"database\": \"test.db\"\n  },\n  \"totals\": {\n    \"categories\": 4,\n    \"inflowCents\": 900000,\n    \"outflowCents\": -271049,\n    \"entryCount\": 9\n  },\n  \"rows\": [\n    {\n      \"category\": \"salary\",\n      \"totalCents\": 900000,\n      \"entryCount\": 3,\n      \"shareOfTotal\": 0.7685\n    },\n    {\n      \"category\": \"rent\",\n      \"totalCents\": -240000,\n      \"entryCount\": 2,\n      \"shareOfTotal\": 0.2049\n    },\n    {\n      \"category\": \"dining\",\n      \"totalCents\": -17500,\n      \"entryCount\": 2,\n      \"shareOfTotal\": 0.0149\n    },\n    {\n      \"category\": \"groceries\",\n      \"totalCents\": -13549,\n      \"entryCount\": 2,\n      \"shareOfTotal\": 0.0116\n    }\n  ]\n}",
    "csv": "category,total_cents,entry_count,share_of_total\nsalary,900000,3,0.7685\nrent,-240000,2,0.2049\ndining,-17500,2,0.0149\ngroceries,-13549,2,0.0116"
  },
  "accounts": {
    "text": "Top accounts\nCurrency: USD\nPeriod: all time\nGenerated: 2024-07-01T00:00:00.000Z\n\n#  Account      Type            Balance  Entries\n-  -----------  ---------  ------------  -------\n1  Checking     asset      6,554.50 USD        6\n2  Credit Card  liability   -264.99 USD        3\n\nAccounts shown: 2 (limit 5)\nAsset total: +6,554.50\nLiability total: -264.99",
    "json": "{\n  \"kind\": \"accounts\",\n  \"meta\": {\n    \"generatedAt\": \"2024-07-01T00:00:00.000Z\",\n    \"database\": \"test.db\",\n    \"limit\": 5,\n    \"currency\": \"USD\"\n  },\n  \"totals\": {\n    \"accounts\": 2,\n    \"balanceCents\": 628951,\n    \"entryCount\": 9\n  },\n  \"rows\": [\n    {\n      \"accountId\": \"11111111-1111-4111-8111-111111111111\",\n      \"name\": \"Checking\",\n      \"type\": \"asset\",\n      \"currency\": \"USD\",\n      \"balanceCents\": 655450,\n      \"entryCount\": 6\n    },\n    {\n      \"accountId\": \"22222222-2222-4222-8222-222222222222\",\n      \"name\": \"Credit Card\",\n      \"type\": \"liability\",\n      \"currency\": \"USD\",\n      \"balanceCents\": -26499,\n      \"entryCount\": 3\n    }\n  ]\n}",
    "csv": "rank,account_id,name,type,currency,balance_cents,entry_count\n1,11111111-1111-4111-8111-111111111111,Checking,asset,USD,655450,6\n2,22222222-2222-4222-8222-222222222222,Credit Card,liability,USD,-26499,3"
  }
};

function reports(): Record<string, Report> {
  const db = openMemoryDatabase();
  runMigrations(db);
  seedLedger(db);
  const result: Record<string, Report> = {
    monthly: { kind: 'monthly', meta: { ...meta, from: '2024-04', to: '2024-06' }, rows: monthlySummary(db, { from: '2024-04', to: '2024-06' }) },
    categories: { kind: 'categories', meta, rows: categoryTotals(db) },
    accounts: { kind: 'accounts', meta: { ...meta, limit: 5, currency: 'USD' }, rows: topAccounts(db, { limit: 5, currency: 'USD' }) },
  };
  db.close();
  return result;
}

function check(kind: 'monthly' | 'categories' | 'accounts'): void {
  const report = reports()[kind]!;
  for (const format of ['text', 'json', 'csv'] as const) {
    assert.equal(renderReport(report, format), expected[kind]![format], `${kind}:${format} output changed`);
  }
  assert.equal(renderReport({ ...report, rows: [] } as Report, 'text'), renderReport({ ...report, rows: [] } as Report, 'text'));
}

describe('report output after the split', () => {
  it('[keeps] monthly report output identical in text, json and csv', () => {
    check('monthly');
    assert.match(renderReport({ kind: 'monthly', meta, rows: [] }, 'text'), /No entries found for the selected period\./);
  });

  it('[keeps] categories report output identical in text, json and csv', () => {
    check('categories');
    assert.match(renderReport({ kind: 'categories', meta, rows: [] }, 'text'), /No categorised entries found/);
  });

  it('[keeps] accounts report output identical in text, json and csv', () => {
    check('accounts');
    assert.match(renderReport({ kind: 'accounts', meta, rows: [] }, 'text'), /No accounts found\./);
    assert.equal(renderReport({ kind: 'accounts', meta, rows: [] }, 'csv'), 'rank,account_id,name,type,currency,balance_cents,entry_count');
  });

  it('[keeps] reportTitle and contentTypeFor answers', () => {
    assert.equal(reportTitle('monthly'), 'Monthly summary');
    assert.equal(reportTitle('categories'), 'Totals by category');
    assert.equal(reportTitle('accounts'), 'Top accounts');
    assert.equal(contentTypeFor('text'), 'text/plain');
    assert.equal(contentTypeFor('json'), 'application/json');
    assert.equal(contentTypeFor('csv'), 'text/csv');
  });
});
