import type { FastifyInstance } from 'fastify';
import { buildOpenApiDocument, type OpenApiDocument } from '../openapi/index.js';

export interface OpenApiRouteOptions {
  version: string;
}

export function registerOpenApiRoute(app: FastifyInstance, options: OpenApiRouteOptions): void {
  let cached: OpenApiDocument | undefined;
  app.get('/openapi.json', { config: { public: true } }, async () => {
    cached ??= buildOpenApiDocument({ version: options.version });
    return cached;
  });
}
