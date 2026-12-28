import type { CreateRecurringRuleInput, UpdateRecurringRuleInput } from '../../modules/recurring-rules/index.js';
import type { ListRecurringRulesParams } from '../../client/recurring-rules.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string', required: true },
  { name: 'amountCents', kind: 'integer', required: true },
  { name: 'category', kind: 'string', required: true },
  { name: 'memo', kind: 'string' },
  { name: 'cadence', kind: 'string', required: true, description: 'one of daily, weekly, monthly' },
  { name: 'nextRunOn', kind: 'string', required: true, description: 'YYYY-MM-DD' },
  { name: 'counterpartyId', kind: 'string' },
  { name: 'active', kind: 'boolean' },
];

const updateFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string' },
  { name: 'amountCents', kind: 'integer' },
  { name: 'category', kind: 'string' },
  { name: 'memo', kind: 'string' },
  { name: 'cadence', kind: 'string', description: 'one of daily, weekly, monthly' },
  { name: 'nextRunOn', kind: 'string', description: 'YYYY-MM-DD' },
  { name: 'counterpartyId', kind: 'string' },
  { name: 'active', kind: 'boolean' },
];

const listFlags: FlagSpec[] = [
  { name: 'accountId', kind: 'string' },
  { name: 'cadence', kind: 'string', description: 'one of daily, weekly, monthly' },
  { name: 'active', kind: 'boolean' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const recurringRulesCommand: CliCommand = {
  resource: 'recurring-rules',
  description: "Recurring rules create an entry on a cadence. The materialize job runs the rules whose next run date has passed.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.recurringRules.list(coerceFlags(flags, listFlags) as ListRecurringRulesParams),
    get: (client, args) => client.recurringRules.get(requireId(args)),
    create: (client, _args, flags) => client.recurringRules.create(coerceFlags(flags, createFlags) as CreateRecurringRuleInput),
    'create-many': (client, _args, flags) => client.recurringRules.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateRecurringRuleInput[]),
    update: (client, args, flags) => client.recurringRules.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateRecurringRuleInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.recurringRules.delete(id);
      return { deleted: id };
    },

  },
};
