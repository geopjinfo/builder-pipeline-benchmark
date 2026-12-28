import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp, type LedgerApp } from '../src/api/app.js';
import { runLedgerCli } from '../src/cli/main.js';
import { ClientError, LedgerClient } from '../src/client/index.js';
import { openMemoryDatabase, type Database } from '../src/core/db.js';
import { JobQueue, SqliteJobStore } from '../src/jobs/index.js';
import { registerJobHandlers } from '../src/modules/index.js';
import type { WebhookRequest } from '../src/modules/webhooks/service.js';
import { createManualClock } from '../src/shared/clock.js';
import { createLogger, createMemorySink, silentLogger } from '../src/shared/logger.js';
import { createAccount, createCounterparty, createRecurringRule, createTestApp, createWebhook, sampleAccount, type TestContext } from '../test/helpers.js';

type Row = Record<string, any>;

/** Parses the logger's `key=json` suffix into an object. */
function fields(line: string): Row {
  const out: Row = {};
  const pattern = /(\w+)=("(?:[^"\\]|\\.)*"|[^\s]+)/g;
  for (const match of line.matchAll(pattern)) {
    try {
      out[match[1]!] = JSON.parse(match[2]!);
    } catch {
      out[match[1]!] = match[2];
    }
  }
  return out;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('tracing: every request leaves one structured line', () => {
  let db: Database;
  let app: LedgerApp;
  let sink: ReturnType<typeof createMemorySink>;
  let headers: Record<string, string>;
  let keyId: string;

  beforeEach(async () => {
    db = openMemoryDatabase();
    sink = createMemorySink();
    app = buildApp({ db, clock: createManualClock(new Date('2024-06-15T12:00:00.000Z')), logger: createLogger('info', sink) });
    await app.ready();
    const issued = app.repos.apiKeys.issue('trace', 'admin');
    keyId = issued.key.id;
    headers = { 'x-api-key': issued.secret };
  });

  afterEach(async () => {
    await app.close();
    db.close();
  });

  function completed(): Row[] {
    return sink.lines.filter((line) => line.includes(' INFO ') && line.includes('request completed')).map(fields);
  }

  it('logs one info line per request with the request id, the templated route, the status, the duration and the actor', async () => {
    const created = await app.inject({ method: 'POST', url: '/accounts', headers, payload: sampleAccount() });
    assert.equal(created.statusCode, 201);
    const read = await app.inject({ method: 'GET', url: `/accounts/${created.json().id}`, headers: { ...headers, 'x-request-id': 'trace-read-1' } });
    assert.equal(read.statusCode, 200);
    const lines = completed();
    assert.equal(lines.length, 2, sink.lines.join('\n'));
    const [post, get] = lines as [Row, Row];
    assert.equal(post.method, 'POST');
    assert.equal(post.route, '/accounts');
    assert.equal(post.statusCode, 201);
    assert.equal(post.requestId, created.headers['x-request-id']);
    assert.equal(post.actorId, keyId, 'the actor is the API key id');
    assert.equal(typeof post.durationMs, 'number');
    assert.equal(get.route, '/accounts/:id', 'the route is the template, not the URL with the id in it');
    assert.equal(get.requestId, 'trace-read-1', 'a caller-supplied request id is kept');
    assert.ok(!JSON.stringify(get).includes(created.json().id), 'no row id leaks into the line');
  });

  it('logs anonymous, refused and unknown requests too, once each', async () => {
    await app.inject({ method: 'GET', url: '/accounts' });
    await app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'nope' } });
    await app.inject({ method: 'GET', url: '/no/such/route', headers });
    await app.inject({ method: 'GET', url: '/health' });
    const lines = completed();
    assert.deepEqual(lines.map((line) => line.statusCode), [401, 401, 404, 200], sink.lines.join('\n'));
    assert.deepEqual(lines.map((line) => line.actorId), ['anonymous', 'anonymous', keyId, 'anonymous']);
    for (const line of lines) {
      assert.ok(typeof line.requestId === 'string' && line.requestId.length > 0, 'every line has a request id');
      assert.ok(typeof line.route === 'string' && line.route.length > 0, 'every line has a route');
    }
  });

  it('[keeps] every response carries the request id header, errors and unknown routes included', async () => {
    for (const [url, extra] of [['/accounts', {}], ['/accounts', headers], ['/no/such/route', headers], ['/accounts/not-a-uuid', headers]] as const) {
      const response = await app.inject({ method: 'GET', url, headers: extra });
      assert.ok(typeof response.headers['x-request-id'] === 'string' && (response.headers['x-request-id'] as string).length > 0, `${url} ${response.statusCode}`);
    }
  });

  it('puts the request id in every error body so a caller can quote it', async () => {
    const cases: Array<[string, Record<string, string>, number]> = [
      ['/accounts', {}, 401],
      ['/no/such/route', headers, 404],
      ['/accounts/not-a-uuid', headers, 400],
      ['/accounts/00000000-0000-4000-8000-000000000000', headers, 404],
    ];
    for (const [url, extra, status] of cases) {
      const response = await app.inject({ method: 'GET', url, headers: { ...extra, 'x-request-id': `trace-err-${status}` } });
      assert.equal(response.statusCode, status, response.body);
      assert.equal(response.json().error.requestId, `trace-err-${status}`, `${url}: ${response.body}`);
      assert.equal(response.headers['x-request-id'], `trace-err-${status}`);
    }
    const conflict = await app.inject({ method: 'POST', url: '/accounts', headers: { ...headers, 'x-request-id': 'trace-err-409' }, payload: sampleAccount({ name: 'Twice' }) });
    assert.equal(conflict.statusCode, 201);
    const again = await app.inject({ method: 'POST', url: '/accounts', headers: { ...headers, 'x-request-id': 'trace-err-409' }, payload: sampleAccount({ name: 'Twice' }) });
    assert.equal(again.statusCode, 409);
    assert.equal(again.json().error.requestId, 'trace-err-409');
    assert.equal(again.json().error.code, 'duplicate_name', 'the rest of the body is unchanged');
  });

  it('serves request metrics on the documented route, by templated route, without a key', async () => {
    await app.inject({ method: 'GET', url: '/accounts/00000000-0000-4000-8000-000000000000', headers });
    await app.inject({ method: 'GET', url: '/accounts', headers });
    const response = await app.inject({ method: 'GET', url: '/metrics' });
    assert.equal(response.statusCode, 200, response.body);
    assert.match(response.headers['content-type'] as string, /text\/plain/);
    assert.match(response.body, /ledger_requests_total\{method="GET",route="\/accounts\/:id",status="4xx"\} 1/);
    assert.match(response.body, /ledger_requests_total\{method="GET",route="\/accounts",status="2xx"\} 1/);
    assert.doesNotMatch(response.body, /00000000-0000-4000/);
  });
});

describe('tracing: the request id follows the work', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('stamps every event of a request with its request id, and keeps it through a republish', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: { ...ctx.headers, 'x-request-id': 'trace-evt-1' }, payload: sampleAccount() });
    assert.equal(response.statusCode, 201);
    const account = response.json();
    const events = (await ctx.app.inject({ method: 'GET', url: `/events/for/account/${account.id}`, headers: ctx.headers })).json().data as Row[];
    assert.equal(events.length, 1);
    assert.equal(events[0]!.requestId, 'trace-evt-1');
    const listed = (await ctx.app.inject({ method: 'GET', url: '/events?requestId=trace-evt-1', headers: ctx.headers })).json().data as Row[];
    assert.deepEqual(listed.map((event) => event.id), [events[0]!.id], 'events can be listed by request id');
    const none = (await ctx.app.inject({ method: 'GET', url: '/events?requestId=trace-other', headers: ctx.headers })).json().data as Row[];
    assert.equal(none.length, 0);
    const republished = await ctx.app.inject({ method: 'POST', url: `/events/${events[0]!.id}/republish`, headers: ctx.headers });
    assert.equal(republished.statusCode, 200, republished.body);
    assert.equal(republished.json().requestId, 'trace-evt-1');
    const audit = (await ctx.app.inject({ method: 'GET', url: `/audit/account/${account.id}`, headers: ctx.headers })).json().data as Row[];
    assert.equal(audit[0]!.requestId, 'trace-evt-1', 'the audit row and the event share the id');
  });

  it('lists audit rows by request id', async () => {
    const first = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: { ...ctx.headers, 'x-request-id': 'trace-aud-1' }, payload: sampleAccount({ name: 'Traced one' }) });
    assert.equal(first.statusCode, 201);
    await ctx.app.inject({ method: 'POST', url: '/accounts', headers: { ...ctx.headers, 'x-request-id': 'trace-aud-2' }, payload: sampleAccount() });
    await ctx.app.inject({ method: 'POST', url: '/accounts', headers: { ...ctx.headers, 'x-request-id': 'trace-aud-2' }, payload: sampleAccount({ name: 'Second traced' }) });
    const one = (await ctx.app.inject({ method: 'GET', url: '/audit?requestId=trace-aud-1', headers: ctx.headers })).json();
    assert.equal(one.pagination.total, 1);
    assert.equal(one.data[0].entityId, first.json().id);
    const two = (await ctx.app.inject({ method: 'GET', url: '/audit?requestId=trace-aud-2', headers: ctx.headers })).json();
    assert.equal(two.pagination.total, 2);
    assert.deepEqual([...new Set(two.data.map((row: Row) => row.requestId))], ['trace-aud-2']);
  });

  it('[keeps] a request without a request id header still gets one, and every row of the request carries it', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: sampleAccount() });
    const requestId = response.headers['x-request-id'] as string;
    assert.match(requestId, uuid);
    const audit = ctx.app.audit.forEntity('account', response.json().id);
    assert.deepEqual(audit.map((row) => row.requestId), [requestId]);
  });

  it('stamps the audit rows a job writes with the job id and a job actor', async () => {
    const queue = new JobQueue({ store: new SqliteJobStore(ctx.db), clock: ctx.clock, logger: silentLogger });
    registerJobHandlers(queue, { db: ctx.db, clock: ctx.clock, logger: silentLogger, repos: ctx.app.repos, services: ctx.app.services, audit: ctx.app.audit, events: ctx.app.events, idempotency: ctx.app.idempotency });
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, nextRunOn: '2024-06-01' });
    const { job } = await queue.enqueue('recurring.materialize', { asOf: '2024-06-15' });
    assert.equal(await queue.drain(), 1);

    const entries = (await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers })).json().data as Row[];
    assert.ok(entries.length >= 1, 'the job wrote at least one entry');
    const traced = (await ctx.app.inject({ method: 'GET', url: `/audit?requestId=${job.id}`, headers: ctx.headers })).json().data as Row[];
    assert.ok(traced.length >= 1, 'the job audit rows carry the job id as request id');
    for (const row of traced) {
      assert.equal(row.actorKind, 'job');
    }
    const all = ctx.app.audit.list({ limit: 100, offset: 0 }).items.filter((row) => row.actorKind === 'job');
    assert.ok(all.length >= 1);
    assert.ok(all.every((row) => row.requestId === job.id), 'no audit row of the job is left without the job id');
  });

  it('keeps the request id of a run started over HTTP on everything the run writes', async () => {
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, nextRunOn: '2024-06-01' });
    const run = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due?asOf=2024-06-15', headers: { ...ctx.headers, 'x-request-id': 'trace-run-1' } });
    assert.equal(run.statusCode, 200, run.body);
    const entries = (await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers })).json().data as Row[];
    assert.ok(entries.length >= 1);
    const audit = (await ctx.app.inject({ method: 'GET', url: '/audit?requestId=trace-run-1', headers: ctx.headers })).json().data as Row[];
    assert.ok(audit.length >= entries.length, 'every entry the run wrote has an audit row under the run request id');
    const ruleRows = ctx.app.audit.list({ action: 'recurring-rule.materialized', limit: 100, offset: 0 }).items;
    assert.ok(ruleRows.length >= 1 && ruleRows.every((row) => row.requestId === 'trace-run-1'));
    const events = (await ctx.app.inject({ method: 'GET', url: '/events?requestId=trace-run-1', headers: ctx.headers })).json().data as Row[];
    assert.ok(events.every((event) => event.requestId === 'trace-run-1'));
  });
});

describe('tracing: a webhook delivery carries the trace', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('sends the request id and the delivery id with the event, in the headers and in the body, and records the id on the delivery', async () => {
    const sent: WebhookRequest[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 204 };
    });
    const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
    await createCounterparty(ctx);
    const counterparty = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: { ...ctx.headers, 'x-request-id': 'trace-hook-1' }, payload: { name: 'Hooked', kind: 'company' } });
    assert.equal(counterparty.statusCode, 201);
    const dispatch = await ctx.app.inject({ method: 'POST', url: '/webhooks/dispatch', headers: ctx.headers });
    assert.equal(dispatch.json().delivered, 2, dispatch.body);
    const traced = sent.find((request) => JSON.parse(request.body).entityId === counterparty.json().id);
    assert.ok(traced, 'the traced counterparty was delivered');
    assert.equal(traced.headers['x-request-id'], 'trace-hook-1');
    assert.match(traced.headers['x-ledger-delivery'] ?? '', uuid);
    const body = JSON.parse(traced.body);
    assert.equal(body.requestId, 'trace-hook-1');
    assert.equal(body.name, 'counterparty.created');
    const expected = `sha256=${createHmac('sha256', hook.secret).update(`${traced.headers['x-ledger-timestamp']}.${traced.body}`).digest('hex')}`;
    assert.equal(traced.headers['x-ledger-signature'], expected, 'the signature still covers the body as sent');

    const deliveries = (await ctx.app.inject({ method: 'GET', url: `/webhooks/${hook.id}/deliveries`, headers: ctx.headers })).json().data as Row[];
    const delivery = deliveries.find((row) => row.id === traced.headers['x-ledger-delivery']);
    assert.ok(delivery, 'the delivery row is the one the header named');
    assert.equal(delivery.requestId, 'trace-hook-1');
    assert.equal(delivery.status, 'delivered');
  });

  it('traces a ping and a failed delivery to the request that asked for them', async () => {
    const sent: WebhookRequest[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 500 };
    });
    const hook = await createWebhook(ctx, { events: ['webhook.ping'] });
    const ping = await ctx.app.inject({ method: 'POST', url: `/webhooks/${hook.id}/ping`, headers: { ...ctx.headers, 'x-request-id': 'trace-ping-1' } });
    assert.equal(ping.statusCode, 200, ping.body);
    assert.equal(ping.json().status, 'failed');
    assert.equal(ping.json().requestId, 'trace-ping-1');
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.headers['x-request-id'], 'trace-ping-1');
    assert.equal(sent[0]!.headers['x-ledger-delivery'], ping.json().id);
    assert.equal(JSON.parse(sent[0]!.body).requestId, 'trace-ping-1');
  });
});

describe('tracing: the client and the command line carry the id', () => {
  let ctx: TestContext;
  let baseUrl: string;

  beforeEach(async () => {
    ctx = await createTestApp();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    baseUrl = `http://127.0.0.1:${(ctx.app.server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await ctx.close();
  });

  function spyFetch(seen: string[]): typeof fetch {
    return (input, init) => {
      const headers = new Headers(init?.headers as HeadersInit | undefined);
      seen.push(headers.get('x-request-id') ?? '');
      return fetch(input, init);
    };
  }

  it('sends a fresh request id on every call unless the caller supplies one, and the server keeps it', async () => {
    const seen: string[] = [];
    const client = new LedgerClient({ baseUrl, apiKey: ctx.secret, fetch: spyFetch(seen) });
    const first = await client.accounts.create(sampleAccount() as never);
    const second = await client.accounts.create(sampleAccount({ name: 'Second' }) as never);
    assert.equal(seen.length, 2);
    assert.match(seen[0]!, uuid);
    assert.match(seen[1]!, uuid);
    assert.notEqual(seen[0], seen[1]);
    assert.deepEqual(ctx.app.audit.forEntity('account', (first as Row).id).map((row) => row.requestId), [seen[0]]);
    assert.deepEqual(ctx.app.audit.forEntity('account', (second as Row).id).map((row) => row.requestId), [seen[1]]);
    await client.http.request('GET', '/accounts', { headers: { 'x-request-id': 'trace-client-1' } });
    assert.equal(seen[2], 'trace-client-1', 'a caller-supplied id is sent as is');
  });

  it('reports the request id on a failed call', async () => {
    const seen: string[] = [];
    const client = new LedgerClient({ baseUrl, apiKey: ctx.secret, fetch: spyFetch(seen) });
    await assert.rejects(client.accounts.get('00000000-0000-4000-8000-000000000000'), (error: unknown) => {
      assert.ok(error instanceof ClientError);
      assert.equal(error.status, 404);
      assert.equal(error.requestId, seen[0], 'the error names the request that failed');
      return true;
    });
    await assert.rejects(client.accounts.create({} as never), (error: unknown) => {
      assert.ok(error instanceof ClientError);
      assert.equal(error.code, 'validation_error');
      assert.equal(error.requestId, seen[1]);
      return true;
    });
  });

  it('prints the request id with a command line failure', async () => {
    const seen: string[] = [];
    const out: string[] = [];
    const io = { stdout: (t: string) => out.push(t), stderr: (t: string) => out.push(t), env: { LEDGER_URL: baseUrl, LEDGER_API_KEY: ctx.secret }, fetch: spyFetch(seen) };
    const code = await runLedgerCli(['accounts', 'get', '00000000-0000-4000-8000-000000000000'], io);
    assert.equal(code, 1);
    const printed = JSON.parse(out.at(-1)!);
    assert.equal(printed.error.code, 'not_found');
    assert.equal(printed.error.requestId, seen[0]);
    assert.match(printed.error.requestId, uuid);
  });
});
