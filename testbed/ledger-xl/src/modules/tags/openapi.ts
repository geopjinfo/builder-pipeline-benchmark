import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the tags module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'tags', description: "Tags are free labels on entries. An entry can carry many tags and a tag many entries (entry_tags)." },
  schemas: {
    Tag: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "color",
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
          "maxLength": 40,
          "minLength": 1
        },
        "color": {
          "type": "string",
          "maxLength": 7,
          "minLength": 1,
          "pattern": "^#[0-9a-f]{6}$"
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
    CreateTagInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name"
      ],
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 40,
          "minLength": 1
        },
        "color": {
          "type": "string",
          "maxLength": 7,
          "minLength": 1,
          "pattern": "^#[0-9a-f]{6}$",
          "default": "#999999"
        }
      }
    },
    UpdateTagInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 40,
          "minLength": 1
        },
        "color": {
          "type": "string",
          "maxLength": 7,
          "minLength": 1,
          "pattern": "^#[0-9a-f]{6}$"
        }
      }
    },
  },
  paths: {
    '/tags': {
      post: operation({
        operationId: 'createTag',
        summary: 'Create a tag',
        tags: ['tags'],
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateTagInput') } } },
        responses: {
          '201': jsonResponse('The created tag', ref('Tag')),
          '409': errorResponse('A tag with that name exists'),
        },
      }),
      get: operation({
        operationId: 'listTags',
        summary: 'List tags, ordered by name',
        tags: ['tags'],
      'x-permission': 'tags:read',
        parameters: [

          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of tags', listOf('Tag')),
        },
      }),
    },
    '/tags/batch': {
      post: operation({
        operationId: 'batchCreateTags',
        summary: 'Create up to 100 tags in one transaction',
        tags: ['tags'],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateTagInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created tags, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Tag') } } }),
        },
      }),
    },
    '/tags/{id}': {
      get: operation({
        operationId: 'getTag',
        summary: 'Get one tag',
        tags: ['tags'],
      'x-permission': 'tags:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The tag', ref('Tag')),
          '404': errorResponse('No such tag'),
        },
      }),
      patch: operation({
        operationId: 'updateTag',
        summary: 'Change a tag',
        tags: ['tags'],
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateTagInput') } } },
        responses: {
          '200': jsonResponse('The tag after the change', ref('Tag')),
          '404': errorResponse('No such tag'),
        },
      }),
      delete: operation({
        operationId: 'deleteTag',
        summary: 'Delete a tag',
        tags: ['tags'],
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such tag'),
          '409': errorResponse('The tag is still referenced'),
        },
      }),
    },
  },
};
