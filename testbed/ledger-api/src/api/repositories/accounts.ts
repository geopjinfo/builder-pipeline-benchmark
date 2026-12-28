import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../db.js';
import type { AccountType, CreateAccountInput, UpdateAccountInput } from '../schemas/accounts.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

interface AccountRow {
  id: string;
  name: string;
  type: AccountType;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface AccountFilter {
  type?: AccountType;
}

const columns = 'id, name, type, currency, created_at, updated_at';

function toAccount(row: AccountRow): Account {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    currency: row.currency,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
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
      createdAt: now,
      updatedAt: now,
    };
    execute(
      this.db,
      `INSERT INTO accounts (${columns}) VALUES (?, ?, ?, ?, ?, ?)`,
      [account.id, account.name, account.type, account.currency, account.createdAt, account.updatedAt],
    );
    return account;
  }

  findById(id: string): Account | undefined {
    const row = queryOne<AccountRow>(this.db, `SELECT ${columns} FROM accounts WHERE id = ?`, [id]);
    return row ? toAccount(row) : undefined;
  }

  findByName(name: string): Account | undefined {
    const row = queryOne<AccountRow>(this.db, `SELECT ${columns} FROM accounts WHERE name = ?`, [name]);
    return row ? toAccount(row) : undefined;
  }

  list(filter: AccountFilter = {}): Account[] {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.type) {
      where.push('type = ?');
      params.push(filter.type);
    }
    const clause = where.length > 0 ? ` WHERE ${where.join(' AND ')}` : '';
    const rows = queryAll<AccountRow>(this.db, `SELECT ${columns} FROM accounts${clause} ORDER BY name`, params);
    return rows.map(toAccount);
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
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE accounts SET name = ?, type = ?, currency = ?, updated_at = ? WHERE id = ?', [
      next.name,
      next.type,
      next.currency,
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

  balance(id: string): { balanceCents: number; entryCount: number } {
    const row = queryOne<{ total: number | null; count: number }>(
      this.db,
      'SELECT SUM(amount_cents) AS total, COUNT(*) AS count FROM entries WHERE account_id = ?',
      [id],
    );
    return {
      balanceCents: Number(row?.total ?? 0),
      entryCount: Number(row?.count ?? 0),
    };
  }
}
