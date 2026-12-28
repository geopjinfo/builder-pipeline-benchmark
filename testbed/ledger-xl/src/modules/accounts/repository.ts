import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateAccountInput, UpdateAccountInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Account {
  id: string;
  name: string;
  type: 'asset' | 'liability' | 'income' | 'expense';
  currency: string;
  allowNegative: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AccountRow {
  id: string;
  name: string;
  type: 'asset' | 'liability' | 'income' | 'expense';
  currency: string;
  allow_negative: number;
  created_at: string;
  updated_at: string;
}

export interface AccountFilter {
  type?: 'asset' | 'liability' | 'income' | 'expense';
  currency?: string;
}

const columns = 'id, name, type, currency, allow_negative, created_at, updated_at';

function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    currency: row.currency,
    allowNegative: row.allow_negative === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: AccountFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.type !== undefined) {
    conditions.push('type = ?');
    params.push(filter.type);
  }
  if (filter.currency !== undefined) {
    conditions.push('currency = ?');
    params.push(filter.currency);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class AccountRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateAccountInput): Account {
    const now = this.clock.now().toISOString();
    const account: Account = {
      id: randomUUID(),
      name: input.name,
      type: input.type,
      currency: input.currency,
      allowNegative: input.allowNegative,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO accounts (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?)`, [
      account.id,
      account.name,
      account.type,
      account.currency,
      account.allowNegative ? 1 : 0,
      account.createdAt,
      account.updatedAt,
    ]);
    return account;
  }

  findById(id: string): Account | undefined {
    const row = queryOne<AccountRow>(this.db, `SELECT ${columns} FROM accounts WHERE id = ?`, [id]);
    return row ? toAccount(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Account[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<AccountRow>(this.db, `SELECT ${columns} FROM accounts WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toAccount(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Account => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM accounts WHERE id = ?', [id]) !== undefined;
  }

  findByName(name: string): Account | undefined {
    const row = queryOne<AccountRow>(this.db, `SELECT ${columns} FROM accounts WHERE name = ?`, [name]);
    return row ? toAccount(row) : undefined;
  }

  list(filter: AccountFilter, page: Page): PageResult<Account> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM accounts${clause}`, params);
    const rows = queryAll<AccountRow>(
      this.db,
      `SELECT ${columns} FROM accounts${clause} ORDER BY name LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toAccount), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateAccountInput): Account | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Account = {
      ...existing,
      name: input.name ?? existing.name,
      type: input.type ?? existing.type,
      currency: input.currency ?? existing.currency,
      allowNegative: input.allowNegative ?? existing.allowNegative,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE accounts SET name = ?, type = ?, currency = ?, allow_negative = ?, updated_at = ? WHERE id = ?', [
      next.name,
      next.type,
      next.currency,
      next.allowNegative ? 1 : 0,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM accounts WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM accounts');
    return Number(row?.count ?? 0);
  }

  /** Rows in other tables that point at this account; a non-empty result blocks deletion. */
  dependents(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
    const entries = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entries WHERE account_id = ?', [id]);
    if (Number(entries?.count ?? 0) > 0) counts.entries = Number(entries?.count ?? 0);
    return counts;
  }

  balance(id: string): { balanceCents: number; entryCount: number } {
    const row = queryOne<{ total: number | null; count: number }>(
      this.db,
      'SELECT SUM(amount_cents) AS total, COUNT(*) AS count FROM entries WHERE account_id = ?',
      [id],
    );
    return { balanceCents: Number(row?.total ?? 0), entryCount: Number(row?.count ?? 0) };
  }

}
