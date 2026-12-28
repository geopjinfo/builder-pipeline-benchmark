import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openMemoryDatabase } from '../../src/api/db.js';
import { appliedVersions, migrations, pendingMigrations, runMigrations } from '../../src/api/migrations.js';

describe('migrations', () => {
  it('applies every migration once', () => {
    const db = openMemoryDatabase();
    const first = runMigrations(db);
    assert.deepEqual(first, migrations.map((migration) => migration.version));
    const second = runMigrations(db);
    assert.deepEqual(second, []);
    assert.deepEqual(appliedVersions(db), first);
    db.close();
  });

  it('reports pending migrations', () => {
    const db = openMemoryDatabase();
    assert.equal(pendingMigrations(db).length, migrations.length);
    runMigrations(db, migrations.slice(0, 1));
    assert.equal(pendingMigrations(db).length, migrations.length - 1);
    db.close();
  });

  it('rolls back a failing migration', () => {
    const db = openMemoryDatabase();
    const broken = [
      { version: 1, name: 'ok', up: 'CREATE TABLE ok (id INTEGER)' },
      { version: 2, name: 'broken', up: 'CREATE TABLE broken (id INTEGER); INSERT INTO nope VALUES (1);' },
    ];
    assert.throws(() => runMigrations(db, broken));
    assert.deepEqual(appliedVersions(db), [1]);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'broken'").all();
    assert.equal(tables.length, 0);
    db.close();
  });

  it('creates the expected tables', () => {
    const db = openMemoryDatabase();
    runMigrations(db);
    const names = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as Array<{
      name: string;
    }>).map((row) => row.name);
    assert.deepEqual(names, ['accounts', 'api_keys', 'entries', 'jobs', 'schema_migrations']);
    db.close();
  });
});
