import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateReconciliationInput, UpdateReconciliationInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Reconciliation {
  id: string;
  accountId: string;
  statementId: string | null;
  asOf: string;
  expectedCents: number;
  note: string | null;
  actualCents: number;
  differenceCents: number;
  status: 'open' | 'matched' | 'completed';
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ReconciliationRow {
  id: string;
  account_id: string;
  statement_id: string | null;
  as_of: string;
  expected_cents: number;
  note: string | null;
  actual_cents: number;
  difference_cents: number;
  status: 'open' | 'matched' | 'completed';
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReconciliationFilter {
  accountId?: string;
  status?: 'open' | 'matched' | 'completed';
}

const columns = 'id, account_id, statement_id, as_of, expected_cents, note, actual_cents, difference_cents, status, completed_at, created_at, updated_at';

function toReconciliation(row: ReconciliationRow): Reconciliation {
  return {
    id: row.id,
    accountId: row.account_id,
    statementId: row.statement_id,
    asOf: row.as_of,
    expectedCents: Number(row.expected_cents),
    note: row.note,
    actualCents: Number(row.actual_cents),
    differenceCents: Number(row.difference_cents),
    status: row.status,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: ReconciliationFilter): { clause: string; params: unknown[] } {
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

export class ReconciliationRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateReconciliationInput, actualCents: number): Reconciliation {
    const now = this.clock.now().toISOString();
    const reconciliation: Reconciliation = {
      id: randomUUID(),
      accountId: input.accountId,
      statementId: input.statementId ?? null,
      asOf: input.asOf,
      expectedCents: input.expectedCents,
      note: input.note ?? null,
      actualCents: actualCents,
      differenceCents: input.expectedCents - actualCents,
      status: input.expectedCents === actualCents ? 'matched' : 'open',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO reconciliations (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      reconciliation.id,
      reconciliation.accountId,
      reconciliation.statementId,
      reconciliation.asOf,
      reconciliation.expectedCents,
      reconciliation.note,
      reconciliation.actualCents,
      reconciliation.differenceCents,
      reconciliation.status,
      reconciliation.completedAt,
      reconciliation.createdAt,
      reconciliation.updatedAt,
    ]);
    return reconciliation;
  }

  findById(id: string): Reconciliation | undefined {
    const row = queryOne<ReconciliationRow>(this.db, `SELECT ${columns} FROM reconciliations WHERE id = ?`, [id]);
    return row ? toReconciliation(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Reconciliation[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<ReconciliationRow>(this.db, `SELECT ${columns} FROM reconciliations WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toReconciliation(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Reconciliation => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM reconciliations WHERE id = ?', [id]) !== undefined;
  }

  list(filter: ReconciliationFilter, page: Page): PageResult<Reconciliation> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM reconciliations${clause}`, params);
    const rows = queryAll<ReconciliationRow>(
      this.db,
      `SELECT ${columns} FROM reconciliations${clause} ORDER BY as_of DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toReconciliation), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateReconciliationInput): Reconciliation | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Reconciliation = {
      ...existing,
      statementId: input.statementId === undefined ? existing.statementId : input.statementId,
      note: input.note === undefined ? existing.note : input.note,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE reconciliations SET statement_id = ?, note = ?, updated_at = ? WHERE id = ?', [
      next.statementId,
      next.note,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM reconciliations WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM reconciliations');
    return Number(row?.count ?? 0);
  }

  setStatus(id: string, status: Reconciliation['status'], completedAt: string | null): Reconciliation | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Reconciliation = { ...existing, status, completedAt, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE reconciliations SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?', [next.status, next.completedAt, next.updatedAt, id]);
    return next;
  }

  actualBalance(accountId: string, asOf: string): number {
    const row = queryOne<{ total: number | null }>(this.db, 'SELECT SUM(amount_cents) AS total FROM entries WHERE account_id = ? AND occurred_at <= ?', [accountId, asOf]);
    return Number(row?.total ?? 0);
  }

  setActual(id: string, actualCents: number): Reconciliation | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const differenceCents = existing.expectedCents - actualCents;
    const status: Reconciliation['status'] = existing.status === 'completed' ? 'completed' : differenceCents === 0 ? 'matched' : 'open';
    const next: Reconciliation = { ...existing, actualCents, differenceCents, status, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE reconciliations SET actual_cents = ?, difference_cents = ?, status = ?, updated_at = ? WHERE id = ?', [actualCents, differenceCents, status, next.updatedAt, id]);
    return next;
  }

}
