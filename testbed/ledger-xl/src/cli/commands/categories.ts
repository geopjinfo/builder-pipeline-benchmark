import type { CreateCategoryInput, UpdateCategoryInput } from '../../modules/categories/index.js';
import type { ListCategoriesParams } from '../../client/categories.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'name', kind: 'string', required: true },
  { name: 'kind', kind: 'string', required: true, description: 'one of income, expense, transfer' },
  { name: 'parentId', kind: 'string' },
  { name: 'color', kind: 'string' },
  { name: 'archived', kind: 'boolean' },
];

const updateFlags: FlagSpec[] = [
  { name: 'name', kind: 'string' },
  { name: 'kind', kind: 'string', description: 'one of income, expense, transfer' },
  { name: 'parentId', kind: 'string' },
  { name: 'color', kind: 'string' },
  { name: 'archived', kind: 'boolean' },
];

const listFlags: FlagSpec[] = [
  { name: 'kind', kind: 'string', description: 'one of income, expense, transfer' },
  { name: 'archived', kind: 'boolean' },
  { name: 'parentId', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const categoriesCommand: CliCommand = {
  resource: 'categories',
  description: "Categories name what an entry is for. Entries carry the category name; budgets reference the category row.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.categories.list(coerceFlags(flags, listFlags) as ListCategoriesParams),
    get: (client, args) => client.categories.get(requireId(args)),
    create: (client, _args, flags) => client.categories.create(coerceFlags(flags, createFlags) as CreateCategoryInput),
    'create-many': (client, _args, flags) => client.categories.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateCategoryInput[]),
    update: (client, args, flags) => client.categories.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateCategoryInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.categories.delete(id);
      return { deleted: id };
    },

  },
};
