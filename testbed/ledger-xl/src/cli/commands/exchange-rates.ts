import type { CreateExchangeRateInput, UpdateExchangeRateInput } from '../../modules/exchange-rates/index.js';
import type { ListExchangeRatesParams } from '../../client/exchange-rates.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'base', kind: 'string', required: true },
  { name: 'quote', kind: 'string', required: true },
  { name: 'asOf', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'rateMicros', kind: 'integer', required: true },
  { name: 'source', kind: 'string' },
];

const updateFlags: FlagSpec[] = [
  { name: 'rateMicros', kind: 'integer' },
  { name: 'source', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'base', kind: 'string' },
  { name: 'quote', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const exchangeRatesCommand: CliCommand = {
  resource: 'exchange-rates',
  description: "Exchange rates are one quote per currency pair per day, stored as micro-units (rateMicros = rate x 1,000,000).",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.exchangeRates.list(coerceFlags(flags, listFlags) as ListExchangeRatesParams),
    get: (client, args) => client.exchangeRates.get(requireId(args)),
    create: (client, _args, flags) => client.exchangeRates.create(coerceFlags(flags, createFlags) as CreateExchangeRateInput),
    'create-many': (client, _args, flags) => client.exchangeRates.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateExchangeRateInput[]),
    update: (client, args, flags) => client.exchangeRates.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateExchangeRateInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.exchangeRates.delete(id);
      return { deleted: id };
    },

  },
};
