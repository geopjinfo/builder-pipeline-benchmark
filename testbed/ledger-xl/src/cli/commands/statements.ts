import type { CreateStatementInput, UpdateStatementInput } from '../../modules/statements/index.js';
import type { ListStatementsParams } from '../../client/statements.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string', required: true },
  { name: 'periodStart', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'periodEnd', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'note', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'note', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string' },
  { name: 'status', kind: 'string', description: 'one of open, closed' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const statementsCommand: CliCommand = {
  resource: 'statements',
  description: "Statements freeze the opening and closing balance of an account over a period. Periods of one account must not overlap.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.statements.list(coerceFlags(flags, listFlags) as ListStatementsParams),
    get: (client, args) => client.statements.get(requireId(args)),
    create: (client, _args, flags) => client.statements.create(coerceFlags(flags, createFlags) as CreateStatementInput),
    'create-many': (client, _args, flags) => client.statements.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateStatementInput[]),
    update: (client, args, flags) => client.statements.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateStatementInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.statements.delete(id);
      return { deleted: id };
    },
    close: (client, args) => client.statements.close(requireId(args)),
  },
};
