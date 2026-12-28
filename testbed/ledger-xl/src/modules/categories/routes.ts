import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { CategoryFilter } from './repository.js';
import { batchCreateCategorySchema, createCategorySchema, listCategoriesQuerySchema, updateCategorySchema } from './schema.js';

export function registerCategoryRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.categories;

  app.post('/categories', { config: { permission: 'categories:write' } }, async (request, reply) => {
    const input = parseWith(createCategorySchema, request.body, 'category');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/categories/batch', { config: { permission: 'categories:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateCategorySchema, request.body, 'category batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/categories', { config: { permission: 'categories:read' } }, async (request) => {
    const query = parseWith(listCategoriesQuerySchema, request.query, 'query');
    const filter: CategoryFilter = {};
    if (query.kind !== undefined) filter.kind = query.kind;
    if (query.archived !== undefined) filter.archived = query.archived;
    if (query.parentId !== undefined) filter.parentId = query.parentId;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/categories/:id', { config: { permission: 'categories:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'category id');
    return service.get(id);
  });

  app.patch('/categories/:id', async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'category id');
    const input = parseWith(updateCategorySchema, request.body, 'category');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/categories/:id', async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'category id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

}
