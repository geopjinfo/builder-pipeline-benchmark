import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync;

export type Row = object;

export interface OpenDatabaseOptions {
  path?: string;
  readonly?: boolean;
}

/**
 * Counts the statements each connection runs. Tests and the query budget checks read it; production code never
 * does. The counter is per connection, so a test that wants a per-request number resets it before the request.
 */
export class QueryCounter {
  private total = 0;
  private readonly bySql = new Map<string, number>();

  record(sql: string): void {
    this.total += 1;
    const key = sql.replace(/\s+/g, ' ').trim();
    this.bySql.set(key, (this.bySql.get(key) ?? 0) + 1);
  }

  count(): number {
    return this.total;
  }

  statements(): Array<{ sql: string; count: number }> {
    return [...this.bySql.entries()].map(([sql, count]) => ({ sql, count }));
  }

  reset(): void {
    this.total = 0;
    this.bySql.clear();
  }
}

const counters = new WeakMap<Database, QueryCounter>();

export function queryCounter(db: Database): QueryCounter {
  let counter = counters.get(db);
  if (!counter) {
    counter = new QueryCounter();
    counters.set(db, counter);
  }
  return counter;
}

function configure(db: Database, readonly: boolean): void {
  if (!readonly) {
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('PRAGMA busy_timeout = 5000');
  }
}

export function openDatabase(options: OpenDatabaseOptions = {}): Database {
  const path = options.path ?? ':memory:';
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true });
  }
  const db = new DatabaseSync(path, { readOnly: options.readonly ?? false });
  configure(db, options.readonly ?? false);
  return db;
}

export function openMemoryDatabase(): Database {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

export function queryAll<T extends Row = Row>(db: Database, sql: string, params: unknown[] = []): T[] {
  queryCounter(db).record(sql);
  return db.prepare(sql).all(...(params as never[])) as T[];
}

export function queryOne<T extends Row = Row>(db: Database, sql: string, params: unknown[] = []): T | undefined {
  queryCounter(db).record(sql);
  return db.prepare(sql).get(...(params as never[])) as T | undefined;
}

export function execute(db: Database, sql: string, params: unknown[] = []): { changes: number } {
  queryCounter(db).record(sql);
  const result = db.prepare(sql).run(...(params as never[]));
  return { changes: Number(result.changes) };
}

export function inTransaction(db: Database): boolean {
  return db.isTransaction;
}

/**
 * Runs `fn` inside one SQLite transaction. A write transaction takes the write lock up front (BEGIN IMMEDIATE), so
 * two connections never both read a value and then both write it. A nested call joins the outer transaction.
 */
export function transaction<T>(db: Database, fn: () => T): T {
  if (db.isTransaction) {
    return fn();
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function isBusyError(error: unknown): boolean {
  return error instanceof Error && /SQLITE_BUSY|database is locked/i.test(error.message);
}
