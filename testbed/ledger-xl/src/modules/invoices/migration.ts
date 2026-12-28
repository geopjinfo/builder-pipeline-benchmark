import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 10,
  name: 'create_invoices',
  up: `
    CREATE TABLE invoices (
      id TEXT PRIMARY KEY,
      counterparty_id TEXT NOT NULL REFERENCES counterparties (id),
      number TEXT NOT NULL,
      currency TEXT NOT NULL,
      total_cents INTEGER NOT NULL CHECK (total_cents > 0),
      issued_on TEXT NOT NULL,
      due_on TEXT NOT NULL,
      memo TEXT,
      status TEXT NOT NULL CHECK (status IN ('draft', 'issued', 'paid', 'void')),
      paid_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX invoices_number_idx ON invoices (number);
    CREATE INDEX invoices_counterparty_id_idx ON invoices (counterparty_id);
  `,
};
