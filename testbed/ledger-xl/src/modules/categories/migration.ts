import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 5,
  name: 'create_categories',
  up: `
    CREATE TABLE categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('income', 'expense', 'transfer')),
      parent_id TEXT REFERENCES categories (id),
      color TEXT,
      archived INTEGER NOT NULL CHECK (archived IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX categories_name_idx ON categories (name);
    CREATE INDEX categories_parent_id_idx ON categories (parent_id);
  `,
};
