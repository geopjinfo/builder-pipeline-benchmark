import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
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
      counterparty_id TEXT REFERENCES counterparties (id),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX entries_account_occurred_idx ON entries (account_id, occurred_at);
    CREATE INDEX entries_category_idx ON entries (category);
    CREATE INDEX entries_occurred_idx ON entries (occurred_at);
    CREATE INDEX entries_account_id_idx ON entries (account_id);
    CREATE INDEX entries_counterparty_id_idx ON entries (counterparty_id);
  `,
};
