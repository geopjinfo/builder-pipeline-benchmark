import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase, type Database } from '../../src/core/db.js';
import { opsUsage, parseOpsArgs, runOpsCli } from '../../src/ops/cli.js';

describe('ledger-ops CLI', () => {
  let dir: string;
  let dbs: Database[];
  let out: string[];
  let err: string[];
  let shared: Database;

  const io = () => ({
    stdout: (t: string) => out.push(t),
    stderr: (t: string) => err.push(t),
    openDatabase: () => {
      // every command closes the database it opened, so hand out a fresh in-memory handle backed by one shared file
      const db = openMemoryDatabase();
      dbs.push(db);
      return db;
    },
    now: () => new Date('2024-06-15T12:00:00.000Z'),
  });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'ledger-ops-'));
    dbs = [];
    out = [];
    err = [];
    shared = openMemoryDatabase();
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    shared.close();
  });

  it('parses commands and flags', () => {
    assert.deepEqual(parseOpsArgs(['export', '--db', 'x.db', '--out=o.jsonl', '--truncate']), { command: 'export', flags: { db: 'x.db', out: 'o.jsonl', truncate: true } });
    assert.throws(() => parseOpsArgs(['fly']), /Expected one of/);
    assert.throws(() => parseOpsArgs(['status', 'extra']), /Unexpected argument/);
    assert.match(opsUsage(), /ledger-ops <command>/);
  });

  it('migrates, reports status, seeds, exports and imports through a file', async () => {
    const file = join(dir, 'ledger.db');
    const fileIo = { stdout: (t: string) => out.push(t), stderr: (t: string) => err.push(t), now: () => new Date('2024-06-15T12:00:00.000Z') };
    assert.equal(await runOpsCli(['status', '--db', file], fileIo), 0);
    assert.ok(JSON.parse(out.at(-1)!).pending.length > 10);
    assert.equal(await runOpsCli(['migrate', '--db', file], fileIo), 0);
    assert.equal(JSON.parse(out.at(-1)!).applied.length, JSON.parse(out.at(-1)!).total);
    assert.equal(await runOpsCli(['seed', '--db', file], fileIo), 0);
    assert.equal(JSON.parse(out.at(-1)!).entries, 15);
    assert.equal(await runOpsCli(['issue-key', '--db', file, '--name', 'ops', '--role', 'viewer'], fileIo), 0);
    assert.match(JSON.parse(out.at(-1)!).secret, /^lk_/);
    const exported = join(dir, 'dump.jsonl');
    assert.equal(await runOpsCli(['export', '--db', file, '--out', exported, '--exclude', 'audit_log'], fileIo), 0);
    assert.ok(JSON.parse(out.at(-1)!).lines > 30);
    const copy = join(dir, 'copy.db');
    assert.equal(await runOpsCli(['import', '--db', copy, '--in', exported], fileIo), 0);
    const result = JSON.parse(out.at(-1)!);
    assert.equal(result.tables.entries, 15);
    assert.equal(result.tables.audit_log, undefined);
    assert.equal(await runOpsCli(['status', '--db', copy], fileIo), 0);
    assert.equal(JSON.parse(out.at(-1)!).tables.entries, 15);
  });

  it('exits 2 on usage errors and 1 on failures', async () => {
    assert.equal(await runOpsCli(['nothing'], io()), 2);
    assert.match(err.at(-1)!, /Expected one of/);
    assert.equal(await runOpsCli(['import', '--db', 'x'], io()), 2);
    assert.equal(await runOpsCli(['import', '--db', 'x', '--in', join(dir, 'missing.jsonl')], io()), 1);
    assert.equal(await runOpsCli(['issue-key', '--db', 'x'], io()), 2);
    assert.equal(await runOpsCli(['issue-key', '--db', 'x', '--name', 'n', '--role', 'root'], io()), 2);
    assert.equal(await runOpsCli(['seed', '--db', 'x'], { ...io(), openDatabase: () => { throw new Error('locked'); } }), 1);
    assert.match(err.at(-1)!, /locked/);
  });
});
