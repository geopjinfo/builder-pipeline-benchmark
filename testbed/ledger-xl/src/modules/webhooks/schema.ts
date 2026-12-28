import { z } from 'zod';
import { pageQuerySchema } from '../../core/schemas.js';

export const createWebhookSchema = z
  .object({
    url: z.url().max(500),
    events: z.array(z.string().trim().min(1).max(60)).max(20),
    description: z.string().trim().min(1).max(200).nullable().optional(),
    active: z.boolean().default(true),
  })
  .strict();

export const updateWebhookSchema = z
  .object({
    url: z.url().max(500).optional(),
    events: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    description: z.string().trim().min(1).max(200).nullable().optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listWebhooksQuerySchema = pageQuerySchema
  .extend({
    active: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  })
  .strict();

/** Up to 100 webhooks in one request (POST /webhooks/batch). */
export const batchCreateWebhookSchema = z.array(createWebhookSchema).min(1).max(100);

export type CreateWebhookInput = z.infer<typeof createWebhookSchema>;
export type UpdateWebhookInput = z.infer<typeof updateWebhookSchema>;
export type ListWebhooksQuery = z.infer<typeof listWebhooksQuerySchema>;
