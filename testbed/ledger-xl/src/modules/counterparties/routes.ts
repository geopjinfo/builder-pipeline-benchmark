import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { CounterpartyFilter } from './repository.js';
import { batchCreateCounterpartySchema, createCounterpartySchema, listCounterpartiesQuerySchema, updateCounterpartySchema } from './schema.js';

export function registerCounterpartyRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.counterparties;

  app.post('/counterparties', { config: { permission: 'counterparties:write' } }, async (request, reply) => {
    const input = parseWith(createCounterpartySchema, request.body, 'counterparty');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/counterparties/batch', { config: { permission: 'counterparties:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateCounterpartySchema, request.body, 'counterparty batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/counterparties', { config: { permission: 'counterparties:read' } }, async (request) => {
    const query = parseWith(listCounterpartiesQuerySchema, request.query, 'query');
    const filter: CounterpartyFilter = {};
    if (query.kind !== undefined) filter.kind = query.kind;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/counterparties/:id', { config: { permission: 'counterparties:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'counterparty id');
    return service.get(id);
  });

  app.patch('/counterparties/:id', { config: { permission: 'counterparties:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'counterparty id');
    const input = parseWith(updateCounterpartySchema, request.body, 'counterparty');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/counterparties/:id', { config: { permission: 'counterparties:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'counterparty id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

}
