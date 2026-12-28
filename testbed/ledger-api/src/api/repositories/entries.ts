import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../db.js';
import type { CreateEntryInput, UpdateEntryInput } from '../schemas/entries.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Entry {
  id: string;
  accountId: string;
  amountCents: number;
  category: string;
  memo: string | null;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

interface EntryRow {
  id: string;
  account_id: string;
  amount_cents: number;
  category: string;
  memo: string | null;
  occurred_at: string;
  created_at: string;
  updated_at: string;
}

export interface EntryFilter {
  accountId?: string;
  category?: string;
  from?: string;
  to?: string;
}

export interface Page {
  limit: number;
  offset: number;
}

export interface EntryPage {
  items: Entry[];
  total: number;
}

const columns = 'id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at';

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    accountId: row.account_id,
    amountCents: Number(row.amount_cents),
    category: row.category,
    memo: row.memo,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: EntryFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.accountId) {
    conditions.push('account_id = ?');
    params.push(filter.accountId);
  }
  if (filter.category) {
    conditions.push('category = ?');
    params.push(filter.category);
  }
  if (filter.from) {
    conditions.push('occurred_at >= ?');
    params.push(filter.from);
  }
  if (filter.to) {
    conditions.push('occurred_at <= ?');
    params.push(filter.to);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class EntryRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateEntryInput): Entry {
    const now = this.clock.now().toISOString();
    const entry: Entry = {
      id: randomUUID(),
      accountId: input.accountId,
      amountCents: input.amountCents,
      category: input.category,
      memo: input.memo ?? null,
      occurredAt: input.occurredAt,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO entries (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      entry.id,
      entry.accountId,
      entry.amountCents,
      entry.category,
      entry.memo,
      entry.occurredAt,
      entry.createdAt,
      entry.updatedAt,
    ]);
    return entry;
  }

  findById(id: string): Entry | undefined {
    const row = queryOne<EntryRow>(this.db, `SELECT ${columns} FROM entries WHERE id = ?`, [id]);
    return row ? toEntry(row) : undefined;
  }

  list(filter: EntryFilter, page: Page): EntryPage {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM entries${clause}`, params);
    const rows = queryAll<EntryRow>(
      this.db,
      `SELECT ${columns} FROM entries${clause} ORDER BY occurred_at DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toEntry), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateEntryInput): Entry | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Entry = {
      ...existing,
      accountId: input.accountId ?? existing.accountId,
      amountCents: input.amountCents ?? existing.amountCents,
      category: input.category ?? existing.category,
      memo: input.memo === undefined ? existing.memo : input.memo,
      occurredAt: input.occurredAt ?? existing.occurredAt,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(
      this.db,
      'UPDATE entries SET account_id = ?, amount_cents = ?, category = ?, memo = ?, occurred_at = ?, updated_at = ? WHERE id = ?',
      [next.accountId, next.amountCents, next.category, next.memo, next.occurredAt, next.updatedAt, id],
    );
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM entries WHERE id = ?', [id]);
    return result.changes > 0;
  }

  countByAccount(accountId: string): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entries WHERE account_id = ?', [
      accountId,
    ]);
    return Number(row?.count ?? 0);
  }
}
