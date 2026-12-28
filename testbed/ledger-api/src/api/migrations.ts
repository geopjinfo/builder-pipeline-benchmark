import { execute, queryAll, transaction, type Database } from './db.js';

export interface Migration {
  version: number;
  name: string;
  up: string;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'create_accounts',
    up: `
      CREATE TABLE accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('asset', 'liability', 'income', 'expense')),
        currency TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE UNIQUE INDEX accounts_name_idx ON accounts (name);
    `,
  },
  {
    version: 2,
    name: 'create_entries',
    up: `
      CREATE TABLE entries (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES accounts (id),
        amount_cents INTEGER NOT NULL,
        category TEXT NOT NULL,
        memo TEXT,
        occurred_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX entries_account_idx ON entries (account_id, occurred_at);
      CREATE INDEX entries_category_idx ON entries (category);
      CREATE INDEX entries_occurred_idx ON entries (occurred_at);
    `,
  },
  {
    version: 3,
    name: 'create_api_keys',
    up: `
      CREATE TABLE api_keys (
        id TEXT PRIMARY KEY,
        key_hash TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_used_at TEXT,
        revoked_at TEXT
      );
    `,
  },
  {
    version: 4,
    name: 'create_jobs',
    up: `
      CREATE TABLE jobs (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        payload TEXT NOT NULL,
        status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL,
        timeout_ms INTEGER NOT NULL,
        run_at TEXT NOT NULL,
        idempotency_key TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        finished_at TEXT
      );
      CREATE UNIQUE INDEX jobs_idempotency_idx ON jobs (type, idempotency_key);
      CREATE INDEX jobs_status_run_at_idx ON jobs (status, run_at);
    `,
  },
];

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
