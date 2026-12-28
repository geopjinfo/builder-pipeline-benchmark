import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase } from '../../src/core/db.js';
import { runMigrations } from '../../src/core/migrations.js';
import { ArgumentError, parseArgs, tokenize, usage } from '../../src/report/args.js';
import { runCli } from '../../src/report/cli.js';
import { createManualClock } from '../../src/shared/clock.js';
import { seedLedger } from '../helpers.js';

function seededDatabase() {
  const db = openMemoryDatabase();
  runMigrations(db);
  seedLedger(db);
  return db;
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
      openDatabase: () => seededDatabase(),
      clock: createManualClock(new Date('2024-07-01T00:00:00.000Z')),
    },
  };
}

describe('report arguments', () => {
  it('tokenizes flags, aliases and inline values', () => {
    const result = tokenize(['monthly', '--from', '2024-01', '-f=json', '--help', '-n', '5']);
    assert.deepEqual(result.positional, ['monthly']);
    assert.deepEqual(result.flags, { from: '2024-01', format: 'json', help: true, limit: '5' });
  });

  it('parses a full command line with defaults', () => {
    const options = parseArgs(['accounts', '--limit', '3', '--currency', 'usd']);
    assert.equal(options.kind, 'accounts');
    assert.equal(options.format, 'text');
    assert.equal(options.db, 'data/ledger.db');
    assert.equal(options.limit, 3);
    assert.equal(options.currency, 'USD');
  });

  it('rejects bad input with an ArgumentError', () => {
    assert.throws(() => parseArgs([]), ArgumentError);
    assert.throws(() => parseArgs(['weekly']), /Invalid kind/);
    assert.throws(() => parseArgs(['monthly', '--from', '2024-13']), /expected YYYY-MM/);
    assert.throws(() => parseArgs(['monthly', '--from', '2024-05', '--to', '2024-04']), /from must not be after to/);
    assert.throws(() => parseArgs(['monthly', '--format']), /requires a value/);
    assert.throws(() => parseArgs(['monthly', 'extra']), /Unexpected arguments/);
  });

  it('describes every kind in the usage text', () => {
    const text = usage();
    for (const kind of ['monthly', 'categories', 'accounts']) {
      assert.match(text, new RegExp(`^  ${kind}`, 'm'));
    }
  });
});

describe('report cli', () => {
  it('prints a text report', async () => {
    const { io, out, err } = capture();
    const code = await runCli(['monthly', '--db', 'x.db'], io);
    assert.equal(code, 0);
    assert.deepEqual(err, []);
    assert.match(out.join(''), /Monthly summary\nPeriod: all time\nGenerated: 2024-07-01T00:00:00.000Z/);
    assert.match(out.join(''), /June 2024\s+3,000\.00\s+150\.00\s+\+2,850\.00\s+2/);
  });

  it('prints a json report with the requested range', async () => {
    const { io, out } = capture();
    const code = await runCli(['categories', '--format', 'json', '--from', '2024-05', '--to', '2024-05'], io);
    assert.equal(code, 0);
    const json = JSON.parse(out.join(''));
    assert.equal(json.meta.from, '2024-05');
    assert.equal(json.rows.length, 4);
    assert.equal(json.rows[0].category, 'salary');
  });

  it('prints csv for accounts with a limit', async () => {
    const { io, out } = capture();
    const code = await runCli(['accounts', '-f', 'csv', '-n', '1'], io);
    assert.equal(code, 0);
    const lines = out.join('').trim().split('\n');
    assert.equal(lines.length, 2);
    assert.match(lines[1] ?? '', /^1,11111111-1111-4111-8111-111111111111,Checking,asset,USD,655450,6$/);
  });

  it('returns 2 and usage on bad arguments', async () => {
    const { io, out, err } = capture();
    const code = await runCli(['nope'], io);
    assert.equal(code, 2);
    assert.deepEqual(out, []);
    assert.match(err.join(''), /Invalid kind/);
    assert.match(err.join(''), /Usage: ledger-report/);
  });

  it('prints help and exits 0', async () => {
    const { io, out } = capture();
    assert.equal(await runCli(['--help'], io), 0);
    assert.match(out.join(''), /^Usage: ledger-report/);
  });

  it('returns 1 when the database cannot be opened', async () => {
    const { io, err } = capture();
    io.openDatabase = () => {
      throw new Error('Database not found at missing.db');
    };
    assert.equal(await runCli(['monthly', '--db', 'missing.db'], io), 1);
    assert.match(err.join(''), /Database not found/);
  });
});
