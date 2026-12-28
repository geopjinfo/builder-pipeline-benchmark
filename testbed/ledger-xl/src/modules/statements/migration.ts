import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 15,
  name: 'create_statements',
  up: `
    CREATE TABLE statements (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES accounts (id),
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      note TEXT,
      opening_cents INTEGER NOT NULL,
      closing_cents INTEGER NOT NULL,
      entry_count INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'closed')),
      closed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX statements_account_period_idx ON statements (account_id, period_start);
    CREATE INDEX statements_account_id_idx ON statements (account_id);
  `,
};
