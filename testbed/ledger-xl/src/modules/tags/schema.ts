import { z } from 'zod';
import { pageQuerySchema } from '../../core/schemas.js';

export const createTagSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    color: z.string().trim().min(1).max(7).regex(/^#[0-9a-f]{6}$/, 'color must be #rrggbb').default("#999999"),
  })
  .strict();

export const updateTagSchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    color: z.string().trim().min(1).max(7).regex(/^#[0-9a-f]{6}$/, 'color must be #rrggbb').optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listTagsQuerySchema = pageQuerySchema
  .extend({

  })
  .strict();

/** Up to 100 tags in one request (POST /tags/batch). */
export const batchCreateTagSchema = z.array(createTagSchema).min(1).max(100);

export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
export type ListTagsQuery = z.infer<typeof listTagsQuerySchema>;
