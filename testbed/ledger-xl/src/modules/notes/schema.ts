import { z } from 'zod';
import { pageQuerySchema } from '../../core/schemas.js';

export const noteEntityTypes = ['account', 'entry', 'invoice', 'counterparty'] as const;

export type NoteEntityType = (typeof noteEntityTypes)[number];

export const createNoteSchema = z
  .object({
    entityType: z.enum(['account', 'entry', 'invoice', 'counterparty']),
    entityId: z.uuid(),
    body: z.string().trim().min(1).max(2000),
    pinned: z.boolean().default(false),
  })
  .strict();

export const updateNoteSchema = z
  .object({
    body: z.string().trim().min(1).max(2000).optional(),
    pinned: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listNotesQuerySchema = pageQuerySchema
  .extend({
    entityType: z.enum(['account', 'entry', 'invoice', 'counterparty']).optional(),
    entityId: z.uuid().optional(),
    pinned: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  })
  .strict();

/** Up to 100 notes in one request (POST /notes/batch). */
export const batchCreateNoteSchema = z.array(createNoteSchema).min(1).max(100);

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type ListNotesQuery = z.infer<typeof listNotesQuerySchema>;
