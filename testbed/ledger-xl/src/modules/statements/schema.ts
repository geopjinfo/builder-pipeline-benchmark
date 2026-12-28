import { z } from 'zod';
import { isoDateSchema, pageQuerySchema } from '../../core/schemas.js';

export const statementStatuses = ['open', 'closed'] as const;

export type StatementStatus = (typeof statementStatuses)[number];

export const createStatementSchema = z
  .object({
    accountId: z.uuid(),
    periodStart: isoDateSchema,
    periodEnd: isoDateSchema,
    note: z.string().trim().min(1).max(200).nullable().optional(),
  })
  .strict();

export const updateStatementSchema = z
  .object({
    note: z.string().trim().min(1).max(200).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listStatementsQuerySchema = pageQuerySchema
  .extend({
    accountId: z.uuid().optional(),
    status: z.enum(['open', 'closed']).optional(),
  })
  .strict();

/** Up to 100 statements in one request (POST /statements/batch). */
export const batchCreateStatementSchema = z.array(createStatementSchema).min(1).max(100);

export type CreateStatementInput = z.infer<typeof createStatementSchema>;
export type UpdateStatementInput = z.infer<typeof updateStatementSchema>;
export type ListStatementsQuery = z.infer<typeof listStatementsQuerySchema>;
