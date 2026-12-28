import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the transfers module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'transfers', description: "Transfers move money between two accounts of the same currency as a pair of entries. A transfer is immutable." },
  schemas: {
    Transfer: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "fromAccountId",
        "toAccountId",
        "amountCents",
        "occurredAt",
        "memo",
        "debitEntryId",
        "creditEntryId",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "fromAccountId": {
          "type": "string",
          "format": "uuid"
        },
        "toAccountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "occurredAt": {
          "type": "string",
          "format": "date"
        },
        "memo": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        },
        "debitEntryId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "creditEntryId": {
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
    CreateTransferInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "fromAccountId",
        "toAccountId",
        "amountCents",
        "occurredAt"
      ],
      "properties": {
        "fromAccountId": {
          "type": "string",
          "format": "uuid"
        },
        "toAccountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "occurredAt": {
          "type": "string",
          "format": "date"
        },
        "memo": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        }
      }
    },
    UpdateTransferInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "memo": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        }
      }
    },
  },
  paths: {
    '/transfers': {
      post: operation({
        operationId: 'createTransfer',
        summary: 'Create a transfer',
        tags: ['transfers'],
      'x-permission': 'transfers:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateTransferInput') } } },
        responses: {
          '201': jsonResponse('The created transfer', ref('Transfer')),
        },
      }),
      get: operation({
        operationId: 'listTransfers',
        summary: 'List transfers, ordered by occurred_at DESC, created_at DESC',
        tags: ['transfers'],
      'x-permission': 'transfers:read',
        parameters: [
        { name: 'fromAccountId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'toAccountId', in: 'query', schema: {"type":"string","format":"uuid"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of transfers', listOf('Transfer')),
        },
      }),
    },
    '/transfers/batch': {
      post: operation({
        operationId: 'batchCreateTransfers',
        summary: 'Create up to 100 transfers in one transaction',
        tags: ['transfers'],
      'x-permission': 'transfers:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateTransferInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created transfers, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Transfer') } } }),
        },
      }),
    },
    '/transfers/{id}': {
      get: operation({
        operationId: 'getTransfer',
        summary: 'Get one transfer',
        tags: ['transfers'],
      'x-permission': 'transfers:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The transfer', ref('Transfer')),
          '404': errorResponse('No such transfer'),
        },
      }),
      patch: operation({
        operationId: 'updateTransfer',
        summary: 'Change a transfer',
        tags: ['transfers'],
      'x-permission': 'transfers:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateTransferInput') } } },
        responses: {
          '200': jsonResponse('The transfer after the change', ref('Transfer')),
          '404': errorResponse('No such transfer'),
        },
      }),
      delete: operation({
        operationId: 'deleteTransfer',
        summary: 'Delete a transfer',
        tags: ['transfers'],
      'x-permission': 'transfers:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such transfer'),
        },
      }),
    },
  },
};
