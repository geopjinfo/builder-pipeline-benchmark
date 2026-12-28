import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreatePaymentInput, UpdatePaymentInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Payment {
  id: string;
  invoiceId: string;
  accountId: string;
  amountCents: number;
  paidOn: string;
  method: 'transfer' | 'card' | 'cash';
  reference: string | null;
  status: 'pending' | 'settled' | 'failed';
  settledAt: string | null;
  entryId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PaymentRow {
  id: string;
  invoice_id: string;
  account_id: string;
  amount_cents: number;
  paid_on: string;
  method: 'transfer' | 'card' | 'cash';
  reference: string | null;
  status: 'pending' | 'settled' | 'failed';
  settled_at: string | null;
  entry_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentFilter {
  invoiceId?: string;
  accountId?: string;
  status?: 'pending' | 'settled' | 'failed';
  method?: 'transfer' | 'card' | 'cash';
}

const columns = 'id, invoice_id, account_id, amount_cents, paid_on, method, reference, status, settled_at, entry_id, created_at, updated_at';

function toPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    invoiceId: row.invoice_id,
    accountId: row.account_id,
    amountCents: Number(row.amount_cents),
    paidOn: row.paid_on,
    method: row.method,
    reference: row.reference,
    status: row.status,
    settledAt: row.settled_at,
    entryId: row.entry_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: PaymentFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.invoiceId !== undefined) {
    conditions.push('invoice_id = ?');
    params.push(filter.invoiceId);
  }
  if (filter.accountId !== undefined) {
    conditions.push('account_id = ?');
    params.push(filter.accountId);
  }
  if (filter.status !== undefined) {
    conditions.push('status = ?');
    params.push(filter.status);
  }
  if (filter.method !== undefined) {
    conditions.push('method = ?');
    params.push(filter.method);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class PaymentRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreatePaymentInput): Payment {
    const now = this.clock.now().toISOString();
    const payment: Payment = {
      id: randomUUID(),
      invoiceId: input.invoiceId,
      accountId: input.accountId,
      amountCents: input.amountCents,
      paidOn: input.paidOn,
      method: input.method,
      reference: input.reference ?? null,
      status: 'pending',
      settledAt: null,
      entryId: null,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO payments (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      payment.id,
      payment.invoiceId,
      payment.accountId,
      payment.amountCents,
      payment.paidOn,
      payment.method,
      payment.reference,
      payment.status,
      payment.settledAt,
      payment.entryId,
      payment.createdAt,
      payment.updatedAt,
    ]);
    return payment;
  }

  findById(id: string): Payment | undefined {
    const row = queryOne<PaymentRow>(this.db, `SELECT ${columns} FROM payments WHERE id = ?`, [id]);
    return row ? toPayment(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Payment[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<PaymentRow>(this.db, `SELECT ${columns} FROM payments WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toPayment(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Payment => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM payments WHERE id = ?', [id]) !== undefined;
  }

  list(filter: PaymentFilter, page: Page): PageResult<Payment> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM payments${clause}`, params);
    const rows = queryAll<PaymentRow>(
      this.db,
      `SELECT ${columns} FROM payments${clause} ORDER BY paid_on DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toPayment), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdatePaymentInput): Payment | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Payment = {
      ...existing,
      paidOn: input.paidOn ?? existing.paidOn,
      method: input.method ?? existing.method,
      reference: input.reference === undefined ? existing.reference : input.reference,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE payments SET paid_on = ?, method = ?, reference = ?, updated_at = ? WHERE id = ?', [
      next.paidOn,
      next.method,
      next.reference,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM payments WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM payments');
    return Number(row?.count ?? 0);
  }

  setStatus(id: string, status: Payment['status'], settledAt: string | null): Payment | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Payment = { ...existing, status, settledAt, updatedAt: this.clock.now().toISOString() };
    execute(this.db, 'UPDATE payments SET status = ?, settled_at = ?, updated_at = ? WHERE id = ?', [next.status, next.settledAt, next.updatedAt, id]);
    return next;
  }

  /** Marks the payment settled and records the ledger entry it produced. */
  settle(id: string, entryId: string, settledAt: string): Payment | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Payment = { ...existing, status: 'settled', entryId, settledAt, updatedAt: this.clock.now().toISOString() };
    execute(this.db, "UPDATE payments SET status = 'settled', entry_id = ?, settled_at = ?, updated_at = ? WHERE id = ?", [entryId, settledAt, next.updatedAt, id]);
    return next;
  }

  sumForInvoice(invoiceId: string, status: Payment['status']): number {
    const row = queryOne<{ total: number | null }>(this.db, 'SELECT SUM(amount_cents) AS total FROM payments WHERE invoice_id = ? AND status = ?', [invoiceId, status]);
    return Number(row?.total ?? 0);
  }

}
