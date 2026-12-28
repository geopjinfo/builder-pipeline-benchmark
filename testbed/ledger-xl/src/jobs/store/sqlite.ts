import type { DatabaseSync } from 'node:sqlite';
import {
  emptyStatusCounts,
  type Job,
  type JobPayload,
  type JobStatus,
  type JobStore,
  type StatusCounts,
} from '../types.js';

interface JobRow {
  id: string;
  type: string;
  payload: string;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  timeout_ms: number;
  run_at: string;
  idempotency_key: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
}

const columns =
  'id, type, payload, status, attempts, max_attempts, timeout_ms, run_at, idempotency_key, last_error, created_at, updated_at, finished_at';

export const jobsTableSql = `
  CREATE TABLE IF NOT EXISTS jobs (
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
  CREATE UNIQUE INDEX IF NOT EXISTS jobs_idempotency_idx ON jobs (type, idempotency_key);
  CREATE INDEX IF NOT EXISTS jobs_status_run_at_idx ON jobs (status, run_at);
`;

function parsePayload(raw: string): JobPayload {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {};
  }
  return parsed as JobPayload;
}

function toJob(row: JobRow): Job {
  return {
    id: row.id,
    type: row.type,
    payload: parsePayload(row.payload),
    status: row.status,
    attempts: Number(row.attempts),
    maxAttempts: Number(row.max_attempts),
    timeoutMs: Number(row.timeout_ms),
    runAt: row.run_at,
    idempotencyKey: row.idempotency_key,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    finishedAt: row.finished_at,
  };
}

export interface SqliteJobStoreOptions {
  ensureSchema?: boolean;
}

export class SqliteJobStore implements JobStore {
  constructor(
    private readonly db: DatabaseSync,
    options: SqliteJobStoreOptions = {},
  ) {
    if (options.ensureSchema ?? true) {
      this.db.exec(jobsTableSql);
    }
  }

  async insert(job: Job): Promise<Job> {
    this.db
      .prepare(`INSERT INTO jobs (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(
        job.id,
        job.type,
        JSON.stringify(job.payload),
        job.status,
        job.attempts,
        job.maxAttempts,
        job.timeoutMs,
        job.runAt,
        job.idempotencyKey,
        job.lastError,
        job.createdAt,
        job.updatedAt,
        job.finishedAt,
      );
    return { ...job };
  }

  async get(id: string): Promise<Job | undefined> {
    const row = this.db.prepare(`SELECT ${columns} FROM jobs WHERE id = ?`).get(id) as JobRow | undefined;
    return row ? toJob(row) : undefined;
  }

  async findByIdempotencyKey(type: string, key: string): Promise<Job | undefined> {
    const row = this.db
      .prepare(`SELECT ${columns} FROM jobs WHERE type = ? AND idempotency_key = ?`)
      .get(type, key) as JobRow | undefined;
    return row ? toJob(row) : undefined;
  }

  async claimNext(now: string): Promise<Job | undefined> {
    const row = this.db
      .prepare(
        `UPDATE jobs SET status = 'running', updated_at = ?
         WHERE id = (
           SELECT id FROM jobs WHERE status = 'pending' AND run_at <= ?
           ORDER BY run_at, created_at LIMIT 1
         )
         RETURNING ${columns}`,
      )
      .get(now, now) as JobRow | undefined;
    return row ? toJob(row) : undefined;
  }

  async nextRunAt(): Promise<string | undefined> {
    const row = this.db.prepare(`SELECT MIN(run_at) AS run_at FROM jobs WHERE status = 'pending'`).get() as
      | { run_at: string | null }
      | undefined;
    return row?.run_at ?? undefined;
  }

  async update(job: Job): Promise<Job> {
    const result = this.db
      .prepare(
        `UPDATE jobs SET payload = ?, status = ?, attempts = ?, max_attempts = ?, timeout_ms = ?, run_at = ?,
         last_error = ?, updated_at = ?, finished_at = ? WHERE id = ?`,
      )
      .run(
        JSON.stringify(job.payload),
        job.status,
        job.attempts,
        job.maxAttempts,
        job.timeoutMs,
        job.runAt,
        job.lastError,
        job.updatedAt,
        job.finishedAt,
        job.id,
      );
    if (Number(result.changes) === 0) {
      throw new Error(`Job ${job.id} does not exist`);
    }
    return { ...job };
  }

  async listByStatus(status: JobStatus, limit = 100): Promise<Job[]> {
    const rows = this.db
      .prepare(`SELECT ${columns} FROM jobs WHERE status = ? ORDER BY created_at LIMIT ?`)
      .all(status, limit) as unknown as JobRow[];
    return rows.map(toJob);
  }

  async countByStatus(): Promise<StatusCounts> {
    const rows = this.db.prepare('SELECT status, COUNT(*) AS count FROM jobs GROUP BY status').all() as Array<{
      status: JobStatus;
      count: number;
    }>;
    const counts = emptyStatusCounts();
    for (const row of rows) {
      counts[row.status] = Number(row.count);
    }
    return counts;
  }

  async clear(): Promise<void> {
    this.db.exec('DELETE FROM jobs');
  }
}
