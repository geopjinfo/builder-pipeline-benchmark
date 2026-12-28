import type { CreateBudgetInput, UpdateBudgetInput } from '../../modules/budgets/index.js';
import type { ListBudgetsParams } from '../../client/budgets.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'categoryId', kind: 'string', required: true },
  { name: 'period', kind: 'string', required: true, description: 'one of monthly, quarterly, yearly' },
  { name: 'amountCents', kind: 'integer', required: true },
  { name: 'currency', kind: 'string' },
  { name: 'startsOn', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'endsOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'note', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'categoryId', kind: 'string' },
  { name: 'period', kind: 'string', description: 'one of monthly, quarterly, yearly' },
  { name: 'amountCents', kind: 'integer' },
  { name: 'currency', kind: 'string' },
  { name: 'startsOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'endsOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'note', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'categoryId', kind: 'string' },
  { name: 'period', kind: 'string', description: 'one of monthly, quarterly, yearly' },
  { name: 'currency', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const budgetsCommand: CliCommand = {
  resource: 'budgets',
  description: "Budgets cap the spend of a category over a repeating period. Usage is read from entries whose category name matches.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.budgets.list(coerceFlags(flags, listFlags) as ListBudgetsParams),
    get: (client, args) => client.budgets.get(requireId(args)),
    create: (client, _args, flags) => client.budgets.create(coerceFlags(flags, createFlags) as CreateBudgetInput),
    'create-many': (client, _args, flags) => client.budgets.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateBudgetInput[]),
    update: (client, args, flags) => client.budgets.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateBudgetInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.budgets.delete(id);
      return { deleted: id };
    },

  },
};
