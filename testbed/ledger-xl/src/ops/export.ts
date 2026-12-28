import type { Database } from '../core/db.js';
import { execute, queryAll, transaction } from '../core/db.js';
import { tableNames } from '../core/migrations.js';

/**
 * Whole-database export and import as JSON lines: one `{ table, row }` object per line, tables in dependency order
 * so an import into an empty database satisfies every foreign key. Used for backups and for moving a ledger
 * between environments.
 */
export const exportFormatVersion = 1;

/** Tables in an order that respects foreign keys. Tables not listed are exported after these, alphabetically. */
export const tableOrder = [
  'schema_migrations',
  'api_keys',
  'accounts',
  'categories',
  'counterparties',
  'tags',
  'entries',
  'entry_tags',
  'budgets',
  'recurring_rules',
  'invoices',
  'payments',
  'attachments',
  'notes',
  'webhooks',
  'webhook_deliveries',
  'statements',
  'exchange_rates',
  'reconciliations',
  'transfers',
  'jobs',
  'audit_log',
  'domain_events',
  'idempotency_keys',
];

export interface ExportHeader {
  format: 'ledger-xl-export';
  version: number;
  exportedAt: string;
  tables: string[];
}

export interface ExportLine {
  table: string;
  row: Record<string, unknown>;
}

export interface ExportOptions {
  now?: () => Date;
  /** Tables to leave out, for example `audit_log` for a slim copy. */
  exclude?: string[];
}

export function orderedTables(db: Database, exclude: string[] = []): string[] {
  const present = new Set(tableNames(db).filter((t) => !t.startsWith('sqlite_')));
  const skip = new Set(exclude);
  const ordered = tableOrder.filter((t) => present.has(t) && !skip.has(t));
  const rest = [...present].filter((t) => !tableOrder.includes(t) && !skip.has(t)).sort();
  return [...ordered, ...rest];
}

/** Streams the database as JSON lines: a header line, then one line per row. */
export function* exportLines(db: Database, options: ExportOptions = {}): Generator<string> {
  const tables = orderedTables(db, options.exclude);
  const header: ExportHeader = { format: 'ledger-xl-export', version: exportFormatVersion, exportedAt: (options.now ?? (() => new Date()))().toISOString(), tables };
  yield JSON.stringify(header);
  for (const table of tables) {
    const rows = queryAll<Record<string, unknown>>(db, `SELECT * FROM "${table}" ORDER BY rowid`);
    for (const row of rows) {
      const line: ExportLine = { table, row };
      yield JSON.stringify(line);
    }
  }
}

export function exportToString(db: Database, options: ExportOptions = {}): string {
  return [...exportLines(db, options)].join('\n') + '\n';
}

export class ImportError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(message);
    this.name = 'ImportError';
  }
}

export interface ImportOptions {
  /** Delete the rows of each table before importing it (the tables are truncated in reverse dependency order). */
  truncate?: boolean;
  /** Tables to skip, matched against the lines. */
  skip?: string[];
}

export interface ImportResult {
  tables: Record<string, number>;
  rows: number;
}

function assertHeader(value: unknown): asserts value is ExportHeader {
  if (typeof value !== 'object' || value === null) {
    throw new ImportError('The first line must be the export header', 1);
  }
  const header = value as Partial<ExportHeader>;
  if (header.format !== 'ledger-xl-export') {
    throw new ImportError(`Unknown format ${String(header.format)}`, 1);
  }
  if (header.version !== exportFormatVersion) {
    throw new ImportError(`Export version ${String(header.version)} is not supported (expected ${exportFormatVersion})`, 1);
  }
  if (!Array.isArray(header.tables)) {
    throw new ImportError('The header lists no tables', 1);
  }
}

const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Imports JSON lines produced by `exportLines` into a migrated database, in one transaction. Column names are
 * checked against the identifier grammar and the table against the live schema; values are bound, never inlined.
 */
export function importLines(db: Database, text: string, options: ImportOptions = {}): ImportResult {
  const lines = text.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    throw new ImportError('The export is empty', 0);
  }
  const header: unknown = JSON.parse(lines[0]!);
  assertHeader(header);
  const present = new Set(tableNames(db));
  const skip = new Set([...(options.skip ?? []), 'schema_migrations']);
  const result: ImportResult = { tables: {}, rows: 0 };
  transaction(db, () => {
    if (options.truncate) {
      for (const table of [...header.tables].reverse()) {
        if (present.has(table) && !skip.has(table)) {
          execute(db, `DELETE FROM "${table}"`);
        }
      }
    }
    lines.slice(1).forEach((raw, index) => {
      const lineNo = index + 2;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new ImportError('Line is not JSON', lineNo);
      }
      const line = parsed as Partial<ExportLine>;
      if (typeof line.table !== 'string' || typeof line.row !== 'object' || line.row === null) {
        throw new ImportError('Line must be { table, row }', lineNo);
      }
      if (skip.has(line.table)) {
        return;
      }
      if (!present.has(line.table)) {
        throw new ImportError(`Unknown table ${line.table}`, lineNo);
      }
      const columns = Object.keys(line.row);
      if (columns.length === 0 || columns.some((c) => !identifier.test(c))) {
        throw new ImportError(`Bad column list in ${line.table}`, lineNo);
      }
      const values = columns.map((c) => (line.row as Record<string, unknown>)[c]);
      execute(db, `INSERT INTO "${line.table}" (${columns.map((c) => `"${c}"`).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, values);
      result.tables[line.table] = (result.tables[line.table] ?? 0) + 1;
      result.rows += 1;
    });
  });
  return result;
}

/** Row counts per table, for comparing two databases after a copy. */
export function tableCounts(db: Database): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const table of orderedTables(db)) {
    const row = queryAll<{ n: number }>(db, `SELECT COUNT(*) AS n FROM "${table}"`)[0];
    counts[table] = Number(row?.n ?? 0);
  }
  return counts;
}
