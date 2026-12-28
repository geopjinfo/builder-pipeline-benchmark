import { moduleDocs } from '../../modules/openapi.js';
import { errorSchema, paginationSchema } from './common.js';
import type { OpenApiDocument, OpenApiPaths, OpenApiSchemas } from './types.js';

export interface DocumentOptions {
  version: string;
  serverUrl?: string;
}

const auditPaths: OpenApiPaths = {
  '/audit': {
    get: {
      operationId: 'listAudit',
      summary: 'List audit rows, newest first',
      tags: ['audit'],
      'x-permission': 'audit:read',
      parameters: [
        { name: 'action', in: 'query', schema: { type: 'string' } },
        { name: 'actorId', in: 'query', schema: { type: 'string' } },
        { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
        { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
      ],
      responses: { '200': { description: 'A page of audit rows' } },
    },
  },
  '/audit/{entityType}/{entityId}': {
    get: {
      operationId: 'auditForEntity',
      summary: 'Audit rows of one entity, oldest first',
      tags: ['audit'],
      'x-permission': 'audit:read',
      parameters: [
        { name: 'entityType', in: 'path', required: true, schema: { type: 'string' } },
        { name: 'entityId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
      ],
      responses: { '200': { description: 'The audit rows' } },
    },
  },
  '/reports': {
    get: { operationId: 'listReportKinds', summary: 'The report kinds and formats', tags: ['reports'], 'x-permission': 'reports:read', responses: { '200': { description: 'Kinds with their formats' } } },
  },
  '/reports/{kind}': {
    get: {
      operationId: 'report',
      summary: 'Render a report (json, csv or text)',
      tags: ['reports'],
      'x-permission': 'reports:read',
      parameters: [
        { name: 'kind', in: 'path', required: true, schema: { type: 'string', enum: ['monthly', 'categories', 'accounts', 'aging', 'budgets', 'cashflow', 'counterparties'] } },
        { name: 'format', in: 'query', schema: { type: 'string', enum: ['json', 'csv', 'text'], default: 'json' } },
        { name: 'from', in: 'query', schema: { type: 'string', pattern: '^\\d{4}-\\d{2}$' } },
        { name: 'to', in: 'query', schema: { type: 'string', pattern: '^\\d{4}-\\d{2}$' } },
        { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 1000, default: 10 } },
        { name: 'currency', in: 'query', schema: { type: 'string', pattern: '^[A-Z]{3}$' } },
        { name: 'asOf', in: 'query', schema: { type: 'string', format: 'date' } },
      ],
      responses: { '200': { description: 'The rendered report' } },
    },
  },
  '/events': {
    get: { operationId: 'listEvents', summary: 'Outbox events, newest first', tags: ['events'], 'x-permission': 'events:read', parameters: [{ name: 'name', in: 'query', schema: { type: 'string' } }, { name: 'unpublished', in: 'query', schema: { type: 'boolean' } }, { name: 'limit', in: 'query', schema: { type: 'integer' } }, { name: 'offset', in: 'query', schema: { type: 'integer' } }], responses: { '200': { description: 'A page of events' } } },
  },
  '/events/stats': {
    get: { operationId: 'eventStats', summary: 'Total and unpublished event counts', tags: ['events'], 'x-permission': 'events:read', responses: { '200': { description: 'Counts' } } },
  },
  '/events/for/{entityType}/{entityId}': {
    get: { operationId: 'eventsForEntity', summary: 'Events of one entity', tags: ['events'], 'x-permission': 'events:read', parameters: [{ name: 'entityType', in: 'path', required: true, schema: { type: 'string' } }, { name: 'entityId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }], responses: { '200': { description: 'The events' } } },
  },
  '/events/{id}/republish': {
    post: { operationId: 'republishEvent', summary: 'Clear the published mark so the dispatcher sends the event again', tags: ['events'], 'x-permission': 'events:write', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'The event' }, '404': { description: 'No such event' } } },
  },
  '/metrics': {
    get: { operationId: 'metrics', summary: 'Request metrics in the Prometheus text format (no API key); present when the metrics plugin is registered', tags: ['system'], responses: { '200': { description: 'Metrics' } } },
  },
  '/health': {
    get: {
      operationId: 'health',
      summary: 'Liveness and database check (no API key)',
      tags: ['system'],
      responses: { '200': { description: 'Service is up' }, '503': { description: 'Database unreachable' } },
    },
  },
  '/openapi.json': {
    get: {
      operationId: 'openapi',
      summary: 'This document (no API key)',
      tags: ['system'],
      responses: { '200': { description: 'The OpenAPI document' } },
    },
  },
};

/** Builds the OpenAPI document from the module registry. Hand-written routes outside the modules are listed above. */
export function buildOpenApiDocument(options: DocumentOptions): OpenApiDocument {
  const paths: OpenApiPaths = { ...auditPaths };
  const schemas: OpenApiSchemas = { Error: errorSchema, Pagination: paginationSchema };
  const tags = [
    { name: 'system', description: 'Health and documentation' },
    { name: 'audit', description: 'Who changed what' },
    { name: 'reports', description: 'The reporting CLI over HTTP' },
    { name: 'events', description: 'The domain event outbox' },
  ];
  for (const docs of moduleDocs) {
    tags.push(docs.tag);
    for (const [path, item] of Object.entries(docs.paths)) {
      paths[path] = { ...(paths[path] ?? {}), ...item };
    }
    Object.assign(schemas, docs.schemas);
  }
  return {
    openapi: '3.1.0',
    info: { title: 'ledger-xl', version: options.version, description: 'Small-business ledger: accounts, entries, invoices, payments, statements and more.' },
    servers: [{ url: options.serverUrl ?? 'http://localhost:3000' }],
    tags,
    paths,
    components: { schemas, securitySchemes: { apiKey: { type: 'apiKey', in: 'header', name: 'x-api-key' } } },
    security: [{ apiKey: [] }],
  };
}

/** Every `METHOD /path` the document describes, with `{id}` placeholders replaced by `:id` as Fastify prints them. */
export function documentedRoutes(document: OpenApiDocument): Set<string> {
  const routes = new Set<string>();
  for (const [path, item] of Object.entries(document.paths)) {
    for (const method of Object.keys(item)) {
      routes.add(`${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`);
    }
  }
  return routes;
}
