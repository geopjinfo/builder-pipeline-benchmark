import type { CreateTransferInput, UpdateTransferInput } from '../../modules/transfers/index.js';
import type { ListTransfersParams } from '../../client/transfers.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'fromAccountId', kind: 'string', required: true },
  { name: 'toAccountId', kind: 'string', required: true },
  { name: 'amountCents', kind: 'integer', required: true },
  { name: 'occurredAt', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'memo', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'memo', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'fromAccountId', kind: 'string' },
  { name: 'toAccountId', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const transfersCommand: CliCommand = {
  resource: 'transfers',
  description: "Transfers move money between two accounts of the same currency as a pair of entries. A transfer is immutable.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.transfers.list(coerceFlags(flags, listFlags) as ListTransfersParams),
    get: (client, args) => client.transfers.get(requireId(args)),
    create: (client, _args, flags) => client.transfers.create(coerceFlags(flags, createFlags) as CreateTransferInput),
    'create-many': (client, _args, flags) => client.transfers.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateTransferInput[]),
    update: (client, args, flags) => client.transfers.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateTransferInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.transfers.delete(id);
      return { deleted: id };
    },

  },
};
