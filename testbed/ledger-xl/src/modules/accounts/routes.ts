import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { AccountFilter } from './repository.js';
import { batchCreateAccountSchema, createAccountSchema, listAccountsQuerySchema, updateAccountSchema } from './schema.js';

export function registerAccountRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.accounts;

  app.post('/accounts', { config: { permission: 'accounts:write' } }, async (request, reply) => {
    const input = parseWith(createAccountSchema, request.body, 'account');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/accounts/batch', { config: { permission: 'accounts:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateAccountSchema, request.body, 'account batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/accounts', { config: { permission: 'accounts:read' } }, async (request) => {
    const query = parseWith(listAccountsQuerySchema, request.query, 'query');
    const filter: AccountFilter = {};
    if (query.type !== undefined) filter.type = query.type;
    if (query.currency !== undefined) filter.currency = query.currency;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/accounts/:id', { config: { permission: 'accounts:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    return service.get(id);
  });

  app.patch('/accounts/:id', { config: { permission: 'accounts:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    const input = parseWith(updateAccountSchema, request.body, 'account');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/accounts/:id', { config: { permission: 'accounts:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.get('/accounts/:id/balance', { config: { permission: 'accounts:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    const account = service.get(id);
    const totals = context.repos.accounts.balance(id);
    return {
      accountId: account.id,
      currency: account.currency,
      balanceCents: totals.balanceCents,
      entryCount: totals.entryCount,
      asOf: context.clock.now().toISOString(),
    };
  });
}
