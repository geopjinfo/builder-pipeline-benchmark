import { z } from 'zod';
import { amountCentsSchema, isoDateSchema, pageQuerySchema } from '../../core/schemas.js';

export const reconciliationStatuses = ['open', 'matched', 'completed'] as const;

export type ReconciliationStatus = (typeof reconciliationStatuses)[number];

export const createReconciliationSchema = z
  .object({
    accountId: z.uuid(),
    statementId: z.uuid().nullable().optional(),
    asOf: isoDateSchema,
    expectedCents: amountCentsSchema,
    note: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict();

export const updateReconciliationSchema = z
  .object({
    statementId: z.uuid().nullable().optional(),
    note: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listReconciliationsQuerySchema = pageQuerySchema
  .extend({
    accountId: z.uuid().optional(),
    status: z.enum(['open', 'matched', 'completed']).optional(),
  })
  .strict();

/** Up to 100 reconciliations in one request (POST /reconciliations/batch). */
export const batchCreateReconciliationSchema = z.array(createReconciliationSchema).min(1).max(100);

export type CreateReconciliationInput = z.infer<typeof createReconciliationSchema>;
export type UpdateReconciliationInput = z.infer<typeof updateReconciliationSchema>;
export type ListReconciliationsQuery = z.infer<typeof listReconciliationsQuerySchema>;
