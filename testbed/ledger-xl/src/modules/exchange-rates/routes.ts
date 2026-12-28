import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { ExchangeRateFilter } from './repository.js';
import { batchCreateExchangeRateSchema, createExchangeRateSchema, listExchangeRatesQuerySchema, updateExchangeRateSchema } from './schema.js';
import { amountCentsSchema, currencySchema, isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const convertQuerySchema = z.object({ from: currencySchema, to: currencySchema, amountCents: z.coerce.number().int().pipe(amountCentsSchema), asOf: isoDateSchema.optional() }).strict();
export function registerExchangeRateRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.exchangeRates;

  app.post('/exchange-rates', { config: { permission: 'exchange-rates:write' } }, async (request, reply) => {
    const input = parseWith(createExchangeRateSchema, request.body, 'exchange-rate');
    const created = service.create(input, request.actor, request.id);
    return reply.status(201).send(created);
  });

  app.post('/exchange-rates/batch', { config: { permission: 'exchange-rates:write' } }, async (request, reply) => {
    const inputs = parseWith(batchCreateExchangeRateSchema, request.body, 'exchange-rate batch');
    const created = service.createMany(inputs, request.actor, request.id);
    return reply.status(201).send({ data: created });
  });

  app.get('/exchange-rates', { config: { permission: 'exchange-rates:read' } }, async (request) => {
    const query = parseWith(listExchangeRatesQuerySchema, request.query, 'query');
    const filter: ExchangeRateFilter = {};
    if (query.base !== undefined) filter.base = query.base;
    if (query.quote !== undefined) filter.quote = query.quote;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/exchange-rates/:id', { config: { permission: 'exchange-rates:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'exchange-rate id');
    return service.get(id);
  });

  app.patch('/exchange-rates/:id', { config: { permission: 'exchange-rates:write' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'exchange-rate id');
    const input = parseWith(updateExchangeRateSchema, request.body, 'exchange-rate');
    return service.update(id, input, request.actor, request.id);
  });

  app.delete('/exchange-rates/:id', { config: { permission: 'exchange-rates:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'exchange-rate id');
    service.delete(id, request.actor, request.id);
    return reply.status(204).send();
  });

  app.get('/exchange-rates/convert', { config: { permission: 'exchange-rates:read' } }, async (request) => {
    const query = parseWith(convertQuerySchema, request.query, 'query');
    return service.convert(query.from, query.to, query.amountCents, query.asOf ?? context.clock.now().toISOString().slice(0, 10));
  });
}
