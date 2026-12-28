import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { TransferFilter } from './repository.js';
import { batchCreateTransferSchema, createTransferSchema, listTransfersQuerySchema, updateTransferSchema } from './schema.js';

export function registerTransferRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.transfers;

  app.post('/transfers', { config: { permission: 'transfers:write' } }, async (request, reply) => {
    const input = parseWith(createTransferSchema, request.body, 'transfer');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/transfers/batch', { config: { permission: 'transfers:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateTransferSchema, request.body, 'transfer batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/transfers', { config: { permission: 'transfers:read' } }, async (request) => {
    const query = parseWith(listTransfersQuerySchema, request.query, 'query');
    const filter: TransferFilter = {};
    if (query.fromAccountId !== undefined) filter.fromAccountId = query.fromAccountId;
    if (query.toAccountId !== undefined) filter.toAccountId = query.toAccountId;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/transfers/:id', { config: { permission: 'transfers:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'transfer id');
    return service.get(id);
  });

  app.patch('/transfers/:id', { config: { permission: 'transfers:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'transfer id');
    const input = parseWith(updateTransferSchema, request.body, 'transfer');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/transfers/:id', { config: { permission: 'transfers:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'transfer id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.get('/accounts/:id/transfers', { config: { permission: 'transfers:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'account id');
    context.services.accounts.get(id);
    const query = parseWith(listTransfersQuerySchema, request.query, 'query');
    return toListResponse(context.repos.transfers.forAccount(id, { limit: query.limit, offset: query.offset }), query);
  });
}
