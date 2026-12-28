import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { AttachmentFilter } from './repository.js';
import { batchCreateAttachmentSchema, createAttachmentSchema, listAttachmentsQuerySchema, updateAttachmentSchema } from './schema.js';
import { z } from 'zod';

const entityParamsSchema = z.object({ entityType: z.enum(['entry', 'invoice', 'payment', 'counterparty']), entityId: z.uuid() });
export function registerAttachmentRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.attachments;

  app.post('/attachments', { config: { permission: 'attachments:write' } }, async (request, reply) => {
    const input = parseWith(createAttachmentSchema, request.body, 'attachment');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/attachments/batch', { config: { permission: 'attachments:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateAttachmentSchema, request.body, 'attachment batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/attachments', { config: { permission: 'attachments:read' } }, async (request) => {
    const query = parseWith(listAttachmentsQuerySchema, request.query, 'query');
    const filter: AttachmentFilter = {};
    if (query.entityType !== undefined) filter.entityType = query.entityType;
    if (query.entityId !== undefined) filter.entityId = query.entityId;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/attachments/:id', { config: { permission: 'attachments:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'attachment id');
    return service.get(id);
  });

  app.patch('/attachments/:id', { config: { permission: 'attachments:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'attachment id');
    const input = parseWith(updateAttachmentSchema, request.body, 'attachment');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/attachments/:id', { config: { permission: 'attachments:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'attachment id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.get('/attachments/by-entity/:entityType/:entityId', { config: { permission: 'attachments:read' } }, async (request) => {
    const params = parseWith(entityParamsSchema, request.params, 'attachment path');
    const query = parseWith(listAttachmentsQuerySchema, request.query, 'query');
    return toListResponse(service.list({ entityType: params.entityType, entityId: params.entityId }, { limit: query.limit, offset: query.offset }), query);
  });
}
