import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 1,
  name: 'create_accounts',
  up: `
    CREATE TABLE accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('asset', 'liability', 'income', 'expense')),
      currency TEXT NOT NULL,
      allow_negative INTEGER NOT NULL CHECK (allow_negative IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX accounts_name_idx ON accounts (name);
  `,
};
