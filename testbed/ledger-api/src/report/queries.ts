import type { DatabaseSync } from 'node:sqlite';

export interface MonthRange {
  from?: string;
  to?: string;
}

export interface MonthlyRow {
  month: string;
  incomeCents: number;
  expenseCents: number;
  netCents: number;
  entryCount: number;
}

export interface CategoryRow {
  category: string;
  totalCents: number;
  entryCount: number;
  shareOfTotal: number;
}

export interface AccountRow {
  accountId: string;
  name: string;
  type: string;
  currency: string;
  balanceCents: number;
  entryCount: number;
}

export interface AccountQueryOptions extends MonthRange {
  limit: number;
  currency?: string;
}

function monthBounds(range: MonthRange): { conditions: string[]; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (range.from) {
    conditions.push('e.occurred_at >= ?');
    params.push(`${range.from}-01`);
  }
  if (range.to) {
    conditions.push("substr(e.occurred_at, 1, 7) <= ?");
    params.push(range.to);
  }
  return { conditions, params };
}

function whereClause(conditions: string[]): string {
  return conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
}

export function monthlySummary(db: DatabaseSync, range: MonthRange = {}): MonthlyRow[] {
  const { conditions, params } = monthBounds(range);
  const rows = db
    .prepare(
      `SELECT substr(e.occurred_at, 1, 7) AS month,
              COALESCE(SUM(CASE WHEN e.amount_cents > 0 THEN e.amount_cents ELSE 0 END), 0) AS income,
              COALESCE(SUM(CASE WHEN e.amount_cents < 0 THEN -e.amount_cents ELSE 0 END), 0) AS expense,
              COALESCE(SUM(e.amount_cents), 0) AS net,
              COUNT(*) AS entry_count
       FROM entries e${whereClause(conditions)}
       GROUP BY month
       ORDER BY month`,
    )
    .all(...(params as never[])) as Array<{
    month: string;
    income: number;
    expense: number;
    net: number;
    entry_count: number;
  }>;

  return rows.map((row) => ({
    month: row.month,
    incomeCents: Number(row.income),
    expenseCents: Number(row.expense),
    netCents: Number(row.net),
    entryCount: Number(row.entry_count),
  }));
}

export function categoryTotals(db: DatabaseSync, range: MonthRange = {}): CategoryRow[] {
  const { conditions, params } = monthBounds(range);
  const rows = db
    .prepare(
      `SELECT e.category AS category,
              COALESCE(SUM(e.amount_cents), 0) AS total,
              COUNT(*) AS entry_count
       FROM entries e${whereClause(conditions)}
       GROUP BY e.category
       ORDER BY ABS(total) DESC, category`,
    )
    .all(...(params as never[])) as Array<{ category: string; total: number; entry_count: number }>;

  const absoluteTotal = rows.reduce((sum, row) => sum + Math.abs(Number(row.total)), 0);
  return rows.map((row) => ({
    category: row.category,
    totalCents: Number(row.total),
    entryCount: Number(row.entry_count),
    shareOfTotal: absoluteTotal === 0 ? 0 : Math.abs(Number(row.total)) / absoluteTotal,
  }));
}

export function topAccounts(db: DatabaseSync, options: AccountQueryOptions): AccountRow[] {
  const { conditions, params } = monthBounds(options);
  const accountConditions: string[] = [];
  const accountParams: unknown[] = [];
  if (options.currency) {
    accountConditions.push('a.currency = ?');
    accountParams.push(options.currency);
  }

  const entryJoin = conditions.length > 0 ? ` AND ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT a.id AS account_id, a.name, a.type, a.currency,
              COALESCE(SUM(e.amount_cents), 0) AS balance,
              COUNT(e.id) AS entry_count
       FROM accounts a
       LEFT JOIN entries e ON e.account_id = a.id${entryJoin}
       ${whereClause(accountConditions)}
       GROUP BY a.id
       ORDER BY ABS(balance) DESC, a.name
       LIMIT ?`,
    )
    .all(...([...params, ...accountParams, options.limit] as never[])) as Array<{
    account_id: string;
    name: string;
    type: string;
    currency: string;
    balance: number;
    entry_count: number;
  }>;

  return rows.map((row) => ({
    accountId: row.account_id,
    name: row.name,
    type: row.type,
    currency: row.currency,
    balanceCents: Number(row.balance),
    entryCount: Number(row.entry_count),
  }));
}
