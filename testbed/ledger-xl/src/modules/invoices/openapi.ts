import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the invoices module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'invoices', description: "Invoices are amounts a counterparty owes. An invoice is a draft until issued; payments settle it." },
  schemas: {
    Invoice: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "counterpartyId",
        "number",
        "currency",
        "totalCents",
        "issuedOn",
        "dueOn",
        "memo",
        "status",
        "paidAt",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "counterpartyId": {
          "type": "string",
          "format": "uuid"
        },
        "number": {
          "type": "string",
          "maxLength": 30,
          "minLength": 1,
          "pattern": "^[A-Z0-9-]+$"
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3
        },
        "totalCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "issuedOn": {
          "type": "string",
          "format": "date"
        },
        "dueOn": {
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
        "status": {
          "type": "string",
          "enum": [
            "draft",
            "issued",
            "paid",
            "void"
          ]
        },
        "paidAt": {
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
    CreateInvoiceInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "counterpartyId",
        "number",
        "totalCents",
        "issuedOn",
        "dueOn"
      ],
      "properties": {
        "counterpartyId": {
          "type": "string",
          "format": "uuid"
        },
        "number": {
          "type": "string",
          "maxLength": 30,
          "minLength": 1,
          "pattern": "^[A-Z0-9-]+$"
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$",
          "minLength": 3,
          "maxLength": 3,
          "default": "USD"
        },
        "totalCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "issuedOn": {
          "type": "string",
          "format": "date"
        },
        "dueOn": {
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
    UpdateInvoiceInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "totalCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "issuedOn": {
          "type": "string",
          "format": "date"
        },
        "dueOn": {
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
  },
  paths: {
    '/invoices': {
      post: operation({
        operationId: 'createInvoice',
        summary: 'Create a invoice',
        tags: ['invoices'],
      'x-permission': 'invoices:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateInvoiceInput') } } },
        responses: {
          '201': jsonResponse('The created invoice', ref('Invoice')),
          '409': errorResponse('A invoice with that number exists'),
        },
      }),
      get: operation({
        operationId: 'listInvoices',
        summary: 'List invoices, ordered by issued_on DESC, number',
        tags: ['invoices'],
      'x-permission': 'invoices:read',
        parameters: [
        { name: 'counterpartyId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'status', in: 'query', schema: {"type":"string","enum":["draft","issued","paid","void"]} },
        { name: 'currency', in: 'query', schema: {"type":"string","pattern":"^[A-Z]{3}$","minLength":3,"maxLength":3} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of invoices', listOf('Invoice')),
        },
      }),
    },
    '/invoices/batch': {
      post: operation({
        operationId: 'batchCreateInvoices',
        summary: 'Create up to 100 invoices in one transaction',
        tags: ['invoices'],
      'x-permission': 'invoices:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateInvoiceInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created invoices, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Invoice') } } }),
        },
      }),
    },
    '/invoices/{id}': {
      get: operation({
        operationId: 'getInvoice',
        summary: 'Get one invoice',
        tags: ['invoices'],
      'x-permission': 'invoices:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The invoice', ref('Invoice')),
          '404': errorResponse('No such invoice'),
        },
      }),
      patch: operation({
        operationId: 'updateInvoice',
        summary: 'Change a invoice',
        tags: ['invoices'],
      'x-permission': 'invoices:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateInvoiceInput') } } },
        responses: {
          '200': jsonResponse('The invoice after the change', ref('Invoice')),
          '404': errorResponse('No such invoice'),
        },
      }),
      delete: operation({
        operationId: 'deleteInvoice',
        summary: 'Delete a invoice',
        tags: ['invoices'],
      'x-permission': 'invoices:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such invoice'),
          '409': errorResponse('The invoice is still referenced'),
        },
      }),
    },
  '/invoices/{id}/issue': {
    post: operation({
      operationId: 'issueInvoice',
      summary: 'Issue a invoice: draft -> issued',
      tags: ['invoices'],
      'x-permission': 'invoices:write',
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The invoice after the transition', ref('Invoice')),
        '404': errorResponse('No such invoice'),
        '409': errorResponse('The transition is not allowed from the current status'),
      },
    }),
  },
  '/invoices/{id}/pay': {
    post: operation({
      operationId: 'payInvoice',
      summary: 'Pay a invoice: issued -> paid',
      tags: ['invoices'],
      'x-permission': 'invoices:write',
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The invoice after the transition', ref('Invoice')),
        '404': errorResponse('No such invoice'),
        '409': errorResponse('The transition is not allowed from the current status'),
      },
    }),
  },
  '/invoices/{id}/void': {
    post: operation({
      operationId: 'voidInvoice',
      summary: 'Void a invoice: draft or issued -> void',
      tags: ['invoices'],
      'x-permission': 'invoices:write',
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The invoice after the transition', ref('Invoice')),
        '404': errorResponse('No such invoice'),
        '409': errorResponse('The transition is not allowed from the current status'),
      },
    }),
  },
  },
};
