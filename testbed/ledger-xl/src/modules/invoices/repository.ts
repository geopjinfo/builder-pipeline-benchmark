import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateInvoiceInput, UpdateInvoiceInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Invoice {
  id: string;
  counterpartyId: string;
  number: string;
  currency: string;
  totalCents: number;
  issuedOn: string;
  dueOn: string;
  memo: string | null;
  status: 'draft' | 'issued' | 'paid' | 'void';
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface InvoiceRow {
  id: string;
  counterparty_id: string;
  number: string;
  currency: string;
  total_cents: number;
  issued_on: string;
  due_on: string;
  memo: string | null;
  status: 'draft' | 'issued' | 'paid' | 'void';
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceFilter {
  counterpartyId?: string;
  status?: 'draft' | 'issued' | 'paid' | 'void';
  currency?: string;
}

const columns = 'id, counterparty_id, number, currency, total_cents, issued_on, due_on, memo, status, paid_at, created_at, updated_at';

function toInvoice(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    counterpartyId: row.counterparty_id,
    number: row.number,
    currency: row.currency,
    totalCents: Number(row.total_cents),
    issuedOn: row.issued_on,
    dueOn: row.due_on,
    memo: row.memo,
    status: row.status,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: InvoiceFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.counterpartyId !== undefined) {
    conditions.push('counterparty_id = ?');
    params.push(filter.counterpartyId);
  }
  if (filter.status !== undefined) {
    conditions.push('status = ?');
    params.push(filter.status);
  }
  if (filter.currency !== undefined) {
    conditions.push('currency = ?');
    params.push(filter.currency);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class InvoiceRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateInvoiceInput): Invoice {
    const now = this.clock.now().toISOString();
    const invoice: Invoice = {
      id: randomUUID(),
      counterpartyId: input.counterpartyId,
      number: input.number,
      currency: input.currency,
      totalCents: input.totalCents,
      issuedOn: input.issuedOn,
      dueOn: input.dueOn,
      memo: input.memo ?? null,
      status: 'draft',
      paidAt: null,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO invoices (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      invoice.id,
      invoice.counterpartyId,
      invoice.number,
      invoice.currency,
      invoice.totalCents,
      invoice.issuedOn,
      invoice.dueOn,
      invoice.memo,
      invoice.status,
      invoice.paidAt,
      invoice.createdAt,
      invoice.updatedAt,
    ]);
    return invoice;
  }

  findById(id: string): Invoice | undefined {
    const row = queryOne<InvoiceRow>(this.db, `SELECT ${columns} FROM invoices WHERE id = ?`, [id]);
    return row ? toInvoice(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Invoice[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<InvoiceRow>(this.db, `SELECT ${columns} FROM invoices WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toInvoice(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Invoice => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM invoices WHERE id = ?', [id]) !== undefined;
  }

  findByNumber(number: string): Invoice | undefined {
    const row = queryOne<InvoiceRow>(this.db, `SELECT ${columns} FROM invoices WHERE number = ?`, [number]);
    return row ? toInvoice(row) : undefined;
  }

  list(filter: InvoiceFilter, page: Page): PageResult<Invoice> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM invoices${clause}`, params);
    const rows = queryAll<InvoiceRow>(
      this.db,
      `SELECT ${columns} FROM invoices${clause} ORDER BY issued_on DESC, number LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toInvoice), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateInvoiceInput): Invoice | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Invoice = {
      ...existing,
      totalCents: input.totalCents ?? existing.totalCents,
      issuedOn: input.issuedOn ?? existing.issuedOn,
      dueOn: input.dueOn ?? existing.dueOn,
      memo: input.memo === undefined ? existing.memo : input.memo,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE invoices SET total_cents = ?, issued_on = ?, due_on = ?, memo = ?, updated_at = ? WHERE id = ?', [
      next.totalCents,
      next.issuedOn,
      next.dueOn,
      next.memo,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM invoices WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM invoices');
    return Number(row?.count ?? 0);
  }

  /** Rows in other tables that point at this invoice; a non-empty result blocks deletion. */
  dependents(id: string): Record<string, number> {
    const counts: Record<string, number> = {};
    const payments = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM payments WHERE invoice_id = ?', [id]);
    if (Number(payments?.count ?? 0) > 0) counts.payments = Number(payments?.count ?? 0);
    return counts;
  }

  setStatus(id: string, status: Invoice['status'], paidAt: string | null): Invoice | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Invoice = { ...existing, status, paidAt, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE invoices SET status = ?, paid_at = ?, updated_at = ? WHERE id = ?', [next.status, next.paidAt, next.updatedAt, id]);
    return next;
  }

  /** Settled payments against the invoice, in cents. */
  paidCents(id: string): number {
    const row = queryOne<{ total: number | null }>(this.db, "SELECT SUM(amount_cents) AS total FROM payments WHERE invoice_id = ? AND status = 'settled'", [id]);
    return Number(row?.total ?? 0);
  }

  overdue(asOf: string): Invoice[] {
    return queryAll<InvoiceRow>(this.db, `SELECT ${columns} FROM invoices WHERE status = 'issued' AND due_on < ? ORDER BY due_on, number`, [asOf]).map(toInvoice);
  }

}
