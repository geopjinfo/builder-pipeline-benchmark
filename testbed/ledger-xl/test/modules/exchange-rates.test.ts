import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createExchangeRate, createTestApp, sampleExchangeRate, type TestContext } from '../helpers.js';

describe('exchange-rates routes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates a exchange-rate', async () => {

    const created = await createExchangeRate(ctx);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.createdAt, '2024-06-15T12:00:00.000Z');
    assert.equal(created.updatedAt, created.createdAt);
  });

  it('rejects an invalid body', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: { base: "us" } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
    assert.ok(response.json().error.details.length > 0);
  });

  it('rejects unknown fields', async () => {

    const response = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: { ...sampleExchangeRate(), bogus: 1 } });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.details[0].path, '(root)');
  });

  it('gets a exchange-rate by id and answers 404 for a missing one', async () => {

    const created = await createExchangeRate(ctx);
    const found = await ctx.app.inject({ method: 'GET', url: `/exchange-rates/${created.id}`, headers: ctx.headers });
    assert.equal(found.statusCode, 200);
    assert.deepEqual(found.json(), created);
    const missing = await ctx.app.inject({ method: 'GET', url: '/exchange-rates/00000000-0000-4000-8000-000000000000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(missing.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'GET', url: '/exchange-rates/not-a-uuid', headers: ctx.headers });
    assert.equal(malformed.statusCode, 400);
  });

  it('lists exchangeRates with pagination', async () => {

    await createExchangeRate(ctx);
    await createExchangeRate(ctx, { asOf: "2024-06-02" });
    const response = await ctx.app.inject({ method: 'GET', url: '/exchange-rates?limit=1', headers: ctx.headers });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.data.length, 1);
    assert.deepEqual(body.pagination, { limit: 1, offset: 0, total: 2, hasMore: true });
  });

  it('updates a exchange-rate and bumps updatedAt', async () => {

    const created = await createExchangeRate(ctx);
    ctx.clock.advance(60_000);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/exchange-rates/${created.id}`, headers: ctx.headers, payload: { source: "Source 3" } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().source, "Source 3");
    assert.equal(response.json().updatedAt, '2024-06-15T12:01:00.000Z');
    assert.equal(response.json().createdAt, created.createdAt);
  });

  it('rejects an empty update', async () => {

    const created = await createExchangeRate(ctx);
    const response = await ctx.app.inject({ method: 'PATCH', url: `/exchange-rates/${created.id}`, headers: ctx.headers, payload: {} });
    assert.equal(response.statusCode, 400);
  });

  it('deletes a exchange-rate', async () => {

    const created = await createExchangeRate(ctx);
    const response = await ctx.app.inject({ method: 'DELETE', url: `/exchange-rates/${created.id}`, headers: ctx.headers });
    assert.equal(response.statusCode, 204);
    const lookup = await ctx.app.inject({ method: 'GET', url: `/exchange-rates/${created.id}`, headers: ctx.headers });
    assert.equal(lookup.statusCode, 404);
  });

  it('creates a batch in one transaction and writes nothing when one row is invalid', async () => {

    const ok = await ctx.app.inject({ method: 'POST', url: '/exchange-rates/batch', headers: ctx.headers, payload: [sampleExchangeRate(), sampleExchangeRate({ asOf: "2024-06-02" })] });
    assert.equal(ok.statusCode, 201);
    assert.equal(ok.json().data.length, 2);
    const bad = await ctx.app.inject({ method: 'POST', url: '/exchange-rates/batch', headers: ctx.headers, payload: [sampleExchangeRate(), { bogus: true }] });
    assert.equal(bad.statusCode, 400);
    const empty = await ctx.app.inject({ method: 'POST', url: '/exchange-rates/batch', headers: ctx.headers, payload: [] });
    assert.equal(empty.statusCode, 400);
    const after = await ctx.app.inject({ method: 'GET', url: '/exchange-rates', headers: ctx.headers });
    assert.equal(after.json().pagination.total, 2);
  });

  it('requires an API key', async () => {
    const response = await ctx.app.inject({ method: 'GET', url: '/exchange-rates' });
    assert.equal(response.statusCode, 401);
  });

  it('converts with the latest rate on or before the date', async () => {
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', rateMicros: 920000, asOf: '2024-06-01' });
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', rateMicros: 930000, asOf: '2024-06-10' });
    const response = await ctx.app.inject({ method: 'GET', url: '/exchange-rates/convert?from=USD&to=EUR&amountCents=10000&asOf=2024-06-05', headers: ctx.headers });
    assert.deepEqual(response.json(), { from: 'USD', to: 'EUR', asOf: '2024-06-05', rateAsOf: '2024-06-01', rateMicros: 920000, amountCents: 10000, convertedCents: 9200 });
    const missing = await ctx.app.inject({ method: 'GET', url: '/exchange-rates/convert?from=EUR&to=USD&amountCents=10000', headers: ctx.headers });
    assert.equal(missing.statusCode, 404);
  });

  it('refuses a second rate for the same pair and day and a pair with equal currencies', async () => {
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01' });
    const dup = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: sampleExchangeRate({ base: 'USD', quote: 'EUR', asOf: '2024-06-01' }) });
    assert.equal(dup.statusCode, 409);
    const same = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: sampleExchangeRate({ base: 'USD', quote: 'USD' }) });
    assert.equal(same.statusCode, 400);
  });
});
