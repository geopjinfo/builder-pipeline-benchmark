import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateTransferInput, UpdateTransferInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';

export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountCents: number;
  occurredAt: string;
  memo: string | null;
  debitEntryId: string | null;
  creditEntryId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface TransferRow {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount_cents: number;
  occurred_at: string;
  memo: string | null;
  debit_entry_id: string | null;
  credit_entry_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TransferFilter {
  fromAccountId?: string;
  toAccountId?: string;
}

const columns = 'id, from_account_id, to_account_id, amount_cents, occurred_at, memo, debit_entry_id, credit_entry_id, created_at, updated_at';

function toTransfer(row: TransferRow): Transfer {
  return {
    id: row.id,
    fromAccountId: row.from_account_id,
    toAccountId: row.to_account_id,
    amountCents: Number(row.amount_cents),
    occurredAt: row.occurred_at,
    memo: row.memo,
    debitEntryId: row.debit_entry_id,
    creditEntryId: row.credit_entry_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: TransferFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.fromAccountId !== undefined) {
    conditions.push('from_account_id = ?');
    params.push(filter.fromAccountId);
  }
  if (filter.toAccountId !== undefined) {
    conditions.push('to_account_id = ?');
    params.push(filter.toAccountId);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class TransferRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateTransferInput): Transfer {
    const now = this.clock.now().toISOString();
    const transfer: Transfer = {
      id: randomUUID(),
      fromAccountId: input.fromAccountId,
      toAccountId: input.toAccountId,
      amountCents: input.amountCents,
      occurredAt: input.occurredAt,
      memo: input.memo ?? null,
      debitEntryId: null,
      creditEntryId: null,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO transfers (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      transfer.id,
      transfer.fromAccountId,
      transfer.toAccountId,
      transfer.amountCents,
      transfer.occurredAt,
      transfer.memo,
      transfer.debitEntryId,
      transfer.creditEntryId,
      transfer.createdAt,
      transfer.updatedAt,
    ]);
    return transfer;
  }

  findById(id: string): Transfer | undefined {
    const row = queryOne<TransferRow>(this.db, `SELECT ${columns} FROM transfers WHERE id = ?`, [id]);
    return row ? toTransfer(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Transfer[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<TransferRow>(this.db, `SELECT ${columns} FROM transfers WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toTransfer(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Transfer => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM transfers WHERE id = ?', [id]) !== undefined;
  }

  list(filter: TransferFilter, page: Page): PageResult<Transfer> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM transfers${clause}`, params);
    const rows = queryAll<TransferRow>(
      this.db,
      `SELECT ${columns} FROM transfers${clause} ORDER BY occurred_at DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toTransfer), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateTransferInput): Transfer | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Transfer = {
      ...existing,
      memo: input.memo === undefined ? existing.memo : input.memo,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE transfers SET memo = ?, updated_at = ? WHERE id = ?', [
      next.memo,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM transfers WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM transfers');
    return Number(row?.count ?? 0);
  }

  link(id: string, debitEntryId: string, creditEntryId: string): Transfer | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Transfer = { ...existing, debitEntryId, creditEntryId };
    execute(this.db, 'UPDATE transfers SET debit_entry_id = ?, credit_entry_id = ? WHERE id = ?', [debitEntryId, creditEntryId, id]);
    return next;
  }

  forAccount(accountId: string, page: Page): PageResult<Transfer> {
    const countRow = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM transfers WHERE from_account_id = ? OR to_account_id = ?', [accountId, accountId]);
    const rows = queryAll<TransferRow>(this.db, `SELECT ${columns} FROM transfers WHERE from_account_id = ? OR to_account_id = ? ORDER BY occurred_at DESC, created_at DESC LIMIT ? OFFSET ?`, [accountId, accountId, page.limit, page.offset]);
    return { items: rows.map(toTransfer), total: Number(countRow?.count ?? 0) };
  }

}
