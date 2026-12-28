import { z } from 'zod';
import { currencySchema } from './common.js';

export const accountTypes = ['asset', 'liability', 'income', 'expense'] as const;

export const accountTypeSchema = z.enum(accountTypes);

export type AccountType = z.infer<typeof accountTypeSchema>;

export const createAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    type: accountTypeSchema,
    currency: currencySchema.default('USD'),
  })
  .strict();

export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    type: accountTypeSchema.optional(),
    currency: currencySchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listAccountsQuerySchema = z
  .object({
    type: accountTypeSchema.optional(),
  })
  .strict();

export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
