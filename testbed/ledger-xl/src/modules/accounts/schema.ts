import { z } from 'zod';
import { currencySchema, pageQuerySchema } from '../../core/schemas.js';

export const accountTypes = ['asset', 'liability', 'income', 'expense'] as const;

export type AccountType = (typeof accountTypes)[number];

export const createAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(['asset', 'liability', 'income', 'expense']),
    currency: currencySchema.default("USD"),
    allowNegative: z.boolean().default(true),
  })
  .strict();

export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    type: z.enum(['asset', 'liability', 'income', 'expense']).optional(),
    currency: currencySchema.optional(),
    allowNegative: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listAccountsQuerySchema = pageQuerySchema
  .extend({
    type: z.enum(['asset', 'liability', 'income', 'expense']).optional(),
    currency: currencySchema.optional(),
  })
  .strict();

/** Up to 100 accounts in one request (POST /accounts/batch). */
export const batchCreateAccountSchema = z.array(createAccountSchema).min(1).max(100);

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
