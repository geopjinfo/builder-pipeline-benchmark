import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 9,
  name: 'create_recurring_rules',
  up: `
    CREATE TABLE recurring_rules (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL REFERENCES accounts (id),
      amount_cents INTEGER NOT NULL,
      category TEXT NOT NULL,
      memo TEXT,
      cadence TEXT NOT NULL CHECK (cadence IN ('daily', 'weekly', 'monthly')),
      next_run_on TEXT NOT NULL,
      counterparty_id TEXT REFERENCES counterparties (id),
      active INTEGER NOT NULL CHECK (active IN (0, 1)),
      last_run_on TEXT,
      run_count INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX recurring_rules_due_idx ON recurring_rules (active, next_run_on);
    CREATE INDEX recurring_rules_account_id_idx ON recurring_rules (account_id);
    CREATE INDEX recurring_rules_counterparty_id_idx ON recurring_rules (counterparty_id);
  `,
};
