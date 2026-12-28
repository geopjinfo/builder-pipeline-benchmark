import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp, type LedgerApp } from '../../src/api/app.js';
import { RateLimiter, registerRateLimit } from '../../src/api/plugins/rate-limit.js';
import { openMemoryDatabase, type Database } from '../../src/core/db.js';
import { createManualClock, type ManualClock } from '../../src/shared/clock.js';
import { silentLogger } from '../../src/shared/logger.js';

describe('rate limiter', () => {
  it('counts per key inside aligned windows', () => {
    const clock = createManualClock(new Date('2024-06-15T12:00:00.500Z'));
    const limiter = new RateLimiter({ clock, limit: 2, windowSeconds: 10 });
    assert.equal(limiter.take('a').allowed, true);
    assert.equal(limiter.take('a').remaining, 0);
    const denied = limiter.take('a');
    assert.equal(denied.allowed, false);
    assert.equal(denied.retryAfterSeconds, 10);
    assert.equal(limiter.take('b').allowed, true);
    clock.advance(9_600);
    assert.equal(limiter.take('a').allowed, true);
    assert.equal(limiter.sweep(), 1);
    assert.equal(limiter.size(), 1);
    clock.advance(10_000);
    assert.equal(limiter.sweep(), 1);
    assert.equal(limiter.size(), 0);
    assert.throws(() => new RateLimiter({ clock, limit: 0, windowSeconds: 1 }), RangeError);
  });
});

describe('rate limit plugin', () => {
  let db: Database;
  let app: LedgerApp;
  let clock: ManualClock;
  let headers: Record<string, string>;

  beforeEach(async () => {
    db = openMemoryDatabase();
    clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
    app = buildApp({ db, clock, logger: silentLogger });
    registerRateLimit(app, { clock, limit: 2, windowSeconds: 60 });
    await app.ready();
    headers = { 'x-api-key': app.repos.apiKeys.issue('t', 'admin').secret };
  });

  afterEach(async () => {
    await app.close();
    db.close();
  });

  it('answers 429 with the catalogue code and headers after the limit, and never limits reads', async () => {
    const payload = { name: 'A', type: 'asset' };
    const first = await app.inject({ method: 'POST', url: '/accounts', headers, payload });
    assert.equal(first.statusCode, 201);
    assert.equal(first.headers['ratelimit-remaining'], '1');
    const second = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { ...payload, name: 'B' } });
    assert.equal(second.statusCode, 201);
    const third = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { ...payload, name: 'C' } });
    assert.equal(third.statusCode, 429);
    assert.equal(third.json().error.code, 'rate_limited');
    assert.equal(third.headers['retry-after'], '60');
    for (let i = 0; i < 5; i++) {
      const read = await app.inject({ method: 'GET', url: '/accounts', headers });
      assert.equal(read.statusCode, 200);
    }
    clock.advance(60_000);
    const fourth = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { ...payload, name: 'D' } });
    assert.equal(fourth.statusCode, 201);
  });

  it('keeps separate buckets per key and leaves health alone', async () => {
    const other = { 'x-api-key': app.repos.apiKeys.issue('o', 'operator').secret };
    for (let i = 0; i < 2; i++) {
      await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: `A${i}`, type: 'asset' } });
    }
    const otherCreate = await app.inject({ method: 'POST', url: '/accounts', headers: other, payload: { name: 'O', type: 'asset' } });
    assert.equal(otherCreate.statusCode, 201);
    for (let i = 0; i < 5; i++) {
      assert.equal((await app.inject({ method: 'GET', url: '/health' })).statusCode, 200);
    }
    const limited = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'Z', type: 'asset' } });
    assert.equal(limited.statusCode, 429);
  });
});
