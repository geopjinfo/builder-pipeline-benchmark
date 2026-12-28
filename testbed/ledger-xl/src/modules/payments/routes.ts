import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { PaymentFilter } from './repository.js';
import { batchCreatePaymentSchema, createPaymentSchema, listPaymentsQuerySchema, updatePaymentSchema } from './schema.js';
import { z } from 'zod';

const idempotencyHeaderSchema = z.string().trim().min(1).max(200);
export function registerPaymentRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.payments;

  app.post('/payments', { config: { permission: 'payments:write' } }, async (request, reply) => {
    const input = parseWith(createPaymentSchema, request.body, 'payment');
    const header = request.headers['idempotency-key'];
    if (typeof header === 'string') {
      const key = parseWith(idempotencyHeaderSchema, header, 'Idempotency-Key');
      const result = service.createIdempotent(key, input, request.actor, request.id);
      return reply.status(result.statusCode).header('idempotency-replayed', result.replayed ? 'true' : 'false').send(result.body);
    }
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/payments/batch', { config: { permission: 'payments:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreatePaymentSchema, request.body, 'payment batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/payments', { config: { permission: 'payments:read' } }, async (request) => {
    const query = parseWith(listPaymentsQuerySchema, request.query, 'query');
    const filter: PaymentFilter = {};
    if (query.invoiceId !== undefined) filter.invoiceId = query.invoiceId;
    if (query.accountId !== undefined) filter.accountId = query.accountId;
    if (query.status !== undefined) filter.status = query.status;
    if (query.method !== undefined) filter.method = query.method;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/payments/:id', { config: { permission: 'payments:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'payment id');
    return service.get(id);
  });

  app.patch('/payments/:id', { config: { permission: 'payments:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'payment id');
    const input = parseWith(updatePaymentSchema, request.body, 'payment');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/payments/:id', { config: { permission: 'payments:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'payment id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/payments/:id/fail', { config: { permission: 'payments:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'payment id');
    return service.transition(id, 'failed', request.actor, request.id);
  });

  app.post('/payments/:id/settle', { config: { permission: 'payments:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'payment id');
    return service.settle(id, request.actor, request.id);
  });
}
