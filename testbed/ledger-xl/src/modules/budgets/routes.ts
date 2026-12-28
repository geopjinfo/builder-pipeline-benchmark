import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { BudgetFilter } from './repository.js';
import { batchCreateBudgetSchema, createBudgetSchema, listBudgetsQuerySchema, updateBudgetSchema } from './schema.js';
import { isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const usageQuerySchema = z.object({ asOf: isoDateSchema.optional() }).strict();
export function registerBudgetRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.budgets;

  app.post('/budgets', { config: { permission: 'budgets:write' } }, async (request, reply) => {
    const input = parseWith(createBudgetSchema, request.body, 'budget');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/budgets/batch', { config: { permission: 'budgets:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateBudgetSchema, request.body, 'budget batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/budgets', { config: { permission: 'budgets:read' } }, async (request) => {
    const query = parseWith(listBudgetsQuerySchema, request.query, 'query');
    const filter: BudgetFilter = {};
    if (query.categoryId !== undefined) filter.categoryId = query.categoryId;
    if (query.period !== undefined) filter.period = query.period;
    if (query.currency !== undefined) filter.currency = query.currency;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/budgets/:id', { config: { permission: 'budgets:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'budget id');
    return service.get(id);
  });

  app.patch('/budgets/:id', { config: { permission: 'budgets:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'budget id');
    const input = parseWith(updateBudgetSchema, request.body, 'budget');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/budgets/:id', { config: { permission: 'budgets:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'budget id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.get('/budgets/:id/usage', { config: { permission: 'budgets:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'budget id');
    const query = parseWith(usageQuerySchema, request.query, 'query');
    return service.usage(id, query.asOf ?? context.clock.now().toISOString().slice(0, 10));
  });
}
