import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateRecurringRuleInput, UpdateRecurringRuleInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface RecurringRule {
  id: string;
  accountId: string;
  amountCents: number;
  category: string;
  memo: string | null;
  cadence: 'daily' | 'weekly' | 'monthly';
  nextRunOn: string;
  counterpartyId: string | null;
  active: boolean;
  lastRunOn: string | null;
  runCount: number;
  createdAt: string;
  updatedAt: string;
}

interface RecurringRuleRow {
  id: string;
  account_id: string;
  amount_cents: number;
  category: string;
  memo: string | null;
  cadence: 'daily' | 'weekly' | 'monthly';
  next_run_on: string;
  counterparty_id: string | null;
  active: number;
  last_run_on: string | null;
  run_count: number;
  created_at: string;
  updated_at: string;
}

export interface RecurringRuleFilter {
  accountId?: string;
  cadence?: 'daily' | 'weekly' | 'monthly';
  active?: boolean;
}

const columns = 'id, account_id, amount_cents, category, memo, cadence, next_run_on, counterparty_id, active, last_run_on, run_count, created_at, updated_at';

function toRecurringRule(row: RecurringRuleRow): RecurringRule {
  return {
    id: row.id,
    accountId: row.account_id,
    amountCents: Number(row.amount_cents),
    category: row.category,
    memo: row.memo,
    cadence: row.cadence,
    nextRunOn: row.next_run_on,
    counterpartyId: row.counterparty_id,
    active: row.active === 1,
    lastRunOn: row.last_run_on,
    runCount: Number(row.run_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: RecurringRuleFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.accountId !== undefined) {
    conditions.push('account_id = ?');
    params.push(filter.accountId);
  }
  if (filter.cadence !== undefined) {
    conditions.push('cadence = ?');
    params.push(filter.cadence);
  }
  if (filter.active !== undefined) {
    conditions.push('active = ?');
    params.push(filter.active ? 1 : 0);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class RecurringRuleRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateRecurringRuleInput): RecurringRule {
    const now = this.clock.now().toISOString();
    const recurringRule: RecurringRule = {
      id: randomUUID(),
      accountId: input.accountId,
      amountCents: input.amountCents,
      category: input.category,
      memo: input.memo ?? null,
      cadence: input.cadence,
      nextRunOn: input.nextRunOn,
      counterpartyId: input.counterpartyId ?? null,
      active: input.active,
      lastRunOn: null,
      runCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO recurring_rules (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      recurringRule.id,
      recurringRule.accountId,
      recurringRule.amountCents,
      recurringRule.category,
      recurringRule.memo,
      recurringRule.cadence,
      recurringRule.nextRunOn,
      recurringRule.counterpartyId,
      recurringRule.active ? 1 : 0,
      recurringRule.lastRunOn,
      recurringRule.runCount,
      recurringRule.createdAt,
      recurringRule.updatedAt,
    ]);
    return recurringRule;
  }

  findById(id: string): RecurringRule | undefined {
    const row = queryOne<RecurringRuleRow>(this.db, `SELECT ${columns} FROM recurring_rules WHERE id = ?`, [id]);
    return row ? toRecurringRule(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): RecurringRule[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<RecurringRuleRow>(this.db, `SELECT ${columns} FROM recurring_rules WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toRecurringRule(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is RecurringRule => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM recurring_rules WHERE id = ?', [id]) !== undefined;
  }

  list(filter: RecurringRuleFilter, page: Page): PageResult<RecurringRule> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM recurring_rules${clause}`, params);
    const rows = queryAll<RecurringRuleRow>(
      this.db,
      `SELECT ${columns} FROM recurring_rules${clause} ORDER BY next_run_on, created_at LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toRecurringRule), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateRecurringRuleInput): RecurringRule | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: RecurringRule = {
      ...existing,
      accountId: input.accountId ?? existing.accountId,
      amountCents: input.amountCents ?? existing.amountCents,
      category: input.category ?? existing.category,
      memo: input.memo === undefined ? existing.memo : input.memo,
      cadence: input.cadence ?? existing.cadence,
      nextRunOn: input.nextRunOn ?? existing.nextRunOn,
      counterpartyId: input.counterpartyId === undefined ? existing.counterpartyId : input.counterpartyId,
      active: input.active ?? existing.active,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE recurring_rules SET account_id = ?, amount_cents = ?, category = ?, memo = ?, cadence = ?, next_run_on = ?, counterparty_id = ?, active = ?, updated_at = ? WHERE id = ?', [
      next.accountId,
      next.amountCents,
      next.category,
      next.memo,
      next.cadence,
      next.nextRunOn,
      next.counterpartyId,
      next.active ? 1 : 0,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM recurring_rules WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM recurring_rules');
    return Number(row?.count ?? 0);
  }

  /** Active rules whose next run date is on or before asOf, oldest first. */
  due(asOf: string): RecurringRule[] {
    return queryAll<RecurringRuleRow>(this.db, `SELECT ${columns} FROM recurring_rules WHERE active = 1 AND next_run_on <= ? ORDER BY next_run_on, created_at`, [asOf]).map(toRecurringRule);
  }

  advance(id: string, nextRunOn: string, lastRunOn: string): RecurringRule | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: RecurringRule = { ...existing, nextRunOn, lastRunOn, runCount: existing.runCount + 1, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE recurring_rules SET next_run_on = ?, last_run_on = ?, run_count = ?, updated_at = ? WHERE id = ?', [nextRunOn, lastRunOn, next.runCount, next.updatedAt, id]);
    return next;
  }

}
