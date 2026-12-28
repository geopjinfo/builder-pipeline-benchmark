import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateStatementInput, UpdateStatementInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';
export interface StatementTotals {
  openingCents: number;
  closingCents: number;
  entryCount: number;
}

export interface StatementLine {
  entryId: string;
  occurredAt: string;
  category: string;
  memo: string | null;
  amountCents: number;
  runningCents: number;
}
export interface Statement {
  id: string;
  accountId: string;
  periodStart: string;
  periodEnd: string;
  note: string | null;
  openingCents: number;
  closingCents: number;
  entryCount: number;
  status: 'open' | 'closed';
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface StatementRow {
  id: string;
  account_id: string;
  period_start: string;
  period_end: string;
  note: string | null;
  opening_cents: number;
  closing_cents: number;
  entry_count: number;
  status: 'open' | 'closed';
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StatementFilter {
  accountId?: string;
  status?: 'open' | 'closed';
}

const columns = 'id, account_id, period_start, period_end, note, opening_cents, closing_cents, entry_count, status, closed_at, created_at, updated_at';

function toStatement(row: StatementRow): Statement {
  return {
    id: row.id,
    accountId: row.account_id,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    note: row.note,
    openingCents: Number(row.opening_cents),
    closingCents: Number(row.closing_cents),
    entryCount: Number(row.entry_count),
    status: row.status,
    closedAt: row.closed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: StatementFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.accountId !== undefined) {
    conditions.push('account_id = ?');
    params.push(filter.accountId);
  }
  if (filter.status !== undefined) {
    conditions.push('status = ?');
    params.push(filter.status);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class StatementRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateStatementInput, totals: StatementTotals): Statement {
    const now = this.clock.now().toISOString();
    const statement: Statement = {
      id: randomUUID(),
      accountId: input.accountId,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
      note: input.note ?? null,
      openingCents: totals.openingCents,
      closingCents: totals.closingCents,
      entryCount: totals.entryCount,
      status: 'open',
      closedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO statements (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      statement.id,
      statement.accountId,
      statement.periodStart,
      statement.periodEnd,
      statement.note,
      statement.openingCents,
      statement.closingCents,
      statement.entryCount,
      statement.status,
      statement.closedAt,
      statement.createdAt,
      statement.updatedAt,
    ]);
    return statement;
  }

  findById(id: string): Statement | undefined {
    const row = queryOne<StatementRow>(this.db, `SELECT ${columns} FROM statements WHERE id = ?`, [id]);
    return row ? toStatement(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Statement[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<StatementRow>(this.db, `SELECT ${columns} FROM statements WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toStatement(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Statement => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM statements WHERE id = ?', [id]) !== undefined;
  }

  list(filter: StatementFilter, page: Page): PageResult<Statement> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM statements${clause}`, params);
    const rows = queryAll<StatementRow>(
      this.db,
      `SELECT ${columns} FROM statements${clause} ORDER BY period_start DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toStatement), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateStatementInput): Statement | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Statement = {
      ...existing,
      note: input.note === undefined ? existing.note : input.note,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE statements SET note = ?, updated_at = ? WHERE id = ?', [
      next.note,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM statements WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM statements');
    return Number(row?.count ?? 0);
  }

  setStatus(id: string, status: Statement['status'], closedAt: string | null): Statement | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Statement = { ...existing, status, closedAt, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE statements SET status = ?, closed_at = ?, updated_at = ? WHERE id = ?', [next.status, next.closedAt, next.updatedAt, id]);
    return next;
  }

  totals(accountId: string, periodStart: string, periodEnd: string): StatementTotals {
    const before = queryOne<{ total: number | null }>(this.db, 'SELECT SUM(amount_cents) AS total FROM entries WHERE account_id = ? AND occurred_at < ?', [accountId, periodStart]);
    const inside = queryOne<{ total: number | null; count: number }>(this.db, 'SELECT SUM(amount_cents) AS total, COUNT(*) AS count FROM entries WHERE account_id = ? AND occurred_at >= ? AND occurred_at <= ?', [accountId, periodStart, periodEnd]);
    const openingCents = Number(before?.total ?? 0);
    return { openingCents, closingCents: openingCents + Number(inside?.total ?? 0), entryCount: Number(inside?.count ?? 0) };
  }

  overlapping(accountId: string, periodStart: string, periodEnd: string): Statement | undefined {
    const row = queryOne<StatementRow>(this.db, `SELECT ${columns} FROM statements WHERE account_id = ? AND period_start <= ? AND period_end >= ? LIMIT 1`, [accountId, periodEnd, periodStart]);
    return row ? toStatement(row) : undefined;
  }

  /** The entries of the period with a running balance, oldest first. */
  lines(statement: Statement): StatementLine[] {
    const rows = queryAll<{ id: string; occurred_at: string; category: string; memo: string | null; amount_cents: number }>(
      this.db,
      'SELECT id, occurred_at, category, memo, amount_cents FROM entries WHERE account_id = ? AND occurred_at >= ? AND occurred_at <= ? ORDER BY occurred_at, created_at, id',
      [statement.accountId, statement.periodStart, statement.periodEnd],
    );
    let running = statement.openingCents;
    return rows.map((row) => {
      running += Number(row.amount_cents);
      return { entryId: row.id, occurredAt: row.occurred_at, category: row.category, memo: row.memo, amountCents: Number(row.amount_cents), runningCents: running };
    });
  }

  setTotals(id: string, totals: StatementTotals): Statement | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Statement = { ...existing, ...totals, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE statements SET opening_cents = ?, closing_cents = ?, entry_count = ?, updated_at = ? WHERE id = ?', [next.openingCents, next.closingCents, next.entryCount, next.updatedAt, id]);
    return next;
  }
}
