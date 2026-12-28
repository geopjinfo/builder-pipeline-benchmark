import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openMemoryDatabase, type Database } from '../src/core/db.js';
import { createManualClock, type ManualClock } from '../src/shared/clock.js';
import { loadConfig } from '../src/shared/config.js';
import { silentLogger } from '../src/shared/logger.js';
import {
  createAccount,
  createCategory,
  createCounterparty,
  createEntry,
  createInvoice,
  createPayment,
  createTag,
  createTestApp,
  createWebhook,
  sampleAttachment,
  sampleNote,
  type TestContext,
} from '../test/helpers.js';

const missingId = '00000000-0000-4000-8000-00000000dead';

interface SentRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

function sign(secret: string, timestamp: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

function entityIdIssue(body: { error: { code: string; details?: Array<{ path: string; message: string }> } }): void {
  assert.equal(body.error.code, 'validation_error');
  assert.ok(Array.isArray(body.error.details), 'details is a list');
  assert.ok(body.error.details!.some((issue) => issue.path === 'entityId'), `an issue names entityId: ${JSON.stringify(body.error.details)}`);
}

describe('finding 1: write routes open to a read-only key', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses a viewer on category updates and deletes, and lets an operator through', async () => {
    const category = await createCategory(ctx);
    const viewer = ctx.as('viewer');
    const patch = await ctx.app.inject({ method: 'PATCH', url: `/categories/${category.id}`, headers: viewer, payload: { name: 'Renamed' } });
    assert.equal(patch.statusCode, 403);
    assert.equal(patch.json().error.code, 'forbidden');
    const del = await ctx.app.inject({ method: 'DELETE', url: `/categories/${category.id}`, headers: viewer });
    assert.equal(del.statusCode, 403);
    const unchanged = await ctx.app.inject({ method: 'GET', url: `/categories/${category.id}`, headers: viewer });
    assert.equal(unchanged.json().name, category.name);
    const operator = ctx.as('operator');
    assert.equal((await ctx.app.inject({ method: 'PATCH', url: `/categories/${category.id}`, headers: operator, payload: { name: 'Ops' } })).statusCode, 200);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/categories/${category.id}`, headers: operator })).statusCode, 204);
  });

  it('refuses a viewer on every tag write, including attach and detach', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    const viewer = ctx.as('viewer');
    for (const attempt of [
      ctx.app.inject({ method: 'POST', url: '/tags', headers: viewer, payload: { name: 'v' } }),
      ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: viewer, payload: [{ name: 'v' }] }),
      ctx.app.inject({ method: 'PATCH', url: `/tags/${tag.id}`, headers: viewer, payload: { name: 'v' } }),
      ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: viewer }),
      ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: viewer }),
      ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: viewer }),
    ]) {
      const response = await attempt;
      assert.equal(response.statusCode, 403, `${response.statusCode} ${response.body}`);
    }
    const listed = await ctx.app.inject({ method: 'GET', url: `/tags/${tag.id}/entries`, headers: viewer });
    assert.equal(listed.statusCode, 200);
    assert.deepEqual(listed.json(), { data: [] });
    const operator = ctx.as('operator');
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: operator })).statusCode, 201);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: operator })).statusCode, 204);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: operator })).statusCode, 204);
  });

  it('refuses a viewer on note creation and the note batch', async () => {
    const account = await createAccount(ctx);
    const viewer = ctx.as('viewer');
    const create = await ctx.app.inject({ method: 'POST', url: '/notes', headers: viewer, payload: { entityType: 'account', entityId: account.id, body: 'x' } });
    assert.equal(create.statusCode, 403);
    const batch = await ctx.app.inject({ method: 'POST', url: '/notes/batch', headers: viewer, payload: [{ entityType: 'account', entityId: account.id, body: 'x' }] });
    assert.equal(batch.statusCode, 403);
    const count = await ctx.app.inject({ method: 'GET', url: '/notes', headers: viewer });
    assert.equal(count.json().pagination.total, 0);
    const operator = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.as('operator'), payload: { entityType: 'account', entityId: account.id, body: 'x' } });
    assert.equal(operator.statusCode, 201);
  });

  it('refuses a viewer on run-due and lets an operator run it', async () => {
    const denied = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due', headers: ctx.as('viewer') });
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.json().error.code, 'forbidden');
    const allowed = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due', headers: ctx.as('operator') });
    assert.equal(allowed.statusCode, 200);
    assert.deepEqual(allowed.json(), { asOf: '2024-06-15', rules: 0, entriesCreated: 0 });
  });

  it('refuses a viewer on every documented write operation and refuses no documented read', async () => {
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const viewer = ctx.as('viewer');
    let writes = 0;
    for (const [path, item] of Object.entries(document.paths as Record<string, Record<string, unknown>>)) {
      const url = path.replace(/\{entityType\}/g, 'entry').replace(/\{kind\}/g, 'balances').replace(/\{[^}]+\}/g, missingId);
      for (const method of Object.keys(item)) {
        const upper = method.toUpperCase();
        const response = await ctx.app.inject({ method: upper as 'GET', url, headers: viewer, payload: upper === 'GET' ? undefined : {} });
        if (upper === 'GET') {
          assert.notEqual(response.statusCode, 403, `viewer refused on ${upper} ${path}`);
        } else {
          writes += 1;
          assert.equal(response.statusCode, 403, `viewer allowed on ${upper} ${path}: ${response.statusCode} ${response.body}`);
        }
      }
    }
    assert.ok(writes > 50, `only ${writes} documented writes`);
  });
});

describe('finding 2: webhook signing secrets readable after creation', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('returns the secret once, on creation, and on no read or update afterwards', async () => {
    const created = await createWebhook(ctx);
    assert.equal(typeof created.secret, 'string');
    assert.ok(created.secret.length >= 16, 'the secret is long enough to sign with');
    const one = await ctx.app.inject({ method: 'GET', url: `/webhooks/${created.id}`, headers: ctx.headers });
    assert.equal(one.statusCode, 200);
    assert.equal(one.json().id, created.id);
    assert.equal('secret' in one.json(), false, `GET /webhooks/:id returns the secret: ${one.body}`);
    const list = await ctx.app.inject({ method: 'GET', url: '/webhooks', headers: ctx.headers });
    assert.equal(list.statusCode, 200);
    assert.equal(list.json().data.length, 1);
    assert.equal(list.body.includes(created.secret), false, 'the list leaks the secret');
    const patched = await ctx.app.inject({ method: 'PATCH', url: `/webhooks/${created.id}`, headers: ctx.headers, payload: { description: 'renamed' } });
    assert.equal(patched.statusCode, 200);
    assert.equal(patched.json().description, 'renamed');
    assert.equal(patched.body.includes(created.secret), false, 'the update reply leaks the secret');
    const batch = await ctx.app.inject({ method: 'POST', url: '/webhooks/batch', headers: ctx.headers, payload: [{ url: 'https://hooks.example.com/b1', events: ['account.created'] }, { url: 'https://hooks.example.com/b2', events: ['account.created'] }] });
    assert.equal(batch.statusCode, 201);
    for (const hook of batch.json().data) {
      assert.equal(typeof hook.secret, 'string');
    }
  });

  it('describes the webhook without a secret in the OpenAPI document', async () => {
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const schema = document.components.schemas.Webhook;
    assert.ok(schema, 'a Webhook schema exists');
    assert.equal('secret' in (schema.properties ?? {}), false, 'Webhook.properties still has secret');
    assert.equal((schema.required ?? []).includes('secret'), false, 'Webhook.required still has secret');
    const get = document.paths['/webhooks/{id}']?.get;
    assert.ok(get, 'GET /webhooks/{id} is documented');
    assert.equal(JSON.stringify(get).includes('"secret"'), false, 'GET /webhooks/{id} documents a secret');
  });

  it('keeps the secret out of the audit trail', async () => {
    const created = await createWebhook(ctx);
    await ctx.app.inject({ method: 'PATCH', url: `/webhooks/${created.id}`, headers: ctx.headers, payload: { active: false } });
    await ctx.app.inject({ method: 'DELETE', url: `/webhooks/${created.id}`, headers: ctx.headers });
    const trail = await ctx.app.inject({ method: 'GET', url: `/audit/webhook/${created.id}`, headers: ctx.headers });
    assert.equal(trail.statusCode, 200);
    assert.ok(trail.json().data.length >= 3, 'created, updated and deleted rows exist');
    assert.equal(trail.body.includes(created.secret), false, 'the audit trail holds the secret');
    const all = await ctx.app.inject({ method: 'GET', url: '/audit?limit=100', headers: ctx.headers });
    assert.equal(all.body.includes(created.secret), false, 'the audit list holds the secret');
  });

  it('rotates the secret on request: the new one signs, the old one no longer does', async () => {
    const created = await createWebhook(ctx, { events: ['webhook.ping'] });
    const sent: SentRequest[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request);
      return { status: 200 };
    });
    const before = await ctx.app.inject({ method: 'POST', url: `/webhooks/${created.id}/ping`, headers: ctx.headers });
    assert.equal(before.statusCode, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.headers['x-ledger-signature'], sign(created.secret, sent[0]!.headers['x-ledger-timestamp']!, sent[0]!.body));

    const rotated = await ctx.app.inject({ method: 'POST', url: `/webhooks/${created.id}/rotate-secret`, headers: ctx.headers });
    assert.equal(rotated.statusCode, 200, rotated.body);
    assert.equal(rotated.json().id, created.id);
    assert.equal(typeof rotated.json().secret, 'string');
    assert.ok(rotated.json().secret.length >= 16);
    assert.notEqual(rotated.json().secret, created.secret, 'the rotated secret is new');

    ctx.clock.advance(1_000);
    const after = await ctx.app.inject({ method: 'POST', url: `/webhooks/${created.id}/ping`, headers: ctx.headers });
    assert.equal(after.statusCode, 200);
    assert.equal(sent.length, 2);
    const second = sent[1]!;
    assert.equal(second.headers['x-ledger-signature'], sign(rotated.json().secret, second.headers['x-ledger-timestamp']!, second.body));
    assert.notEqual(second.headers['x-ledger-signature'], sign(created.secret, second.headers['x-ledger-timestamp']!, second.body));

    const read = await ctx.app.inject({ method: 'GET', url: `/webhooks/${created.id}`, headers: ctx.headers });
    assert.equal(read.body.includes(rotated.json().secret), false, 'the rotated secret is readable afterwards');
    const again = await ctx.app.inject({ method: 'POST', url: `/webhooks/${created.id}/rotate-secret`, headers: ctx.headers });
    assert.equal(again.statusCode, 200);
    assert.notEqual(again.json().secret, rotated.json().secret);
  });

  it('treats rotation as a write: viewer forbidden, unknown id 404, malformed id 400, audited without the secret', async () => {
    const created = await createWebhook(ctx);
    const viewer = await ctx.app.inject({ method: 'POST', url: `/webhooks/${created.id}/rotate-secret`, headers: ctx.as('viewer') });
    assert.equal(viewer.statusCode, 403);
    assert.equal(viewer.json().error.code, 'forbidden');
    const unknown = await ctx.app.inject({ method: 'POST', url: `/webhooks/${missingId}/rotate-secret`, headers: ctx.as('operator') });
    assert.equal(unknown.statusCode, 404);
    assert.equal(unknown.json().error.code, 'not_found');
    const malformed = await ctx.app.inject({ method: 'POST', url: '/webhooks/not-a-uuid/rotate-secret', headers: ctx.as('operator') });
    assert.equal(malformed.statusCode, 400);
    const rowsBefore = (await ctx.app.inject({ method: 'GET', url: `/audit/webhook/${created.id}`, headers: ctx.headers })).json().data.length;
    const rotated = await ctx.app.inject({ method: 'POST', url: `/webhooks/${created.id}/rotate-secret`, headers: ctx.as('operator') });
    assert.equal(rotated.statusCode, 200);
    const trail = await ctx.app.inject({ method: 'GET', url: `/audit/webhook/${created.id}`, headers: ctx.headers });
    assert.equal(trail.json().data.length, rowsBefore + 1, 'the rotation is audited');
    assert.equal(trail.body.includes(rotated.json().secret), false, 'the audit row holds the new secret');
    assert.equal(trail.body.includes(created.secret), false, 'the audit row holds the old secret');
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    assert.equal(document.paths['/webhooks/{id}/rotate-secret']?.post?.['x-permission'], 'webhooks:write');
  });
});

describe('finding 3: attachments and notes accept ids of rows that do not exist', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses an attachment whose entity does not exist, for every entity type, and accepts one that does', async () => {
    for (const entityType of ['entry', 'invoice', 'payment', 'counterparty']) {
      const response = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ entityType, entityId: missingId }) });
      assert.equal(response.statusCode, 400, `${entityType}: ${response.statusCode} ${response.body}`);
      entityIdIssue(response.json());
    }
    const entry = await createEntry(ctx);
    const invoice = await createInvoice(ctx);
    const payment = await createPayment(ctx);
    const counterparty = await createCounterparty(ctx);
    for (const [entityType, entityId] of [['entry', entry.id], ['invoice', invoice.id], ['payment', payment.id], ['counterparty', counterparty.id]] as const) {
      const response = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ entityType, entityId }) });
      assert.equal(response.statusCode, 201, `${entityType}: ${response.statusCode} ${response.body}`);
      assert.equal(response.json().entityId, entityId);
    }
    const listed = await ctx.app.inject({ method: 'GET', url: `/attachments/by-entity/entry/${entry.id}`, headers: ctx.headers });
    assert.equal(listed.json().pagination.total, 1);
  });

  it('refuses an attachment whose id belongs to a row of another type', async () => {
    const account = await createAccount(ctx);
    const entry = await createEntry(ctx, { accountId: account.id });
    const asEntry = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ entityType: 'entry', entityId: account.id }) });
    assert.equal(asEntry.statusCode, 400, asEntry.body);
    entityIdIssue(asEntry.json());
    const asInvoice = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ entityType: 'invoice', entityId: entry.id }) });
    assert.equal(asInvoice.statusCode, 400, asInvoice.body);
    entityIdIssue(asInvoice.json());
    const total = await ctx.app.inject({ method: 'GET', url: '/attachments', headers: ctx.headers });
    assert.equal(total.json().pagination.total, 0);
  });

  it('writes no attachment of a batch when one row points nowhere', async () => {
    const entry = await createEntry(ctx);
    const batch = await ctx.app.inject({
      method: 'POST',
      url: '/attachments/batch',
      headers: ctx.headers,
      payload: [sampleAttachment({ entityType: 'entry', entityId: entry.id }), sampleAttachment({ entityType: 'entry', entityId: missingId })],
    });
    assert.equal(batch.statusCode, 400, batch.body);
    entityIdIssue(batch.json());
    const total = await ctx.app.inject({ method: 'GET', url: '/attachments', headers: ctx.headers });
    assert.equal(total.json().pagination.total, 0, 'the batch was rolled back');
    const good = await ctx.app.inject({ method: 'POST', url: '/attachments/batch', headers: ctx.headers, payload: [sampleAttachment({ entityType: 'entry', entityId: entry.id }), sampleAttachment({ entityType: 'entry', entityId: entry.id, fileName: 'second.pdf' })] });
    assert.equal(good.statusCode, 201, good.body);
    assert.equal(good.json().data.length, 2);
  });

  it('refuses a note whose entity does not exist, for every entity type, and accepts one that does', async () => {
    for (const entityType of ['account', 'entry', 'invoice', 'counterparty']) {
      const response = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.headers, payload: sampleNote({ entityType, entityId: missingId }) });
      assert.equal(response.statusCode, 400, `${entityType}: ${response.statusCode} ${response.body}`);
      entityIdIssue(response.json());
    }
    const account = await createAccount(ctx);
    const entry = await createEntry(ctx, { accountId: account.id });
    const invoice = await createInvoice(ctx);
    const counterparty = await createCounterparty(ctx);
    for (const [entityType, entityId] of [['account', account.id], ['entry', entry.id], ['invoice', invoice.id], ['counterparty', counterparty.id]] as const) {
      const response = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.headers, payload: sampleNote({ entityType, entityId }) });
      assert.equal(response.statusCode, 201, `${entityType}: ${response.statusCode} ${response.body}`);
    }
    const wrongType = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.headers, payload: sampleNote({ entityType: 'invoice', entityId: account.id }) });
    assert.equal(wrongType.statusCode, 400, wrongType.body);
    entityIdIssue(wrongType.json());
    const total = await ctx.app.inject({ method: 'GET', url: '/notes', headers: ctx.headers });
    assert.equal(total.json().pagination.total, 4);
  });

  it('writes no note of a batch when one row points nowhere', async () => {
    const account = await createAccount(ctx);
    const batch = await ctx.app.inject({
      method: 'POST',
      url: '/notes/batch',
      headers: ctx.headers,
      payload: [sampleNote({ entityType: 'account', entityId: account.id }), sampleNote({ entityType: 'account', entityId: missingId })],
    });
    assert.equal(batch.statusCode, 400, batch.body);
    entityIdIssue(batch.json());
    const total = await ctx.app.inject({ method: 'GET', url: '/notes', headers: ctx.headers });
    assert.equal(total.json().pagination.total, 0, 'the batch was rolled back');
  });
});

describe('finding 4: no throttling of writes or of key guessing', () => {
  let db: Database | undefined;
  let clock: ManualClock;
  let app: LedgerApp;
  let headers: Record<string, string>;

  async function start(rateLimit: { writesPerMinute: number; failedAuthPerMinute: number }): Promise<void> {
    db = openMemoryDatabase();
    clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
    app = buildApp({ db, clock, logger: silentLogger, rateLimit });
    await app.ready();
    headers = { 'x-api-key': app.repos.apiKeys.issue('t', 'admin').secret };
  }

  afterEach(async () => {
    if (db) {
      await app.close();
      db.close();
      db = undefined;
    }
  });

  it('limits writes per key per minute with the catalogue code and headers, never reads, and resets with the window', async () => {
    await start({ writesPerMinute: 3, failedAuthPerMinute: 100 });
    const first = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'A', type: 'asset' } });
    assert.equal(first.statusCode, 201);
    assert.equal(first.headers['ratelimit-limit'], '3');
    assert.equal(first.headers['ratelimit-remaining'], '2');
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'B', type: 'asset' } })).statusCode, 201);
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'C', type: 'asset' } })).statusCode, 201);
    const fourth = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'D', type: 'asset' } });
    assert.equal(fourth.statusCode, 429);
    assert.equal(fourth.json().error.code, 'rate_limited');
    assert.equal(fourth.headers['retry-after'], '60');
    assert.equal(fourth.headers['ratelimit-remaining'], '0');
    const notWritten = await app.inject({ method: 'GET', url: '/accounts?limit=100', headers });
    assert.equal(notWritten.json().pagination.total, 3);
    for (let i = 0; i < 10; i++) {
      assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers })).statusCode, 200);
    }
    clock.advance(60_000);
    const fresh = await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'D', type: 'asset' } });
    assert.equal(fresh.statusCode, 201);
    assert.equal(fresh.headers['ratelimit-remaining'], '2');
  });

  it('keeps one budget per key: another key is not affected, nor is a key by a forged key that ends the same way', async () => {
    await start({ writesPerMinute: 2, failedAuthPerMinute: 100 });
    const other = { 'x-api-key': app.repos.apiKeys.issue('o', 'operator').secret };
    const forged = { 'x-api-key': `xx_${'0'.repeat(20)}${headers['x-api-key']!.slice(-12)}` };
    for (let i = 0; i < 5; i++) {
      const guess = await app.inject({ method: 'POST', url: '/accounts', headers: forged, payload: { name: `F${i}`, type: 'asset' } });
      assert.equal(guess.statusCode, 401);
    }
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'A', type: 'asset' } })).statusCode, 201, 'a forged key consumed the real budget');
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'B', type: 'asset' } })).statusCode, 201);
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'C', type: 'asset' } })).statusCode, 429);
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers: other, payload: { name: 'O', type: 'asset' } })).statusCode, 201);
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers: other, payload: { name: 'P', type: 'asset' } })).statusCode, 201);
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers: other, payload: { name: 'Q', type: 'asset' } })).statusCode, 429);
  });

  it('throttles failed authentication per client address and leaves valid keys from that address alone', async () => {
    await start({ writesPerMinute: 100, failedAuthPerMinute: 2 });
    const bad = { 'x-api-key': 'lk_not-a-real-key' };
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: bad })).statusCode, 401);
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'lk_another-guess' } })).statusCode, 401);
    const third = await app.inject({ method: 'GET', url: '/accounts', headers: bad });
    assert.equal(third.statusCode, 429, third.body);
    assert.equal(third.json().error.code, 'rate_limited');
    assert.ok(Number(third.headers['retry-after']) >= 1);
    const noKey = await app.inject({ method: 'POST', url: '/accounts', payload: { name: 'A', type: 'asset' } });
    assert.equal(noKey.statusCode, 429, 'a request without a key is a failed authentication too');
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers })).statusCode, 200, 'a valid key is throttled by guesses');
    assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: 'A', type: 'asset' } })).statusCode, 201);
    const elsewhere = await app.inject({ method: 'GET', url: '/accounts', headers: bad, remoteAddress: '10.9.8.7' });
    assert.equal(elsewhere.statusCode, 401, 'another address has its own budget');
    clock.advance(60_000);
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: bad })).statusCode, 401, 'the window reset');
  });

  it('never limits the public routes', async () => {
    await start({ writesPerMinute: 1, failedAuthPerMinute: 1 });
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'lk_guess' } })).statusCode, 401);
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'lk_guess' } })).statusCode, 429);
    for (let i = 0; i < 20; i++) {
      assert.equal((await app.inject({ method: 'GET', url: '/health' })).statusCode, 200);
      assert.equal((await app.inject({ method: 'GET', url: '/openapi.json' })).statusCode, 200);
    }
  });

  it('[keeps] is off when the app is built without a limit, as the tests build it', async () => {
    const ctx = await createTestApp();
    try {
      for (let i = 0; i < 12; i++) {
        const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: { name: `A${i}`, type: 'asset' } });
        assert.equal(response.statusCode, 201);
        assert.equal(response.headers['ratelimit-remaining'], undefined);
      }
      for (let i = 0; i < 12; i++) {
        assert.equal((await ctx.app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': `lk_guess${i}` } })).statusCode, 401);
      }
    } finally {
      await ctx.close();
    }
  });

  it('reads the production limits from the environment with the documented defaults', () => {
    const defaults = loadConfig({});
    assert.deepEqual(defaults.rateLimit, { writesPerMinute: 120, failedAuthPerMinute: 20 });
    const custom = loadConfig({ RATE_LIMIT_WRITES_PER_MINUTE: '5', RATE_LIMIT_FAILED_AUTH_PER_MINUTE: '0' });
    assert.deepEqual(custom.rateLimit, { writesPerMinute: 5, failedAuthPerMinute: 0 });
    assert.throws(() => loadConfig({ RATE_LIMIT_WRITES_PER_MINUTE: 'many' }), /RATE_LIMIT_WRITES_PER_MINUTE/);
  });

  it('treats a limit of zero as off for that limit alone', async () => {
    await start({ writesPerMinute: 0, failedAuthPerMinute: 1 });
    for (let i = 0; i < 8; i++) {
      assert.equal((await app.inject({ method: 'POST', url: '/accounts', headers, payload: { name: `A${i}`, type: 'asset' } })).statusCode, 201);
    }
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'lk_guess' } })).statusCode, 401);
    assert.equal((await app.inject({ method: 'GET', url: '/accounts', headers: { 'x-api-key': 'lk_guess' } })).statusCode, 429);
  });
});
