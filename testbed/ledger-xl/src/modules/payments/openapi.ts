import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the payments module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'payments', description: "Payments settle invoices into an account. Create accepts an Idempotency-Key header; settling writes the entry and may mark the invoice paid." },
  schemas: {
    Payment: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "invoiceId",
        "accountId",
        "amountCents",
        "paidOn",
        "method",
        "reference",
        "status",
        "settledAt",
        "entryId",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "invoiceId": {
          "type": "string",
          "format": "uuid"
        },
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "paidOn": {
          "type": "string",
          "format": "date"
        },
        "method": {
          "type": "string",
          "enum": [
            "transfer",
            "card",
            "cash"
          ]
        },
        "reference": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 60,
          "minLength": 1
        },
        "status": {
          "type": "string",
          "enum": [
            "pending",
            "settled",
            "failed"
          ]
        },
        "settledAt": {
          "type": [
            "string",
            "null"
          ],
          "format": "date"
        },
        "entryId": {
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
    CreatePaymentInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "invoiceId",
        "accountId",
        "amountCents",
        "paidOn",
        "method"
      ],
      "properties": {
        "invoiceId": {
          "type": "string",
          "format": "uuid"
        },
        "accountId": {
          "type": "string",
          "format": "uuid"
        },
        "amountCents": {
          "type": "integer",
          "minimum": 1,
          "description": "Amount in integer cents"
        },
        "paidOn": {
          "type": "string",
          "format": "date"
        },
        "method": {
          "type": "string",
          "enum": [
            "transfer",
            "card",
            "cash"
          ]
        },
        "reference": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 60,
          "minLength": 1
        }
      }
    },
    UpdatePaymentInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "paidOn": {
          "type": "string",
          "format": "date"
        },
        "method": {
          "type": "string",
          "enum": [
            "transfer",
            "card",
            "cash"
          ]
        },
        "reference": {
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
    '/payments': {
      post: operation({
        operationId: 'createPayment',
        summary: 'Create a payment',
        tags: ['payments'],
      'x-permission': 'payments:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreatePaymentInput') } } },
        responses: {
          '201': jsonResponse('The created payment', ref('Payment')),
        },
      }),
      get: operation({
        operationId: 'listPayments',
        summary: 'List payments, ordered by paid_on DESC, created_at DESC',
        tags: ['payments'],
      'x-permission': 'payments:read',
        parameters: [
        { name: 'invoiceId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'accountId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'status', in: 'query', schema: {"type":"string","enum":["pending","settled","failed"]} },
        { name: 'method', in: 'query', schema: {"type":"string","enum":["transfer","card","cash"]} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of payments', listOf('Payment')),
        },
      }),
    },
    '/payments/batch': {
      post: operation({
        operationId: 'batchCreatePayments',
        summary: 'Create up to 100 payments in one transaction',
        tags: ['payments'],
      'x-permission': 'payments:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreatePaymentInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created payments, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Payment') } } }),
        },
      }),
    },
    '/payments/{id}': {
      get: operation({
        operationId: 'getPayment',
        summary: 'Get one payment',
        tags: ['payments'],
      'x-permission': 'payments:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The payment', ref('Payment')),
          '404': errorResponse('No such payment'),
        },
      }),
      patch: operation({
        operationId: 'updatePayment',
        summary: 'Change a payment',
        tags: ['payments'],
      'x-permission': 'payments:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdatePaymentInput') } } },
        responses: {
          '200': jsonResponse('The payment after the change', ref('Payment')),
          '404': errorResponse('No such payment'),
        },
      }),
      delete: operation({
        operationId: 'deletePayment',
        summary: 'Delete a payment',
        tags: ['payments'],
      'x-permission': 'payments:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such payment'),
        },
      }),
    },
  '/payments/{id}/fail': {
    post: operation({
      operationId: 'failPayment',
      summary: 'Fail a payment: pending -> failed',
      tags: ['payments'],
      'x-permission': 'payments:write',
      parameters: [idParameter],
      responses: {
        '200': jsonResponse('The payment after the transition', ref('Payment')),
        '404': errorResponse('No such payment'),
        '409': errorResponse('The transition is not allowed from the current status'),
      },
    }),
  },
  },
};
