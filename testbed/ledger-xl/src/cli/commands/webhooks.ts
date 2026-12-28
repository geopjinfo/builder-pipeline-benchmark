import type { CreateWebhookInput, UpdateWebhookInput } from '../../modules/webhooks/index.js';
import type { ListWebhooksParams } from '../../client/webhooks.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'url', kind: 'string', required: true },
  { name: 'events', kind: 'list', required: true },
  { name: 'description', kind: 'string' },
  { name: 'active', kind: 'boolean' },
];

const updateFlags: FlagSpec[] = [
  { name: 'url', kind: 'string' },
  { name: 'events', kind: 'list' },
  { name: 'description', kind: 'string' },
  { name: 'active', kind: 'boolean' },
];

const listFlags: FlagSpec[] = [
  { name: 'active', kind: 'boolean' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const webhooksCommand: CliCommand = {
  resource: 'webhooks',
  description: "Webhooks deliver domain events from the outbox to an HTTPS endpoint, signed with the webhook secret.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.webhooks.list(coerceFlags(flags, listFlags) as ListWebhooksParams),
    get: (client, args) => client.webhooks.get(requireId(args)),
    create: (client, _args, flags) => client.webhooks.create(coerceFlags(flags, createFlags) as CreateWebhookInput),
    'create-many': (client, _args, flags) => client.webhooks.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateWebhookInput[]),
    update: (client, args, flags) => client.webhooks.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateWebhookInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.webhooks.delete(id);
      return { deleted: id };
    },

  },
};
