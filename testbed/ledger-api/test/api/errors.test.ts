import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createTestApp, type TestContext } from '../helpers.js';

describe('error handling', () => {
  let ctx: TestContext;

  before(async () => {
    ctx = await createTestApp();
  });

  after(async () => {
    await ctx.close();
  });

  it('returns a consistent shape for unknown routes', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/missing', headers: ctx.headers });
    assert.equal(response.statusCode, 404);
    assert.deepEqual(response.json(), {
      error: { code: 'not_found', message: 'Route GET /missing not found' },
    });
  });

  it('maps malformed JSON to bad_request', async () => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/accounts',
      headers: { ...ctx.headers, 'content-type': 'application/json' },
      payload: '{"name":',
    });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'bad_request');
  });

  it('echoes a well-formed incoming request id', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'trace-123' },
    });
    assert.equal(response.headers['x-request-id'], 'trace-123');
  });

  it('replaces a malformed incoming request id', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'bad id with spaces' },
    });
    assert.notEqual(response.headers['x-request-id'], 'bad id with spaces');
    assert.match(String(response.headers['x-request-id']), /^[0-9a-f-]{36}$/);
  });

  it('includes the request id on error responses', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/accounts',
      headers: { 'x-request-id': 'err-1' },
    });
    assert.equal(response.statusCode, 401);
    assert.equal(response.headers['x-request-id'], 'err-1');
  });
});
