import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

export type Row = object;

export interface OpenDatabaseOptions {
  path?: string;
  readonly?: boolean;
}

export function openDatabase(options: OpenDatabaseOptions = {}): Database {
  const path = options.path ?? ':memory:';
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
  }
  const db = new DatabaseSync(path, { readOnly: options.readonly ?? false });
  if (!options.readonly) {
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('PRAGMA busy_timeout = 5000');
  }
  return db;
}

export function openMemoryDatabase(): Database {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

export function queryAll<T extends Row = Row>(db: Database, sql: string, params: unknown[] = []): T[] {
  return db.prepare(sql).all(...(params as never[])) as T[];
}

export function queryOne<T extends Row = Row>(db: Database, sql: string, params: unknown[] = []): T | undefined {
  return db.prepare(sql).get(...(params as never[])) as T | undefined;
}

export function execute(db: Database, sql: string, params: unknown[] = []): { changes: number } {
  const result = db.prepare(sql).run(...(params as never[]));
  return { changes: Number(result.changes) };
}

export function transaction<T>(db: Database, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
