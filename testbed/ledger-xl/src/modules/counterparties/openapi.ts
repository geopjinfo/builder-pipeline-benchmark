import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the counterparties module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'counterparties', description: "Counterparties are the people and companies on the other side of entries and invoices." },
  schemas: {
    Counterparty: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "kind",
        "email",
        "taxId",
        "defaultCategory",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "name": {
          "type": "string",
          "maxLength": 120,
          "minLength": 1
        },
        "kind": {
          "type": "string",
          "enum": [
            "person",
            "company"
          ]
        },
        "email": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "taxId": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 40,
          "minLength": 1
        },
        "defaultCategory": {
          "type": [
            "string",
            "null"
          ],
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
    CreateCounterpartyInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "kind"
      ],
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 120,
          "minLength": 1
        },
        "kind": {
          "type": "string",
          "enum": [
            "person",
            "company"
          ]
        },
        "email": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "taxId": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 40,
          "minLength": 1
        },
        "defaultCategory": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 60,
          "minLength": 1
        }
      }
    },
    UpdateCounterpartyInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 120,
          "minLength": 1
        },
        "kind": {
          "type": "string",
          "enum": [
            "person",
            "company"
          ]
        },
        "email": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "taxId": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 40,
          "minLength": 1
        },
        "defaultCategory": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 60,
          "minLength": 1
        }
      }
    },
  },
  paths: {
    '/counterparties': {
      post: operation({
        operationId: 'createCounterparty',
        summary: 'Create a counterparty',
        tags: ['counterparties'],
      'x-permission': 'counterparties:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateCounterpartyInput') } } },
        responses: {
          '201': jsonResponse('The created counterparty', ref('Counterparty')),
          '409': errorResponse('A counterparty with that name exists'),
        },
      }),
      get: operation({
        operationId: 'listCounterparties',
        summary: 'List counterparties, ordered by name',
        tags: ['counterparties'],
      'x-permission': 'counterparties:read',
        parameters: [
        { name: 'kind', in: 'query', schema: {"type":"string","enum":["person","company"]} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of counterparties', listOf('Counterparty')),
        },
      }),
    },
    '/counterparties/batch': {
      post: operation({
        operationId: 'batchCreateCounterparties',
        summary: 'Create up to 100 counterparties in one transaction',
        tags: ['counterparties'],
      'x-permission': 'counterparties:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateCounterpartyInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created counterparties, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Counterparty') } } }),
        },
      }),
    },
    '/counterparties/{id}': {
      get: operation({
        operationId: 'getCounterparty',
        summary: 'Get one counterparty',
        tags: ['counterparties'],
      'x-permission': 'counterparties:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The counterparty', ref('Counterparty')),
          '404': errorResponse('No such counterparty'),
        },
      }),
      patch: operation({
        operationId: 'updateCounterparty',
        summary: 'Change a counterparty',
        tags: ['counterparties'],
      'x-permission': 'counterparties:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateCounterpartyInput') } } },
        responses: {
          '200': jsonResponse('The counterparty after the change', ref('Counterparty')),
          '404': errorResponse('No such counterparty'),
        },
      }),
      delete: operation({
        operationId: 'deleteCounterparty',
        summary: 'Delete a counterparty',
        tags: ['counterparties'],
      'x-permission': 'counterparties:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such counterparty'),
          '409': errorResponse('The counterparty is still referenced'),
        },
      }),
    },
  },
};
