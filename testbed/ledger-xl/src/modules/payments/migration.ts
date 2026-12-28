import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 11,
  name: 'create_payments',
  up: `
    CREATE TABLE payments (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices (id),
      account_id TEXT NOT NULL REFERENCES accounts (id),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      paid_on TEXT NOT NULL,
      method TEXT NOT NULL CHECK (method IN ('transfer', 'card', 'cash')),
      reference TEXT,
      status TEXT NOT NULL CHECK (status IN ('pending', 'settled', 'failed')),
      settled_at TEXT,
      entry_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX payments_invoice_id_idx ON payments (invoice_id);
    CREATE INDEX payments_account_id_idx ON payments (account_id);
  `,
};
