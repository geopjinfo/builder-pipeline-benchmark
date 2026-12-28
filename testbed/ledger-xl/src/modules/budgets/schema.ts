import { z } from 'zod';
import { currencySchema, isoDateSchema, pageQuerySchema, positiveCentsSchema } from '../../core/schemas.js';

export const budgetPeriods = ['monthly', 'quarterly', 'yearly'] as const;

export type BudgetPeriod = (typeof budgetPeriods)[number];

export const createBudgetSchema = z
  .object({
    categoryId: z.uuid(),
    period: z.enum(['monthly', 'quarterly', 'yearly']),
    amountCents: positiveCentsSchema,
    currency: currencySchema.default("USD"),
    startsOn: isoDateSchema,
    endsOn: isoDateSchema.nullable().optional(),
    note: z.string().trim().min(1).max(200).nullable().optional(),
  })
  .strict();

export const updateBudgetSchema = z
  .object({
    categoryId: z.uuid().optional(),
    period: z.enum(['monthly', 'quarterly', 'yearly']).optional(),
    amountCents: positiveCentsSchema.optional(),
    currency: currencySchema.optional(),
    startsOn: isoDateSchema.optional(),
    endsOn: isoDateSchema.nullable().optional(),
    note: z.string().trim().min(1).max(200).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listBudgetsQuerySchema = pageQuerySchema
  .extend({
    categoryId: z.uuid().optional(),
    period: z.enum(['monthly', 'quarterly', 'yearly']).optional(),
    currency: currencySchema.optional(),
  })
  .strict();

/** Up to 100 budgets in one request (POST /budgets/batch). */
export const batchCreateBudgetSchema = z.array(createBudgetSchema).min(1).max(100);

export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;
export type ListBudgetsQuery = z.infer<typeof listBudgetsQuerySchema>;
