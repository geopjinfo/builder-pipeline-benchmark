import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../core/db.js';
import { systemClock, type Clock } from '../shared/clock.js';
import { ArgumentError, parseArgs, usage, type ReportOptions } from './args.js';
import { categoryTotals, monthlySummary, topAccounts } from './queries.js';
import { budgetVsActual, cashflow, counterpartyBalances, invoiceAging } from './finance-queries.js';
import { renderReport, type Report, type ReportMeta } from './report.js';

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  openDatabase?: (path: string) => DatabaseSync;
  clock?: Clock;
}

function buildMeta(options: ReportOptions, clock: Clock): ReportMeta {
  const meta: ReportMeta = {
    generatedAt: clock.now().toISOString(),
    database: options.db,
  };
  if (options.from) meta.from = options.from;
  if (options.to) meta.to = options.to;
  if (options.kind === 'accounts' || options.kind === 'counterparties') meta.limit = options.limit;
  if (options.currency) meta.currency = options.currency;
  if (options.kind === 'aging' || options.kind === 'budgets') meta.asOf = options.asOf ?? clock.now().toISOString().slice(0, 10);
  return meta;
}

export function buildReport(db: DatabaseSync, options: ReportOptions, clock: Clock = systemClock): Report {
  const meta = buildMeta(options, clock);
  const range: { from?: string; to?: string } = {};
  if (options.from) range.from = options.from;
  if (options.to) range.to = options.to;

  switch (options.kind) {
    case 'monthly':
      return { kind: 'monthly', meta, rows: monthlySummary(db, range) };
    case 'categories':
      return { kind: 'categories', meta, rows: categoryTotals(db, range) };
    case 'accounts': {
      const query = { ...range, limit: options.limit, ...(options.currency ? { currency: options.currency } : {}) };
      return { kind: 'accounts', meta, rows: topAccounts(db, query) };
    }
    case 'aging':
      return { kind: 'aging', meta, data: invoiceAging(db, meta.asOf ?? clock.now().toISOString().slice(0, 10)) };
    case 'budgets':
      return { kind: 'budgets', meta, rows: budgetVsActual(db, meta.asOf ?? clock.now().toISOString().slice(0, 10)) };
    case 'cashflow':
      return { kind: 'cashflow', meta, rows: cashflow(db, range) };
    case 'counterparties':
      return { kind: 'counterparties', meta, rows: counterpartyBalances(db, options.limit) };
    default: {
      const unreachable: never = options.kind;
      throw new Error(`Unknown report kind: ${String(unreachable)}`);
    }
  }
}

function defaultOpen(path: string): DatabaseSync {
  if (!existsSync(path)) {
    throw new Error(`Database not found at ${path}`);
  }
  return openDatabase({ path, readonly: true });
}

export async function runCli(argv: string[], io: CliIo): Promise<number> {
  let options: ReportOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof ArgumentError) {
      io.stderr(`${error.message}\n\n${usage()}\n`);
      return 2;
    }
    throw error;
  }

  if (options.help) {
    io.stdout(`${usage()}\n`);
    return 0;
  }

  const open = io.openDatabase ?? defaultOpen;
  let db: DatabaseSync;
  try {
    db = open(options.db);
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }

  try {
    const report = buildReport(db, options, io.clock ?? systemClock);
    io.stdout(`${renderReport(report, options.format)}\n`);
    return 0;
  } catch (error) {
    io.stderr(`Report failed: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  } finally {
    db.close();
  }
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isDirectRun()) {
  runCli(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  })
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
      process.exitCode = 1;
    });
}
