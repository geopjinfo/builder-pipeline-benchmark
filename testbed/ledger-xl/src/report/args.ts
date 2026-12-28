import { z } from 'zod';

export const reportKinds = ['monthly', 'categories', 'accounts', 'aging', 'budgets', 'cashflow', 'counterparties'] as const;
export const reportFormats = ['text', 'json', 'csv'] as const;

export type ReportKind = (typeof reportKinds)[number];
export type ReportFormat = (typeof reportFormats)[number];

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

const optionsSchema = z
  .object({
    kind: z.enum(reportKinds),
    format: z.enum(reportFormats).default('text'),
    db: z.string().min(1).default('data/ledger.db'),
    from: z.string().regex(monthPattern, 'expected YYYY-MM').optional(),
    to: z.string().regex(monthPattern, 'expected YYYY-MM').optional(),
    limit: z.coerce.number().int().min(1).max(1000).default(10),
    currency: z.string().length(3).toUpperCase().optional(),
    asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD').optional(),
    help: z.boolean().default(false),
  })
  .refine((value) => value.from === undefined || value.to === undefined || value.from <= value.to, {
    message: 'from must not be after to',
    path: ['from'],
  });

export type ReportOptions = z.infer<typeof optionsSchema>;

export class ArgumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ArgumentError';
  }
}

const flagAliases: Record<string, string> = {
  'as-of': 'asOf',
  f: 'format',
  d: 'db',
  n: 'limit',
  h: 'help',
};

const booleanFlags = new Set(['help']);

function splitFlag(token: string): { name: string; inlineValue: string | undefined } {
  const stripped = token.replace(/^-+/, '');
  const eq = stripped.indexOf('=');
  if (eq === -1) {
    return { name: stripped, inlineValue: undefined };
  }
  return { name: stripped.slice(0, eq), inlineValue: stripped.slice(eq + 1) };
}

export function tokenize(argv: string[]): { positional: string[]; flags: Record<string, string | boolean> } {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index] ?? '';
    if (!token.startsWith('-') || token === '-') {
      positional.push(token);
      continue;
    }
    const { name: rawName, inlineValue } = splitFlag(token);
    const name = flagAliases[rawName] ?? rawName;
    if (booleanFlags.has(name)) {
      flags[name] = true;
      continue;
    }
    if (inlineValue !== undefined) {
      flags[name] = inlineValue;
      continue;
    }
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('-')) {
      throw new ArgumentError(`Flag --${name} requires a value`);
    }
    flags[name] = next;
    index += 1;
  }

  return { positional, flags };
}

export function parseArgs(argv: string[]): ReportOptions {
  const { positional, flags } = tokenize(argv);
  if (flags['help'] === true) {
    return optionsSchema.parse({ kind: 'monthly', help: true });
  }
  if (positional.length === 0) {
    throw new ArgumentError(`Missing report kind. Expected one of: ${reportKinds.join(', ')}`);
  }
  if (positional.length > 1) {
    throw new ArgumentError(`Unexpected arguments: ${positional.slice(1).join(' ')}`);
  }

  const result = optionsSchema.safeParse({ kind: positional[0], ...flags });
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.map(String).join('.') ?? 'arguments';
    throw new ArgumentError(`Invalid ${path}: ${first?.message ?? 'invalid value'}`);
  }
  return result.data;
}

export function usage(): string {
  return [
    'Usage: ledger-report <kind> [options]',
    '',
    'Kinds:',
    '  monthly       Income, expenses and net per month',
    '  categories    Totals grouped by entry category',
    '  accounts      Accounts ranked by absolute balance',
    '  aging         Issued invoices by days past due (--as-of)',
    '  budgets       Budgets against the spend of their current period (--as-of)',
    '  cashflow      Inflow, outflow, transfers and closing balance per month',
    '  counterparties Invoiced, paid and outstanding per counterparty (--limit)',
    '',
    'Options:',
    '  --db <path>         Path to the sqlite database (default: data/ledger.db)',
    '  --format, -f <fmt>  Output format: text, json or csv (default: text)',
    '  --from <YYYY-MM>    First month to include',
    '  --to <YYYY-MM>      Last month to include',
    '  --limit, -n <n>     Maximum rows for the accounts report (default: 10)',
    '  --currency <code>   Only include accounts in this currency',
    '  --as-of <date>      Reference date for aging and budgets (default: today)',
    '  --help, -h          Show this help',
  ].join('\n');
}
