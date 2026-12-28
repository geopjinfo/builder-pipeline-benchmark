import type { FastifyInstance, FastifyRequest } from 'fastify';
import { UnauthorizedError } from '../../shared/errors.js';
import type { ApiKey, ApiKeyRepository } from '../repositories/api-keys.js';

export const apiKeyHeader = 'x-api-key';

declare module 'fastify' {
  interface FastifyRequest {
    apiKey: ApiKey | null;
  }
  interface FastifyContextConfig {
    public?: boolean;
  }
}

export interface AuthOptions {
  apiKeys: ApiKeyRepository;
}

function readHeader(request: FastifyRequest): string | undefined {
  const raw = request.headers[apiKeyHeader];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function authenticate(apiKeys: ApiKeyRepository, secret: string | undefined): ApiKey {
  if (!secret) {
    throw new UnauthorizedError('Missing x-api-key header');
  }
  const key = apiKeys.findBySecret(secret);
  if (!key) {
    throw new UnauthorizedError('Invalid API key');
  }
  if (key.revokedAt !== null) {
    throw new UnauthorizedError('API key has been revoked');
  }
  return key;
}

export function registerAuth(app: FastifyInstance, options: AuthOptions): void {
  app.decorateRequest('apiKey', null);

  app.addHook('onRequest', async (request) => {
    if (request.routeOptions.config.public) {
      return;
    }
    const key = authenticate(options.apiKeys, readHeader(request));
    options.apiKeys.touch(key.id);
    request.apiKey = key;
  });
}
