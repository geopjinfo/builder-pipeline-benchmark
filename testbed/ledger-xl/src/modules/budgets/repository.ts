import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateBudgetInput, UpdateBudgetInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';
import type { PeriodWindow } from './period.js';
export interface Budget {
  id: string;
  categoryId: string;
  period: 'monthly' | 'quarterly' | 'yearly';
  amountCents: number;
  currency: string;
  startsOn: string;
  endsOn: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

interface BudgetRow {
  id: string;
  category_id: string;
  period: 'monthly' | 'quarterly' | 'yearly';
  amount_cents: number;
  currency: string;
  starts_on: string;
  ends_on: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface BudgetFilter {
  categoryId?: string;
  period?: 'monthly' | 'quarterly' | 'yearly';
  currency?: string;
}

const columns = 'id, category_id, period, amount_cents, currency, starts_on, ends_on, note, created_at, updated_at';

function toBudget(row: BudgetRow): Budget {
  return {
    id: row.id,
    categoryId: row.category_id,
    period: row.period,
    amountCents: Number(row.amount_cents),
    currency: row.currency,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: BudgetFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.categoryId !== undefined) {
    conditions.push('category_id = ?');
    params.push(filter.categoryId);
  }
  if (filter.period !== undefined) {
    conditions.push('period = ?');
    params.push(filter.period);
  }
  if (filter.currency !== undefined) {
    conditions.push('currency = ?');
    params.push(filter.currency);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class BudgetRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateBudgetInput): Budget {
    const now = this.clock.now().toISOString();
    const budget: Budget = {
      id: randomUUID(),
      categoryId: input.categoryId,
      period: input.period,
      amountCents: input.amountCents,
      currency: input.currency,
      startsOn: input.startsOn,
      endsOn: input.endsOn ?? null,
      note: input.note ?? null,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO budgets (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      budget.id,
      budget.categoryId,
      budget.period,
      budget.amountCents,
      budget.currency,
      budget.startsOn,
      budget.endsOn,
      budget.note,
      budget.createdAt,
      budget.updatedAt,
    ]);
    return budget;
  }

  findById(id: string): Budget | undefined {
    const row = queryOne<BudgetRow>(this.db, `SELECT ${columns} FROM budgets WHERE id = ?`, [id]);
    return row ? toBudget(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Budget[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<BudgetRow>(this.db, `SELECT ${columns} FROM budgets WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toBudget(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Budget => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM budgets WHERE id = ?', [id]) !== undefined;
  }

  list(filter: BudgetFilter, page: Page): PageResult<Budget> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM budgets${clause}`, params);
    const rows = queryAll<BudgetRow>(
      this.db,
      `SELECT ${columns} FROM budgets${clause} ORDER BY starts_on DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toBudget), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateBudgetInput): Budget | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Budget = {
      ...existing,
      categoryId: input.categoryId ?? existing.categoryId,
      period: input.period ?? existing.period,
      amountCents: input.amountCents ?? existing.amountCents,
      currency: input.currency ?? existing.currency,
      startsOn: input.startsOn ?? existing.startsOn,
      endsOn: input.endsOn === undefined ? existing.endsOn : input.endsOn,
      note: input.note === undefined ? existing.note : input.note,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE budgets SET category_id = ?, period = ?, amount_cents = ?, currency = ?, starts_on = ?, ends_on = ?, note = ?, updated_at = ? WHERE id = ?', [
      next.categoryId,
      next.period,
      next.amountCents,
      next.currency,
      next.startsOn,
      next.endsOn,
      next.note,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM budgets WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM budgets');
    return Number(row?.count ?? 0);
  }

  /** Spend of a category inside a window: the negative entries whose category name matches. */
  spent(categoryName: string, window: PeriodWindow): number {
    const row = queryOne<{ total: number | null }>(
      this.db,
      'SELECT SUM(amount_cents) AS total FROM entries WHERE category = ? AND amount_cents < 0 AND occurred_at >= ? AND occurred_at <= ?',
      [categoryName, window.from, window.to],
    );
    return -Number(row?.total ?? 0);
  }

}
