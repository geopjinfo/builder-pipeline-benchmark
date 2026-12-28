import type { CreateInvoiceInput, UpdateInvoiceInput } from '../../modules/invoices/index.js';
import type { ListInvoicesParams } from '../../client/invoices.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'counterpartyId', kind: 'string', required: true },
  { name: 'number', kind: 'string', required: true },
  { name: 'currency', kind: 'string' },
  { name: 'totalCents', kind: 'integer', required: true },
  { name: 'issuedOn', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'dueOn', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'memo', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'totalCents', kind: 'integer' },
  { name: 'issuedOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'dueOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'memo', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'counterpartyId', kind: 'string' },
  { name: 'status', kind: 'string', description: 'one of draft, issued, paid, void' },
  { name: 'currency', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const invoicesCommand: CliCommand = {
  resource: 'invoices',
  description: "Invoices are amounts a counterparty owes. An invoice is a draft until issued; payments settle it.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.invoices.list(coerceFlags(flags, listFlags) as ListInvoicesParams),
    get: (client, args) => client.invoices.get(requireId(args)),
    create: (client, _args, flags) => client.invoices.create(coerceFlags(flags, createFlags) as CreateInvoiceInput),
    'create-many': (client, _args, flags) => client.invoices.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateInvoiceInput[]),
    update: (client, args, flags) => client.invoices.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateInvoiceInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.invoices.delete(id);
      return { deleted: id };
    },
    issue: (client, args) => client.invoices.issue(requireId(args)),
    pay: (client, args) => client.invoices.pay(requireId(args)),
    void: (client, args) => client.invoices.void(requireId(args)),
  },
};
