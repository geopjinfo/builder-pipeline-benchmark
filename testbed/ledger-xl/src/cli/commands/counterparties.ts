import type { CreateCounterpartyInput, UpdateCounterpartyInput } from '../../modules/counterparties/index.js';
import type { ListCounterpartiesParams } from '../../client/counterparties.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'name', kind: 'string', required: true },
  { name: 'kind', kind: 'string', required: true, description: 'one of person, company' },
  { name: 'email', kind: 'string' },
  { name: 'taxId', kind: 'string' },
  { name: 'defaultCategory', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'name', kind: 'string' },
  { name: 'kind', kind: 'string', description: 'one of person, company' },
  { name: 'email', kind: 'string' },
  { name: 'taxId', kind: 'string' },
  { name: 'defaultCategory', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'kind', kind: 'string', description: 'one of person, company' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const counterpartiesCommand: CliCommand = {
  resource: 'counterparties',
  description: "Counterparties are the people and companies on the other side of entries and invoices.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.counterparties.list(coerceFlags(flags, listFlags) as ListCounterpartiesParams),
    get: (client, args) => client.counterparties.get(requireId(args)),
    create: (client, _args, flags) => client.counterparties.create(coerceFlags(flags, createFlags) as CreateCounterpartyInput),
    'create-many': (client, _args, flags) => client.counterparties.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateCounterpartyInput[]),
    update: (client, args, flags) => client.counterparties.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateCounterpartyInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.counterparties.delete(id);
      return { deleted: id };
    },

  },
};
