import { LedgerClient } from '../client/index.js';
import { ClientError } from '../client/http.js';
import { parseCliArgs, UsageError } from './args.js';
import { commands, type CliCommand } from './commands/index.js';

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  env: Record<string, string | undefined>;
  fetch?: typeof fetch;
}

export function usage(): string {
  const lines = ['usage: ledger <resource> <verb> [--flags]', '', 'Connection: --base-url or LEDGER_URL (default http://localhost:3000); --api-key or LEDGER_API_KEY.', '', 'Resources:'];
  for (const command of commands) {
    lines.push(`  ${command.resource.padEnd(18)} ${Object.keys(command.verbs).join(', ')}`);
  }
  lines.push('', 'Every verb prints JSON. `list` takes --limit and --offset plus the resource filters; `get` and `delete` take the id as a positional argument.');
  return lines.join('\n');
}

export function findCommand(resource: string): CliCommand | undefined {
  return commands.find((c) => c.resource === resource);
}

export async function runLedgerCli(argv: string[], io: CliIo): Promise<number> {
  const parsed = parseCliArgs(argv);
  if (!parsed.resource || parsed.resource === 'help' || parsed.flags.help === true) {
    io.stdout(usage() + '\n');
    return parsed.resource ? 0 : 2;
  }
  const command = findCommand(parsed.resource);
  if (!command) {
    io.stderr(`Unknown resource "${parsed.resource}".\n\n${usage()}\n`);
    return 2;
  }
  if (!parsed.verb || !(parsed.verb in command.verbs)) {
    io.stderr(`Unknown verb "${parsed.verb ?? ''}" for ${command.resource}. Verbs: ${Object.keys(command.verbs).join(', ')}\n`);
    return 2;
  }
  const url = typeof parsed.flags['base-url'] === 'string' ? parsed.flags['base-url'] : io.env.LEDGER_URL ?? 'http://localhost:3000';
  const apiKey = typeof parsed.flags['api-key'] === 'string' ? parsed.flags['api-key'] : io.env.LEDGER_API_KEY;
  delete parsed.flags['base-url'];
  delete parsed.flags['api-key'];
  const clientOptions: ConstructorParameters<typeof LedgerClient>[0] = { baseUrl: url };
  if (apiKey) clientOptions.apiKey = apiKey;
  if (io.fetch) clientOptions.fetch = io.fetch;
  const client = new LedgerClient(clientOptions);
  try {
    const result = await command.verbs[parsed.verb]!(client, parsed.positional, parsed.flags);
    io.stdout(JSON.stringify(result ?? { ok: true }, null, 2) + '\n');
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      io.stderr(`${error.message}\n`);
      return 2;
    }
    if (error instanceof ClientError) {
      io.stderr(JSON.stringify({ error: { status: error.status, code: error.code, message: error.message, details: error.details } }, null, 2) + '\n');
      return error.status === 0 ? 3 : 1;
    }
    throw error;
  }
}

if (process.argv[1] && /[\\/]main\.(ts|js)$/.test(process.argv[1])) {
  runLedgerCli(process.argv.slice(2), { stdout: (t) => process.stdout.write(t), stderr: (t) => process.stderr.write(t), env: process.env }).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
