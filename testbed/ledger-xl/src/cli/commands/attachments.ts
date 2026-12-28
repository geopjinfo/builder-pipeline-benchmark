import type { CreateAttachmentInput, UpdateAttachmentInput } from '../../modules/attachments/index.js';
import type { ListAttachmentsParams } from '../../client/attachments.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'entityType', kind: 'string', required: true, description: 'one of entry, invoice, payment, counterparty' },
  { name: 'entityId', kind: 'string', required: true },
  { name: 'fileName', kind: 'string', required: true },
  { name: 'contentType', kind: 'string', required: true },
  { name: 'sizeBytes', kind: 'integer', required: true },
  { name: 'sha256', kind: 'string', required: true },
];

const updateFlags: FlagSpec[] = [
  { name: 'fileName', kind: 'string' },
];

const listFlags: FlagSpec[] = [
  { name: 'entityType', kind: 'string', description: 'one of entry, invoice, payment, counterparty' },
  { name: 'entityId', kind: 'string' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const attachmentsCommand: CliCommand = {
  resource: 'attachments',
  description: "Attachments record a stored file against an entity. The bytes live in object storage under storageKey; only metadata is kept here.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.attachments.list(coerceFlags(flags, listFlags) as ListAttachmentsParams),
    get: (client, args) => client.attachments.get(requireId(args)),
    create: (client, _args, flags) => client.attachments.create(coerceFlags(flags, createFlags) as CreateAttachmentInput),
    'create-many': (client, _args, flags) => client.attachments.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateAttachmentInput[]),
    update: (client, args, flags) => client.attachments.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateAttachmentInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.attachments.delete(id);
      return { deleted: id };
    },

  },
};
