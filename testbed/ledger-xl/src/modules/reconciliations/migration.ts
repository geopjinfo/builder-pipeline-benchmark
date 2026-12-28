import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 17,
  name: 'create_reconciliations',
  up: `
    CREATE TABLE reconciliations (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES accounts (id),
      statement_id TEXT REFERENCES statements (id),
      as_of TEXT NOT NULL,
      expected_cents INTEGER NOT NULL,
      note TEXT,
      actual_cents INTEGER NOT NULL,
      difference_cents INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'matched', 'completed')),
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX reconciliations_account_id_idx ON reconciliations (account_id);
    CREATE INDEX reconciliations_statement_id_idx ON reconciliations (statement_id);
  `,
};
