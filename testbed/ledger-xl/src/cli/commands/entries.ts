import type { CreateEntryInput, UpdateEntryInput } from '../../modules/entries/index.js';
import type { ListEntriesParams } from '../../client/entries.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string', required: true },
  { name: 'amountCents', kind: 'integer', required: true },
  { name: 'category', kind: 'string', required: true },
  { name: 'memo', kind: 'string' },
  { name: 'occurredAt', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'counterpartyId', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string' },
  { name: 'amountCents', kind: 'integer' },
  { name: 'category', kind: 'string' },
  { name: 'memo', kind: 'string' },
  { name: 'occurredAt', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'counterpartyId', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string' },
  { name: 'category', kind: 'string' },
  { name: 'counterpartyId', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const entriesCommand: CliCommand = {
  resource: 'entries',
  description: "Entries are the signed movements on an account, in integer cents. The category is free text that reports group by.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.entries.list(coerceFlags(flags, listFlags) as ListEntriesParams),
    get: (client, args) => client.entries.get(requireId(args)),
    create: (client, _args, flags) => client.entries.create(coerceFlags(flags, createFlags) as CreateEntryInput),
    'create-many': (client, _args, flags) => client.entries.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateEntryInput[]),
    update: (client, args, flags) => client.entries.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateEntryInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.entries.delete(id);
      return { deleted: id };
    },

  },
};
