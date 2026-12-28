import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 13,
  name: 'create_notes',
  up: `
    CREATE TABLE notes (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('account', 'entry', 'invoice', 'counterparty')),
      entity_id TEXT NOT NULL,
      body TEXT NOT NULL,
      pinned INTEGER NOT NULL CHECK (pinned IN (0, 1)),
      author_key_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX notes_entity_idx ON notes (entity_type, entity_id);
  `,
};
