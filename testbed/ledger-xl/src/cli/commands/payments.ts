import type { CreatePaymentInput, UpdatePaymentInput } from '../../modules/payments/index.js';
import type { ListPaymentsParams } from '../../client/payments.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'invoiceId', kind: 'string', required: true },
  { name: 'accountId', kind: 'string', required: true },
  { name: 'amountCents', kind: 'integer', required: true },
  { name: 'paidOn', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'method', kind: 'string', required: true, description: 'one of transfer, card, cash' },
  { name: 'reference', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'paidOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'method', kind: 'string', description: 'one of transfer, card, cash' },
  { name: 'reference', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'invoiceId', kind: 'string' },
  { name: 'accountId', kind: 'string' },
  { name: 'status', kind: 'string', description: 'one of pending, settled, failed' },
  { name: 'method', kind: 'string', description: 'one of transfer, card, cash' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const paymentsCommand: CliCommand = {
  resource: 'payments',
  description: "Payments settle invoices into an account. Create accepts an Idempotency-Key header; settling writes the entry and may mark the invoice paid.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.payments.list(coerceFlags(flags, listFlags) as ListPaymentsParams),
    get: (client, args) => client.payments.get(requireId(args)),
    create: (client, _args, flags) => client.payments.create(coerceFlags(flags, createFlags) as CreatePaymentInput),
    'create-many': (client, _args, flags) => client.payments.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreatePaymentInput[]),
    update: (client, args, flags) => client.payments.update(requireId(args), coerceFlags(flags, updateFlags) as UpdatePaymentInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.payments.delete(id);
      return { deleted: id };
    },
    fail: (client, args) => client.payments.fail(requireId(args)),
  },
};
