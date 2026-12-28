import type { CreateReconciliationInput, UpdateReconciliationInput } from '../../modules/reconciliations/index.js';
import type { ListReconciliationsParams } from '../../client/reconciliations.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string', required: true },
  { name: 'statementId', kind: 'string' },
  { name: 'asOf', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'expectedCents', kind: 'integer', required: true },
  { name: 'note', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'statementId', kind: 'string' },
  { name: 'note', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string' },
  { name: 'status', kind: 'string', description: 'one of open, matched, completed' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const reconciliationsCommand: CliCommand = {
  resource: 'reconciliations',
  description: "Reconciliations compare the balance a bank reports with the ledger balance of an account at a date.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.reconciliations.list(coerceFlags(flags, listFlags) as ListReconciliationsParams),
    get: (client, args) => client.reconciliations.get(requireId(args)),
    create: (client, _args, flags) => client.reconciliations.create(coerceFlags(flags, createFlags) as CreateReconciliationInput),
    'create-many': (client, _args, flags) => client.reconciliations.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateReconciliationInput[]),
    update: (client, args, flags) => client.reconciliations.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateReconciliationInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.reconciliations.delete(id);
      return { deleted: id };
    },
    complete: (client, args) => client.reconciliations.complete(requireId(args)),
  },
};
