import { z } from 'zod';
import { amountCentsSchema, isoDateSchema, pageQuerySchema } from '../../core/schemas.js';

export const createEntrySchema = z
  .object({
    accountId: z.uuid(),
    amountCents: amountCentsSchema,
    category: z.string().trim().min(1).max(60),
    memo: z.string().trim().min(1).max(500).nullable().optional(),
    occurredAt: isoDateSchema,
    counterpartyId: z.uuid().nullable().optional(),
  })
  .strict();

export const updateEntrySchema = z
  .object({
    accountId: z.uuid().optional(),
    amountCents: amountCentsSchema.optional(),
    category: z.string().trim().min(1).max(60).optional(),
    memo: z.string().trim().min(1).max(500).nullable().optional(),
    occurredAt: isoDateSchema.optional(),
    counterpartyId: z.uuid().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listEntriesQuerySchema = pageQuerySchema
  .extend({
    accountId: z.uuid().optional(),
    category: z.string().trim().min(1).max(60).optional(),
    counterpartyId: z.uuid().optional(),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .strict();

/** Up to 100 entries in one request (POST /entries/batch). */
export const batchCreateEntrySchema = z.array(createEntrySchema).min(1).max(100);

export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
export type ListEntriesQuery = z.infer<typeof listEntriesQuerySchema>;
