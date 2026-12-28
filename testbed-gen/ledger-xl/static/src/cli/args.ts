/** Argument parsing for the ledger CLI: `ledger <resource> <verb> [--flag value] [--flag] [positional]`. */
export interface ParsedArgs {
  resource: string | undefined;
  verb: string | undefined;
  positional: string[];
  flags: Record<string, string | boolean>;
}

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export function parseCliArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = { resource: undefined, verb: undefined, positional: [], flags: {} };
  const words: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq > 0) {
        parsed.flags[arg.slice(2, eq)] = arg.slice(eq + 1);
        continue;
      }
      const name = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        parsed.flags[name] = next;
        i++;
      } else {
        parsed.flags[name] = true;
      }
      continue;
    }
    words.push(arg);
  }
  parsed.resource = words[0];
  parsed.verb = words[1];
  parsed.positional = words.slice(2);
  return parsed;
}

export type FlagKind = 'string' | 'integer' | 'boolean' | 'json' | 'list';

export interface FlagSpec {
  name: string;
  kind: FlagKind;
  required?: boolean;
  description?: string;
}

/** Converts raw flags into a body object following the field specs. Unknown flags are an error. */
export function coerceFlags(flags: Record<string, string | boolean>, specs: FlagSpec[], allowed: string[] = []): Record<string, unknown> {
  const byName = new Map(specs.map((s) => [s.name, s]));
  const body: Record<string, unknown> = {};
  for (const [name, raw] of Object.entries(flags)) {
    if (allowed.includes(name)) continue;
    const spec = byName.get(name);
    if (!spec) {
      throw new UsageError(`Unknown flag --${name}`);
    }
    body[name] = coerce(raw, spec);
  }
  for (const spec of specs) {
    if (spec.required && body[spec.name] === undefined) {
      throw new UsageError(`Missing required flag --${spec.name}`);
    }
  }
  return body;
}

function coerce(raw: string | boolean, spec: FlagSpec): unknown {
  switch (spec.kind) {
    case 'boolean':
      if (raw === true || raw === 'true') return true;
      if (raw === 'false') return false;
      throw new UsageError(`--${spec.name} expects true or false`);
    case 'integer': {
      if (typeof raw !== 'string' || !/^-?\d+$/.test(raw)) throw new UsageError(`--${spec.name} expects an integer`);
      return Number(raw);
    }
    case 'json': {
      if (typeof raw !== 'string') throw new UsageError(`--${spec.name} expects JSON`);
      try {
        return JSON.parse(raw);
      } catch {
        throw new UsageError(`--${spec.name} is not valid JSON`);
      }
    }
    case 'list':
      if (typeof raw !== 'string') throw new UsageError(`--${spec.name} expects a comma-separated list`);
      return raw.split(',').map((v) => v.trim()).filter((v) => v.length > 0);
    default:
      if (typeof raw !== 'string') throw new UsageError(`--${spec.name} expects a value`);
      return raw === 'null' ? null : raw;
  }
}
