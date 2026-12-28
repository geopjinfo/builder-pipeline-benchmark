import { z } from 'zod';
import { pageQuerySchema } from '../../core/schemas.js';

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    kind: z.enum(['income', 'expense', 'transfer']),
    parentId: z.uuid().nullable().optional(),
    color: z.string().trim().min(1).max(7).regex(/^#[0-9a-f]{6}$/, 'color must be #rrggbb').nullable().optional(),
    archived: z.boolean().default(false),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    kind: z.enum(['income', 'expense', 'transfer']).optional(),
    parentId: z.uuid().nullable().optional(),
    color: z.string().trim().min(1).max(7).regex(/^#[0-9a-f]{6}$/, 'color must be #rrggbb').nullable().optional(),
    archived: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listCategoriesQuerySchema = pageQuerySchema
  .extend({
    kind: z.enum(['income', 'expense', 'transfer']).optional(),
    archived: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
    parentId: z.uuid().optional(),
  })
  .strict();

/** Up to 100 categories in one request (POST /categories/batch). */
export const batchCreateCategorySchema = z.array(createCategorySchema).min(1).max(100);

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
