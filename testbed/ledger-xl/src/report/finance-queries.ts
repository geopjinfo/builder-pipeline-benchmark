import type { DatabaseSync } from 'node:sqlite';

/** Reports over the finance modules: invoice aging, budget against actual, cash flow and counterparty balances. */

export interface AgingBucket {
  bucket: 'current' | '1-30' | '31-60' | '61-90' | '90+';
  invoiceCount: number;
  outstandingCents: number;
}

export interface AgingRow {
  invoiceId: string;
  number: string;
  counterparty: string;
  currency: string;
  dueOn: string;
  daysOverdue: number;
  bucket: AgingBucket['bucket'];
  totalCents: number;
  paidCents: number;
  outstandingCents: number;
}

export interface AgingReportData {
  asOf: string;
  rows: AgingRow[];
  buckets: AgingBucket[];
}

export interface BudgetActualRow {
  budgetId: string;
  category: string;
  period: string;
  currency: string;
  windowFrom: string;
  windowTo: string;
  amountCents: number;
  spentCents: number;
  remainingCents: number;
  ratio: number;
}

export interface CashflowRow {
  month: string;
  inflowCents: number;
  outflowCents: number;
  transfersCents: number;
  netCents: number;
  closingCents: number;
}

export interface CounterpartyBalanceRow {
  counterpartyId: string;
  name: string;
  kind: string;
  invoicedCents: number;
  paidCents: number;
  outstandingCents: number;
  openInvoices: number;
  entryCount: number;
}

function daysBetween(from: string, to: string): number {
  const a = Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, Number(from.slice(8, 10)));
  const b = Date.UTC(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1, Number(to.slice(8, 10)));
  return Math.round((b - a) / 86_400_000);
}

export function agingBucket(daysOverdue: number): AgingBucket['bucket'] {
  if (daysOverdue <= 0) return 'current';
  if (daysOverdue <= 30) return '1-30';
  if (daysOverdue <= 60) return '31-60';
  if (daysOverdue <= 90) return '61-90';
  return '90+';
}

const bucketOrder: AgingBucket['bucket'][] = ['current', '1-30', '31-60', '61-90', '90+'];

/** Issued invoices with what is still owed, bucketed by days past due at `asOf`. */
export function invoiceAging(db: DatabaseSync, asOf: string): AgingReportData {
  const rows = db
    .prepare(
      `SELECT i.id, i.number, i.currency, i.due_on, i.total_cents, c.name AS counterparty,
              COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.invoice_id = i.id AND p.status = 'settled'), 0) AS paid
       FROM invoices i
       JOIN counterparties c ON c.id = i.counterparty_id
       WHERE i.status = 'issued'
       ORDER BY i.due_on, i.number`,
    )
    .all() as Array<{ id: string; number: string; currency: string; due_on: string; total_cents: number; counterparty: string; paid: number }>;

  const aging: AgingRow[] = rows.map((row) => {
    const daysOverdue = daysBetween(row.due_on, asOf);
    const paidCents = Number(row.paid);
    return {
      invoiceId: row.id,
      number: row.number,
      counterparty: row.counterparty,
      currency: row.currency,
      dueOn: row.due_on,
      daysOverdue,
      bucket: agingBucket(daysOverdue),
      totalCents: Number(row.total_cents),
      paidCents,
      outstandingCents: Number(row.total_cents) - paidCents,
    };
  });

  const buckets: AgingBucket[] = bucketOrder.map((bucket) => {
    const inBucket = aging.filter((row) => row.bucket === bucket);
    return { bucket, invoiceCount: inBucket.length, outstandingCents: inBucket.reduce((sum, row) => sum + row.outstandingCents, 0) };
  });
  return { asOf, rows: aging, buckets };
}

function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const base = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(d, lastDay));
  return base.toISOString().slice(0, 10);
}

function minusOneDay(date: string): string {
  const t = new Date(`${date}T00:00:00.000Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}

const periodMonths: Record<string, number> = { monthly: 1, quarterly: 3, yearly: 12 };

export function budgetWindow(startsOn: string, period: string, asOf: string): { from: string; to: string } {
  const step = periodMonths[period] ?? 1;
  let from = startsOn;
  let to = minusOneDay(addMonths(from, step));
  while (asOf > to) {
    from = addMonths(from, step);
    to = minusOneDay(addMonths(from, step));
  }
  return { from, to };
}

/** Every budget with the spend of its category inside the period window that contains `asOf`. */
export function budgetVsActual(db: DatabaseSync, asOf: string): BudgetActualRow[] {
  const budgets = db
    .prepare(
      `SELECT b.id, b.period, b.currency, b.amount_cents, b.starts_on, b.ends_on, c.name AS category
       FROM budgets b JOIN categories c ON c.id = b.category_id
       ORDER BY c.name, b.starts_on`,
    )
    .all() as Array<{ id: string; period: string; currency: string; amount_cents: number; starts_on: string; ends_on: string | null; category: string }>;
  const spent = db.prepare('SELECT COALESCE(-SUM(amount_cents), 0) AS spent FROM entries WHERE category = ? AND amount_cents < 0 AND occurred_at >= ? AND occurred_at <= ?');
  return budgets
    .filter((b) => b.ends_on === null || b.ends_on >= asOf)
    .map((b) => {
      const window = budgetWindow(b.starts_on, b.period, asOf);
      const row = spent.get(b.category, window.from, window.to) as { spent: number };
      const spentCents = Number(row.spent);
      return {
        budgetId: b.id,
        category: b.category,
        period: b.period,
        currency: b.currency,
        windowFrom: window.from,
        windowTo: window.to,
        amountCents: Number(b.amount_cents),
        spentCents,
        remainingCents: Number(b.amount_cents) - spentCents,
        ratio: Number(b.amount_cents) === 0 ? 0 : Math.round((spentCents / Number(b.amount_cents)) * 10000) / 10000,
      };
    });
}

/** Cash flow per month across all accounts. Transfers are shown apart and excluded from inflow and outflow. */
export function cashflow(db: DatabaseSync, range: { from?: string; to?: string } = {}): CashflowRow[] {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (range.from) {
    conditions.push('occurred_at >= ?');
    params.push(`${range.from}-01`);
  }
  if (range.to) {
    conditions.push('substr(occurred_at, 1, 7) <= ?');
    params.push(range.to);
  }
  const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  const opening = range.from
    ? Number((db.prepare('SELECT COALESCE(SUM(amount_cents), 0) AS total FROM entries WHERE occurred_at < ?').get(`${range.from}-01`) as { total: number }).total)
    : 0;
  const rows = db
    .prepare(
      `SELECT substr(occurred_at, 1, 7) AS month,
              COALESCE(SUM(CASE WHEN category <> 'transfer' AND amount_cents > 0 THEN amount_cents ELSE 0 END), 0) AS inflow,
              COALESCE(SUM(CASE WHEN category <> 'transfer' AND amount_cents < 0 THEN -amount_cents ELSE 0 END), 0) AS outflow,
              COALESCE(SUM(CASE WHEN category = 'transfer' THEN ABS(amount_cents) ELSE 0 END), 0) / 2 AS transfers,
              COALESCE(SUM(amount_cents), 0) AS net
       FROM entries${where}
       GROUP BY month
       ORDER BY month`,
    )
    .all(...(params as never[])) as Array<{ month: string; inflow: number; outflow: number; transfers: number; net: number }>;
  let closing = opening;
  return rows.map((row) => {
    closing += Number(row.net);
    return { month: row.month, inflowCents: Number(row.inflow), outflowCents: Number(row.outflow), transfersCents: Number(row.transfers), netCents: Number(row.net), closingCents: closing };
  });
}

/** Per counterparty: invoiced, paid, outstanding and the number of entries that name it. */
export function counterpartyBalances(db: DatabaseSync, limit: number): CounterpartyBalanceRow[] {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.kind,
              COALESCE((SELECT SUM(i.total_cents) FROM invoices i WHERE i.counterparty_id = c.id AND i.status IN ('issued', 'paid')), 0) AS invoiced,
              COALESCE((SELECT SUM(p.amount_cents) FROM payments p JOIN invoices i ON i.id = p.invoice_id WHERE i.counterparty_id = c.id AND p.status = 'settled'), 0) AS paid,
              (SELECT COUNT(*) FROM invoices i WHERE i.counterparty_id = c.id AND i.status = 'issued') AS open_invoices,
              (SELECT COUNT(*) FROM entries e WHERE e.counterparty_id = c.id) AS entry_count
       FROM counterparties c
       ORDER BY (invoiced - paid) DESC, c.name
       LIMIT ?`,
    )
    .all(limit) as Array<{ id: string; name: string; kind: string; invoiced: number; paid: number; open_invoices: number; entry_count: number }>;
  return rows.map((row) => ({
    counterpartyId: row.id,
    name: row.name,
    kind: row.kind,
    invoicedCents: Number(row.invoiced),
    paidCents: Number(row.paid),
    outstandingCents: Number(row.invoiced) - Number(row.paid),
    openInvoices: Number(row.open_invoices),
    entryCount: Number(row.entry_count),
  }));
}
