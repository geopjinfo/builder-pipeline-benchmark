import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AuditLog } from '../../core/audit.js';
import { pageQuerySchema, parseWith, toListResponse } from '../../core/schemas.js';

export interface AuditRouteOptions {
  audit: AuditLog;
}

const listAuditQuerySchema = pageQuerySchema
  .extend({
    action: z.string().trim().min(1).max(100).optional(),
    actorId: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

const entityParamsSchema = z.object({
  entityType: z.string().trim().min(1).max(60),
  entityId: z.uuid(),
});

export function registerAuditRoutes(app: FastifyInstance, options: AuditRouteOptions): void {
  app.get('/audit', { config: { permission: 'audit:read' } }, async (request) => {
    const query = parseWith(listAuditQuerySchema, request.query, 'query');
    const filter: { action?: string; actorId?: string; limit: number; offset: number } = {
      limit: query.limit,
      offset: query.offset,
    };
    if (query.action) filter.action = query.action;
    if (query.actorId) filter.actorId = query.actorId;
    return toListResponse(options.audit.list(filter), query);
  });

  app.get('/audit/:entityType/:entityId', { config: { permission: 'audit:read' } }, async (request) => {
    const params = parseWith(entityParamsSchema, request.params, 'audit path');
    return { data: options.audit.forEntity(params.entityType, params.entityId) };
  });
}
