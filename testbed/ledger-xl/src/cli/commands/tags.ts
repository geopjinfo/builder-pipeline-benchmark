import type { CreateTagInput, UpdateTagInput } from '../../modules/tags/index.js';
import type { ListTagsParams } from '../../client/tags.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'name', kind: 'string', required: true },
  { name: 'color', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'name', kind: 'string' },
  { name: 'color', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const tagsCommand: CliCommand = {
  resource: 'tags',
  description: "Tags are free labels on entries. An entry can carry many tags and a tag many entries (entry_tags).",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.tags.list(coerceFlags(flags, listFlags) as ListTagsParams),
    get: (client, args) => client.tags.get(requireId(args)),
    create: (client, _args, flags) => client.tags.create(coerceFlags(flags, createFlags) as CreateTagInput),
    'create-many': (client, _args, flags) => client.tags.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateTagInput[]),
    update: (client, args, flags) => client.tags.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateTagInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.tags.delete(id);
      return { deleted: id };
    },

  },
};
