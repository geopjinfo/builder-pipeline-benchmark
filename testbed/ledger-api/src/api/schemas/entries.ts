import { z } from 'zod';
import { amountCentsSchema, isoDateSchema } from './common.js';

export const defaultPageLimit = 20;
export const maxPageLimit = 100;

export const createEntrySchema = z
  .object({
    accountId: z.uuid(),
    amountCents: amountCentsSchema,
    category: z.string().trim().min(1).max(60),
    memo: z.string().trim().max(500).optional(),
    occurredAt: isoDateSchema,
  })
  .strict();

export const updateEntrySchema = z
  .object({
    accountId: z.uuid().optional(),
    amountCents: amountCentsSchema.optional(),
    category: z.string().trim().min(1).max(60).optional(),
    memo: z.string().trim().max(500).nullable().optional(),
    occurredAt: isoDateSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listEntriesQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(maxPageLimit).default(defaultPageLimit),
    offset: z.coerce.number().int().min(0).default(0),
    accountId: z.uuid().optional(),
    category: z.string().trim().min(1).max(60).optional(),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .strict()
  .refine((value) => value.from === undefined || value.to === undefined || value.from <= value.to, {
    message: 'from must not be after to',
    path: ['from'],
  });

export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
export type ListEntriesQuery = z.infer<typeof listEntriesQuerySchema>;
