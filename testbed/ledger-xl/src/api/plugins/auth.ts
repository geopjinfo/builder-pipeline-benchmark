import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ForbiddenError, UnauthorizedError } from '../../shared/errors.js';
import { grants, type PermissionKey } from '../../core/permissions.js';
import type { Actor } from '../../core/audit.js';
import type { ApiKey, ApiKeyRepository } from '../../modules/api-keys/repository.js';

export const apiKeyHeader = 'x-api-key';

declare module 'fastify' {
  interface FastifyRequest {
    apiKey: ApiKey | null;
    actor: Actor;
  }
  interface FastifyContextConfig {
    /** `GET /health` only. */
    public?: boolean;
    /** The permission the route needs (CONVENTIONS.md §2). Every route declares one. */
    permission?: PermissionKey;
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

export function authorize(key: ApiKey, permission: PermissionKey | undefined): void {
  if (permission === undefined) {
    // A route without a declared permission is open to every authenticated key. CONVENTIONS.md §2 says every
    // route declares one; this branch exists for routes written before the catalogue.
    return;
  }
  if (!grants(key.role, permission)) {
    throw new ForbiddenError(`This API key (${key.role}) lacks ${permission}`);
  }
}

export function registerAuth(app: FastifyInstance, options: AuthOptions): void {
  app.decorateRequest('apiKey', null);
  app.decorateRequest('actor', null as unknown as Actor);

  app.addHook('onRequest', async (request) => {
    if (request.routeOptions.config.public) {
      request.actor = { kind: 'system', id: 'anonymous' };
      return;
    }
    const key = authenticate(options.apiKeys, readHeader(request));
    authorize(key, request.routeOptions.config.permission);
    options.apiKeys.touch(key.id);
    request.apiKey = key;
    request.actor = { kind: 'api-key', id: key.id };
  });
}
