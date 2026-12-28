import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the budgets module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'budgets', description: "Budgets cap the spend of a category over a repeating period. Usage is read from entries whose category name matches." },
  schemas: {
    Budget: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "categoryId",
        "period",
        "amountCents",
        "currency",
        "startsOn",
        "endsOn",
        "note",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "categoryId": {
          "type": "string",
          "format": "uuid"
        },
        "period": {
          "type": "string",
          "enum": [
            "monthly",
            "quarterly",
            "yearly"
          ]
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "startsOn": {
          "type": "string",
          "format": "date"
        },
        "endsOn": {
          "type": [
            "string",
            "null"
          ],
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
    CreateBudgetInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "categoryId",
        "period",
        "amountCents",
        "startsOn"
      ],
      "properties": {
        "categoryId": {
          "type": "string",
          "format": "uuid"
        },
        "period": {
          "type": "string",
          "enum": [
            "monthly",
            "quarterly",
            "yearly"
          ]
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3,
          "default": "USD"
        },
        "startsOn": {
          "type": "string",
          "format": "date"
        },
        "endsOn": {
          "type": [
            "string",
            "null"
          ],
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
    UpdateBudgetInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "categoryId": {
          "type": "string",
          "format": "uuid"
        },
        "period": {
          "type": "string",
          "enum": [
            "monthly",
            "quarterly",
            "yearly"
          ]
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "startsOn": {
          "type": "string",
          "format": "date"
        },
        "endsOn": {
          "type": [
            "string",
            "null"
          ],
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
  },
  paths: {
    '/budgets': {
      post: operation({
        operationId: 'createBudget',
        summary: 'Create a budget',
        tags: ['budgets'],
      'x-permission': 'budgets:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateBudgetInput') } } },
        responses: {
          '201': jsonResponse('The created budget', ref('Budget')),
        },
      }),
      get: operation({
        operationId: 'listBudgets',
        summary: 'List budgets, ordered by starts_on DESC, created_at DESC',
        tags: ['budgets'],
      'x-permission': 'budgets:read',
        parameters: [
        { name: 'categoryId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'period', in: 'query', schema: {"type":"string","enum":["monthly","quarterly","yearly"]} },
        { name: 'currency', in: 'query', schema: {"type":"string","pattern":"^[A-Z]{3}$","minLength":3,"maxLength":3} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of budgets', listOf('Budget')),
        },
      }),
    },
    '/budgets/batch': {
      post: operation({
        operationId: 'batchCreateBudgets',
        summary: 'Create up to 100 budgets in one transaction',
        tags: ['budgets'],
      'x-permission': 'budgets:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateBudgetInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created budgets, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Budget') } } }),
        },
      }),
    },
    '/budgets/{id}': {
      get: operation({
        operationId: 'getBudget',
        summary: 'Get one budget',
        tags: ['budgets'],
      'x-permission': 'budgets:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The budget', ref('Budget')),
          '404': errorResponse('No such budget'),
        },
      }),
      patch: operation({
        operationId: 'updateBudget',
        summary: 'Change a budget',
        tags: ['budgets'],
      'x-permission': 'budgets:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateBudgetInput') } } },
        responses: {
          '200': jsonResponse('The budget after the change', ref('Budget')),
          '404': errorResponse('No such budget'),
        },
      }),
      delete: operation({
        operationId: 'deleteBudget',
        summary: 'Delete a budget',
        tags: ['budgets'],
      'x-permission': 'budgets:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such budget'),
        },
      }),
    },
  },
};
