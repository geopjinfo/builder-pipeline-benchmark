import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openMemoryDatabase, type Database } from '../src/api/db.js';
import { createManualClock } from '../src/shared/clock.js';
import { createLogger, createMemorySink, type LogLevel } from '../src/shared/logger.js';

interface Harness {
  app: LedgerApp;
  db: Database;
  lines: string[];
  headers: Record<string, string>;
  secret: string;
  keyId: string;
  close(): Promise<void>;
}

async function harness(level: LogLevel = 'info'): Promise<Harness> {
  const db = openMemoryDatabase();
  const sink = createMemorySink();
  const app = buildApp({ db, clock: createManualClock(new Date('2024-06-15T12:00:00.000Z')), logger: createLogger(level, sink) });
  await app.ready();
  const issued = app.repos.apiKeys.issue('ops');
  return {
    app,
    db,
    lines: sink.lines,
    headers: { 'x-api-key': issued.secret },
    secret: issued.secret,
    keyId: issued.key.id,
    async close() {
      await app.close();
      db.close();
    },
  };
}

const auditLines = (h: Harness) => h.lines.filter((line) => / INFO +audit /.test(line));
const field = (line: string, name: string): string | undefined => line.match(new RegExp(`(?:^| )${name}=("(?:[^"\\\\]|\\\\.)*"|\\S+)`))?.[1];
const str = (line: string, name: string): string | undefined => {
  const raw = field(line, name);
  return raw === undefined ? undefined : (JSON.parse(raw) as string);
};

describe('logger redaction', () => {
  it('redacts credential fields regardless of letter case and keeps the other fields', () => {
    const sink = createMemorySink();
    const logger = createLogger('info', sink);
    logger.info('login', { user: 'ann', apiKey: 'lk_abc', SECRET: 's3', Password: 'pw', token: 't', authorization: 'Bearer x', 'x-api-key': 'lk_def' });
    const [line] = sink.lines;
    assert.ok(line);
    assert.equal(str(line, 'user'), 'ann');
    for (const name of ['apiKey', 'SECRET', 'Password', 'token', 'authorization', 'x-api-key']) {
      assert.equal(str(line, name), '[redacted]', name);
    }
    for (const leaked of ['lk_abc', 's3', 'pw', 'Bearer x', 'lk_def']) {
      assert.ok(!line.includes(leaked), `${leaked} must not appear`);
    }
  });

  it('redacts credential fields in child bindings', () => {
    const sink = createMemorySink();
    const logger = createLogger('info', sink).child({ apiKey: 'lk_bound', component: 'auth' });
    logger.warn('hello', { count: 1 });
    const [line] = sink.lines;
    assert.ok(line);
    assert.equal(str(line, 'apiKey'), '[redacted]');
    assert.equal(str(line, 'component'), 'auth');
    assert.equal(field(line, 'count'), '1');
    assert.ok(!line.includes('lk_bound'));
  });

  it('redacts credential keys nested inside object values', () => {
    const sink = createMemorySink();
    const logger = createLogger('info', sink);
    logger.info('request', { headers: { host: 'h', 'x-api-key': 'lk_nested', nested: { secret: 'deep' } }, list: [{ token: 'in-list' }] });
    const [line] = sink.lines;
    assert.ok(line);
    assert.ok(!line.includes('lk_nested'));
    assert.ok(!line.includes('deep'));
    assert.ok(!line.includes('in-list'));
    assert.ok(line.includes('"host":"h"'));
    assert.ok(line.includes('"x-api-key":"[redacted]"'));
  });
});

describe('audit log', () => {
  let h: Harness;

  beforeEach(async () => {
    h = await harness();
  });

  afterEach(async () => {
    await h.close();
  });

  it('writes one audit line for a successful write with the request and key fields', async () => {
    const response = await h.app.inject({ method: 'POST', url: '/accounts', headers: { ...h.headers, 'x-request-id': 'req-audit-1' }, payload: { name: 'Zebra Wallet', type: 'asset' } });
    assert.equal(response.statusCode, 201);
    const lines = auditLines(h);
    assert.equal(lines.length, 1);
    const [line] = lines;
    assert.ok(line);
    assert.equal(str(line, 'requestId'), 'req-audit-1');
    assert.equal(str(line, 'method'), 'POST');
    assert.equal(str(line, 'url'), '/accounts');
    assert.equal(field(line, 'statusCode'), '201');
    assert.equal(str(line, 'apiKeyId'), h.keyId);
    assert.equal(str(line, 'apiKeyName'), 'ops');
  });

  it('writes audit lines for PATCH, DELETE and a failed write with the real status code', async () => {
    const created = await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: 'A', type: 'asset' } });
    const id = created.json().id as string;
    await h.app.inject({ method: 'PATCH', url: `/accounts/${id}`, headers: h.headers, payload: { name: 'B' } });
    await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: '', type: 'asset' } });
    await h.app.inject({ method: 'DELETE', url: `/accounts/${id}`, headers: h.headers });
    const lines = auditLines(h);
    assert.deepEqual(
      lines.map((line) => [str(line, 'method'), field(line, 'statusCode')]),
      [['POST', '201'], ['PATCH', '200'], ['POST', '400'], ['DELETE', '204']],
    );
  });

  it('writes no audit line for read requests or the health check', async () => {
    await h.app.inject({ method: 'GET', url: '/accounts', headers: h.headers });
    await h.app.inject({ method: 'GET', url: '/entries?limit=5', headers: h.headers });
    await h.app.inject({ method: 'GET', url: '/health' });
    assert.deepEqual(auditLines(h), []);
    await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: 'A', type: 'asset' } });
    await h.app.inject({ method: 'GET', url: '/accounts', headers: h.headers });
    const lines = auditLines(h);
    assert.equal(lines.length, 1);
    assert.equal(str(lines[0] ?? '', 'method'), 'POST');
  });

  it('logs a warning with the reason for every rejected key and never the key itself', async () => {
    await h.app.inject({ method: 'GET', url: '/accounts' });
    await h.app.inject({ method: 'POST', url: '/accounts', headers: { 'x-api-key': 'lk_fake_value_123' }, payload: { name: 'A', type: 'asset' } });
    const temporary = h.app.repos.apiKeys.issue('temporary');
    h.app.repos.apiKeys.revoke(temporary.key.id);
    await h.app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': temporary.secret } });
    const warnings = h.lines.filter((line) => / WARN +authentication failed /.test(line));
    assert.equal(warnings.length, 3);
    assert.deepEqual(warnings.map((line) => str(line, 'reason')), ['Missing x-api-key header', 'Invalid API key', 'API key has been revoked']);
    assert.ok(warnings.every((line) => str(line, 'method') !== undefined && str(line, 'url') !== undefined && str(line, 'requestId') !== undefined));
    const all = h.lines.join('\n');
    assert.ok(!all.includes('lk_fake_value_123'));
    assert.ok(!all.includes(temporary.secret));
    assert.ok(!all.includes('fake_value'));
    assert.deepEqual(auditLines(h), [], 'a rejected request is not audited');
  });

  it('never writes request bodies or the API key to the log', async () => {
    await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: 'Zebra Wallet', type: 'asset' } });
    await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: 'Zebra Wallet', type: 'asset' } });
    const all = h.lines.join('\n');
    assert.ok(h.lines.length >= 2);
    assert.ok(!all.includes('Zebra'));
    assert.ok(!all.includes(h.secret));
    assert.ok(!all.includes(h.secret.slice(3, 15)));
  });

  it('writes the audit line at info level and the authentication warning at warn level', async () => {
    const quiet = await harness('warn');
    try {
      await quiet.app.inject({ method: 'POST', url: '/accounts', headers: quiet.headers, payload: { name: 'A', type: 'asset' } });
      await quiet.app.inject({ method: 'GET', url: '/accounts' });
      assert.deepEqual(auditLines(quiet), []);
      assert.equal(quiet.lines.filter((line) => /authentication failed/.test(line)).length, 1);
    } finally {
      await quiet.close();
    }
    assert.ok(auditLines(h).length === 0);
    await h.app.inject({ method: 'POST', url: '/accounts', headers: h.headers, payload: { name: 'A', type: 'asset' } });
    assert.equal(auditLines(h).length, 1);
    assert.match(auditLines(h)[0] ?? '', /^\d{4}-\d{2}-\d{2}T[0-9:.]+Z INFO +audit /);
  });
});
