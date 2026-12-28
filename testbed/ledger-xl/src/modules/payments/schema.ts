import { z } from 'zod';
import { isoDateSchema, pageQuerySchema, positiveCentsSchema } from '../../core/schemas.js';

export const paymentStatuses = ['pending', 'settled', 'failed'] as const;

export type PaymentStatus = (typeof paymentStatuses)[number];

export const createPaymentSchema = z
  .object({
    invoiceId: z.uuid(),
    accountId: z.uuid(),
    amountCents: positiveCentsSchema,
    paidOn: isoDateSchema,
    method: z.enum(['transfer', 'card', 'cash']),
    reference: z.string().trim().min(1).max(60).nullable().optional(),
  })
  .strict();

export const updatePaymentSchema = z
  .object({
    paidOn: isoDateSchema.optional(),
    method: z.enum(['transfer', 'card', 'cash']).optional(),
    reference: z.string().trim().min(1).max(60).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listPaymentsQuerySchema = pageQuerySchema
  .extend({
    invoiceId: z.uuid().optional(),
    accountId: z.uuid().optional(),
    status: z.enum(['pending', 'settled', 'failed']).optional(),
    method: z.enum(['transfer', 'card', 'cash']).optional(),
  })
  .strict();

/** Up to 100 payments in one request (POST /payments/batch). */
export const batchCreatePaymentSchema = z.array(createPaymentSchema).min(1).max(100);

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
