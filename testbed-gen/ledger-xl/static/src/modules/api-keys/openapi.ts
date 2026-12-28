import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the api-keys module (hand-written: the module has no update route and the secret is shown once). */
export const docs: ModuleDocs = {
  tag: { name: 'api-keys', description: 'API keys authenticate every request. A key has a role (admin, operator, viewer); the secret is returned once.' },
  schemas: {
    ApiKey: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'name', 'role', 'createdAt', 'lastUsedAt', 'revokedAt'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string', minLength: 1, maxLength: 100 },
        role: { type: 'string', enum: ['admin', 'operator', 'viewer'] },
        createdAt: { type: 'string', format: 'date-time' },
        lastUsedAt: { type: ['string', 'null'], format: 'date-time' },
        revokedAt: { type: ['string', 'null'], format: 'date-time' },
      },
    },
    IssuedApiKey: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'name', 'role', 'createdAt', 'lastUsedAt', 'revokedAt', 'secret'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        role: { type: 'string', enum: ['admin', 'operator', 'viewer'] },
        createdAt: { type: 'string', format: 'date-time' },
        lastUsedAt: { type: ['string', 'null'] },
        revokedAt: { type: ['string', 'null'] },
        secret: { type: 'string', description: 'Shown once; the server stores only its hash' },
      },
    },
    CreateApiKeyInput: {
      type: 'object',
      additionalProperties: false,
      required: ['name'],
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 100 },
        role: { type: 'string', enum: ['admin', 'operator', 'viewer'], default: 'operator' },
      },
    },
  },
  paths: {
    '/api-keys': {
      post: operation({
        operationId: 'createApiKey',
        summary: 'Issue an API key',
        tags: ['api-keys'],
        'x-permission': 'api-keys:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateApiKeyInput') } } },
        responses: { '201': jsonResponse('The key with its secret', ref('IssuedApiKey')) },
      }),
      get: operation({
        operationId: 'listApiKeys',
        summary: 'List API keys (active ones unless includeRevoked)',
        tags: ['api-keys'],
        'x-permission': 'api-keys:read',
        parameters: [
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['admin', 'operator', 'viewer'] } },
          { name: 'includeRevoked', in: 'query', schema: { type: 'boolean' } },
          ...pageParameters,
        ],
        responses: { '200': jsonResponse('A page of keys', listOf('ApiKey')) },
      }),
    },
    '/api-keys/{id}': {
      get: operation({
        operationId: 'getApiKey',
        summary: 'Get one API key',
        tags: ['api-keys'],
        'x-permission': 'api-keys:read',
        parameters: [idParameter],
        responses: { '200': jsonResponse('The key', ref('ApiKey')), '404': errorResponse('No such key') },
      }),
      delete: operation({
        operationId: 'revokeApiKey',
        summary: 'Revoke an API key',
        tags: ['api-keys'],
        'x-permission': 'api-keys:write',
        parameters: [idParameter],
        responses: { '204': { description: 'Revoked' }, '404': errorResponse('No such key'), '409': errorResponse('Already revoked, or the key making the request') },
      }),
    },
  },
};
