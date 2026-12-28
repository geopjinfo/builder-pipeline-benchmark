import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 7,
  name: 'create_tags',
  up: `
    CREATE TABLE tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX tags_name_idx ON tags (name);
    CREATE TABLE entry_tags (
      entry_id TEXT NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
      tag_id TEXT NOT NULL REFERENCES tags (id),
      tagged_at TEXT NOT NULL,
      PRIMARY KEY (entry_id, tag_id)
    );
    CREATE INDEX entry_tags_tag_idx ON entry_tags (tag_id);
  `,
};
