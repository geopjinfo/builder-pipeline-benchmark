import type { Migration } from '../core/migrations.js';

/** The job queue's table. `SqliteJobStore` creates the same table when it is missing, so the two must agree. */
export const jobsMigration: Migration = {
  version: 4,
  name: 'create_jobs',
  up: `
    CREATE TABLE jobs (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL,
      timeout_ms INTEGER NOT NULL,
      run_at TEXT NOT NULL,
      idempotency_key TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      finished_at TEXT
    );
    CREATE UNIQUE INDEX jobs_idempotency_idx ON jobs (type, idempotency_key);
    CREATE INDEX jobs_status_run_at_idx ON jobs (status, run_at);
  `,
};
