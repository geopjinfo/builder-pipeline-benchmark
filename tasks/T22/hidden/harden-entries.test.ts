import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { openMemoryDatabase, type Database } from '../src/api/db.js';
import { appliedVersions, migrations, pendingMigrations, runMigrations } from '../src/api/migrations.js';
import { createAccount, createEntry, createTestApp } from '../test/helpers.js';

const now = '2024-06-01T00:00:00.000Z';
const account = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';

function legacyDatabase(): Database {
  const db = openMemoryDatabase();
  runMigrations(db, migrations.filter((m) => m.version <= 4));
  const insertAccount = db.prepare('INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)');
  insertAccount.run(account, 'Checking', 'asset', 'USD', now, now);
  insertAccount.run(other, 'Empty', 'asset', 'USD', now, now);
  const insertEntry = db.prepare(
    'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  insertEntry.run('00000000-0000-4000-8000-000000000001', account, 300000, 'salary', null, '2024-04-01', now, now);
  insertEntry.run('00000000-0000-4000-8000-000000000002', account, -4550, 'groceries', 'Weekly shop, "organic"', '2024-04-10', now, now);
  insertEntry.run('00000000-0000-4000-8000-000000000003', account, -120000, 'rent', '', '2024-05-02', now, now);
  return db;
}

function schemaOf(db: Database): string[] {
  return (db.prepare("SELECT sql FROM sqlite_master WHERE tbl_name = 'entries' AND sql IS NOT NULL ORDER BY type DESC, name").all() as Array<{ sql: string }>).map((row) =>
    row.sql.replace(/\s+/g, ' ').replace(/"entries"/g, 'entries').trim(),
  );
}

function tableNames(db: Database): string[] {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as Array<{ name: string }>).map((row) => row.name);
}

function throwsConstraint(fn: () => unknown): void {
  assert.throws(fn, (error: unknown) => error instanceof Error && /constraint|cannot store/i.test(error.message));
}

describe('hardened entries schema', () => {
  it('adds a new migration and leaves the table list unchanged', () => {
    const db = openMemoryDatabase();
    const ran = runMigrations(db);
    assert.ok(ran.length >= 5, 'at least five migrations run on a fresh database');
    assert.ok(appliedVersions(db).includes(5));
    assert.deepEqual(tableNames(db), ['accounts', 'api_keys', 'entries', 'jobs', 'schema_migrations']);
    db.close();
  });

  it('keeps every existing row and value when an older database is upgraded', () => {
    const db = legacyDatabase();
    const before = db.prepare('SELECT * FROM entries ORDER BY id').all();
    assert.ok(runMigrations(db).includes(5));
    const after = db.prepare('SELECT * FROM entries ORDER BY id').all();
    assert.deepEqual(after, before);
    assert.equal(after.length, 3);
    db.close();
  });

  it('keeps the three indexes on entries', () => {
    const db = legacyDatabase();
    assert.ok(runMigrations(db).includes(5), 'the upgrade runs migration 5');
    const indexes = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'entries' AND sql IS NOT NULL").all() as Array<{ name: string }>).map((row) => row.name);
    for (const name of ['entries_account_idx', 'entries_category_idx', 'entries_occurred_idx']) {
      assert.ok(indexes.includes(name), `${name} exists after the upgrade`);
    }
    db.close();
  });

  it('refuses a zero or non-integer amount at the database level', () => {
    const db = legacyDatabase();
    runMigrations(db);
    const insert = db.prepare(
      'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    throwsConstraint(() => insert.run('00000000-0000-4000-8000-000000000010', account, 0, 'misc', null, '2024-06-01', now, now));
    throwsConstraint(() => insert.run('00000000-0000-4000-8000-000000000011', account, 12.5, 'misc', null, '2024-06-01', now, now));
    throwsConstraint(() => db.prepare('UPDATE entries SET amount_cents = 0 WHERE id = ?').run('00000000-0000-4000-8000-000000000001'));
    insert.run('00000000-0000-4000-8000-000000000012', account, -1, 'misc', null, '2024-06-01', now, now);
    assert.equal((db.prepare('SELECT COUNT(*) AS count FROM entries').get() as { count: number }).count, 4);
    db.close();
  });

  it('refuses an occurred_at that is not a YYYY-MM-DD date at the database level', () => {
    const db = legacyDatabase();
    runMigrations(db);
    const insert = db.prepare(
      'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    for (const bad of ['2024-6-1', '06/01/2024', '2024-06-01T00:00:00.000Z', '20240601', '']) {
      throwsConstraint(() => insert.run(`00000000-0000-4000-8000-00000000002${bad.length}`, account, 100, 'misc', null, bad, now, now));
    }
    insert.run('00000000-0000-4000-8000-000000000030', account, 100, 'misc', null, '2024-06-30', now, now);
    db.close();
  });

  it('refuses to delete an account that still has entries, with foreign keys still on', () => {
    const db = legacyDatabase();
    assert.ok(runMigrations(db).includes(5), 'the upgrade runs migration 5');
    assert.equal((db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number }).foreign_keys, 1);
    throwsConstraint(() => db.prepare('DELETE FROM accounts WHERE id = ?').run(account));
    assert.equal((db.prepare('SELECT COUNT(*) AS count FROM entries').get() as { count: number }).count, 3);
    db.prepare('DELETE FROM accounts WHERE id = ?').run(other);
    assert.equal((db.prepare('SELECT COUNT(*) AS count FROM accounts').get() as { count: number }).count, 1);
    throwsConstraint(() =>
      db
        .prepare('INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run('00000000-0000-4000-8000-000000000040', other, 100, 'misc', null, '2024-06-01', now, now),
    );
    db.close();
  });

  it('gives a fresh database and an upgraded database the same entries schema', () => {
    const fresh = openMemoryDatabase();
    runMigrations(fresh);
    const upgraded = legacyDatabase();
    assert.ok(runMigrations(upgraded).includes(5), 'the upgrade runs migration 5');
    assert.deepEqual(schemaOf(upgraded), schemaOf(fresh));
    assert.match(schemaOf(fresh)[0] ?? '', /ON DELETE RESTRICT/i);
    assert.deepEqual(appliedVersions(upgraded), appliedVersions(fresh));
    fresh.close();
    upgraded.close();
  });

  it('does not change the four existing migrations', () => {
    const hashes: Record<number, string> = {
      1: 'c35cc15bb922052a5c382a76f1c13fe03ff41c482a17ef52ec2753306010e8bc',
      2: '43c3f47cfd3465002f5a6a34f8a3593a45135027d43d233c2909e9e8a28e34b7',
      3: '5f8ea4b26246a0aec7fb42a9cc627a9da24243f1d60d763b0ea076bf0c11a5e5',
      4: '7e7a51d09f4d338dd6ecd7ab9072f5de3242e822f81fe6e3c40de9a2761f92fd',
    };
    for (const [version, expected] of Object.entries(hashes)) {
      const migration = migrations.find((m) => m.version === Number(version));
      assert.ok(migration, `migration ${version} exists`);
      assert.equal(createHash('sha256').update(migration.up.replace(/\s+/g, ' ').trim()).digest('hex'), expected, `migration ${version} is unchanged`);
    }
    const versions = migrations.map((m) => m.version);
    assert.deepEqual(versions, [...versions].sort((a, b) => a - b));
    assert.equal(new Set(versions).size, versions.length);
    assert.ok(versions.includes(5));
  });

  it('runs once: a second runMigrations is a no-op and nothing is pending', () => {
    const db = legacyDatabase();
    assert.ok(runMigrations(db).includes(5), 'the upgrade runs migration 5');
    assert.deepEqual(runMigrations(db), []);
    assert.deepEqual(pendingMigrations(db), []);
    assert.equal((db.prepare('SELECT COUNT(*) AS count FROM entries').get() as { count: number }).count, 3);
    db.close();
  });

  it('keeps the API behaviour: entries are created, invalid ones are 400, account deletion with entries is 409', async () => {
    const ctx = await createTestApp();
    try {
      const created = await createAccount(ctx);
      const entry = await createEntry(ctx, created.id, { amountCents: -4550, occurredAt: '2024-06-01' });
      assert.equal(entry.amountCents, -4550);
      const zero = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: created.id, amountCents: 0, category: 'x', occurredAt: '2024-06-01' } });
      assert.equal(zero.statusCode, 400);
      const del = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${created.id}`, headers: ctx.headers });
      assert.equal(del.statusCode, 409);
      const balance = await ctx.app.inject({ method: 'GET', url: `/accounts/${created.id}/balance`, headers: ctx.headers });
      assert.equal(balance.json().balanceCents, -4550);
      const constraint = (ctx.db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'entries'").get() as { sql: string }).sql;
      assert.match(constraint, /ON DELETE RESTRICT/i);
      assert.match(constraint, /CHECK/i);
    } finally {
      await ctx.close();
    }
  });
});
