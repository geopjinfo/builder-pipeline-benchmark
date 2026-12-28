import { z } from 'zod';
import { amountCentsSchema, isoDateSchema, pageQuerySchema } from '../../core/schemas.js';

export const recurringRuleCadences = ['daily', 'weekly', 'monthly'] as const;

export type RecurringRuleCadence = (typeof recurringRuleCadences)[number];

export const createRecurringRuleSchema = z
  .object({
    accountId: z.uuid(),
    amountCents: amountCentsSchema,
    category: z.string().trim().min(1).max(60),
    memo: z.string().trim().min(1).max(500).nullable().optional(),
    cadence: z.enum(['daily', 'weekly', 'monthly']),
    nextRunOn: isoDateSchema,
    counterpartyId: z.uuid().nullable().optional(),
    active: z.boolean().default(true),
  })
  .strict();

export const updateRecurringRuleSchema = z
  .object({
    accountId: z.uuid().optional(),
    amountCents: amountCentsSchema.optional(),
    category: z.string().trim().min(1).max(60).optional(),
    memo: z.string().trim().min(1).max(500).nullable().optional(),
    cadence: z.enum(['daily', 'weekly', 'monthly']).optional(),
    nextRunOn: isoDateSchema.optional(),
    counterpartyId: z.uuid().nullable().optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listRecurringRulesQuerySchema = pageQuerySchema
  .extend({
    accountId: z.uuid().optional(),
    cadence: z.enum(['daily', 'weekly', 'monthly']).optional(),
    active: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  })
  .strict();

/** Up to 100 recurringRules in one request (POST /recurring-rules/batch). */
export const batchCreateRecurringRuleSchema = z.array(createRecurringRuleSchema).min(1).max(100);

export type CreateRecurringRuleInput = z.infer<typeof createRecurringRuleSchema>;
export type UpdateRecurringRuleInput = z.infer<typeof updateRecurringRuleSchema>;
export type ListRecurringRulesQuery = z.infer<typeof listRecurringRulesQuerySchema>;
