import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the notes module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'notes', description: "Notes are free text pinned to an entity by whoever holds the key." },
  schemas: {
    Note: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "entityType",
        "entityId",
        "body",
        "pinned",
        "authorKeyId",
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
            "account",
            "entry",
            "invoice",
            "counterparty"
          ]
        },
        "entityId": {
          "type": "string",
          "format": "uuid"
        },
        "body": {
          "type": "string",
          "maxLength": 2000,
          "minLength": 1
        },
        "pinned": {
          "type": "boolean"
        },
        "authorKeyId": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 36,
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
    CreateNoteInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "entityType",
        "entityId",
        "body"
      ],
      "properties": {
        "entityType": {
          "type": "string",
          "enum": [
            "account",
            "entry",
            "invoice",
            "counterparty"
          ]
        },
        "entityId": {
          "type": "string",
          "format": "uuid"
        },
        "body": {
          "type": "string",
          "maxLength": 2000,
          "minLength": 1
        },
        "pinned": {
          "type": "boolean",
          "default": false
        }
      }
    },
    UpdateNoteInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "body": {
          "type": "string",
          "maxLength": 2000,
          "minLength": 1
        },
        "pinned": {
          "type": "boolean"
        }
      }
    },
  },
  paths: {
    '/notes': {
      post: operation({
        operationId: 'createNote',
        summary: 'Create a note',
        tags: ['notes'],
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateNoteInput') } } },
        responses: {
          '201': jsonResponse('The created note', ref('Note')),
        },
      }),
      get: operation({
        operationId: 'listNotes',
        summary: 'List notes, ordered by pinned DESC, created_at DESC, id',
        tags: ['notes'],
      'x-permission': 'notes:read',
        parameters: [
        { name: 'entityType', in: 'query', schema: {"type":"string","enum":["account","entry","invoice","counterparty"]} },
        { name: 'entityId', in: 'query', schema: {"type":"string","format":"uuid"} },
        { name: 'pinned', in: 'query', schema: {"type":"boolean"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of notes', listOf('Note')),
        },
      }),
    },
    '/notes/batch': {
      post: operation({
        operationId: 'batchCreateNotes',
        summary: 'Create up to 100 notes in one transaction',
        tags: ['notes'],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateNoteInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created notes, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Note') } } }),
        },
      }),
    },
    '/notes/{id}': {
      get: operation({
        operationId: 'getNote',
        summary: 'Get one note',
        tags: ['notes'],
      'x-permission': 'notes:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The note', ref('Note')),
          '404': errorResponse('No such note'),
        },
      }),
      patch: operation({
        operationId: 'updateNote',
        summary: 'Change a note',
        tags: ['notes'],
      'x-permission': 'notes:write',
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateNoteInput') } } },
        responses: {
          '200': jsonResponse('The note after the change', ref('Note')),
          '404': errorResponse('No such note'),
        },
      }),
      delete: operation({
        operationId: 'deleteNote',
        summary: 'Delete a note',
        tags: ['notes'],
      'x-permission': 'notes:write',
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such note'),
        },
      }),
    },
  },
};
