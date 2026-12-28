import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateCounterpartyInput, UpdateCounterpartyInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Counterparty {
  id: string;
  name: string;
  kind: 'person' | 'company';
  email: string | null;
  taxId: string | null;
  defaultCategory: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CounterpartyRow {
  id: string;
  name: string;
  kind: 'person' | 'company';
  email: string | null;
  tax_id: string | null;
  default_category: string | null;
  created_at: string;
  updated_at: string;
}

export interface CounterpartyFilter {
  kind?: 'person' | 'company';
}

const columns = 'id, name, kind, email, tax_id, default_category, created_at, updated_at';

function toCounterparty(row: CounterpartyRow): Counterparty {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    email: row.email,
    taxId: row.tax_id,
    defaultCategory: row.default_category,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: CounterpartyFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.kind !== undefined) {
    conditions.push('kind = ?');
    params.push(filter.kind);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class CounterpartyRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateCounterpartyInput): Counterparty {
    const now = this.clock.now().toISOString();
    const counterparty: Counterparty = {
      id: randomUUID(),
      name: input.name,
      kind: input.kind,
      email: input.email ?? null,
      taxId: input.taxId ?? null,
      defaultCategory: input.defaultCategory ?? null,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO counterparties (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      counterparty.id,
      counterparty.name,
      counterparty.kind,
      counterparty.email,
      counterparty.taxId,
      counterparty.defaultCategory,
      counterparty.createdAt,
      counterparty.updatedAt,
    ]);
    return counterparty;
  }

  findById(id: string): Counterparty | undefined {
    const row = queryOne<CounterpartyRow>(this.db, `SELECT ${columns} FROM counterparties WHERE id = ?`, [id]);
    return row ? toCounterparty(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Counterparty[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<CounterpartyRow>(this.db, `SELECT ${columns} FROM counterparties WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toCounterparty(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Counterparty => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM counterparties WHERE id = ?', [id]) !== undefined;
  }

  findByName(name: string): Counterparty | undefined {
    const row = queryOne<CounterpartyRow>(this.db, `SELECT ${columns} FROM counterparties WHERE name = ?`, [name]);
    return row ? toCounterparty(row) : undefined;
  }

  list(filter: CounterpartyFilter, page: Page): PageResult<Counterparty> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM counterparties${clause}`, params);
    const rows = queryAll<CounterpartyRow>(
      this.db,
      `SELECT ${columns} FROM counterparties${clause} ORDER BY name LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toCounterparty), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateCounterpartyInput): Counterparty | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Counterparty = {
      ...existing,
      name: input.name ?? existing.name,
      kind: input.kind ?? existing.kind,
      email: input.email === undefined ? existing.email : input.email,
      taxId: input.taxId === undefined ? existing.taxId : input.taxId,
      defaultCategory: input.defaultCategory === undefined ? existing.defaultCategory : input.defaultCategory,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE counterparties SET name = ?, kind = ?, email = ?, tax_id = ?, default_category = ?, updated_at = ? WHERE id = ?', [
      next.name,
      next.kind,
      next.email,
      next.taxId,
      next.defaultCategory,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM counterparties WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM counterparties');
    return Number(row?.count ?? 0);
  }

  /** Rows in other tables that point at this counterparty; a non-empty result blocks deletion. */
  dependents(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
    const entries = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entries WHERE counterparty_id = ?', [id]);
    if (Number(entries?.count ?? 0) > 0) counts.entries = Number(entries?.count ?? 0);
    const invoices = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM invoices WHERE counterparty_id = ?', [id]);
    if (Number(invoices?.count ?? 0) > 0) counts.invoices = Number(invoices?.count ?? 0);
    return counts;
  }

}
