import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateEntryInput, UpdateEntryInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Entry {
  id: string;
  accountId: string;
  amountCents: number;
  category: string;
  memo: string | null;
  occurredAt: string;
  counterpartyId: string | null;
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
  counterparty_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EntryFilter {
  accountId?: string;
  category?: string;
  counterpartyId?: string;
  from?: string;
  to?: string;
}

const columns = 'id, account_id, amount_cents, category, memo, occurred_at, counterparty_id, created_at, updated_at';

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    accountId: row.account_id,
    amountCents: Number(row.amount_cents),
    category: row.category,
    memo: row.memo,
    occurredAt: row.occurred_at,
    counterpartyId: row.counterparty_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: EntryFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.accountId !== undefined) {
    conditions.push('account_id = ?');
    params.push(filter.accountId);
  }
  if (filter.category !== undefined) {
    conditions.push('category = ?');
    params.push(filter.category);
  }
  if (filter.counterpartyId !== undefined) {
    conditions.push('counterparty_id = ?');
    params.push(filter.counterpartyId);
  }
  if (filter.from !== undefined) {
    conditions.push('occurred_at >= ?');
    params.push(filter.from);
  }
  if (filter.to !== undefined) {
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
      counterpartyId: input.counterpartyId ?? null,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO entries (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      entry.id,
      entry.accountId,
      entry.amountCents,
      entry.category,
      entry.memo,
      entry.occurredAt,
      entry.counterpartyId,
      entry.createdAt,
      entry.updatedAt,
    ]);
    return entry;
  }

  findById(id: string): Entry | undefined {
    const row = queryOne<EntryRow>(this.db, `SELECT ${columns} FROM entries WHERE id = ?`, [id]);
    return row ? toEntry(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Entry[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<EntryRow>(this.db, `SELECT ${columns} FROM entries WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toEntry(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Entry => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM entries WHERE id = ?', [id]) !== undefined;
  }

  list(filter: EntryFilter, page: Page): PageResult<Entry> {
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
      counterpartyId: input.counterpartyId === undefined ? existing.counterpartyId : input.counterpartyId,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE entries SET account_id = ?, amount_cents = ?, category = ?, memo = ?, occurred_at = ?, counterparty_id = ?, updated_at = ? WHERE id = ?', [
      next.accountId,
      next.amountCents,
      next.category,
      next.memo,
      next.occurredAt,
      next.counterpartyId,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM entries WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entries');
    return Number(row?.count ?? 0);
  }

  countByAccount(accountId: string): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entries WHERE account_id = ?', [accountId]);
    return Number(row?.count ?? 0);
  }

}
