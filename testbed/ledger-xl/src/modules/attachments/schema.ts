import { z } from 'zod';
import { pageQuerySchema } from '../../core/schemas.js';

export const attachmentEntityTypes = ['entry', 'invoice', 'payment', 'counterparty'] as const;

export type AttachmentEntityType = (typeof attachmentEntityTypes)[number];

export const createAttachmentSchema = z
  .object({
    entityType: z.enum(['entry', 'invoice', 'payment', 'counterparty']),
    entityId: z.uuid(),
    fileName: z.string().trim().min(1).max(200),
    contentType: z.string().trim().min(1).max(100).regex(/^[a-z]+\/[a-z0-9.+-]+$/, 'contentType must look like type/subtype'),
    sizeBytes: z.number().int().min(1).max(10485760),
    sha256: z.string().trim().min(1).max(64).regex(/^[0-9a-f]{64}$/, 'sha256 must be 64 hex characters'),
  })
  .strict();

export const updateAttachmentSchema = z
  .object({
    fileName: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'at least one field is required' });

export const listAttachmentsQuerySchema = pageQuerySchema
  .extend({
    entityType: z.enum(['entry', 'invoice', 'payment', 'counterparty']).optional(),
    entityId: z.uuid().optional(),
  })
  .strict();

/** Up to 100 attachments in one request (POST /attachments/batch). */
export const batchCreateAttachmentSchema = z.array(createAttachmentSchema).min(1).max(100);

export type CreateAttachmentInput = z.infer<typeof createAttachmentSchema>;
export type UpdateAttachmentInput = z.infer<typeof updateAttachmentSchema>;
export type ListAttachmentsQuery = z.infer<typeof listAttachmentsQuerySchema>;
