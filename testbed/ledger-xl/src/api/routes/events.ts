import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { EventOutbox } from '../../core/events.js';
import { pageQuerySchema, parseWith } from '../../core/schemas.js';
import { NotFoundError } from '../../shared/errors.js';

export interface EventRouteOptions {
  events: EventOutbox;
}

const listEventsQuerySchema = pageQuerySchema
  .extend({
    name: z.string().trim().min(1).max(100).optional(),
    unpublished: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  })
  .strict();

const entityParamsSchema = z.object({ entityType: z.string().trim().min(1).max(60), entityId: z.uuid() });
const idParamsSchema = z.object({ id: z.string().trim().min(1).max(100) });

/** Reads over the outbox for operators, plus a republish switch that puts an event back in the unpublished set. */
export function registerEventRoutes(app: FastifyInstance, options: EventRouteOptions): void {
  app.get('/events', { config: { permission: 'events:read' } }, async (request) => {
    const query = parseWith(listEventsQuerySchema, request.query, 'query');
    let rows = query.name ? options.events.byName(query.name) : query.unpublished ? options.events.unpublished(1000) : options.events.recent(1000);
    if (query.unpublished === true) rows = rows.filter((row) => row.publishedAt === null);
    if (query.unpublished === false) rows = rows.filter((row) => row.publishedAt !== null);
    const page = rows.slice(query.offset, query.offset + query.limit);
    return { data: page, pagination: { limit: query.limit, offset: query.offset, total: rows.length, hasMore: query.offset + page.length < rows.length } };
  });

  app.get('/events/for/:entityType/:entityId', { config: { permission: 'events:read' } }, async (request) => {
    const params = parseWith(entityParamsSchema, request.params, 'event path');
    return { data: options.events.forEntity(params.entityType, params.entityId) };
  });

  app.post('/events/:id/republish', { config: { permission: 'events:write' } }, async (request) => {
    const { id } = parseWith(idParamsSchema, request.params, 'event id');
    const event = options.events.republish(id);
    if (!event) {
      throw new NotFoundError('DomainEvent', id);
    }
    return event;
  });

  app.get('/events/stats', { config: { permission: 'events:read' } }, async () => ({
    total: options.events.count(),
    unpublished: options.events.unpublished(100000).length,
  }));
}
