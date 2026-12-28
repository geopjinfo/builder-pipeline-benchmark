import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 18,
  name: 'create_transfers',
  up: `
    CREATE TABLE transfers (
      id TEXT PRIMARY KEY,
      from_account_id TEXT NOT NULL REFERENCES accounts (id),
      to_account_id TEXT NOT NULL REFERENCES accounts (id),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      occurred_at TEXT NOT NULL,
      memo TEXT,
      debit_entry_id TEXT,
      credit_entry_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX transfers_from_account_id_idx ON transfers (from_account_id);
    CREATE INDEX transfers_to_account_id_idx ON transfers (to_account_id);
  `,
};
