import { execute, queryAll, transaction, type Database } from './db.js';
import { auditMigration } from './audit.js';
import { eventsMigration } from './events.js';
import { idempotencyMigration } from './idempotency.js';
import { moduleMigrations } from '../modules/index.js';

export interface Migration {
  version: number;
  name: string;
  up: string;
}

/**
 * Every migration the service knows, in version order. Module migrations carry versions 1 to 99 (one per module,
 * see src/modules/index.ts); core tables start at 100. A migration is never edited once it has shipped: a schema
 * change is a new version (CONVENTIONS.md §3).
 */
export const migrations: Migration[] = [...moduleMigrations, auditMigration, eventsMigration, idempotencyMigration].sort(
  (a, b) => a.version - b.version,
);

function ensureMigrationsTable(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `);
}

export function appliedVersions(db: Database): number[] {
  ensureMigrationsTable(db);
  const rows = queryAll<{ version: number }>(db, 'SELECT version FROM schema_migrations ORDER BY version');
  return rows.map((row) => Number(row.version));
}

export function runMigrations(db: Database, list: Migration[] = migrations): number[] {
  ensureMigrationsTable(db);
  const applied = new Set(appliedVersions(db));
  const sorted = [...list].sort((a, b) => a.version - b.version);
  const ran: number[] = [];

  for (const migration of sorted) {
    if (applied.has(migration.version)) {
      continue;
    }
    transaction(db, () => {
      db.exec(migration.up);
      execute(db, 'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [
        migration.version,
        migration.name,
        new Date().toISOString(),
      ]);
    });
    ran.push(migration.version);
  }

  return ran;
}

export function pendingMigrations(db: Database, list: Migration[] = migrations): Migration[] {
  const applied = new Set(appliedVersions(db));
  return list.filter((migration) => !applied.has(migration.version));
}

export function tableNames(db: Database): string[] {
  return queryAll<{ name: string }>(
    db,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  ).map((row) => row.name);
}
