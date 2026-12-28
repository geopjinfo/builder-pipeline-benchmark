import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { buildApp } from '../api/app.js';
import { openDatabase, type Database } from '../core/db.js';
import { migrations, pendingMigrations, runMigrations } from '../core/migrations.js';
import { silentLogger } from '../shared/logger.js';
import { exportToString, importLines, tableCounts } from './export.js';
import { seedDemo } from './seed.js';

/**
 * Operator commands on a database file: `ledger-ops <command> --db <path>`.
 *   migrate            run pending migrations
 *   status             pending migrations and row counts per table
 *   export --out f     write the database as JSON lines
 *   import --in f      load JSON lines into the database (--truncate to replace)
 *   seed               fill an empty database with demo data
 *   issue-key --name n --role r   issue an API key and print the secret once
 */
export interface OpsIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  openDatabase?: (path: string) => Database;
  now?: () => Date;
}

export const opsCommands = ['migrate', 'status', 'export', 'import', 'seed', 'issue-key'] as const;
export type OpsCommand = (typeof opsCommands)[number];

export class OpsUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OpsUsageError';
  }
}

export function parseOpsArgs(argv: string[]): { command: OpsCommand; flags: Record<string, string | boolean> } {
  const [command, ...rest] = argv;
  if (!command || !(opsCommands as readonly string[]).includes(command)) {
    throw new OpsUsageError(`Expected one of: ${opsCommands.join(', ')}`);
  }
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (!arg.startsWith('--')) {
      throw new OpsUsageError(`Unexpected argument ${arg}`);
    }
    const eq = arg.indexOf('=');
    if (eq > 0) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const next = rest[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[arg.slice(2)] = next;
      i++;
    } else {
      flags[arg.slice(2)] = true;
    }
  }
  return { command: command as OpsCommand, flags };
}

function flag(flags: Record<string, string | boolean>, name: string): string | undefined {
  const value = flags[name];
  return typeof value === 'string' ? value : undefined;
}

export function opsUsage(): string {
  return [
    'usage: ledger-ops <command> --db <path> [options]',
    '',
    '  migrate                      run the pending migrations',
    '  status                       pending migrations and row counts',
    '  export --out <file>          write the database as JSON lines (--exclude a,b)',
    '  import --in <file>           load JSON lines (--truncate replaces existing rows)',
    '  seed                         fill an empty database with demo data',
    '  issue-key --name n [--role r]  issue an API key (admin, operator or viewer)',
  ].join('\n');
}

export async function runOpsCli(argv: string[], io: OpsIo): Promise<number> {
  let parsed: ReturnType<typeof parseOpsArgs>;
  try {
    parsed = parseOpsArgs(argv);
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n\n${opsUsage()}\n`);
    return 2;
  }
  const path = flag(parsed.flags, 'db') ?? 'data/ledger.db';
  const open = io.openDatabase ?? ((p: string) => openDatabase({ path: p }));
  let db: Database;
  try {
    db = open(path);
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
  try {
    switch (parsed.command) {
      case 'migrate': {
        const pending = pendingMigrations(db).map((m) => `${m.version} ${m.name}`);
        runMigrations(db);
        io.stdout(JSON.stringify({ applied: pending, total: migrations.length }, null, 2) + '\n');
        return 0;
      }
      case 'status': {
        const pending = pendingMigrations(db).map((m) => `${m.version} ${m.name}`);
        io.stdout(JSON.stringify({ pending, tables: pending.length === migrations.length ? {} : tableCounts(db) }, null, 2) + '\n');
        return 0;
      }
      case 'export': {
        const out = flag(parsed.flags, 'out');
        const exclude = flag(parsed.flags, 'exclude')?.split(',').map((t) => t.trim()).filter(Boolean) ?? [];
        const text = exportToString(db, { exclude, ...(io.now ? { now: io.now } : {}) });
        if (out) {
          writeFileSync(out, text);
          io.stdout(JSON.stringify({ written: out, lines: text.split('\n').length - 1 }, null, 2) + '\n');
        } else {
          io.stdout(text);
        }
        return 0;
      }
      case 'import': {
        const input = flag(parsed.flags, 'in');
        if (!input) {
          io.stderr('import needs --in <file>\n');
          return 2;
        }
        if (!existsSync(input)) {
          io.stderr(`No such file ${input}\n`);
          return 1;
        }
        runMigrations(db);
        const result = importLines(db, readFileSync(input, 'utf8'), { truncate: parsed.flags.truncate === true });
        io.stdout(JSON.stringify(result, null, 2) + '\n');
        return 0;
      }
      case 'seed': {
        const app = buildApp({ db, logger: silentLogger });
        try {
          const result = seedDemo(app, io.now ? io.now() : new Date());
          io.stdout(JSON.stringify(result, null, 2) + '\n');
        } finally {
          await app.close();
        }
        return 0;
      }
      case 'issue-key': {
        const name = flag(parsed.flags, 'name');
        const role = flag(parsed.flags, 'role') ?? 'operator';
        if (!name) {
          io.stderr('issue-key needs --name\n');
          return 2;
        }
        if (!['admin', 'operator', 'viewer'].includes(role)) {
          io.stderr(`Unknown role ${role}\n`);
          return 2;
        }
        const app = buildApp({ db, logger: silentLogger });
        try {
          const issued = app.repos.apiKeys.issue(name, role as 'admin' | 'operator' | 'viewer');
          io.stdout(JSON.stringify({ id: issued.key.id, name: issued.key.name, role: issued.key.role, secret: issued.secret }, null, 2) + '\n');
        } finally {
          await app.close();
        }
        return 0;
      }
      default: {
        const unreachable: never = parsed.command;
        throw new Error(`Unknown command ${String(unreachable)}`);
      }
    }
  } catch (error) {
    io.stderr(`${parsed.command} failed: ${error instanceof Error ? error.message : String(error)}\n`);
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
  runOpsCli(process.argv.slice(2), { stdout: (t) => process.stdout.write(t), stderr: (t) => process.stderr.write(t) }).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
