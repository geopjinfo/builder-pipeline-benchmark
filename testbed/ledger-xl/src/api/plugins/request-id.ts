import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';

export const requestIdHeader = 'x-request-id';

const requestIdPattern = /^[A-Za-z0-9_.:-]{1,128}$/;

export function generateRequestId(request: Pick<FastifyRequest, 'headers'>): string {
  const incoming = request.headers[requestIdHeader];
  const value = Array.isArray(incoming) ? incoming[0] : incoming;
  if (typeof value === 'string' && requestIdPattern.test(value)) {
    return value;
  }
  return randomUUID();
}

export function registerRequestId(app: FastifyInstance): void {
  app.addHook('onRequest', async (request, reply) => {
    reply.header(requestIdHeader, request.id);
  });
}
