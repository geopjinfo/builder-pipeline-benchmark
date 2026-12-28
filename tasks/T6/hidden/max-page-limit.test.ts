import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createTestApp, type TestContext } from '../test/helpers.js';

describe('entries maximum page size', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('accepts limit=250', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?limit=250', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().pagination.limit, 250);
  });

  it('rejects limit=251 with a validation_error', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/entries?limit=251', headers: ctx.headers });
    assert.equal(response.statusCode, 400);
    const body = response.json();
    assert.equal(body.error.code, 'validation_error');
    assert.equal(body.error.details[0].path, 'limit');
    // Fails on the base code, where 251 is rejected for the old maximum of 100: the message must not mention 100.
    assert.doesNotMatch(body.error.details[0].message, /\b100\b/);
    assert.match(body.error.details[0].message, /\b250\b/);
  });

  it('documents the maximum of 250 in the README', () => {
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    assert.match(readme, /allow at most 250\b/);
    assert.doesNotMatch(readme, /allow at most 100\b/);
  });
});
