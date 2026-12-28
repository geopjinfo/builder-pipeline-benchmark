import type { CreateNoteInput, UpdateNoteInput } from '../../modules/notes/index.js';
import type { ListNotesParams } from '../../client/notes.js';
import { coerceFlags, type FlagSpec } from '../args.js';
import { requireId, type CliCommand } from '../command.js';

const createFlags: FlagSpec[] = [
  { name: 'entityType', kind: 'string', required: true, description: 'one of account, entry, invoice, counterparty' },
  { name: 'entityId', kind: 'string', required: true },
  { name: 'body', kind: 'string', required: true },
  { name: 'pinned', kind: 'boolean' },
];

const updateFlags: FlagSpec[] = [
  { name: 'body', kind: 'string' },
  { name: 'pinned', kind: 'boolean' },
];

const listFlags: FlagSpec[] = [
  { name: 'entityType', kind: 'string', description: 'one of account, entry, invoice, counterparty' },
  { name: 'entityId', kind: 'string' },
  { name: 'pinned', kind: 'boolean' },
  { name: 'limit', kind: 'integer' },
  { name: 'offset', kind: 'integer' },
];

export const notesCommand: CliCommand = {
  resource: 'notes',
  description: "Notes are free text pinned to an entity by whoever holds the key.",
  flags: { create: createFlags, update: updateFlags, list: listFlags },
  verbs: {
    list: (client, _args, flags) => client.notes.list(coerceFlags(flags, listFlags) as ListNotesParams),
    get: (client, args) => client.notes.get(requireId(args)),
    create: (client, _args, flags) => client.notes.create(coerceFlags(flags, createFlags) as CreateNoteInput),
    'create-many': (client, _args, flags) => client.notes.createMany(coerceFlags(flags, [{ name: 'data', kind: 'json', required: true }]).data as CreateNoteInput[]),
    update: (client, args, flags) => client.notes.update(requireId(args), coerceFlags(flags, updateFlags) as UpdateNoteInput),
    delete: async (client, args) => {
      const id = requireId(args);
      await client.notes.delete(id);
      return { deleted: id };
    },

  },
};
