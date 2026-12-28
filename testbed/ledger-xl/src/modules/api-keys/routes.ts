import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseWith, toListResponse } from '../../core/schemas.js';
import type { ModuleContext, Services } from '../index.js';
import type { ApiKeyFilter } from './repository.js';
import { createApiKeySchema, listApiKeysQuerySchema } from './schema.js';

export function registerApiKeyRoutes(app: FastifyInstance, context: ModuleContext & { services: Services }): void {
  const service = context.services.apiKeys;

  app.post('/api-keys', { config: { permission: 'api-keys:write' } }, async (request, reply) => {
    const input = parseWith(createApiKeySchema, request.body, 'api key');
    const issued = service.issue(input, request.actor, request.id);
    return reply.status(201).send({ ...issued.key, secret: issued.secret });
  });

  app.get('/api-keys', { config: { permission: 'api-keys:read' } }, async (request) => {
    const query = parseWith(listApiKeysQuerySchema, request.query, 'query');
    const filter: ApiKeyFilter = {};
    if (query.role !== undefined) filter.role = query.role;
    if (query.includeRevoked !== undefined) filter.includeRevoked = query.includeRevoked;
    return toListResponse(service.list(filter, { limit: query.limit, offset: query.offset }), query);
  });

  app.get('/api-keys/:id', { config: { permission: 'api-keys:read' } }, async (request) => {
    const { id } = parseWith(idParamSchema, request.params, 'api key id');
    return service.get(id);
  });

  app.delete('/api-keys/:id', { config: { permission: 'api-keys:write' } }, async (request, reply) => {
    const { id } = parseWith(idParamSchema, request.params, 'api key id');
    service.revoke(id, request.actor, request.id);
    return reply.status(204).send();
  });
}
