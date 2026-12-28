import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { runMigrations } from '../src/api/migrations.js';
import { runCli } from '../src/report/cli.js';
import { categoryTotals, monthlySummary, topAccounts } from '../src/report/queries.js';
import { renderCsv, renderReport, type Report, type ReportMeta } from '../src/report/report.js';
import { createManualClock } from '../src/shared/clock.js';
import { seedLedger } from '../test/helpers.js';

const meta: ReportMeta = { generatedAt: '2024-07-01T00:00:00.000Z', database: 'test.db' };

function categories(rows: Array<[string, number]>): Report {
  return {
    kind: 'categories',
    meta,
    rows: rows.map(([category, totalCents], index) => ({ category, totalCents, entryCount: index + 1, shareOfTotal: 0.25 })),
  };
}

function accounts(rows: Array<[string, string, number]>): Report {
  return {
    kind: 'accounts',
    meta: { ...meta, limit: 5 },
    rows: rows.map(([name, type, balanceCents], index) => ({
      accountId: `a${index + 1}`,
      name,
      type,
      currency: 'USD',
      balanceCents,
      entryCount: index + 1,
    })),
  };
}

function lines(report: Report): string[] {
  return renderReport(report, 'csv').split('\n');
}

function seededDatabase() {
  const db = openMemoryDatabase();
  runMigrations(db);
  seedLedger(db);
  return db;
}

function capture(openDatabase: () => ReturnType<typeof seededDatabase>) {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (text: string) => out.push(text),
      stderr: (text: string) => err.push(text),
      openDatabase,
      clock: createManualClock(new Date('2024-07-01T00:00:00.000Z')),
    },
  };
}

describe('csv quoting of spreadsheet-sensitive values', () => {
  it('prefixes a category that starts with = with a single quote inside double quotes', () => {
    const [, row] = lines(categories([['=SUM(A1:A9)', 1500]]));
    assert.equal(row, '"\'=SUM(A1:A9)",1500,1,0.2500');
  });

  it('applies the same rule to categories that start with + or @', () => {
    const [, plus, at] = lines(categories([['+1', 100], ['@cmd', 200]]));
    assert.equal(plus, '"\'+1",100,1,0.2500');
    assert.equal(at, '"\'@cmd",200,2,0.2500');
  });

  it('quotes an account name that starts with - but leaves negative numbers plain', () => {
    const [, row] = lines(accounts([['-Savings', 'asset', -26499]]));
    assert.equal(row, '1,a1,"\'-Savings",asset,USD,-26499,1');
  });

  it('quotes an account name that starts with a tab', () => {
    const [, row] = lines(accounts([['\tChecking', 'asset', 100]]));
    assert.equal(row, '1,a1,"\'\tChecking",asset,USD,100,1');
  });

  it('quotes a text value that contains a carriage return', () => {
    const [, row] = lines(categories([['line\rbreak', 300]]));
    assert.equal(row, '"line\rbreak",300,1,0.2500');
    assert.equal(renderCsv(['a'], [['x\r\ny']]), 'a\n"x\r\ny"');
  });

  it('applies the rule to every text cell including the header row', () => {
    assert.equal(renderCsv(['=a', 'b', '-c'], [['plain', 'text', 'cells']]), '"\'=a",b,"\'-c"\nplain,text,cells');
    assert.equal(renderCsv(['type', 'name'], [['@type', '=name']]), 'type,name\n"\'@type","\'=name"');
  });

  it('doubles inner quotes and quotes once for a formula value that also contains commas or quotes', () => {
    assert.equal(renderCsv(['a'], [['=a,"b"']]), 'a\n"\'=a,""b"""');
    assert.equal(renderCsv(['a'], [['-1\n2']]), 'a\n"\'-1\n2"');
  });

  it('neutralises a formula category in the categories csv printed by the cli', async () => {
    const { io, out, err } = capture(() => {
      const db = seededDatabase();
      db.prepare(
        'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        '00000000-0000-4000-8000-000000000099',
        '11111111-1111-4111-8111-111111111111',
        -1000,
        '=HYPERLINK("http://example.test","click")',
        null,
        '2024-06-10',
        '2024-06-10T00:00:00.000Z',
        '2024-06-10T00:00:00.000Z',
      );
      return db;
    });
    const code = await runCli(['categories', '--format', 'csv', '--from', '2024-06', '--to', '2024-06'], io);
    assert.equal(code, 0, err.join(''));
    const output = out.join('');
    assert.match(output, /^"'=HYPERLINK\(""http:\/\/example\.test"",""click""\)",-1000,1,0\.\d{4}$/m);
    assert.doesNotMatch(output, /^=HYPERLINK/m);
  });

  it('[keeps] leaves plain, comma, quote and line-feed values and the row separator unchanged', () => {
    assert.equal(renderCsv(['a', 'b'], [['plain', 'has,comma'], ['quote"d', 5]]), 'a,b\nplain,"has,comma"\n"quote""d",5');
    assert.equal(renderCsv(['a'], [['two\nlines'], ['x=y'], ['a-b'], ['e@mail'], ['1+1']]), 'a\n"two\nlines"\nx=y\na-b\ne@mail\n1+1');
    assert.equal(renderReport({ kind: 'monthly', meta, rows: [] }, 'csv'), 'month,income_cents,expense_cents,net_cents,entry_count');
  });

  it('[keeps] renders the seeded monthly, categories and accounts csv byte-for-byte as before', () => {
    const db = seededDatabase();
    const monthly: Report = { kind: 'monthly', meta: { ...meta, from: '2024-04', to: '2024-06' }, rows: monthlySummary(db, { from: '2024-04', to: '2024-06' }) };
    const byCategory: Report = { kind: 'categories', meta, rows: categoryTotals(db) };
    const top: Report = { kind: 'accounts', meta: { ...meta, limit: 5, currency: 'USD' }, rows: topAccounts(db, { limit: 5, currency: 'USD' }) };
    db.close();
    assert.equal(
      renderReport(monthly, 'csv'),
      'month,income_cents,expense_cents,net_cents,entry_count\n2024-04,300000,124550,175450,3\n2024-05,300000,131499,168501,4\n2024-06,300000,15000,285000,2',
    );
    assert.equal(
      renderReport(byCategory, 'csv'),
      'category,total_cents,entry_count,share_of_total\nsalary,900000,3,0.7685\nrent,-240000,2,0.2049\ndining,-17500,2,0.0149\ngroceries,-13549,2,0.0116',
    );
    assert.equal(
      renderReport(top, 'csv'),
      'rank,account_id,name,type,currency,balance_cents,entry_count\n1,11111111-1111-4111-8111-111111111111,Checking,asset,USD,655450,6\n2,22222222-2222-4222-8222-222222222222,Credit Card,liability,USD,-26499,3',
    );
  });
});
