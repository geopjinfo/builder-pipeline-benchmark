import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../db.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface ApiKey {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface IssuedApiKey {
  key: ApiKey;
  secret: string;
}

interface ApiKeyRow {
  id: string;
  name: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

const columns = 'id, name, created_at, last_used_at, revoked_at';

export function hashApiKey(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

function toApiKey(row: ApiKeyRow): ApiKey {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
  };
}

export class ApiKeyRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  issue(name: string): IssuedApiKey {
    const secret = `lk_${randomBytes(24).toString('base64url')}`;
    const key: ApiKey = {
      id: randomUUID(),
      name,
      createdAt: this.clock.now().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
    };
    execute(this.db, 'INSERT INTO api_keys (id, key_hash, name, created_at) VALUES (?, ?, ?, ?)', [
      key.id,
      hashApiKey(secret),
      key.name,
      key.createdAt,
    ]);
    return { key, secret };
  }

  findBySecret(secret: string): ApiKey | undefined {
    const row = queryOne<ApiKeyRow>(this.db, `SELECT ${columns} FROM api_keys WHERE key_hash = ?`, [
      hashApiKey(secret),
    ]);
    return row ? toApiKey(row) : undefined;
  }

  findById(id: string): ApiKey | undefined {
    const row = queryOne<ApiKeyRow>(this.db, `SELECT ${columns} FROM api_keys WHERE id = ?`, [id]);
    return row ? toApiKey(row) : undefined;
  }

  list(): ApiKey[] {
    return queryAll<ApiKeyRow>(this.db, `SELECT ${columns} FROM api_keys ORDER BY created_at`).map(toApiKey);
  }

  touch(id: string): void {
    execute(this.db, 'UPDATE api_keys SET last_used_at = ? WHERE id = ?', [this.clock.now().toISOString(), id]);
  }

  revoke(id: string): boolean {
    const result = execute(this.db, 'UPDATE api_keys SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL', [
      this.clock.now().toISOString(),
      id,
    ]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM api_keys');
    return Number(row?.count ?? 0);
  }
}
