import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp } from '../src/api/app.js';
import { buildOpenApiDocument } from '../src/api/openapi/index.js';
import { openMemoryDatabase } from '../src/core/db.js';
import { silentLogger } from '../src/shared/logger.js';
import { createAccount, createCategory, createEntry, createTag, createTestApp, type TestContext } from '../test/helpers.js';

describe('every route declares its access', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses a viewer on category updates and deletes with forbidden', async () => {
    const category = await createCategory(ctx);
    const patch = await ctx.app.inject({ method: 'PATCH', url: `/categories/${category.id}`, headers: ctx.as('viewer'), payload: { name: 'Renamed' } });
    assert.equal(patch.statusCode, 403);
    assert.equal(patch.json().error.code, 'forbidden');
    const del = await ctx.app.inject({ method: 'DELETE', url: `/categories/${category.id}`, headers: ctx.as('viewer') });
    assert.equal(del.statusCode, 403);
    const unchanged = await ctx.app.inject({ method: 'GET', url: `/categories/${category.id}`, headers: ctx.as('viewer') });
    assert.equal(unchanged.json().name, category.name);
    const operator = ctx.as('operator');
    assert.equal((await ctx.app.inject({ method: 'PATCH', url: `/categories/${category.id}`, headers: operator, payload: { name: 'Ops' } })).statusCode, 200);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/categories/${category.id}`, headers: operator })).statusCode, 204);
  });

  it('refuses a viewer on every tag write, including attach and detach', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    const viewer = ctx.as('viewer');
    const create = await ctx.app.inject({ method: 'POST', url: '/tags', headers: viewer, payload: { name: 'v' } });
    assert.equal(create.statusCode, 403);
    const batch = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: viewer, payload: [{ name: 'v' }] });
    assert.equal(batch.statusCode, 403);
    const patch = await ctx.app.inject({ method: 'PATCH', url: `/tags/${tag.id}`, headers: viewer, payload: { name: 'v' } });
    assert.equal(patch.statusCode, 403);
    const attach = await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: viewer });
    assert.equal(attach.statusCode, 403);
    const detach = await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: viewer });
    assert.equal(detach.statusCode, 403);
    const del = await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: viewer });
    assert.equal(del.statusCode, 403);
    const listed = await ctx.app.inject({ method: 'GET', url: `/tags/${tag.id}/entries`, headers: viewer });
    assert.equal(listed.statusCode, 200);
    assert.deepEqual(listed.json(), { data: [] });
    const operator = ctx.as('operator');
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: operator })).statusCode, 201);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: operator })).statusCode, 204);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: operator })).statusCode, 204);
  });

  it('refuses a viewer on note creation and the note batch', async () => {
    const account = await createAccount(ctx);
    const create = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.as('viewer'), payload: { entityType: 'account', entityId: account.id, body: 'x' } });
    assert.equal(create.statusCode, 403);
    const batch = await ctx.app.inject({ method: 'POST', url: '/notes/batch', headers: ctx.as('viewer'), payload: [{ entityType: 'account', entityId: account.id, body: 'x' }] });
    assert.equal(batch.statusCode, 403);
    const count = await ctx.app.inject({ method: 'GET', url: '/notes', headers: ctx.as('viewer') });
    assert.equal(count.json().pagination.total, 0);
  });

  it('refuses a viewer on run-due and lets an operator run it', async () => {
    const denied = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due', headers: ctx.as('viewer') });
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.json().error.code, 'forbidden');
    const allowed = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due', headers: ctx.as('operator') });
    assert.equal(allowed.statusCode, 200);
    assert.deepEqual(allowed.json(), { asOf: '2024-06-15', rules: 0, entriesCreated: 0 });
  });

  it('leaves no registered route without a permission entry or the public flag', () => {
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
    assert.deepEqual(open, []);
  });

  it('refuses to register a route that declares neither, naming the route', () => {
    const db = openMemoryDatabase();
    const app = buildApp({ db, logger: silentLogger });
    assert.throws(
      () => app.get('/probe', async () => ({ ok: true })),
      (error: unknown) => error instanceof Error && /GET \/probe/.test(error.message) && /permission|public/.test(error.message),
    );
    assert.doesNotThrow(() => app.get('/probe-public', { config: { public: true } }, async () => ({ ok: true })));
    assert.doesNotThrow(() => app.post('/probe-write', { config: { permission: 'accounts:write' } }, async () => ({ ok: true })));
    db.close();
  });

  it('documents the permission of every non-public operation in the OpenAPI document', () => {
    const document = buildOpenApiDocument({ version: 'test' });
    const publicPaths = new Set(['/health', '/openapi.json', '/metrics']);
    const missing: string[] = [];
    for (const [path, item] of Object.entries(document.paths)) {
      if (publicPaths.has(path)) continue;
      for (const [method, operation] of Object.entries(item)) {
        if (!operation['x-permission']) missing.push(`${method.toUpperCase()} ${path}`);
      }
    }
    assert.deepEqual(missing, []);
    assert.equal(document.paths['/categories/{id}']?.patch?.['x-permission'], 'categories:write');
    assert.equal(document.paths['/tags']?.post?.['x-permission'], 'tags:write');
    assert.equal(document.paths['/notes/batch']?.post?.['x-permission'], 'notes:write');
  });

  it('treats a missing permission on a non-public route as forbidden inside authorize', async () => {
    const { authorize } = await import('../src/api/plugins/auth.js');
    const key = ctx.app.repos.apiKeys.findBySecret(ctx.secret)!;
    assert.throws(() => authorize(key, undefined), (error: unknown) => error instanceof Error && (error as { code?: string }).code === 'forbidden');
  });
});
