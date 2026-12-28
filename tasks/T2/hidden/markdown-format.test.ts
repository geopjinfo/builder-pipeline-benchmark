import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { runMigrations } from '../src/api/migrations.js';
import { parseArgs, usage, type ReportFormat } from '../src/report/args.js';
import { runCli } from '../src/report/cli.js';
import { categoryTotals, monthlySummary, topAccounts } from '../src/report/queries.js';
import { contentTypeFor, renderReport, type Report, type ReportMeta } from '../src/report/report.js';
import { createManualClock } from '../src/shared/clock.js';
import { seedLedger } from '../test/helpers.js';

const markdown = 'markdown' as ReportFormat;
const meta: ReportMeta = { generatedAt: '2024-07-01T00:00:00.000Z', database: 'test.db' };

const monthlyReport: Report = {
  kind: 'monthly',
  meta: { ...meta, from: '2024-04', to: '2024-05' },
  rows: [
    { month: '2024-04', incomeCents: 300000, expenseCents: 124550, netCents: 175450, entryCount: 3 },
    { month: '2024-05', incomeCents: 300000, expenseCents: 131499, netCents: 168501, entryCount: 4 },
  ],
};

const categoriesReport: Report = {
  kind: 'categories',
  meta,
  rows: [
    { category: 'salary', totalCents: 900000, entryCount: 3, shareOfTotal: 0.75 },
    { category: 'rent', totalCents: -240000, entryCount: 2, shareOfTotal: 0.2 },
  ],
};

const accountsReport: Report = {
  kind: 'accounts',
  meta: { ...meta, limit: 5, currency: 'USD' },
  rows: [
    { accountId: 'a1', name: 'Checking', type: 'asset', currency: 'USD', balanceCents: 655450, entryCount: 6 },
    { accountId: 'a2', name: 'Card', type: 'liability', currency: 'USD', balanceCents: -26499, entryCount: 3 },
  ],
};

/** Splits a GFM table row into trimmed cells. */
function cells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

/** Returns the lines of the first markdown table in the output. */
function tableLines(output: string): string[] {
  const lines = output.split('\n');
  const start = lines.findIndex((line) => line.trim().startsWith('|'));
  assert.notEqual(start, -1, `expected a markdown table in:\n${output}`);
  const table: string[] = [];
  for (let index = start; index < lines.length && lines[index]!.trim().startsWith('|'); index += 1) {
    table.push(lines[index]!);
  }
  return table;
}

function assertTable(output: string, header: string[], rightAligned: boolean[], rows: string[][]): void {
  const table = tableLines(output);
  assert.ok(table.length >= 2, 'table needs a header row and an alignment row');
  assert.deepEqual(cells(table[0]!), header);
  const alignment = cells(table[1]!);
  assert.equal(alignment.length, header.length);
  alignment.forEach((marker, index) => {
    if (rightAligned[index]) {
      assert.match(marker, /^-+:$/, `column "${header[index]}" should be right-aligned with ---:`);
    } else {
      assert.match(marker, /^:?-+$/, `column "${header[index]}" should not be right-aligned`);
    }
  });
  assert.deepEqual(table.slice(2).map(cells), rows);
}

function assertTotal(output: string, label: string, value: string): void {
  const escaped = `${label}: ${value}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(': ', ':\\*\\*\\s+');
  assert.match(output, new RegExp(`^\\*\\*${escaped}$`, 'm'), `expected total "**${label}:** ${value}"`);
}

function assertBlankLineBefore(output: string, predicate: (line: string) => boolean): void {
  const lines = output.split('\n');
  const index = lines.findIndex(predicate);
  assert.ok(index > 0, 'expected the line to be present');
  assert.equal(lines[index - 1], '', 'expected a blank line before the table');
}

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (text: string) => out.push(text),
      stderr: (text: string) => err.push(text),
      openDatabase: () => {
        const db = openMemoryDatabase();
        runMigrations(db);
        seedLedger(db);
        return db;
      },
      clock: createManualClock(new Date('2024-07-01T00:00:00.000Z')),
    },
  };
}

describe('markdown report format', () => {
  it('accepts --format markdown', () => {
    assert.equal(parseArgs(['monthly', '--format', 'markdown']).format, 'markdown');
    assert.equal(parseArgs(['categories', '--format=markdown']).format, 'markdown');
  });

  it('accepts -f markdown', () => {
    assert.equal(parseArgs(['accounts', '-f', 'markdown']).format, 'markdown');
  });

  it('returns text/markdown as the content type for markdown', () => {
    assert.equal(contentTypeFor(markdown), 'text/markdown');
  });

  it('lists markdown in the help text', async () => {
    assert.match(usage(), /markdown/);
    const { io, out } = capture();
    assert.equal(await runCli(['--help'], io), 0);
    assert.match(out.join(''), /markdown/);
  });

  it('renders the monthly report as a heading, period line and right-aligned table', () => {
    const output = renderReport(monthlyReport, markdown);
    const lines = output.split('\n');
    assert.equal(lines[0], '## Monthly summary');
    assert.equal(lines[1], 'Period: April 2024 to May 2024');
    assertBlankLineBefore(output, (line) => line.trim().startsWith('|'));
    assertTable(
      output,
      ['Month', 'Income', 'Expenses', 'Net', 'Entries'],
      [false, true, true, true, true],
      [
        ['April 2024', '3,000.00', '1,245.50', '+1,754.50', '3'],
        ['May 2024', '3,000.00', '1,314.99', '+1,685.01', '4'],
      ],
    );
  });

  it('prints the monthly totals as bold labels after a blank line', () => {
    const output = renderReport(monthlyReport, markdown);
    const lines = output.split('\n');
    const lastTableLine = lines.map((line) => line.trim().startsWith('|')).lastIndexOf(true);
    assert.equal(lines[lastTableLine + 1], '', 'expected a blank line after the table');
    assertTotal(output, 'Total income', '6,000.00');
    assertTotal(output, 'Total expenses', '2,560.49');
    assertTotal(output, 'Net', '+3,439.51');
    assertTotal(output, 'Entries', '7');
    assertTotal(output, 'Months', '2');
    assertTotal(output, 'Average net', '+1,719.76');
    assert.doesNotMatch(output, /^Total income: {2,}/m, 'totals must use the markdown form, not the text padding');
  });

  it('renders the categories report with money, percent and totals formatted as the text format', () => {
    const output = renderReport(categoriesReport, markdown);
    assert.equal(output.split('\n')[0], '## Totals by category');
    assertTable(
      output,
      ['Category', 'Total', 'Entries', 'Share'],
      [false, true, true, true],
      [
        ['salary', '+9,000.00', '3', '75.0%'],
        ['rent', '-2,400.00', '2', '20.0%'],
      ],
    );
    assertTotal(output, 'Categories', '2');
    assertTotal(output, 'Inflow total', '9,000.00');
    assertTotal(output, 'Outflow total', '-2,400.00');
    assertTotal(output, 'Largest category', 'salary (+9,000.00)');
  });

  it('renders the accounts report with the rank column right-aligned and per-type totals', () => {
    const output = renderReport(accountsReport, markdown);
    assert.equal(output.split('\n')[0], '## Top accounts');
    assertTable(
      output,
      ['#', 'Account', 'Type', 'Balance', 'Entries'],
      [true, false, false, true, true],
      [
        ['1', 'Checking', 'asset', '6,554.50 USD', '6'],
        ['2', 'Card', 'liability', '-264.99 USD', '3'],
      ],
    );
    assertTotal(output, 'Accounts shown', '2 (limit 5)');
    assertTotal(output, 'Asset total', '+6,554.50');
    assertTotal(output, 'Liability total', '-264.99');
  });

  it('omits the period line when no range was given', () => {
    const output = renderReport(categoriesReport, markdown);
    assert.doesNotMatch(output, /^Period:/m);
    const withFrom = renderReport({ ...monthlyReport, meta: { ...meta, from: '2024-04', to: '2024-05' } } as Report, markdown);
    assert.match(withFrom, /^Period: April 2024 to May 2024$/m);
  });

  it('prints the heading and the empty-report sentence for an empty report', () => {
    const monthly = renderReport({ kind: 'monthly', meta, rows: [] }, markdown);
    assert.equal(monthly.split('\n')[0], '## Monthly summary');
    assert.match(monthly, /^No entries found for the selected period\.$/m);
    assert.doesNotMatch(monthly, /\|/);

    const categories = renderReport({ kind: 'categories', meta, rows: [] }, markdown);
    assert.equal(categories.split('\n')[0], '## Totals by category');
    assert.match(categories, /^No categorised entries found for the selected period\.$/m);

    const accounts = renderReport({ kind: 'accounts', meta, rows: [] }, markdown);
    assert.equal(accounts.split('\n')[0], '## Top accounts');
    assert.match(accounts, /^No accounts found\.$/m);
  });

  it('runs --format markdown for all three report kinds from the cli', async () => {
    for (const [kind, heading] of [
      ['monthly', '## Monthly summary'],
      ['categories', '## Totals by category'],
      ['accounts', '## Top accounts'],
    ] as const) {
      const { io, out, err } = capture();
      const code = await runCli([kind, '--format', 'markdown', '--db', 'x.db'], io);
      assert.equal(code, 0, `${kind}: ${err.join('')}`);
      assert.deepEqual(err, []);
      const output = out.join('');
      assert.ok(output.startsWith(`${heading}\n`), `${kind} output should start with "${heading}"`);
      assert.match(output, /^\|.*\|$/m);
    }
    const { io, out } = capture();
    assert.equal(await runCli(['accounts', '-f', 'markdown', '-n', '1'], io), 0);
    assert.equal(tableLines(out.join('')).length, 3);
  });

  it('leaves the text, json and csv outputs byte-for-byte unchanged', () => {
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
    const db = openMemoryDatabase();
    runMigrations(db);
    seedLedger(db);
    const reports: Record<string, Report> = {
      monthly: { kind: 'monthly', meta: { ...meta, from: '2024-04', to: '2024-06' }, rows: monthlySummary(db, { from: '2024-04', to: '2024-06' }) },
      categories: { kind: 'categories', meta, rows: categoryTotals(db) },
      accounts: { kind: 'accounts', meta: { ...meta, limit: 5, currency: 'USD' }, rows: topAccounts(db, { limit: 5, currency: 'USD' }) },
    };
    db.close();
    for (const [kind, report] of Object.entries(reports)) {
      assert.match(renderReport(report, markdown), /^## /, `${kind}: markdown is rendered beside the existing formats`);
      for (const format of ['text', 'json', 'csv'] as const) {
        assert.equal(renderReport(report, format), expected[kind]![format], `${kind}:${format} changed`);
      }
    }
    assert.equal(contentTypeFor('text'), 'text/plain');
    assert.equal(contentTypeFor('json'), 'application/json');
    assert.equal(contentTypeFor('csv'), 'text/csv');
  });
});
