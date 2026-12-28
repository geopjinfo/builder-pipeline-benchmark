import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { EntryFilter } from './repository.js';
import { batchCreateEntrySchema, createEntrySchema, listEntriesQuerySchema, updateEntrySchema } from './schema.js';

export function registerEntryRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.entries;

  app.post('/entries', { config: { permission: 'entries:write' } }, async (request, reply) => {
    const input = parseWith(createEntrySchema, request.body, 'entry');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/entries/batch', { config: { permission: 'entries:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateEntrySchema, request.body, 'entry batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/entries', { config: { permission: 'entries:read' } }, async (request) => {
    const query = parseWith(listEntriesQuerySchema, request.query, 'query');
    const filter: EntryFilter = {};
    if (query.accountId !== undefined) filter.accountId = query.accountId;
    if (query.category !== undefined) filter.category = query.category;
    if (query.counterpartyId !== undefined) filter.counterpartyId = query.counterpartyId;
    if (query.from !== undefined) filter.from = query.from;
    if (query.to !== undefined) filter.to = query.to;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/entries/:id', { config: { permission: 'entries:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'entry id');
    return service.get(id);
  });

  app.patch('/entries/:id', { config: { permission: 'entries:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'entry id');
    const input = parseWith(updateEntrySchema, request.body, 'entry');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/entries/:id', { config: { permission: 'entries:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'entry id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

}
