import { z } from 'zod';
import { nameSchema, pageQuerySchema } from '../../core/schemas.js';
import { roles } from '../../core/permissions.js';

export const roleSchema = z.enum(roles);

export const createApiKeySchema = z
  .object({
    name: nameSchema,
    role: roleSchema.default('operator'),
  })
  .strict();

export const listApiKeysQuerySchema = pageQuerySchema
  .extend({
    role: roleSchema.optional(),
    includeRevoked: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  })
  .strict();

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
export type ListApiKeysQuery = z.infer<typeof listApiKeysQuerySchema>;
