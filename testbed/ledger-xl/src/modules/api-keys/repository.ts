import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Role } from '../../core/permissions.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface ApiKey {
  id: string;
  name: string;
  role: Role;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface IssuedApiKey {
  key: ApiKey;
  secret: string;
}

export interface ApiKeyFilter {
  role?: Role;
  includeRevoked?: boolean;
}

interface ApiKeyRow {
  id: string;
  name: string;
  role: Role;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

const columns = 'id, name, role, created_at, last_used_at, revoked_at';

export function hashApiKey(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

function toApiKey(row: ApiKeyRow): ApiKey {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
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

  issue(name: string, role: Role = 'operator'): IssuedApiKey {
    const secret = `lk_${randomBytes(24).toString('base64url')}`;
    const key: ApiKey = {
      id: randomUUID(),
      name,
      role,
      createdAt: this.clock.now().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
    };
    execute(this.db, 'INSERT INTO api_keys (id, key_hash, name, role, created_at) VALUES (?, ?, ?, ?, ?)', [
      key.id,
      hashApiKey(secret),
      key.name,
      key.role,
      key.createdAt,
    ]);
    return { key, secret };
  }

  findBySecret(secret: string): ApiKey | undefined {
    const row = queryOne<ApiKeyRow>(this.db, `SELECT ${columns} FROM api_keys WHERE key_hash = ?`, [hashApiKey(secret)]);
    return row ? toApiKey(row) : undefined;
  }

  findById(id: string): ApiKey | undefined {
    const row = queryOne<ApiKeyRow>(this.db, `SELECT ${columns} FROM api_keys WHERE id = ?`, [id]);
    return row ? toApiKey(row) : undefined;
  }

  list(filter: ApiKeyFilter, page: Page): PageResult<ApiKey> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    if (filter.role) {
      conditions.push('role = ?');
      params.push(filter.role);
    }
    if (!filter.includeRevoked) {
      conditions.push('revoked_at IS NULL');
    }
    const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM api_keys${clause}`, params);
    const rows = queryAll<ApiKeyRow>(this.db, `SELECT ${columns} FROM api_keys${clause} ORDER BY created_at, id LIMIT ? OFFSET ?`, [
      ...params,
      page.limit,
      page.offset,
    ]);
    return { items: rows.map(toApiKey), total: Number(countRow?.count ?? 0) };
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
