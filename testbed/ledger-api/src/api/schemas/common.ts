import { z } from 'zod';
import { ValidationError } from '../../shared/errors.js';

export const idParamSchema = z.object({
  id: z.uuid(),
});

export type IdParams = z.infer<typeof idParamSchema>;

export const isoDateSchema = z.iso.date();

export const currencySchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, 'currency must be a three-letter uppercase code');

export const amountCentsSchema = z
  .number()
  .int()
  .refine((value) => value !== 0, { message: 'amount must not be zero' })
  .refine((value) => Math.abs(value) <= Number.MAX_SAFE_INTEGER, { message: 'amount out of range' });

export interface ValidationIssue {
  path: string;
  message: string;
}

export function formatIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join('.') || '(root)',
    message: issue.message,
  }));
}

export function parseWith<T extends z.ZodType>(schema: T, input: unknown, subject: string): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(`Invalid ${subject}`, formatIssues(result.error));
  }
  return result.data;
}
