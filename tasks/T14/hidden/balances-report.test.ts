import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase, type Database } from '../src/api/db.js';
import { runMigrations } from '../src/api/migrations.js';
import { ArgumentError, parseArgs, usage, type ReportKind } from '../src/report/args.js';
import { runCli } from '../src/report/cli.js';
import * as queries from '../src/report/queries.js';
import { contentTypeFor, renderReport, reportTitle, type Report, type ReportMeta } from '../src/report/report.js';
import { createManualClock } from '../src/shared/clock.js';
import { seedLedger } from '../test/helpers.js';

const balances = 'balances' as ReportKind;
const meta: ReportMeta = { generatedAt: '2024-07-01T00:00:00.000Z', database: 'test.db' };

interface BalanceRowLike {
  accountId: string;
  name: string;
  type: string;
  currency: string;
  entryCount: number;
  balanceCents: number;
}

type AccountBalances = (db: Database, options: { asOf: string; type?: string }) => BalanceRowLike[];

function accountBalances(): AccountBalances {
  const fn = (queries as Record<string, unknown>)['accountBalances'];
  assert.equal(typeof fn, 'function', 'src/report/queries.ts must export accountBalances');
  return fn as AccountBalances;
}

const savings = '33333333-3333-4333-8333-333333333333';
const payroll = '44444444-4444-4444-8444-444444444444';

/** Seeds the ledger plus a EUR savings account (same balance as the card) and an income account with no entries. */
function seededDatabase(): Database {
  const db = openMemoryDatabase();
  runMigrations(db);
  seedLedger(db);
  const now = '2024-06-01T00:00:00.000Z';
  const insertAccount = db.prepare(
    'INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  insertAccount.run(savings, 'Brokerage', 'asset', 'EUR', now, now);
  insertAccount.run(payroll, 'Payroll', 'income', 'USD', now, now);
  db.prepare(
    'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run('00000000-0000-4000-8000-000000000099', savings, -26499, 'fees', null, '2024-06-03', now, now);
  return db;
}

function balancesReport(rows: BalanceRowLike[], extra: Partial<ReportMeta> = {}): Report {
  return { kind: balances, meta: { ...meta, asOf: '2024-06-30', ...extra }, rows } as unknown as Report;
}

const sampleRows: BalanceRowLike[] = [
  { accountId: 'a1', name: 'Checking', type: 'asset', currency: 'USD', entryCount: 6, balanceCents: 655450 },
  { accountId: 'a3', name: 'Brokerage', type: 'asset', currency: 'EUR', entryCount: 1, balanceCents: 120000 },
  { accountId: 'a2', name: 'Credit Card', type: 'liability', currency: 'USD', entryCount: 3, balanceCents: -26499 },
];

function capture(clockDate = '2024-07-01T00:00:00.000Z') {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (text: string) => out.push(text),
      stderr: (text: string) => err.push(text),
      openDatabase: () => seededDatabase(),
      clock: createManualClock(new Date(clockDate)),
    },
  };
}

describe('balances report', () => {
  it('accepts the balances kind with --as-of and --type', () => {
    const options = parseArgs(['balances', '--as-of', '2024-05-31', '--type', 'liability']);
    assert.equal(options.kind, 'balances');
    assert.equal(options.format, 'text');
    assert.equal((options as Record<string, unknown>)['asOf'], '2024-05-31');
    assert.equal((options as Record<string, unknown>)['type'], 'liability');
    const inline = parseArgs(['balances', '--as-of=2024-01-15', '--type=expense']);
    assert.equal((inline as Record<string, unknown>)['asOf'], '2024-01-15');
    assert.equal((inline as Record<string, unknown>)['type'], 'expense');
    const bare = parseArgs(['balances']);
    assert.equal(bare.kind, 'balances');
    assert.equal((bare as Record<string, unknown>)['asOf'], undefined);
    assert.equal((bare as Record<string, unknown>)['type'], undefined);
  });

  it('rejects a malformed as-of date and an unknown account type', () => {
    assert.throws(() => parseArgs(['balances', '--as-of', '2024-5-1']), ArgumentError);
    assert.throws(() => parseArgs(['balances', '--as-of', '2024-05']), ArgumentError);
    assert.throws(() => parseArgs(['balances', '--as-of', 'yesterday']), ArgumentError);
    assert.throws(() => parseArgs(['balances', '--type', 'cash']), ArgumentError);
    assert.throws(() => parseArgs(['balances', '--type', 'Asset']), ArgumentError);
    for (const type of ['asset', 'liability', 'income', 'expense']) {
      assert.equal((parseArgs(['balances', '--type', type]) as Record<string, unknown>)['type'], type);
    }
  });

  it('lists the balances kind and both options in the help text', async () => {
    const text = usage();
    assert.match(text, /^ {2}balances\b/m, 'the kind is listed like the other kinds');
    assert.match(text, /--as-of/);
    assert.match(text, /--type/);
    const { io, out } = capture();
    assert.equal(await runCli(['--help'], io), 0);
    assert.match(out.join(''), /^ {2}balances\b/m);
    assert.match(out.join(''), /--as-of/);
    assert.match(out.join(''), /--type/);
  });

  it('sums the entries on or before the as-of date and keeps accounts without entries', () => {
    const db = seededDatabase();
    try {
      const query = accountBalances();
      const onDate = query(db, { asOf: '2024-05-12' });
      const byName = new Map(onDate.map((row) => [row.name, row]));
      assert.deepEqual(
        [...onDate].map((row) => [row.name, row.type, row.currency, row.entryCount, row.balanceCents]).sort(),
        [
          ['Brokerage', 'asset', 'EUR', 0, 0],
          ['Checking', 'asset', 'USD', 5, 355450],
          ['Credit Card', 'liability', 'USD', 1, -8999],
          ['Payroll', 'income', 'USD', 0, 0],
        ].sort(),
      );
      assert.equal(byName.get('Checking')?.accountId, '11111111-1111-4111-8111-111111111111');

      const dayBefore = query(db, { asOf: '2024-05-11' });
      assert.equal(dayBefore.find((row) => row.name === 'Credit Card')?.entryCount, 0, 'the 2024-05-12 entry is excluded');
      assert.equal(dayBefore.find((row) => row.name === 'Credit Card')?.balanceCents, 0);

      const all = query(db, { asOf: '2024-12-31' });
      assert.equal(all.find((row) => row.name === 'Checking')?.balanceCents, 655450);
      assert.equal(all.find((row) => row.name === 'Credit Card')?.balanceCents, -26499);
      assert.equal(all.find((row) => row.name === 'Brokerage')?.balanceCents, -26499);
      assert.equal(all.length, 4, 'every account is listed');
    } finally {
      db.close();
    }
  });

  it('orders rows by balance descending then name and filters by type', () => {
    const db = seededDatabase();
    try {
      const query = accountBalances();
      const rows = query(db, { asOf: '2024-06-30' });
      assert.deepEqual(
        rows.map((row) => row.name),
        ['Checking', 'Payroll', 'Brokerage', 'Credit Card'],
        'Brokerage and Credit Card share a balance and are ordered by name',
      );
      assert.deepEqual(
        query(db, { asOf: '2024-06-30', type: 'asset' }).map((row) => row.name),
        ['Checking', 'Brokerage'],
      );
      assert.deepEqual(
        query(db, { asOf: '2024-06-30', type: 'liability' }).map((row) => row.name),
        ['Credit Card'],
      );
      assert.deepEqual(query(db, { asOf: '2024-06-30', type: 'expense' }), []);
    } finally {
      db.close();
    }
  });

  it('renders the text report with the header lines, table and totals per currency', () => {
    const text = renderReport(balancesReport(sampleRows), 'text');
    const lines = text.split('\n');
    assert.equal(reportTitle(balances), 'Account balances');
    assert.equal(lines[0], 'Account balances');
    assert.equal(lines[1], 'As of: 2024-06-30');
    assert.equal(lines[2], 'Generated: 2024-07-01T00:00:00.000Z');
    assert.equal(lines[3], '');
    assert.match(lines[4] ?? '', /^Account\s+Type\s+Currency\s+Entries\s+Balance$/);
    assert.match(lines[5] ?? '', /^-+( {2}-+){4}$/);
    assert.match(lines[6] ?? '', /^Checking\s+asset\s+USD\s+6\s+6,554\.50$/);
    assert.match(lines[7] ?? '', /^Brokerage\s+asset\s+EUR\s+1\s+1,200\.00$/);
    assert.match(lines[8] ?? '', /^Credit Card\s+liability\s+USD\s+3\s+-264\.99$/);
    assert.equal(lines[9], '');
    assert.equal(lines[10], 'Accounts: 3');
    assert.equal(lines[11], 'Total EUR: 1,200.00');
    assert.equal(lines[12], 'Total USD: 6,289.51');
    assert.equal(lines.length, 13);
  });

  it('prints the Type line only when a type filter is given and the sentence for an empty report', () => {
    const filtered = renderReport(balancesReport(sampleRows.slice(0, 2), { type: 'asset' }), 'text');
    assert.deepEqual(filtered.split('\n').slice(0, 4), [
      'Account balances',
      'As of: 2024-06-30',
      'Type: asset',
      'Generated: 2024-07-01T00:00:00.000Z',
    ]);
    assert.doesNotMatch(renderReport(balancesReport(sampleRows), 'text'), /^Type:/m);

    const empty = renderReport(balancesReport([], { type: 'expense' }), 'text');
    assert.deepEqual(empty.split('\n'), [
      'Account balances',
      'As of: 2024-06-30',
      'Type: expense',
      'Generated: 2024-07-01T00:00:00.000Z',
      '',
      'No accounts found for the selected type.',
    ]);
  });

  it('renders json with the meta, totals per currency and rows', () => {
    const json = JSON.parse(renderReport(balancesReport(sampleRows, { type: 'asset' }), 'json'));
    assert.equal(json.kind, 'balances');
    assert.deepEqual(json.meta, { ...meta, asOf: '2024-06-30', type: 'asset' });
    assert.deepEqual(json.totals, { accounts: 3, entryCount: 10, byCurrency: { EUR: 120000, USD: 628951 } });
    assert.deepEqual(json.rows, sampleRows);
    const plain = JSON.parse(renderReport(balancesReport(sampleRows), 'json'));
    assert.equal(plain.meta.type, undefined);
    assert.deepEqual(JSON.parse(renderReport(balancesReport([]), 'json')).totals, {
      accounts: 0,
      entryCount: 0,
      byCurrency: {},
    });
  });

  it('renders csv with the header and one line per account', () => {
    assert.deepEqual(renderReport(balancesReport(sampleRows), 'csv').split('\n'), [
      'account_id,name,type,currency,entry_count,balance_cents',
      'a1,Checking,asset,USD,6,655450',
      'a3,Brokerage,asset,EUR,1,120000',
      'a2,Credit Card,liability,USD,3,-26499',
    ]);
    assert.equal(renderReport(balancesReport([]), 'csv'), 'account_id,name,type,currency,entry_count,balance_cents');
  });

  it('defaults the as-of date to today from the clock', async () => {
    const { io, out, err } = capture('2024-05-15T12:00:00.000Z');
    assert.equal(await runCli(['balances', '--db', 'x.db'], io), 0, err.join(''));
    const text = out.join('');
    assert.match(text, /^Account balances\nAs of: 2024-05-15\nGenerated: 2024-05-15T12:00:00.000Z\n\n/);
    assert.match(text, /^Checking\s+asset\s+USD\s+5\s+3,554\.50$/m);
    assert.match(text, /^Credit Card\s+liability\s+USD\s+1\s+-89\.99$/m);
    assert.match(text, /^Total USD: 3,464\.51$/m);

    const { io: jsonIo, out: jsonOut } = capture('2024-04-02T23:59:59.000Z');
    assert.equal(await runCli(['balances', '-f', 'json'], jsonIo), 0);
    const json = JSON.parse(jsonOut.join(''));
    assert.equal(json.meta.asOf, '2024-04-02');
    assert.equal(json.rows.find((row: BalanceRowLike) => row.name === 'Checking').balanceCents, 180000);
  });

  it('runs the balances report in all three formats from the cli with --as-of and --type', async () => {
    const text = capture();
    assert.equal(await runCli(['balances', '--as-of', '2024-04-30', '--type', 'asset'], text.io), 0, text.err.join(''));
    assert.deepEqual(text.err, []);
    assert.deepEqual(text.out.join('').split('\n'), [
      'Account balances',
      'As of: 2024-04-30',
      'Type: asset',
      'Generated: 2024-07-01T00:00:00.000Z',
      '',
      'Account    Type   Currency  Entries   Balance',
      '---------  -----  --------  -------  --------',
      'Checking   asset  USD             3  1,754.50',
      'Brokerage  asset  EUR             0      0.00',
      '',
      'Accounts: 2',
      'Total EUR: 0.00',
      'Total USD: 1,754.50',
      '',
    ]);

    const json = capture();
    assert.equal(await runCli(['balances', '--as-of=2024-06-30', '--format', 'json', '--type=liability'], json.io), 0);
    const parsed = JSON.parse(json.out.join(''));
    assert.equal(parsed.meta.asOf, '2024-06-30');
    assert.equal(parsed.meta.type, 'liability');
    assert.deepEqual(parsed.rows.map((row: BalanceRowLike) => [row.name, row.balanceCents]), [['Credit Card', -26499]]);

    const csv = capture();
    assert.equal(await runCli(['balances', '-f', 'csv', '--as-of', '2024-06-30'], csv.io), 0);
    assert.deepEqual(csv.out.join('').trim().split('\n'), [
      'account_id,name,type,currency,entry_count,balance_cents',
      '11111111-1111-4111-8111-111111111111,Checking,asset,USD,6,655450',
      `${payroll},Payroll,income,USD,0,0`,
      `${savings},Brokerage,asset,EUR,1,-26499`,
      '22222222-2222-4222-8222-222222222222,Credit Card,liability,USD,3,-26499',
    ]);
  });

  it('[keeps] leaves the other report kinds and contentTypeFor unchanged', async () => {
    assert.equal(reportTitle('monthly'), 'Monthly summary');
    assert.equal(reportTitle('categories'), 'Totals by category');
    assert.equal(reportTitle('accounts'), 'Top accounts');
    assert.equal(contentTypeFor('text'), 'text/plain');
    assert.equal(contentTypeFor('json'), 'application/json');
    assert.equal(contentTypeFor('csv'), 'text/csv');

    const { io, out } = capture();
    assert.equal(await runCli(['accounts', '-f', 'csv', '-n', '1'], io), 0);
    assert.deepEqual(out.join('').trim().split('\n'), [
      'rank,account_id,name,type,currency,balance_cents,entry_count',
      '1,11111111-1111-4111-8111-111111111111,Checking,asset,USD,655450,6',
    ]);
    const monthly = capture();
    assert.equal(await runCli(['monthly', '--from', '2024-04', '--to', '2024-04'], monthly.io), 0);
    assert.match(monthly.out.join(''), /^Monthly summary\nPeriod: April 2024 to April 2024\nGenerated: 2024-07-01T00:00:00.000Z\n/);
    assert.match(monthly.out.join(''), /^Total income: {3}3,000\.00$/m);
  });
});
