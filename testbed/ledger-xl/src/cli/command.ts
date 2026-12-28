import type { LedgerClient } from '../client/index.js';
import { UsageError, type FlagSpec } from './args.js';

export type CliVerb = (client: LedgerClient, args: string[], flags: Record<string, string | boolean>) => Promise<unknown>;

export interface CliCommand {
  resource: string;
  description: string;
  flags: { create: FlagSpec[]; update: FlagSpec[]; list: FlagSpec[] };
  verbs: Record<string, CliVerb>;
}

export function requireId(args: string[]): string {
  const id = args[0];
  if (!id) {
    throw new UsageError('An id is required as the first positional argument');
  }
  return id;
}
