import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the attachments module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'attachments', description: "Attachments record a stored file against an entity. The bytes live in object storage under storageKey; only metadata is kept here." },
  schemas: {
    Attachment: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "entityType",
        "entityId",
        "fileName",
        "contentType",
        "sizeBytes",
        "sha256",
        "storageKey",
        "createdAt",
        "updatedAt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "format": "uuid"
        },
        "entityType": {
          "type": "string",
          "enum": [
            "entry",
            "invoice",
            "payment",
            "counterparty"
          ]
        },
        "entityId": {
          "type": "string",
          "format": "uuid"
        },
        "fileName": {
          "type": "string",
          "maxLength": 200,
          "minLength": 1
        },
        "contentType": {
          "type": "string",
          "maxLength": 100,
          "minLength": 1,
          "pattern": "^[a-z]+\\/[a-z0-9.+-]+$"
        },
        "sizeBytes": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10485760
        },
        "sha256": {
          "type": "string",
          "maxLength": 64,
          "minLength": 1,
          "pattern": "^[0-9a-f]{64}$"
        },
        "storageKey": {
          "type": "string",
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
    CreateAttachmentInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "entityType",
        "entityId",
        "fileName",
        "contentType",
        "sizeBytes",
        "sha256"
      ],
      "properties": {
        "entityType": {
          "type": "string",
          "enum": [
            "entry",
            "invoice",
            "payment",
            "counterparty"
          ]
        },
        "entityId": {
          "type": "string",
          "format": "uuid"
        },
        "fileName": {
          "type": "string",
          "maxLength": 200,
          "minLength": 1
        },
        "contentType": {
          "type": "string",
          "maxLength": 100,
          "minLength": 1,
          "pattern": "^[a-z]+\\/[a-z0-9.+-]+$"
        },
        "sizeBytes": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10485760
        },
        "sha256": {
          "type": "string",
          "maxLength": 64,
          "minLength": 1,
          "pattern": "^[0-9a-f]{64}$"
        }
      }
    },
    UpdateAttachmentInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "fileName": {
          "type": "string",
          "maxLength": 200,
          "minLength": 1
        }
      }
    },
  },
  paths: {
    '/attachments': {
      post: operation({
        operationId: 'createAttachment',
        summary: 'Create a attachment',
        tags: ['attachments'],
      'x-permission': 'attachments:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateAttachmentInput') } } },
        responses: {
          '201': jsonResponse('The created attachment', ref('Attachment')),
        },
      }),
      get: operation({
        operationId: 'listAttachments',
        summary: 'List attachments, ordered by created_at DESC, id',
        tags: ['attachments'],
      'x-permission': 'attachments:read',
        parameters: [
        { name: 'entityType', in: 'query', schema: {"type":"string","enum":["entry","invoice","payment","counterparty"]} },
        { name: 'entityId', in: 'query', schema: {"type":"string","format":"uuid"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of attachments', listOf('Attachment')),
        },
      }),
    },
    '/attachments/batch': {
      post: operation({
        operationId: 'batchCreateAttachments',
        summary: 'Create up to 100 attachments in one transaction',
        tags: ['attachments'],
      'x-permission': 'attachments:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateAttachmentInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created attachments, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Attachment') } } }),
        },
      }),
    },
    '/attachments/{id}': {
      get: operation({
        operationId: 'getAttachment',
        summary: 'Get one attachment',
        tags: ['attachments'],
      'x-permission': 'attachments:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The attachment', ref('Attachment')),
          '404': errorResponse('No such attachment'),
        },
      }),
      patch: operation({
        operationId: 'updateAttachment',
        summary: 'Change a attachment',
        tags: ['attachments'],
      'x-permission': 'attachments:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateAttachmentInput') } } },
        responses: {
          '200': jsonResponse('The attachment after the change', ref('Attachment')),
          '404': errorResponse('No such attachment'),
        },
      }),
      delete: operation({
        operationId: 'deleteAttachment',
        summary: 'Delete a attachment',
        tags: ['attachments'],
      'x-permission': 'attachments:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such attachment'),
        },
      }),
    },
  },
};
