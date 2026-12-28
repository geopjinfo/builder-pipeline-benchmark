import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { NoteFilter } from './repository.js';
import { batchCreateNoteSchema, createNoteSchema, listNotesQuerySchema, updateNoteSchema } from './schema.js';

export function registerNoteRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.notes;

  app.post('/notes', async (request, reply) => {
    const input = parseWith(createNoteSchema, request.body, 'note');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/notes/batch', async (request, reply) => {
    const inputs = parseWith(batchCreateNoteSchema, request.body, 'note batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/notes', { config: { permission: 'notes:read' } }, async (request) => {
    const query = parseWith(listNotesQuerySchema, request.query, 'query');
    const filter: NoteFilter = {};
    if (query.entityType !== undefined) filter.entityType = query.entityType;
    if (query.entityId !== undefined) filter.entityId = query.entityId;
    if (query.pinned !== undefined) filter.pinned = query.pinned;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/notes/:id', { config: { permission: 'notes:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'note id');
    return service.get(id);
  });

  app.patch('/notes/:id', { config: { permission: 'notes:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'note id');
    const input = parseWith(updateNoteSchema, request.body, 'note');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/notes/:id', { config: { permission: 'notes:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'note id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

}
