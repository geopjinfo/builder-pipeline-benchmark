import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { WebhookFilter } from './repository.js';
import { batchCreateWebhookSchema, createWebhookSchema, listWebhooksQuerySchema, updateWebhookSchema } from './schema.js';
import { pageQuerySchema } from '../../core/schemas.js';
import { z } from 'zod';

const dispatchQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) }).strict();
export function registerWebhookRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.webhooks;

  app.post('/webhooks', { config: { permission: 'webhooks:write' } }, async (request, reply) => {
    const input = parseWith(createWebhookSchema, request.body, 'webhook');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/webhooks/batch', { config: { permission: 'webhooks:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateWebhookSchema, request.body, 'webhook batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/webhooks', { config: { permission: 'webhooks:read' } }, async (request) => {
    const query = parseWith(listWebhooksQuerySchema, request.query, 'query');
    const filter: WebhookFilter = {};
    if (query.active !== undefined) filter.active = query.active;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/webhooks/:id', { config: { permission: 'webhooks:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'webhook id');
    return service.get(id);
  });

  app.patch('/webhooks/:id', { config: { permission: 'webhooks:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'webhook id');
    const input = parseWith(updateWebhookSchema, request.body, 'webhook');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/webhooks/:id', { config: { permission: 'webhooks:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'webhook id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/webhooks/dispatch', { config: { permission: 'webhooks:write' } }, async (request) => {
    const query = parseWith(dispatchQuerySchema, request.query, 'query');
    return service.dispatchPending(query.limit, request.actor, request.id);
  });

  app.post('/webhooks/:id/ping', { config: { permission: 'webhooks:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'webhook id');
    return service.ping(id);
  });

  app.get('/webhooks/:id/deliveries', { config: { permission: 'webhooks:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'webhook id');
    const query = parseWith(pageQuerySchema.strict(), request.query, 'query');
    return toListResponse(service.deliveries(id, { limit: query.limit, offset: query.offset }), query);
  });
}
