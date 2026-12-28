import type { JsonSchema, OpenApiOperation, OpenApiParameter, OpenApiResponse } from './types.js';

export const errorSchema: JsonSchema = {
  type: 'object',
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: { type: 'string', description: 'A key of the error catalogue (ERROR_CODES.md)' },
        message: { type: 'string' },
        details: { description: 'Code-specific details; validation_error carries an array of { path, message }' },
      },
    },
  },
};

export const paginationSchema: JsonSchema = {
  type: 'object',
  required: ['limit', 'offset', 'total', 'hasMore'],
  properties: {
    limit: { type: 'integer', minimum: 1, maximum: 100 },
    offset: { type: 'integer', minimum: 0 },
    total: { type: 'integer', minimum: 0 },
    hasMore: { type: 'boolean' },
  },
};

export function ref(name: string): JsonSchema {
  return { $ref: `#/components/schemas/${name}` };
}

export function listOf(name: string): JsonSchema {
  return {
    type: 'object',
    required: ['data', 'pagination'],
    properties: { data: { type: 'array', items: ref(name) }, pagination: ref('Pagination') },
  };
}

export function jsonResponse(description: string, schema: JsonSchema): OpenApiResponse {
  return { description, content: { 'application/json': { schema } } };
}

export const errorResponse = (description: string): OpenApiResponse => jsonResponse(description, ref('Error'));

export const idParameter: OpenApiParameter = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } };

export const pageParameters: OpenApiParameter[] = [
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
  { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
];

/** The responses every authenticated route shares. */
export function commonResponses(): Record<string, OpenApiResponse> {
  return {
    '400': errorResponse('Malformed input (bad_request or validation_error)'),
    '401': errorResponse('Missing or unknown API key'),
    '403': errorResponse('The key lacks the permission'),
  };
}

export function operation(partial: Omit<OpenApiOperation, 'responses'> & { responses: Record<string, OpenApiResponse> }): OpenApiOperation {
  return { ...partial, responses: { ...commonResponses(), ...partial.responses } };
}
