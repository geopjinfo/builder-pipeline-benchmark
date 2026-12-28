import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the reconciliations module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'reconciliations', description: "Reconciliations compare the balance a bank reports with the ledger balance of an account at a date." },
  schemas: {
    Reconciliation: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "accountId",
        "statementId",
        "asOf",
        "expectedCents",
        "note",
        "actualCents",
        "differenceCents",
        "status",
        "completedAt",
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
        "statementId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "asOf": {
          "type": "string",
          "format": "date"
        },
        "expectedCents": {
          "type": "integer",
          "description": "Signed amount in integer cents; never zero"
        },
        "note": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        },
        "actualCents": {
          "type": "integer"
        },
        "differenceCents": {
          "type": "integer"
        },
        "status": {
          "type": "string",
          "enum": [
            "open",
            "matched",
            "completed"
          ]
        },
        "completedAt": {
          "type": [
            "string",
            "null"
          ],
          "format": "date"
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
    CreateReconciliationInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "accountId",
        "asOf",
        "expectedCents"
      ],
      "properties": {
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "statementId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "asOf": {
          "type": "string",
          "format": "date"
        },
        "expectedCents": {
          "type": "integer",
          "description": "Signed amount in integer cents; never zero"
        },
        "note": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 500,
          "minLength": 1
        }
      }
    },
    UpdateReconciliationInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "statementId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "note": {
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
    '/reconciliations': {
      post: operation({
        operationId: 'createReconciliation',
        summary: 'Create a reconciliation',
        tags: ['reconciliations'],
      'x-permission': 'reconciliations:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateReconciliationInput') } } },
        responses: {
          '201': jsonResponse('The created reconciliation', ref('Reconciliation')),
        },
      }),
      get: operation({
        operationId: 'listReconciliations',
        summary: 'List reconciliations, ordered by as_of DESC, created_at DESC',
        tags: ['reconciliations'],
      'x-permission': 'reconciliations:read',
        parameters: [
        { name: 'accountId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'status', in: 'query', schema: {"type":"string","enum":["open","matched","completed"]} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of reconciliations', listOf('Reconciliation')),
        },
      }),
    },
    '/reconciliations/batch': {
      post: operation({
        operationId: 'batchCreateReconciliations',
        summary: 'Create up to 100 reconciliations in one transaction',
        tags: ['reconciliations'],
      'x-permission': 'reconciliations:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateReconciliationInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created reconciliations, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Reconciliation') } } }),
        },
      }),
    },
    '/reconciliations/{id}': {
      get: operation({
        operationId: 'getReconciliation',
        summary: 'Get one reconciliation',
        tags: ['reconciliations'],
      'x-permission': 'reconciliations:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The reconciliation', ref('Reconciliation')),
          '404': errorResponse('No such reconciliation'),
        },
      }),
      patch: operation({
        operationId: 'updateReconciliation',
        summary: 'Change a reconciliation',
        tags: ['reconciliations'],
      'x-permission': 'reconciliations:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateReconciliationInput') } } },
        responses: {
          '200': jsonResponse('The reconciliation after the change', ref('Reconciliation')),
          '404': errorResponse('No such reconciliation'),
        },
      }),
      delete: operation({
        operationId: 'deleteReconciliation',
        summary: 'Delete a reconciliation',
        tags: ['reconciliations'],
      'x-permission': 'reconciliations:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such reconciliation'),
        },
      }),
    },
  '/reconciliations/{id}/complete': {
    post: operation({
      operationId: 'completeReconciliation',
      summary: 'Complete a reconciliation: open or matched -> completed',
      tags: ['reconciliations'],
      'x-permission': 'reconciliations:write',
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The reconciliation after the transition', ref('Reconciliation')),
        '404': errorResponse('No such reconciliation'),
        '409': errorResponse('The transition is not allowed from the current status'),
      },
    }),
  },
  },
};
