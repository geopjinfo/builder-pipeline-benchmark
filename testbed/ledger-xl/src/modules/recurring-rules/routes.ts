import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { RecurringRuleFilter } from './repository.js';
import { batchCreateRecurringRuleSchema, createRecurringRuleSchema, listRecurringRulesQuerySchema, updateRecurringRuleSchema } from './schema.js';
import { isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const asOfQuerySchema = z.object({ asOf: isoDateSchema.optional() }).strict();
export function registerRecurringRuleRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.recurringRules;

  app.post('/recurring-rules', { config: { permission: 'recurring-rules:write' } }, async (request, reply) => {
    const input = parseWith(createRecurringRuleSchema, request.body, 'recurring-rule');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/recurring-rules/batch', { config: { permission: 'recurring-rules:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateRecurringRuleSchema, request.body, 'recurring-rule batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/recurring-rules', { config: { permission: 'recurring-rules:read' } }, async (request) => {
    const query = parseWith(listRecurringRulesQuerySchema, request.query, 'query');
    const filter: RecurringRuleFilter = {};
    if (query.accountId !== undefined) filter.accountId = query.accountId;
    if (query.cadence !== undefined) filter.cadence = query.cadence;
    if (query.active !== undefined) filter.active = query.active;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/recurring-rules/:id', { config: { permission: 'recurring-rules:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'recurring-rule id');
    return service.get(id);
  });

  app.patch('/recurring-rules/:id', { config: { permission: 'recurring-rules:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'recurring-rule id');
    const input = parseWith(updateRecurringRuleSchema, request.body, 'recurring-rule');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/recurring-rules/:id', { config: { permission: 'recurring-rules:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'recurring-rule id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/recurring-rules/:id/run', { config: { permission: 'recurring-rules:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'recurring-rule id');
    const query = parseWith(asOfQuerySchema, request.query, 'query');
    return service.materialize(id, query.asOf ?? context.clock.now().toISOString().slice(0, 10), request.actor, request.id);
  });

  app.post('/recurring-rules/run-due', async (request) => {
    const query = parseWith(asOfQuerySchema, request.query, 'query');
    return service.runDue(query.asOf ?? context.clock.now().toISOString().slice(0, 10), request.actor, request.id);
  });
}
