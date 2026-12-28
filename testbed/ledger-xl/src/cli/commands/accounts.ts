import type { CreateAccountInput, UpdateAccountInput } from '../../modules/accounts/index.js';
import type { ListAccountsParams } from '../../client/accounts.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'name', kind: 'string', required: true },
  { name: 'type', kind: 'string', required: true, description: 'one of asset, liability, income, expense' },
  { name: 'currency', kind: 'string' },
  { name: 'allowNegative', kind: 'boolean' },
];

const updateFlags: FlagSpec[] = [
  { name: 'name', kind: 'string' },
  { name: 'type', kind: 'string', description: 'one of asset, liability, income, expense' },
  { name: 'currency', kind: 'string' },
  { name: 'allowNegative', kind: 'boolean' },
];

const listFlags: FlagSpec[] = [
  { name: 'type', kind: 'string', description: 'one of asset, liability, income, expense' },
  { name: 'currency', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const accountsCommand: CliCommand = {
  resource: 'accounts',
  description: "Accounts are the ledgers money moves through. A name is unique; an account with entries cannot be deleted.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.accounts.list(coerceFlags(flags, listFlags) as ListAccountsParams),
    get: (client, args) => client.accounts.get(requireId(args)),
    create: (client, _args, flags) => client.accounts.create(coerceFlags(flags, createFlags) as CreateAccountInput),
    'create-many': (client, _args, flags) => client.accounts.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateAccountInput[]),
    update: (client, args, flags) => client.accounts.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateAccountInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.accounts.delete(id);
      return { deleted: id };
    },

  },
};
