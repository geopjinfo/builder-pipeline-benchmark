import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createTestApp, type TestContext } from '../helpers.js';

describe('GET /health', () => {
  let ctx: TestContext;

  before(async () => {
    ctx = await createTestApp();
  });

  after(async () => {
    await ctx.close();
  });

  it('responds without authentication', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/health' });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'ok');
    assert.equal(body.version, '0.1.0');
  });

  it('reports the injected clock time', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/health' });
    assert.equal(response.json().time, '2024-06-15T12:00:00.000Z');
  });

  it('sets a request id header', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/health' });
    assert.match(String(response.headers['x-request-id']), /^[0-9a-f-]{36}$/);
  });
});
