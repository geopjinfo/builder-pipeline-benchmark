import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { ReconciliationFilter } from './repository.js';
import { batchCreateReconciliationSchema, createReconciliationSchema, listReconciliationsQuerySchema, updateReconciliationSchema } from './schema.js';

export function registerReconciliationRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.reconciliations;

  app.post('/reconciliations', { config: { permission: 'reconciliations:write' } }, async (request, reply) => {
    const input = parseWith(createReconciliationSchema, request.body, 'reconciliation');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/reconciliations/batch', { config: { permission: 'reconciliations:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateReconciliationSchema, request.body, 'reconciliation batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/reconciliations', { config: { permission: 'reconciliations:read' } }, async (request) => {
    const query = parseWith(listReconciliationsQuerySchema, request.query, 'query');
    const filter: ReconciliationFilter = {};
    if (query.accountId !== undefined) filter.accountId = query.accountId;
    if (query.status !== undefined) filter.status = query.status;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/reconciliations/:id', { config: { permission: 'reconciliations:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'reconciliation id');
    return service.get(id);
  });

  app.patch('/reconciliations/:id', { config: { permission: 'reconciliations:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'reconciliation id');
    const input = parseWith(updateReconciliationSchema, request.body, 'reconciliation');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/reconciliations/:id', { config: { permission: 'reconciliations:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'reconciliation id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/reconciliations/:id/complete', { config: { permission: 'reconciliations:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'reconciliation id');
    return service.transition(id, 'completed', request.actor, request.id);
  });

  app.post('/reconciliations/:id/refresh', { config: { permission: 'reconciliations:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'reconciliation id');
    return service.refresh(id, request.actor, request.id);
  });
}
