import type { Migration } from '../../core/migrations.js';

export const migration: Migration = {
  version: 12,
  name: 'create_attachments',
  up: `
    CREATE TABLE attachments (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('entry', 'invoice', 'payment', 'counterparty')),
      entity_id TEXT NOT NULL,
      file_name TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      storage_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX attachments_entity_idx ON attachments (entity_type, entity_id);
  `,
};
