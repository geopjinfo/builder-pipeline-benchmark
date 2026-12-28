import { createHash } from 'node:crypto';
import { execute, queryOne, type Database } from './db.js';
import type { Clock } from '../shared/clock.js';
import { systemClock } from '../shared/clock.js';

/**
 * Stored replies for `Idempotency-Key` (CONVENTIONS.md §7). A create route that accepts the header looks the key up
 * before it writes and stores the reply after; a repeat with the same key and body gets the stored reply, a repeat
 * with another body is `idempotency_mismatch`.
 */
export interface StoredReply {
  key: string;
  route: string;
  requestHash: string;
  statusCode: number;
  body: unknown;
  createdAt: string;
}

interface StoredRow {
  key: string;
  route: string;
  request_hash: string;
  status_code: number;
  body_json: string;
  created_at: string;
}

export function hashRequest(body: unknown): string {
  return createHash('sha256').update(JSON.stringify(body ?? null)).digest('hex');
}

export class IdempotencyStore {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  find(route: string, key: string): StoredReply | undefined {
    const row = queryOne<StoredRow>(
      this.db,
      'SELECT key, route, request_hash, status_code, body_json, created_at FROM idempotency_keys WHERE route = ? AND key = ?',
      [route, key],
    );
    if (!row) {
      return undefined;
    }
    return {
      key: row.key,
      route: row.route,
      requestHash: row.request_hash,
      statusCode: Number(row.status_code),
      body: JSON.parse(row.body_json),
      createdAt: row.created_at,
    };
  }

  save(route: string, key: string, requestHash: string, statusCode: number, body: unknown): void {
    execute(
      this.db,
      'INSERT INTO idempotency_keys (key, route, request_hash, status_code, body_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [key, route, requestHash, statusCode, JSON.stringify(body), this.clock.now().toISOString()],
    );
  }

  purgeOlderThan(iso: string): number {
    return execute(this.db, 'DELETE FROM idempotency_keys WHERE created_at < ?', [iso]).changes;
  }
}

export const idempotencyMigration = {
  version: 102,
  name: 'create_idempotency_keys',
  up: `
    CREATE TABLE idempotency_keys (
      key TEXT NOT NULL,
      route TEXT NOT NULL,
      request_hash TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      body_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (route, key)
    );
  `,
};
