import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the statements module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'statements', description: "Statements freeze the opening and closing balance of an account over a period. Periods of one account must not overlap." },
  schemas: {
    Statement: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "accountId",
        "periodStart",
        "periodEnd",
        "note",
        "openingCents",
        "closingCents",
        "entryCount",
        "status",
        "closedAt",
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
        "periodStart": {
          "type": "string",
          "format": "date"
        },
        "periodEnd": {
          "type": "string",
          "format": "date"
        },
        "note": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "openingCents": {
          "type": "integer"
        },
        "closingCents": {
          "type": "integer"
        },
        "entryCount": {
          "type": "integer"
        },
        "status": {
          "type": "string",
          "enum": [
            "open",
            "closed"
          ]
        },
        "closedAt": {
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
    CreateStatementInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "accountId",
        "periodStart",
        "periodEnd"
      ],
      "properties": {
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "periodStart": {
          "type": "string",
          "format": "date"
        },
        "periodEnd": {
          "type": "string",
          "format": "date"
        },
        "note": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        }
      }
    },
    UpdateStatementInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "note": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        }
      }
    },
  },
  paths: {
    '/statements': {
      post: operation({
        operationId: 'createStatement',
        summary: 'Create a statement',
        tags: ['statements'],
      'x-permission': 'statements:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateStatementInput') } } },
        responses: {
          '201': jsonResponse('The created statement', ref('Statement')),
        },
      }),
      get: operation({
        operationId: 'listStatements',
        summary: 'List statements, ordered by period_start DESC, created_at DESC',
        tags: ['statements'],
      'x-permission': 'statements:read',
        parameters: [
        { name: 'accountId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'status', in: 'query', schema: {"type":"string","enum":["open","closed"]} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of statements', listOf('Statement')),
        },
      }),
    },
    '/statements/batch': {
      post: operation({
        operationId: 'batchCreateStatements',
        summary: 'Create up to 100 statements in one transaction',
        tags: ['statements'],
      'x-permission': 'statements:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateStatementInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created statements, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Statement') } } }),
        },
      }),
    },
    '/statements/{id}': {
      get: operation({
        operationId: 'getStatement',
        summary: 'Get one statement',
        tags: ['statements'],
      'x-permission': 'statements:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The statement', ref('Statement')),
          '404': errorResponse('No such statement'),
        },
      }),
      patch: operation({
        operationId: 'updateStatement',
        summary: 'Change a statement',
        tags: ['statements'],
      'x-permission': 'statements:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateStatementInput') } } },
        responses: {
          '200': jsonResponse('The statement after the change', ref('Statement')),
          '404': errorResponse('No such statement'),
        },
      }),
      delete: operation({
        operationId: 'deleteStatement',
        summary: 'Delete a statement',
        tags: ['statements'],
      'x-permission': 'statements:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such statement'),
        },
      }),
    },
  '/statements/{id}/close': {
    post: operation({
      operationId: 'closeStatement',
      summary: 'Close a statement: open -> closed',
      tags: ['statements'],
      'x-permission': 'statements:write',
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The statement after the transition', ref('Statement')),
        '404': errorResponse('No such statement'),
        '409': errorResponse('The transition is not allowed from the current status'),
      },
    }),
  },
  },
};
