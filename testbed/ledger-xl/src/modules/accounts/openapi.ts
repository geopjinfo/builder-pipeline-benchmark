import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the accounts module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'accounts', description: "Accounts are the ledgers money moves through. A name is unique; an account with entries cannot be deleted." },
  schemas: {
    Account: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "type",
        "currency",
        "allowNegative",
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
          "maxLength": 100,
          "minLength": 1
        },
        "type": {
          "type": "string",
          "enum": [
            "asset",
            "liability",
            "income",
            "expense"
          ]
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "allowNegative": {
          "type": "boolean"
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
    CreateAccountInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "type"
      ],
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 100,
          "minLength": 1
        },
        "type": {
          "type": "string",
          "enum": [
            "asset",
            "liability",
            "income",
            "expense"
          ]
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3,
          "default": "USD"
        },
        "allowNegative": {
          "type": "boolean",
          "default": true
        }
      }
    },
    UpdateAccountInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 100,
          "minLength": 1
        },
        "type": {
          "type": "string",
          "enum": [
            "asset",
            "liability",
            "income",
            "expense"
          ]
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "allowNegative": {
          "type": "boolean"
        }
      }
    },
  },
  paths: {
    '/accounts': {
      post: operation({
        operationId: 'createAccount',
        summary: 'Create a account',
        tags: ['accounts'],
      'x-permission': 'accounts:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateAccountInput') } } },
        responses: {
          '201': jsonResponse('The created account', ref('Account')),
          '409': errorResponse('A account with that name exists'),
        },
      }),
      get: operation({
        operationId: 'listAccounts',
        summary: 'List accounts, ordered by name',
        tags: ['accounts'],
      'x-permission': 'accounts:read',
        parameters: [
        { name: 'type', in: 'query', schema: {"type":"string","enum":["asset","liability","income","expense"]} },
        { name: 'currency', in: 'query', schema: {"type":"string","pattern":"^[A-Z]{3}$","minLength":3,"maxLength":3} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of accounts', listOf('Account')),
        },
      }),
    },
    '/accounts/batch': {
      post: operation({
        operationId: 'batchCreateAccounts',
        summary: 'Create up to 100 accounts in one transaction',
        tags: ['accounts'],
      'x-permission': 'accounts:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateAccountInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created accounts, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Account') } } }),
        },
      }),
    },
    '/accounts/{id}': {
      get: operation({
        operationId: 'getAccount',
        summary: 'Get one account',
        tags: ['accounts'],
      'x-permission': 'accounts:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The account', ref('Account')),
          '404': errorResponse('No such account'),
        },
      }),
      patch: operation({
        operationId: 'updateAccount',
        summary: 'Change a account',
        tags: ['accounts'],
      'x-permission': 'accounts:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateAccountInput') } } },
        responses: {
          '200': jsonResponse('The account after the change', ref('Account')),
          '404': errorResponse('No such account'),
        },
      }),
      delete: operation({
        operationId: 'deleteAccount',
        summary: 'Delete a account',
        tags: ['accounts'],
      'x-permission': 'accounts:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such account'),
          '409': errorResponse('The account is still referenced'),
        },
      }),
    },
  },
};
