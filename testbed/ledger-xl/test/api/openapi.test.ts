import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildApp } from '../../src/api/app.js';
import { buildOpenApiDocument, documentedRoutes } from '../../src/api/openapi/index.js';
import { openMemoryDatabase } from '../../src/core/db.js';
import { permissionKeys } from '../../src/core/permissions.js';
import { silentLogger } from '../../src/shared/logger.js';
import { createTestApp } from '../helpers.js';

/**
 * Routes the OpenAPI document does not describe yet. The document is generated from the module field lists, so the
 * hand-written routes of a module (balances, usage, conversions, attach and detach) are missing until someone adds
 * them. Documenting one of them makes this list shorter, never longer.
 */
const knownUndocumented = new Set([
  'GET /accounts/:id/balance',
  'GET /accounts/:id/transfers',
  'POST /tags/:id/entries/:entryId',
  'DELETE /tags/:id/entries/:entryId',
  'GET /tags/:id/entries',
  'GET /budgets/:id/usage',
  'GET /invoices/:id/balance',
  'GET /invoices/overdue',
  'POST /payments/:id/settle',
  'GET /statements/:id/lines',
  'GET /statements/:id/csv',
  'POST /statements/:id/refresh',
  'GET /exchange-rates/convert',
  'POST /reconciliations/:id/refresh',
  'POST /recurring-rules/:id/run',
  'POST /recurring-rules/run-due',
  'POST /webhooks/dispatch',
  'POST /webhooks/:id/ping',
  'GET /webhooks/:id/deliveries',
  'GET /attachments/by-entity/:entityType/:entityId',
]);

/** `METHOD /url` for every route the app registers. */
function registeredRoutes(): Set<string> {
  const routes = new Set<string>();
  const db = openMemoryDatabase();
  const app = buildApp({
    db,
    logger: silentLogger,
    onRoute(route) {
      for (const method of ([] as string[]).concat(route.method)) {
        if (method !== 'HEAD') routes.add(`${method} ${route.url}`);
      }
    },
  });
  void app;
  db.close();
  return routes;
}

describe('OpenAPI document', () => {
  it('is served without an API key and names every module as a tag', async () => {
    const ctx = await createTestApp();
    try {
      const response = await ctx.app.inject({ method: 'GET', url: '/openapi.json' });
      assert.equal(response.statusCode, 200);
      const document = response.json();
      assert.equal(document.openapi, '3.1.0');
      const tags = document.tags.map((tag: { name: string }) => tag.name);
      for (const key of ['accounts', 'entries', 'api-keys', 'invoices', 'payments', 'webhooks', 'transfers']) {
        assert.ok(tags.includes(key), `tag ${key}`);
      }
      assert.ok(Object.keys(document.components.schemas).length > 40);
    } finally {
      await ctx.close();
    }
  });

  it('describes only registered routes, and every registered route except the known hand-written ones', () => {
    const actual = registeredRoutes();
    const documented = documentedRoutes(buildOpenApiDocument({ version: 'test' }));
    const optional = new Set(['GET /metrics']); // registered only when the metrics plugin is on
    for (const route of documented) {
      assert.ok(actual.has(route) || optional.has(route), `documented but not registered: ${route}`);
    }
    const missing = [...actual].filter((route) => !documented.has(route));
    for (const route of missing) {
      assert.ok(knownUndocumented.has(route), `registered but not documented: ${route}`);
    }
    assert.ok(actual.size > 100, `only ${actual.size} routes registered`);
  });

  it('uses only permissions from the catalogue', () => {
    const document = buildOpenApiDocument({ version: 'test' });
    const keys = new Set<string>(permissionKeys);
    for (const item of Object.values(document.paths)) {
      for (const operation of Object.values(item)) {
        const permission = operation['x-permission'];
        if (permission !== undefined) {
          assert.ok(keys.has(permission), `unknown permission ${permission}`);
        }
      }
    }
  });

  it('marks nullable fields and required create fields from the schema', () => {
    const document = buildOpenApiDocument({ version: 'test' });
    const entry = document.components.schemas.Entry!;
    assert.deepEqual(entry.properties!.memo!.type, ['string', 'null']);
    const create = document.components.schemas.CreateEntryInput!;
    assert.deepEqual(create.required, ['accountId', 'amountCents', 'category', 'occurredAt']);
    const account = document.components.schemas.CreateAccountInput!;
    assert.equal(account.properties!.currency!.default, 'USD');
  });
});
