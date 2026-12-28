import { z } from 'zod';
import { pageQuerySchema } from '../../core/schemas.js';

export const createCounterpartySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    kind: z.enum(['person', 'company']),
    email: z.email().max(200).nullable().optional(),
    taxId: z.string().trim().min(1).max(40).nullable().optional(),
    defaultCategory: z.string().trim().min(1).max(60).nullable().optional(),
  })
  .strict();

export const updateCounterpartySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    kind: z.enum(['person', 'company']).optional(),
    email: z.email().max(200).nullable().optional(),
    taxId: z.string().trim().min(1).max(40).nullable().optional(),
    defaultCategory: z.string().trim().min(1).max(60).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listCounterpartiesQuerySchema = pageQuerySchema
  .extend({
    kind: z.enum(['person', 'company']).optional(),
  })
  .strict();

/** Up to 100 counterparties in one request (POST /counterparties/batch). */
export const batchCreateCounterpartySchema = z.array(createCounterpartySchema).min(1).max(100);

export type CreateCounterpartyInput = z.infer<typeof createCounterpartySchema>;
export type UpdateCounterpartyInput = z.infer<typeof updateCounterpartySchema>;
export type ListCounterpartiesQuery = z.infer<typeof listCounterpartiesQuerySchema>;
