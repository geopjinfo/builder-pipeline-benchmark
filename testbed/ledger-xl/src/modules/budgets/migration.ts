import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 8,
  name: 'create_budgets',
  up: `
    CREATE TABLE budgets (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES categories (id),
      period TEXT NOT NULL CHECK (period IN ('monthly', 'quarterly', 'yearly')),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      currency TEXT NOT NULL,
      starts_on TEXT NOT NULL,
      ends_on TEXT,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX budgets_category_id_idx ON budgets (category_id);
  `,
};
