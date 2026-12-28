import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { TagFilter } from './repository.js';
import { batchCreateTagSchema, createTagSchema, listTagsQuerySchema, updateTagSchema } from './schema.js';
import { z } from 'zod';

const tagEntryParamsSchema = z.object({ id: z.uuid(), entryId: z.uuid() });
export function registerTagRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.tags;

  app.post('/tags', async (request, reply) => {
    const input = parseWith(createTagSchema, request.body, 'tag');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/tags/batch', async (request, reply) => {
    const inputs = parseWith(batchCreateTagSchema, request.body, 'tag batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/tags', { config: { permission: 'tags:read' } }, async (request) => {
    const query = parseWith(listTagsQuerySchema, request.query, 'query');
    const filter: TagFilter = {};

    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/tags/:id', { config: { permission: 'tags:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'tag id');
    return service.get(id);
  });

  app.patch('/tags/:id', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'tag id');
    const input = parseWith(updateTagSchema, request.body, 'tag');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/tags/:id', async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'tag id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/tags/:id/entries/:entryId', async (request, reply) => {
    const { id, entryId } = parseWith(tagEntryParamsSchema, request.params, 'tag path');
    return reply.status(201).send(service.attach(id, entryId, request.actor, request.id));
  });

  app.delete('/tags/:id/entries/:entryId', async (request, reply) => {
    const { id, entryId } = parseWith(tagEntryParamsSchema, request.params, 'tag path');
    service.detach(id, entryId, request.actor, request.id);
    return reply.status(204).send();
  });

  app.get('/tags/:id/entries', { config: { permission: 'tags:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'tag id');
    service.get(id);
    return { data: context.repos.tags.entryIds(id) };
  });
}
