import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { StatementFilter } from './repository.js';
import { batchCreateStatementSchema, createStatementSchema, listStatementsQuerySchema, updateStatementSchema } from './schema.js';

export function registerStatementRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.statements;

  app.post('/statements', { config: { permission: 'statements:write' } }, async (request, reply) => {
    const input = parseWith(createStatementSchema, request.body, 'statement');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/statements/batch', { config: { permission: 'statements:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateStatementSchema, request.body, 'statement batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/statements', { config: { permission: 'statements:read' } }, async (request) => {
    const query = parseWith(listStatementsQuerySchema, request.query, 'query');
    const filter: StatementFilter = {};
    if (query.accountId !== undefined) filter.accountId = query.accountId;
    if (query.status !== undefined) filter.status = query.status;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/statements/:id', { config: { permission: 'statements:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    return service.get(id);
  });

  app.patch('/statements/:id', { config: { permission: 'statements:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    const input = parseWith(updateStatementSchema, request.body, 'statement');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/statements/:id', { config: { permission: 'statements:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/statements/:id/close', { config: { permission: 'statements:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    return service.transition(id, 'closed', request.actor, request.id);
  });

  app.get('/statements/:id/lines', { config: { permission: 'statements:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    return { data: service.lines(id) };
  });

  app.get('/statements/:id/csv', { config: { permission: 'statements:read' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    return reply.type('text/csv; charset=utf-8').send(service.csv(id));
  });

  app.post('/statements/:id/refresh', { config: { permission: 'statements:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'statement id');
    return service.refresh(id, request.actor, request.id);
  });
}
