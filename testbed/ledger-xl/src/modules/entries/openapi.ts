import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the entries module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'entries', description: "Entries are the signed movements on an account, in integer cents. The category is free text that reports group by." },
  schemas: {
    Entry: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "accountId",
        "amountCents",
        "category",
        "memo",
        "occurredAt",
        "counterpartyId",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "description": "Signed amount in integer cents; never zero"
        },
        "category": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        },
        "memo": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        },
        "occurredAt": {
          "type": "string",
          "format": "date"
        },
        "counterpartyId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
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
    CreateEntryInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "accountId",
        "amountCents",
        "category",
        "occurredAt"
      ],
      "properties": {
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "description": "Signed amount in integer cents; never zero"
        },
        "category": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        },
        "memo": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        },
        "occurredAt": {
          "type": "string",
          "format": "date"
        },
        "counterpartyId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        }
      }
    },
    UpdateEntryInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "description": "Signed amount in integer cents; never zero"
        },
        "category": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        },
        "memo": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        },
        "occurredAt": {
          "type": "string",
          "format": "date"
        },
        "counterpartyId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        }
      }
    },
  },
  paths: {
    '/entries': {
      post: operation({
        operationId: 'createEntry',
        summary: 'Create a entry',
        tags: ['entries'],
      'x-permission': 'entries:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateEntryInput') } } },
        responses: {
          '201': jsonResponse('The created entry', ref('Entry')),
        },
      }),
      get: operation({
        operationId: 'listEntries',
        summary: 'List entries, ordered by occurred_at DESC, created_at DESC',
        tags: ['entries'],
      'x-permission': 'entries:read',
        parameters: [
        { name: 'accountId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'category', in: 'query', schema: {"type":"string","maxLength":60,"minLength":1} },
        { name: 'counterpartyId', in: 'query', schema: {"type":"string","format":"uuid"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of entries', listOf('Entry')),
        },
      }),
    },
    '/entries/batch': {
      post: operation({
        operationId: 'batchCreateEntries',
        summary: 'Create up to 100 entries in one transaction',
        tags: ['entries'],
      'x-permission': 'entries:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateEntryInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created entries, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Entry') } } }),
        },
      }),
    },
    '/entries/{id}': {
      get: operation({
        operationId: 'getEntry',
        summary: 'Get one entry',
        tags: ['entries'],
      'x-permission': 'entries:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The entry', ref('Entry')),
          '404': errorResponse('No such entry'),
        },
      }),
      patch: operation({
        operationId: 'updateEntry',
        summary: 'Change a entry',
        tags: ['entries'],
      'x-permission': 'entries:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateEntryInput') } } },
        responses: {
          '200': jsonResponse('The entry after the change', ref('Entry')),
          '404': errorResponse('No such entry'),
        },
      }),
      delete: operation({
        operationId: 'deleteEntry',
        summary: 'Delete a entry',
        tags: ['entries'],
      'x-permission': 'entries:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such entry'),
        },
      }),
    },
  },
};
