import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateExchangeRateInput, UpdateExchangeRateInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface ExchangeRate {
  id: string;
  base: string;
  quote: string;
  asOf: string;
  rateMicros: number;
  source: string;
  createdAt: string;
  updatedAt: string;
}

interface ExchangeRateRow {
  id: string;
  base: string;
  quote: string;
  as_of: string;
  rate_micros: number;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface ExchangeRateFilter {
  base?: string;
  quote?: string;
}

const columns = 'id, base, quote, as_of, rate_micros, source, created_at, updated_at';

function toExchangeRate(row: ExchangeRateRow): ExchangeRate {
  return {
    id: row.id,
    base: row.base,
    quote: row.quote,
    asOf: row.as_of,
    rateMicros: Number(row.rate_micros),
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: ExchangeRateFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.base !== undefined) {
    conditions.push('base = ?');
    params.push(filter.base);
  }
  if (filter.quote !== undefined) {
    conditions.push('quote = ?');
    params.push(filter.quote);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class ExchangeRateRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateExchangeRateInput): ExchangeRate {
    const now = this.clock.now().toISOString();
    const exchangeRate: ExchangeRate = {
      id: randomUUID(),
      base: input.base,
      quote: input.quote,
      asOf: input.asOf,
      rateMicros: input.rateMicros,
      source: input.source,

      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO exchange_rates (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
      exchangeRate.id,
      exchangeRate.base,
      exchangeRate.quote,
      exchangeRate.asOf,
      exchangeRate.rateMicros,
      exchangeRate.source,
      exchangeRate.createdAt,
      exchangeRate.updatedAt,
    ]);
    return exchangeRate;
  }

  findById(id: string): ExchangeRate | undefined {
    const row = queryOne<ExchangeRateRow>(this.db, `SELECT ${columns} FROM exchange_rates WHERE id = ?`, [id]);
    return row ? toExchangeRate(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): ExchangeRate[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<ExchangeRateRow>(this.db, `SELECT ${columns} FROM exchange_rates WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toExchangeRate(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is ExchangeRate => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM exchange_rates WHERE id = ?', [id]) !== undefined;
  }

  list(filter: ExchangeRateFilter, page: Page): PageResult<ExchangeRate> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM exchange_rates${clause}`, params);
    const rows = queryAll<ExchangeRateRow>(
      this.db,
      `SELECT ${columns} FROM exchange_rates${clause} ORDER BY as_of DESC, base, quote LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toExchangeRate), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateExchangeRateInput): ExchangeRate | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: ExchangeRate = {
      ...existing,
      rateMicros: input.rateMicros ?? existing.rateMicros,
      source: input.source ?? existing.source,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE exchange_rates SET rate_micros = ?, source = ?, updated_at = ? WHERE id = ?', [
      next.rateMicros,
      next.source,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM exchange_rates WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM exchange_rates');
    return Number(row?.count ?? 0);
  }

  findForDay(base: string, quote: string, asOf: string): ExchangeRate | undefined {
    const row = queryOne<ExchangeRateRow>(this.db, `SELECT ${columns} FROM exchange_rates WHERE base = ? AND quote = ? AND as_of = ?`, [base, quote, asOf]);
    return row ? toExchangeRate(row) : undefined;
  }

  /** The most recent rate on or before asOf. */
  latest(base: string, quote: string, asOf: string): ExchangeRate | undefined {
    const row = queryOne<ExchangeRateRow>(this.db, `SELECT ${columns} FROM exchange_rates WHERE base = ? AND quote = ? AND as_of <= ? ORDER BY as_of DESC LIMIT 1`, [base, quote, asOf]);
    return row ? toExchangeRate(row) : undefined;
  }

}
