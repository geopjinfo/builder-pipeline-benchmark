import type { CreateApiKeyInput } from '../../modules/api-keys/index.js';
import type { ListApiKeysParams } from '../../client/api-keys.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'name', kind: 'string', required: true },
  { name: 'role', kind: 'string', description: 'one of admin, operator, viewer' },
];

const listFlags: FlagSpec[] = [
  { name: 'role', kind: 'string', description: 'one of admin, operator, viewer' },
  { name: 'includeRevoked', kind: 'boolean' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const apiKeysCommand: CliCommand = {
  resource: 'api-keys',
  description: 'API keys authenticate every request. A key has a role (admin, operator, viewer); the secret is returned once.',
  flags: { create: createFlags, update: [], list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.apiKeys.list(coerceFlags(flags, listFlags) as ListApiKeysParams),
    get: (client, args) => client.apiKeys.get(requireId(args)),
    create: (client, _args, flags) => client.apiKeys.create(coerceFlags(flags, createFlags) as CreateApiKeyInput),
    revoke: async (client, args) => {
      const id = requireId(args);
      await client.apiKeys.revoke(id);
      return { revoked: id };
    },
  },
};
