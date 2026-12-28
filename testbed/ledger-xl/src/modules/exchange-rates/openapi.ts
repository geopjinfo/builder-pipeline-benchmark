import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the exchange-rates module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'exchange-rates', description: "Exchange rates are one quote per currency pair per day, stored as micro-units (rateMicros = rate x 1,000,000)." },
  schemas: {
    ExchangeRate: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "base",
        "quote",
        "asOf",
        "rateMicros",
        "source",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "base": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "quote": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "asOf": {
          "type": "string",
          "format": "date"
        },
        "rateMicros": {
          "type": "integer",
          "minimum": 1
        },
        "source": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        },
        "updatedAt": {
          "type": "string",
          "format": "date-time"
        }
      }
    },
    CreateExchangeRateInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "base",
        "quote",
        "asOf",
        "rateMicros"
      ],
      "properties": {
        "base": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "quote": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "asOf": {
          "type": "string",
          "format": "date"
        },
        "rateMicros": {
          "type": "integer",
          "minimum": 1
        },
        "source": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1,
          "default": "manual"
        }
      }
    },
    UpdateExchangeRateInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "rateMicros": {
          "type": "integer",
          "minimum": 1
        },
        "source": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        }
      }
    },
  },
  paths: {
    '/exchange-rates': {
      post: operation({
        operationId: 'createExchangeRate',
        summary: 'Create a exchange-rate',
        tags: ['exchange-rates'],
      'x-permission': 'exchange-rates:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateExchangeRateInput') } } },
        responses: {
          '201': jsonResponse('The created exchange-rate', ref('ExchangeRate')),
        },
      }),
      get: operation({
        operationId: 'listExchangeRates',
        summary: 'List exchangeRates, ordered by as_of DESC, base, quote',
        tags: ['exchange-rates'],
      'x-permission': 'exchange-rates:read',
        parameters: [
        { name: 'base', in: 'query', schema: {"type":"string","pattern":"^[A-Z]{3}$","minLength":3,"maxLength":3} },
        { name: 'quote', in: 'query', schema: {"type":"string","pattern":"^[A-Z]{3}$","minLength":3,"maxLength":3} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of exchangeRates', listOf('ExchangeRate')),
        },
      }),
    },
    '/exchange-rates/batch': {
      post: operation({
        operationId: 'batchCreateExchangeRates',
        summary: 'Create up to 100 exchangeRates in one transaction',
        tags: ['exchange-rates'],
      'x-permission': 'exchange-rates:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateExchangeRateInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created exchangeRates, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('ExchangeRate') } } }),
        },
      }),
    },
    '/exchange-rates/{id}': {
      get: operation({
        operationId: 'getExchangeRate',
        summary: 'Get one exchange-rate',
        tags: ['exchange-rates'],
      'x-permission': 'exchange-rates:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The exchange-rate', ref('ExchangeRate')),
          '404': errorResponse('No such exchange-rate'),
        },
      }),
      patch: operation({
        operationId: 'updateExchangeRate',
        summary: 'Change a exchange-rate',
        tags: ['exchange-rates'],
      'x-permission': 'exchange-rates:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateExchangeRateInput') } } },
        responses: {
          '200': jsonResponse('The exchange-rate after the change', ref('ExchangeRate')),
          '404': errorResponse('No such exchange-rate'),
        },
      }),
      delete: operation({
        operationId: 'deleteExchangeRate',
        summary: 'Delete a exchange-rate',
        tags: ['exchange-rates'],
      'x-permission': 'exchange-rates:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such exchange-rate'),
        },
      }),
    },
  },
};
