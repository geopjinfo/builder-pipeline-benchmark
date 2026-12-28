import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the webhooks module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'webhooks', description: "Webhooks deliver domain events from the outbox to an HTTPS endpoint, signed with the webhook secret." },
  schemas: {
    Webhook: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "url",
        "events",
        "description",
        "active",
        "secret",
        "failureCount",
        "lastDeliveredAt",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "url": {
          "type": "string",
          "format": "uri",
          "maxLength": 500
        },
        "events": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 60
          },
          "maxItems": 20
        },
        "description": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "active": {
          "type": "boolean"
        },
        "secret": {
          "type": "string",
          "maxLength": 64,
          "minLength": 1
        },
        "failureCount": {
          "type": "integer"
        },
        "lastDeliveredAt": {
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
    CreateWebhookInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "url",
        "events"
      ],
      "properties": {
        "url": {
          "type": "string",
          "format": "uri",
          "maxLength": 500
        },
        "events": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 60
          },
          "maxItems": 20
        },
        "description": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "active": {
          "type": "boolean",
          "default": true
        }
      }
    },
    UpdateWebhookInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "url": {
          "type": "string",
          "format": "uri",
          "maxLength": 500
        },
        "events": {
          "type": "array",
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 60
          },
          "maxItems": 20
        },
        "description": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200,
          "minLength": 1
        },
        "active": {
          "type": "boolean"
        }
      }
    },
  },
  paths: {
    '/webhooks': {
      post: operation({
        operationId: 'createWebhook',
        summary: 'Create a webhook',
        tags: ['webhooks'],
      'x-permission': 'webhooks:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateWebhookInput') } } },
        responses: {
          '201': jsonResponse('The created webhook', ref('Webhook')),
        },
      }),
      get: operation({
        operationId: 'listWebhooks',
        summary: 'List webhooks, ordered by created_at DESC, id',
        tags: ['webhooks'],
      'x-permission': 'webhooks:read',
        parameters: [
        { name: 'active', in: 'query', schema: {"type":"boolean"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of webhooks', listOf('Webhook')),
        },
      }),
    },
    '/webhooks/batch': {
      post: operation({
        operationId: 'batchCreateWebhooks',
        summary: 'Create up to 100 webhooks in one transaction',
        tags: ['webhooks'],
      'x-permission': 'webhooks:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateWebhookInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created webhooks, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Webhook') } } }),
        },
      }),
    },
    '/webhooks/{id}': {
      get: operation({
        operationId: 'getWebhook',
        summary: 'Get one webhook',
        tags: ['webhooks'],
      'x-permission': 'webhooks:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The webhook', ref('Webhook')),
          '404': errorResponse('No such webhook'),
        },
      }),
      patch: operation({
        operationId: 'updateWebhook',
        summary: 'Change a webhook',
        tags: ['webhooks'],
      'x-permission': 'webhooks:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateWebhookInput') } } },
        responses: {
          '200': jsonResponse('The webhook after the change', ref('Webhook')),
          '404': errorResponse('No such webhook'),
        },
      }),
      delete: operation({
        operationId: 'deleteWebhook',
        summary: 'Delete a webhook',
        tags: ['webhooks'],
      'x-permission': 'webhooks:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such webhook'),
        },
      }),
    },
  },
};
