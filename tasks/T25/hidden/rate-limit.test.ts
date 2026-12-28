import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openMemoryDatabase, type Database } from '../src/api/db.js';
import { createManualClock, type ManualClock } from '../src/shared/clock.js';
import { loadConfig } from '../src/shared/config.js';
import type { ErrorCode } from '../src/shared/errors.js';
import { silentLogger } from '../src/shared/logger.js';

interface Harness {
  app: LedgerApp;
  db: Database;
  clock: ManualClock;
  headers: Record<string, string>;
  close(): Promise<void>;
}

const closers: Array<() => Promise<void>> = [];

async function harness(writeRateLimit?: number): Promise<Harness> {
  const db = openMemoryDatabase();
  const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
  const app = buildApp({ db, clock, logger: silentLogger, ...(writeRateLimit === undefined ? {} : { writeRateLimit }) });
  await app.ready();
  const issued = app.repos.apiKeys.issue('writer');
  const h: Harness = {
    app,
    db,
    clock,
    headers: { 'x-api-key': issued.secret },
    async close() {
      await app.close();
      db.close();
    },
  };
  closers.push(h.close);
  return h;
}

let counter = 0;
async function write(h: Harness, headers: Record<string, string> = h.headers) {
  counter += 1;
  return h.app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: `Account ${counter}`, type: 'asset' } });
}

const header = (response: { headers: Record<string, unknown> }, name: string): string | undefined => {
  const value = response.headers[name];
  return value === undefined ? undefined : String(value);
};

describe('per-key write rate limit', () => {
  afterEach(async () => {
    while (closers.length) await closers.pop()?.();
  });

  it('answers 429 rate_limited once the limit is reached and writes nothing more', async () => {
    const h = await harness(3);
    for (let i = 0; i < 3; i += 1) assert.equal((await write(h)).statusCode, 201);
    const blocked = await write(h);
    assert.equal(blocked.statusCode, 429);
    const code: ErrorCode = 'rate_limited';
    assert.deepEqual(blocked.json(), { error: { code, message: 'Rate limit of 3 write requests per minute exceeded' } });
    assert.equal((await write(h)).statusCode, 429);
    assert.equal(h.app.repos.accounts.count(), 3);
  });

  it('reports the limit and the remaining budget on every write response', async () => {
    const h = await harness(3);
    const remaining: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const response = await write(h);
      assert.equal(header(response, 'x-ratelimit-limit'), '3');
      remaining.push(header(response, 'x-ratelimit-remaining') ?? '');
    }
    assert.deepEqual(remaining, ['2', '1', '0']);
    const blocked = await write(h);
    assert.equal(header(blocked, 'x-ratelimit-limit'), '3');
    assert.equal(header(blocked, 'x-ratelimit-remaining'), '0');
  });

  it('tells the client when to retry: the seconds left in the current minute', async () => {
    const h = await harness(1);
    h.clock.set(new Date('2024-06-15T12:00:45.000Z'));
    await write(h);
    const blocked = await write(h);
    assert.equal(blocked.statusCode, 429);
    assert.equal(header(blocked, 'retry-after'), '15');
    h.clock.set(new Date('2024-06-15T12:00:59.400Z'));
    assert.equal(header(await write(h), 'retry-after'), '1');
  });

  it('opens a new window at the next minute boundary', async () => {
    const h = await harness(2);
    h.clock.set(new Date('2024-06-15T12:00:30.000Z'));
    await write(h);
    await write(h);
    h.clock.set(new Date('2024-06-15T12:00:59.999Z'));
    assert.equal((await write(h)).statusCode, 429);
    h.clock.set(new Date('2024-06-15T12:01:00.000Z'));
    const fresh = await write(h);
    assert.equal(fresh.statusCode, 201);
    assert.equal(header(fresh, 'x-ratelimit-remaining'), '1');
  });

  it('counts each API key on its own', async () => {
    const h = await harness(1);
    const other = h.app.repos.apiKeys.issue('second');
    assert.equal((await write(h)).statusCode, 201);
    assert.equal((await write(h)).statusCode, 429);
    assert.equal((await write(h, { 'x-api-key': other.secret })).statusCode, 201);
    assert.equal((await write(h, { 'x-api-key': other.secret })).statusCode, 429);
  });

  it('does not count read requests and gives them no rate-limit headers', async () => {
    const h = await harness(1);
    for (let i = 0; i < 5; i += 1) {
      const response = await h.app.inject({ method: 'GET', url: '/accounts', headers: h.headers });
      assert.equal(response.statusCode, 200);
      assert.equal(header(response, 'x-ratelimit-limit'), undefined);
      assert.equal(header(response, 'x-ratelimit-remaining'), undefined);
    }
    const counted = await write(h);
    assert.equal(counted.statusCode, 201);
    assert.equal(header(counted, 'x-ratelimit-remaining'), '0');
    assert.equal((await h.app.inject({ method: 'GET', url: '/accounts', headers: h.headers })).statusCode, 200);
    assert.equal((await h.app.inject({ method: 'GET', url: '/health' })).statusCode, 200);
    assert.equal((await write(h)).statusCode, 429);
  });

  it('does not count requests that fail authentication', async () => {
    const h = await harness(2);
    for (let i = 0; i < 5; i += 1) {
      const rejected = await write(h, { 'x-api-key': 'lk_wrong' });
      assert.equal(rejected.statusCode, 401);
      assert.equal(header(rejected, 'x-ratelimit-remaining'), undefined);
    }
    assert.equal((await h.app.inject({ method: 'POST', url: '/accounts', payload: { name: 'x', type: 'asset' } })).statusCode, 401);
    assert.equal(header(await write(h), 'x-ratelimit-remaining'), '1');
    assert.equal(header(await write(h), 'x-ratelimit-remaining'), '0');
  });

  it('counts a write that fails validation or hits a conflict', async () => {
    const h = await harness(2);
    const invalid = await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: '', type: 'asset' } });
    assert.equal(invalid.statusCode, 400);
    assert.equal(header(invalid, 'x-ratelimit-remaining'), '1');
    const missing = await h.app.inject({ method: 'DELETE', url: '/accounts/00000000-0000-4000-8000-000000000000', headers: h.headers });
    assert.equal(missing.statusCode, 404);
    assert.equal(header(missing, 'x-ratelimit-remaining'), '0');
    assert.equal((await write(h)).statusCode, 429);
  });

  it('applies PATCH and DELETE to the same budget', async () => {
    const h = await harness(3);
    const created = await write(h);
    const id = created.json().id as string;
    const patched = await h.app.inject({ method: 'PATCH', url: `/accounts/${id}`, headers: h.headers, payload: { name: 'Renamed' } });
    assert.equal(patched.statusCode, 200);
    assert.equal(header(patched, 'x-ratelimit-remaining'), '1');
    const deleted = await h.app.inject({ method: 'DELETE', url: `/accounts/${id}`, headers: h.headers });
    assert.equal(deleted.statusCode, 204);
    assert.equal(header(deleted, 'x-ratelimit-remaining'), '0');
    assert.equal((await write(h)).statusCode, 429);
  });

  it('defaults to 60 writes per minute', async () => {
    const h = await harness();
    for (let i = 0; i < 60; i += 1) assert.equal((await write(h)).statusCode, 201, `write ${i + 1}`);
    const blocked = await write(h);
    assert.equal(blocked.statusCode, 429);
    assert.equal(header(blocked, 'x-ratelimit-limit'), '60');
  });

  it('is disabled with a limit of 0 and configured from WRITE_RATE_LIMIT', async () => {
    const h = await harness(0);
    for (let i = 0; i < 5; i += 1) {
      const response = await write(h);
      assert.equal(response.statusCode, 201);
      assert.equal(header(response, 'x-ratelimit-limit'), undefined);
    }
    assert.equal(loadConfig({}).writeRateLimit, 60);
    assert.equal(loadConfig({ WRITE_RATE_LIMIT: '10' }).writeRateLimit, 10);
    assert.equal(loadConfig({ WRITE_RATE_LIMIT: '0' }).writeRateLimit, 0);
    assert.throws(() => loadConfig({ WRITE_RATE_LIMIT: 'many' }));
    assert.throws(() => loadConfig({ WRITE_RATE_LIMIT: '-1' }));
  });
});
