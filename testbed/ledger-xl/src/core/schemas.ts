import { z } from 'zod';
import { ValidationError } from '../shared/errors.js';

export const idParamSchema = z.object({
  id: z.uuid(),
});

export type IdParams = z.infer<typeof idParamSchema>;

export const isoDateSchema = z.iso.date();

export const isoMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM');

export const currencySchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, 'currency must be a three-letter uppercase code');

export const nameSchema = z.string().trim().min(1).max(100);

export const memoSchema = z.string().trim().max(500);

export const amountCentsSchema = z
  .number()
  .int()
  .refine((value) => value !== 0, { message: 'amount must not be zero' })
  .refine((value) => Math.abs(value) <= Number.MAX_SAFE_INTEGER, { message: 'amount out of range' });

export const positiveCentsSchema = z.number().int().positive();

export const defaultPageLimit = 20;
export const maxPageLimit = 100;

export const pageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(maxPageLimit).default(defaultPageLimit),
  offset: z.coerce.number().int().min(0).default(0),
});

export interface Page {
  limit: number;
  offset: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
}

export interface ListResponse<T> {
  data: T[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
    hasMore: boolean;
  };
}

/** The list envelope every paginated route returns (CONVENTIONS.md §6). */
export function toListResponse<T>(page: PageResult<T>, query: Page): ListResponse<T> {
  return {
    data: page.items,
    pagination: {
      limit: query.limit,
      offset: query.offset,
      total: page.total,
      hasMore: query.offset + page.items.length < page.total,
    },
  };
}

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

export function atLeastOneField<T extends z.ZodRawShape>(shape: z.ZodObject<T>): z.ZodType<z.infer<z.ZodObject<T>>> {
  return shape.strict().refine((value) => Object.keys(value as object).length > 0, { message: 'at least one field is required' });
}
