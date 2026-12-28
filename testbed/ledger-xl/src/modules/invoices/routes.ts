import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { InvoiceFilter } from './repository.js';
import { batchCreateInvoiceSchema, createInvoiceSchema, listInvoicesQuerySchema, updateInvoiceSchema } from './schema.js';
import { isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const overdueQuerySchema = z.object({ asOf: isoDateSchema.optional() }).strict();
export function registerInvoiceRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.invoices;

  app.post('/invoices', { config: { permission: 'invoices:write' } }, async (request, reply) => {
    const input = parseWith(createInvoiceSchema, request.body, 'invoice');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/invoices/batch', { config: { permission: 'invoices:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateInvoiceSchema, request.body, 'invoice batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/invoices', { config: { permission: 'invoices:read' } }, async (request) => {
    const query = parseWith(listInvoicesQuerySchema, request.query, 'query');
    const filter: InvoiceFilter = {};
    if (query.counterpartyId !== undefined) filter.counterpartyId = query.counterpartyId;
    if (query.status !== undefined) filter.status = query.status;
    if (query.currency !== undefined) filter.currency = query.currency;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/invoices/:id', { config: { permission: 'invoices:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    return service.get(id);
  });

  app.patch('/invoices/:id', { config: { permission: 'invoices:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    const input = parseWith(updateInvoiceSchema, request.body, 'invoice');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/invoices/:id', { config: { permission: 'invoices:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.post('/invoices/:id/issue', { config: { permission: 'invoices:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    return service.transition(id, 'issued', request.actor, request.id);
  });

  app.post('/invoices/:id/pay', { config: { permission: 'invoices:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    return service.transition(id, 'paid', request.actor, request.id);
  });

  app.post('/invoices/:id/void', { config: { permission: 'invoices:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    return service.transition(id, 'void', request.actor, request.id);
  });

  app.get('/invoices/:id/balance', { config: { permission: 'invoices:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'invoice id');
    return service.balance(id);
  });

  app.get('/invoices/overdue', { config: { permission: 'invoices:read' } }, async (request) => {
    const query = parseWith(overdueQuerySchema, request.query, 'query');
    return { data: service.overdue(query.asOf ?? context.clock.now().toISOString().slice(0, 10)) };
  });
}
