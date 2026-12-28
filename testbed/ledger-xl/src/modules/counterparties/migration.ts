import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 6,
  name: 'create_counterparties',
  up: `
    CREATE TABLE counterparties (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('person', 'company')),
      email TEXT,
      tax_id TEXT,
      default_category TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX counterparties_name_idx ON counterparties (name);
  `,
};
