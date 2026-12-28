import { z } from 'zod';
import { isoDateSchema, pageQuerySchema, positiveCentsSchema } from '../../core/schemas.js';

export const createTransferSchema = z
  .object({
    fromAccountId: z.uuid(),
    toAccountId: z.uuid(),
    amountCents: positiveCentsSchema,
    occurredAt: isoDateSchema,
    memo: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict();

export const updateTransferSchema = z
  .object({
    memo: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listTransfersQuerySchema = pageQuerySchema
  .extend({
    fromAccountId: z.uuid().optional(),
    toAccountId: z.uuid().optional(),
  })
  .strict();

/** Up to 100 transfers in one request (POST /transfers/batch). */
export const batchCreateTransferSchema = z.array(createTransferSchema).min(1).max(100);

export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type UpdateTransferInput = z.infer<typeof updateTransferSchema>;
export type ListTransfersQuery = z.infer<typeof listTransfersQuerySchema>;
