import { z } from 'zod';
import { currencySchema, isoDateSchema, pageQuerySchema, positiveCentsSchema } from '../../core/schemas.js';

export const invoiceStatuses = ['draft', 'issued', 'paid', 'void'] as const;

export type InvoiceStatus = (typeof invoiceStatuses)[number];

export const createInvoiceSchema = z
  .object({
    counterpartyId: z.uuid(),
    number: z.string().trim().min(1).max(30).regex(/^[A-Z0-9-]+$/, 'number must be upper-case letters, digits and dashes'),
    currency: currencySchema.default("USD"),
    totalCents: positiveCentsSchema,
    issuedOn: isoDateSchema,
    dueOn: isoDateSchema,
    memo: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict();

export const updateInvoiceSchema = z
  .object({
    totalCents: positiveCentsSchema.optional(),
    issuedOn: isoDateSchema.optional(),
    dueOn: isoDateSchema.optional(),
    memo: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listInvoicesQuerySchema = pageQuerySchema
  .extend({
    counterpartyId: z.uuid().optional(),
    status: z.enum(['draft', 'issued', 'paid', 'void']).optional(),
    currency: currencySchema.optional(),
  })
  .strict();

/** Up to 100 invoices in one request (POST /invoices/batch). */
export const batchCreateInvoiceSchema = z.array(createInvoiceSchema).min(1).max(100);

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
