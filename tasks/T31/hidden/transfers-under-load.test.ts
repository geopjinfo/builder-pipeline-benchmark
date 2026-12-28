import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { Worker } from 'node:worker_threads';
import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openDatabase, type Database } from '../src/core/db.js';
import { silentLogger } from '../src/shared/logger.js';
import { sampleAccount } from '../test/helpers.js';

interface WorkerRequest { url: string; payload: unknown; headers?: Record<string, string> }
interface WorkerReply { status: number; replayed: string | undefined; body: any }

/**
 * Each worker opens the same database file, builds its own app and, after every worker is ready, sends its requests
 * as fast as it can. The workers run on separate threads, so their requests interleave inside the handlers the way
 * requests from several server processes would.
 */
const workerSource = `
const { workerData, parentPort } = require('node:worker_threads');
(async () => {
  // the worker thread registers the TypeScript loader for itself; the main thread's loader does not reach it
  const { register } = await import('tsx/esm/api');
  register();
  const { buildApp } = await import(workerData.appUrl);
  const { openDatabase } = await import(workerData.dbUrl);
  const { silentLogger } = await import(workerData.loggerUrl);
  const db = openDatabase({ path: workerData.dbPath });
  const app = buildApp({ db, logger: silentLogger, migrate: false });
  await app.ready();
  const gate = new Int32Array(workerData.gate);
  Atomics.add(gate, 0, 1);
  Atomics.notify(gate, 0);
  while (Atomics.load(gate, 0) < workerData.total) Atomics.wait(gate, 0, Atomics.load(gate, 0), 2000);
  const replies = [];
  for (const request of workerData.requests) {
    const response = await app.inject({ method: 'POST', url: request.url, headers: { 'x-api-key': workerData.secret, ...(request.headers || {}) }, payload: request.payload });
    replies.push({ status: response.statusCode, replayed: response.headers['idempotency-replayed'], body: response.json() });
  }
  await app.close();
  db.close();
  parentPort.postMessage({ replies });
})().catch((error) => parentPort.postMessage({ error: String((error && error.stack) || error) }));
`;

async function runWorkers(dbPath: string, secret: string, requestsPerWorker: WorkerRequest[][]): Promise<WorkerReply[][]> {
  const gate = new SharedArrayBuffer(4);
  const total = requestsPerWorker.length;
  const urls = {
    appUrl: new URL('../src/api/app.js', import.meta.url).href,
    dbUrl: new URL('../src/core/db.js', import.meta.url).href,
    loggerUrl: new URL('../src/shared/logger.js', import.meta.url).href,
  };
  return Promise.all(
    requestsPerWorker.map(
      (requests) =>
        new Promise<WorkerReply[]>((resolve, reject) => {
          const worker = new Worker(workerSource, { eval: true, workerData: { ...urls, dbPath, secret, gate, total, requests } });
          worker.once('message', (message: { replies?: WorkerReply[]; error?: string }) => (message.error ? reject(new Error(message.error)) : resolve(message.replies!)));
          worker.once('error', reject);
        }),
    ),
  );
}

describe('transfers under concurrent load', () => {
  let dir: string;
  let dbPath: string;
  let db: Database;
  let app: LedgerApp;
  let secret: string;
  let headers: Record<string, string>;

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ledger-xl-load-'));
    dbPath = join(dir, 'ledger.db');
    db = openDatabase({ path: dbPath });
    app = buildApp({ db, logger: silentLogger });
    await app.ready();
    secret = app.repos.apiKeys.issue('load', 'admin').secret;
    headers = { 'x-api-key': secret };
  });

  afterEach(async () => {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  async function account(overrides: Record<string, unknown> = {}): Promise<{ id: string }> {
    const response = await app.inject({ method: 'POST', url: '/accounts', headers, payload: sampleAccount({ allowNegative: false, ...overrides }) });
    assert.equal(response.statusCode, 201, response.body);
    return response.json();
  }

  async function balance(id: string): Promise<{ balanceCents: number; entryCount: number }> {
    const body = (await app.inject({ method: 'GET', url: `/accounts/${id}/balance`, headers })).json();
    return { balanceCents: body.balanceCents, entryCount: body.entryCount };
  }

  it('never lets a strict account go below zero when many transfers race for the same funds', async () => {
    const source = await account();
    const target = await account({ allowNegative: true });
    assert.equal((await app.inject({ method: 'POST', url: '/entries', headers, payload: { accountId: source.id, amountCents: 1000, category: 'opening', occurredAt: '2024-06-01' } })).statusCode, 201);
    const transfer = { url: '/transfers', payload: { fromAccountId: source.id, toAccountId: target.id, amountCents: 50, occurredAt: '2024-06-10', memo: 'race' } };
    const replies = (await runWorkers(dbPath, secret, Array.from({ length: 12 }, () => Array.from({ length: 10 }, () => transfer)))).flat();
    assert.equal(replies.length, 120);
    const created = replies.filter((r) => r.status === 201);
    const refused = replies.filter((r) => r.status !== 201);
    assert.deepEqual(new Set(refused.map((r) => `${r.status} ${r.body.error?.code}`)), new Set(['422 insufficient_funds']));
    assert.equal(created.length, 20, `only 20 transfers of 50 fit into 1000; ${created.length} were created`);
    assert.deepEqual(await balance(source.id), { balanceCents: 0, entryCount: 21 });
    assert.deepEqual(await balance(target.id), { balanceCents: 1000, entryCount: 20 });
    assert.equal((await app.inject({ method: 'GET', url: '/transfers?limit=100', headers })).json().pagination.total, 20);
  });

  it('replays a transfer for a repeated Idempotency-Key and refuses the key with another body', async () => {
    const source = await account({ allowNegative: true });
    const target = await account({ allowNegative: true });
    const payload = { fromAccountId: source.id, toAccountId: target.id, amountCents: 700, occurredAt: '2024-06-10' };
    const first = await app.inject({ method: 'POST', url: '/transfers', headers: { ...headers, 'idempotency-key': 'tx-1' }, payload });
    assert.equal(first.statusCode, 201, first.body);
    assert.equal(first.headers['idempotency-replayed'], 'false');
    const again = await app.inject({ method: 'POST', url: '/transfers', headers: { ...headers, 'idempotency-key': 'tx-1' }, payload });
    assert.equal(again.statusCode, 201);
    assert.equal(again.headers['idempotency-replayed'], 'true');
    assert.deepEqual(again.json(), first.json());
    const other = await app.inject({ method: 'POST', url: '/transfers', headers: { ...headers, 'idempotency-key': 'tx-1' }, payload: { ...payload, amountCents: 800 } });
    assert.equal(other.statusCode, 422);
    assert.equal(other.json().error.code, 'idempotency_mismatch');
    assert.deepEqual(other.json().error.details, { key: 'tx-1' });
    assert.deepEqual(await balance(source.id), { balanceCents: -700, entryCount: 1 });
    assert.equal((await app.inject({ method: 'GET', url: '/transfers', headers })).json().pagination.total, 1);
    const fresh = await app.inject({ method: 'POST', url: '/transfers', headers: { ...headers, 'idempotency-key': 'tx-2' }, payload });
    assert.equal(fresh.statusCode, 201);
    assert.equal(fresh.headers['idempotency-replayed'], 'false');
    assert.equal((await app.inject({ method: 'GET', url: '/transfers', headers })).json().pagination.total, 2);
  });

  it('creates one transfer when the same Idempotency-Key arrives from many workers at once', async () => {
    const source = await account({ allowNegative: true });
    const target = await account({ allowNegative: true });
    const request = { url: '/transfers', headers: { 'idempotency-key': 'burst-1' }, payload: { fromAccountId: source.id, toAccountId: target.id, amountCents: 300, occurredAt: '2024-06-10' } };
    const replies = (await runWorkers(dbPath, secret, Array.from({ length: 10 }, () => [request]))).flat();
    assert.deepEqual(replies.map((r) => r.status), Array.from({ length: 10 }, () => 201), JSON.stringify(replies.map((r) => r.body)));
    assert.equal(replies.filter((r) => r.replayed === 'false').length, 1);
    assert.equal(replies.filter((r) => r.replayed === 'true').length, 9);
    assert.equal(new Set(replies.map((r) => r.body.id)).size, 1);
    assert.equal((await app.inject({ method: 'GET', url: '/transfers', headers })).json().pagination.total, 1);
    assert.deepEqual(await balance(source.id), { balanceCents: -300, entryCount: 1 });
  });
});
