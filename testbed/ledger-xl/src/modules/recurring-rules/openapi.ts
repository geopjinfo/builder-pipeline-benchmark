import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the recurring-rules module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'recurring-rules', description: "Recurring rules create an entry on a cadence. The materialize job runs the rules whose next run date has passed." },
  schemas: {
    RecurringRule: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "accountId",
        "amountCents",
        "category",
        "memo",
        "cadence",
        "nextRunOn",
        "counterpartyId",
        "active",
        "lastRunOn",
        "runCount",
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
        "cadence": {
          "type": "string",
          "enum": [
            "daily",
            "weekly",
            "monthly"
          ]
        },
        "nextRunOn": {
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
        "active": {
          "type": "boolean"
        },
        "lastRunOn": {
          "type": [
            "string",
            "null"
          ],
          "format": "date"
        },
        "runCount": {
          "type": "integer"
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
    CreateRecurringRuleInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "accountId",
        "amountCents",
        "category",
        "cadence",
        "nextRunOn"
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
        "cadence": {
          "type": "string",
          "enum": [
            "daily",
            "weekly",
            "monthly"
          ]
        },
        "nextRunOn": {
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
        "active": {
          "type": "boolean",
          "default": true
        }
      }
    },
    UpdateRecurringRuleInput: {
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
        "cadence": {
          "type": "string",
          "enum": [
            "daily",
            "weekly",
            "monthly"
          ]
        },
        "nextRunOn": {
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
        "active": {
          "type": "boolean"
        }
      }
    },
  },
  paths: {
    '/recurring-rules': {
      post: operation({
        operationId: 'createRecurringRule',
        summary: 'Create a recurring-rule',
        tags: ['recurring-rules'],
      'x-permission': 'recurring-rules:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateRecurringRuleInput') } } },
        responses: {
          '201': jsonResponse('The created recurring-rule', ref('RecurringRule')),
        },
      }),
      get: operation({
        operationId: 'listRecurringRules',
        summary: 'List recurringRules, ordered by next_run_on, created_at',
        tags: ['recurring-rules'],
      'x-permission': 'recurring-rules:read',
        parameters: [
        { name: 'accountId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'cadence', in: 'query', schema: {"type":"string","enum":["daily","weekly","monthly"]} },
        { name: 'active', in: 'query', schema: {"type":"boolean"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of recurringRules', listOf('RecurringRule')),
        },
      }),
    },
    '/recurring-rules/batch': {
      post: operation({
        operationId: 'batchCreateRecurringRules',
        summary: 'Create up to 100 recurringRules in one transaction',
        tags: ['recurring-rules'],
      'x-permission': 'recurring-rules:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateRecurringRuleInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created recurringRules, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('RecurringRule') } } }),
        },
      }),
    },
    '/recurring-rules/{id}': {
      get: operation({
        operationId: 'getRecurringRule',
        summary: 'Get one recurring-rule',
        tags: ['recurring-rules'],
      'x-permission': 'recurring-rules:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The recurring-rule', ref('RecurringRule')),
          '404': errorResponse('No such recurring-rule'),
        },
      }),
      patch: operation({
        operationId: 'updateRecurringRule',
        summary: 'Change a recurring-rule',
        tags: ['recurring-rules'],
      'x-permission': 'recurring-rules:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateRecurringRuleInput') } } },
        responses: {
          '200': jsonResponse('The recurring-rule after the change', ref('RecurringRule')),
          '404': errorResponse('No such recurring-rule'),
        },
      }),
      delete: operation({
        operationId: 'deleteRecurringRule',
        summary: 'Delete a recurring-rule',
        tags: ['recurring-rules'],
      'x-permission': 'recurring-rules:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such recurring-rule'),
        },
      }),
    },
  },
};
