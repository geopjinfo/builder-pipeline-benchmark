import { errorResponse, idParameter, jsonResponse, listOf, operation, pageParameters, ref } from '../../api/openapi/common.js';
import type { ModuleDocs } from '../../api/openapi/types.js';

/** OpenAPI fragment of the categories module. Generated from the field list; keep in step with schema.ts. */
export const docs: ModuleDocs = {
  tag: { name: 'categories', description: "Categories name what an entry is for. Entries carry the category name; budgets reference the category row." },
  schemas: {
    Category: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "name",
        "kind",
        "parentId",
        "color",
        "archived",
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
          "maxLength": 60,
          "minLength": 1
        },
        "kind": {
          "type": "string",
          "enum": [
            "income",
            "expense",
            "transfer"
          ]
        },
        "parentId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "color": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 7,
          "minLength": 1,
          "pattern": "^#[0-9a-f]{6}$"
        },
        "archived": {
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
    CreateCategoryInput: {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "kind"
      ],
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        },
        "kind": {
          "type": "string",
          "enum": [
            "income",
            "expense",
            "transfer"
          ]
        },
        "parentId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "color": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 7,
          "minLength": 1,
          "pattern": "^#[0-9a-f]{6}$"
        },
        "archived": {
          "type": "boolean",
          "default": false
        }
      }
    },
    UpdateCategoryInput: {
      "type": "object",
      "additionalProperties": false,
      "minProperties": 1,
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 60,
          "minLength": 1
        },
        "kind": {
          "type": "string",
          "enum": [
            "income",
            "expense",
            "transfer"
          ]
        },
        "parentId": {
          "type": [
            "string",
            "null"
          ],
          "format": "uuid"
        },
        "color": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 7,
          "minLength": 1,
          "pattern": "^#[0-9a-f]{6}$"
        },
        "archived": {
          "type": "boolean"
        }
      }
    },
  },
  paths: {
    '/categories': {
      post: operation({
        operationId: 'createCategory',
        summary: 'Create a category',
        tags: ['categories'],
      'x-permission': 'categories:write',
        requestBody: { required: true, content: { 'application/json': { schema: ref('CreateCategoryInput') } } },
        responses: {
          '201': jsonResponse('The created category', ref('Category')),
          '409': errorResponse('A category with that name exists'),
        },
      }),
      get: operation({
        operationId: 'listCategories',
        summary: 'List categories, ordered by name',
        tags: ['categories'],
      'x-permission': 'categories:read',
        parameters: [
        { name: 'kind', in: 'query', schema: {"type":"string","enum":["income","expense","transfer"]} },
        { name: 'archived', in: 'query', schema: {"type":"boolean"} },
        { name: 'parentId', in: 'query', schema: {"type":"string","format":"uuid"} },
          ...pageParameters,
        ],
        responses: {
          '200': jsonResponse('A page of categories', listOf('Category')),
        },
      }),
    },
    '/categories/batch': {
      post: operation({
        operationId: 'batchCreateCategories',
        summary: 'Create up to 100 categories in one transaction',
        tags: ['categories'],
      'x-permission': 'categories:write',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'array', items: ref('CreateCategoryInput'), minItems: 1, maxItems: 100 } } } },
        responses: {
          '201': jsonResponse('The created categories, in request order', { type: 'object', required: ['data'], properties: { data: { type: 'array', items: ref('Category') } } }),
        },
      }),
    },
    '/categories/{id}': {
      get: operation({
        operationId: 'getCategory',
        summary: 'Get one category',
        tags: ['categories'],
      'x-permission': 'categories:read',
        parameters: [idParameter],
        responses: {
          '200': jsonResponse('The category', ref('Category')),
          '404': errorResponse('No such category'),
        },
      }),
      patch: operation({
        operationId: 'updateCategory',
        summary: 'Change a category',
        tags: ['categories'],
        parameters: [idParameter],
        requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateCategoryInput') } } },
        responses: {
          '200': jsonResponse('The category after the change', ref('Category')),
          '404': errorResponse('No such category'),
        },
      }),
      delete: operation({
        operationId: 'deleteCategory',
        summary: 'Delete a category',
        tags: ['categories'],
        parameters: [idParameter],
        responses: {
          '204': { description: 'Deleted' },
          '404': errorResponse('No such category'),
          '409': errorResponse('The category is still referenced'),
        },
      }),
    },
  },
};
