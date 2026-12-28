import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp, type LedgerApp } from '../../src/api/app.js';
import { registerMetrics, RequestMetrics } from '../../src/api/plugins/metrics.js';
import { openMemoryDatabase, type Database } from '../../src/core/db.js';
import { silentLogger } from '../../src/shared/logger.js';

describe('request metrics', () => {
  it('counts by route and status class and renders a cumulative histogram', () => {
    const metrics = new RequestMetrics();
    metrics.observe('GET', '/accounts/:id', 200, 3);
    metrics.observe('GET', '/accounts/:id', 404, 30);
    metrics.observe('POST', '/accounts', 201, 7000);
    const snapshot = metrics.snapshot();
    assert.deepEqual(snapshot.map((s) => s.route), ['GET /accounts/:id', 'POST /accounts']);
    assert.deepEqual(snapshot[0]?.counts, { '2xx': 1, '4xx': 1 });
    assert.equal(snapshot[0]?.meanMs, 16.5);
    const text = metrics.render();
    assert.match(text, /ledger_requests_total\{method="GET",route="\/accounts\/:id",status="4xx"\} 1/);
    assert.match(text, /ledger_request_duration_ms_bucket\{method="GET",route="\/accounts\/:id",le="5"\} 1\n/);
    assert.match(text, /ledger_request_duration_ms_bucket\{method="GET",route="\/accounts\/:id",le="50"\} 2\n/);
    assert.match(text, /ledger_request_duration_ms_bucket\{method="POST",route="\/accounts",le="5000"\} 0\n/);
    assert.match(text, /ledger_request_duration_ms_bucket\{method="POST",route="\/accounts",le="\+Inf"\} 1\n/);
    assert.match(text, /ledger_request_duration_ms_count\{method="GET",route="\/accounts\/:id"\} 2/);
    metrics.reset();
    assert.deepEqual(metrics.snapshot(), []);
  });
});

describe('metrics route', () => {
  let db: Database;
  let app: LedgerApp;

  beforeEach(async () => {
    db = openMemoryDatabase();
    app = buildApp({ db, logger: silentLogger });
    registerMetrics(app);
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    db.close();
  });

  it('serves the exposition format without a key and records the templated route, not the raw URL', async () => {
    const headers = { 'x-api-key': app.repos.apiKeys.issue('t', 'admin').secret };
    await app.inject({ method: 'GET', url: '/accounts/00000000-0000-4000-8000-000000000000', headers });
    await app.inject({ method: 'GET', url: '/accounts', headers });
    await app.inject({ method: 'GET', url: '/accounts' });
    const response = await app.inject({ method: 'GET', url: '/metrics' });
    assert.equal(response.statusCode, 200);
    assert.match(response.headers['content-type'] as string, /text\/plain/);
    assert.match(response.body, /ledger_requests_total\{method="GET",route="\/accounts\/:id",status="4xx"\} 1/);
    assert.match(response.body, /ledger_requests_total\{method="GET",route="\/accounts",status="2xx"\} 1/);
    assert.match(response.body, /ledger_requests_total\{method="GET",route="\/accounts",status="4xx"\} 1/);
    assert.doesNotMatch(response.body, /00000000-0000-4000/);
    assert.doesNotMatch(response.body, /route="\/metrics"/);
  });
});
