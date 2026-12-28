import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp } from '../../src/api/app.js';
import { openMemoryDatabase } from '../../src/core/db.js';
import { grants, permissionKeys, roles } from '../../src/core/permissions.js';
import { silentLogger } from '../../src/shared/logger.js';
import { createTestApp, type TestContext } from '../helpers.js';

/**
 * Routes that carry no permission entry. They still need a key, but any role passes. The list is read from the route
 * table, so a route that gains a permission disappears from it on its own.
 */
function openRoutes(): string[] {
  const open: string[] = [];
  const db = openMemoryDatabase();
  buildApp({
    db,
    logger: silentLogger,
    onRoute(route) {
      const config = (route.config ?? {}) as { public?: boolean; permission?: string };
      if (config.public || config.permission) return;
      for (const method of ([] as string[]).concat(route.method)) {
        if (method !== 'HEAD') open.push(`${method} ${route.url}`);
      }
    },
  });
  db.close();
  return open.sort();
}

describe('permissions across modules', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('gives the admin everything, the operator everything but key management, and the viewer only reads', () => {
    for (const key of permissionKeys) {
      assert.equal(grants('admin', key), true, key);
      assert.equal(grants('operator', key), key !== 'api-keys:write', key);
      assert.equal(grants('viewer', key), key.endsWith(':read'), key);
    }
    assert.deepEqual([...roles], ['admin', 'operator', 'viewer']);
  });

  it('answers 403 to a viewer on every generated write route and 200 on the matching read', async () => {
    const writes = ['/accounts', '/entries', '/categories', '/counterparties', '/budgets', '/invoices', '/payments', '/statements', '/exchange-rates', '/reconciliations', '/transfers', '/recurring-rules', '/webhooks', '/attachments'];
    for (const url of writes) {
      const denied = await ctx.app.inject({ method: 'POST', url, headers: ctx.as('viewer'), payload: {} });
      assert.equal(denied.statusCode, 403, `POST ${url}`);
      assert.equal(denied.json().error.code, 'forbidden');
      const allowed = await ctx.app.inject({ method: 'GET', url, headers: ctx.as('viewer') });
      assert.equal(allowed.statusCode, 200, `GET ${url}`);
    }
  });

  it('answers 401 before 403 and never leaks whether the route exists to an anonymous caller', async () => {
    const anonymous = await ctx.app.inject({ method: 'POST', url: '/api-keys', payload: { name: 'x' } });
    assert.equal(anonymous.statusCode, 401);
    const wrong = await ctx.app.inject({ method: 'POST', url: '/api-keys', headers: { 'x-api-key': 'lk_nope' }, payload: { name: 'x' } });
    assert.equal(wrong.statusCode, 401);
    const operator = await ctx.app.inject({ method: 'POST', url: '/api-keys', headers: ctx.as('operator'), payload: { name: 'x' } });
    assert.equal(operator.statusCode, 403);
  });

  it('lists the routes that have no permission entry', () => {
    const open = openRoutes();
    // Every open route must be one of the known ones; a route that gains a permission simply drops off.
    const known = new Set([
      'DELETE /categories/:id',
      'PATCH /categories/:id',
      'DELETE /tags/:id',
      'DELETE /tags/:id/entries/:entryId',
      'PATCH /tags/:id',
      'POST /notes',
      'POST /notes/batch',
      'POST /recurring-rules/run-due',
      'POST /tags',
      'POST /tags/batch',
      'POST /tags/:id/entries/:entryId',
    ]);
    for (const route of open) {
      assert.ok(known.has(route), `route without a permission entry: ${route}`);
    }
  });
});
