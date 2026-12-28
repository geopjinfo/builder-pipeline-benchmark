import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createAccount, createAttachment, createBudget, createCategory, createCounterparty, createEntry, createExchangeRate, createInvoice,
  createNote, createPayment, createStatement, createTag, createTestApp, createWebhook, type TestContext,
} from '../test/helpers.js';

interface Row { id: string }

/** The modules whose audit or event coverage is incomplete today, with one patchable field each. */
const modules: { key: string; entity: string; create: (ctx: TestContext) => Promise<Row>; patch: Record<string, unknown> }[] = [
  { key: 'categories', entity: 'category', create: (ctx) => createCategory(ctx), patch: { name: 'Renamed category' } },
  { key: 'counterparties', entity: 'counterparty', create: (ctx) => createCounterparty(ctx), patch: { name: 'Renamed counterparty' } },
  { key: 'tags', entity: 'tag', create: (ctx) => createTag(ctx), patch: { name: 'renamed-tag' } },
  { key: 'notes', entity: 'note', create: (ctx) => createNote(ctx), patch: { body: 'Edited body' } },
  { key: 'attachments', entity: 'attachment', create: (ctx) => createAttachment(ctx), patch: { fileName: 'renamed.pdf' } },
  { key: 'budgets', entity: 'budget', create: (ctx) => createBudget(ctx), patch: { note: 'Edited budget' } },
  { key: 'entries', entity: 'entry', create: (ctx) => createEntry(ctx), patch: { memo: 'Edited memo' } },
  { key: 'exchange-rates', entity: 'exchange-rate', create: (ctx) => createExchangeRate(ctx), patch: { source: 'edited' } },
  { key: 'statements', entity: 'statement', create: (ctx) => createStatement(ctx), patch: { note: 'Edited statement' } },
  { key: 'webhooks', entity: 'webhook', create: (ctx) => createWebhook(ctx), patch: { description: 'Edited webhook' } },
];

interface AuditRow { action: string; entityType: string; entityId: string; before: unknown; after: unknown; requestId: string | null; actorKind: string; actorId: string }
interface EventRow { name: string; entityType: string; entityId: string; payload: unknown }

async function audit(ctx: TestContext, entity: string, id: string): Promise<AuditRow[]> {
  const response = await ctx.app.inject({ method: 'GET', url: `/audit/${entity}/${id}`, headers: ctx.headers });
  assert.equal(response.statusCode, 200);
  return response.json().data as AuditRow[];
}

async function events(ctx: TestContext, entity: string, id: string): Promise<EventRow[]> {
  const response = await ctx.app.inject({ method: 'GET', url: `/events/for/${entity}/${id}`, headers: ctx.headers });
  assert.equal(response.statusCode, 200);
  return response.json().data as EventRow[];
}

describe('every mutation records an audit row and publishes an event', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('records <entity>.created with the row as after, and publishes it, in every module', async () => {
    const missing: string[] = [];
    for (const m of modules) {
      const row = await m.create(ctx);
      const rows = (await audit(ctx, m.entity, row.id)).filter((r) => r.action === `${m.entity}.created`);
      if (rows.length !== 1) missing.push(`${m.key}: audit`);
      else {
        assert.deepEqual(rows[0]!.after, row, `${m.key}: after`);
        assert.equal(rows[0]!.before, null, `${m.key}: before`);
        assert.equal(rows[0]!.actorKind, 'api-key', `${m.key}: actor`);
      }
      const published = (await events(ctx, m.entity, row.id)).filter((e) => e.name === `${m.entity}.created`);
      if (published.length !== 1) missing.push(`${m.key}: event`);
      else assert.deepEqual(published[0]!.payload, row, `${m.key}: payload`);
    }
    assert.deepEqual(missing, []);
  });

  it('records <entity>.updated with before and after, and publishes the row after the change, in every module', async () => {
    const missing: string[] = [];
    for (const m of modules) {
      const row = await m.create(ctx);
      const response = await ctx.app.inject({ method: 'PATCH', url: `/${m.key}/${row.id}`, headers: ctx.headers, payload: m.patch });
      assert.equal(response.statusCode, 200, `${m.key}: ${response.body}`);
      const after = response.json();
      const rows = (await audit(ctx, m.entity, row.id)).filter((r) => r.action === `${m.entity}.updated`);
      if (rows.length !== 1) missing.push(`${m.key}: audit`);
      else {
        assert.deepEqual(rows[0]!.before, row, `${m.key}: before`);
        assert.deepEqual(rows[0]!.after, after, `${m.key}: after`);
        assert.equal(rows[0]!.requestId, response.headers['x-request-id'], `${m.key}: requestId`);
      }
      const published = (await events(ctx, m.entity, row.id)).filter((e) => e.name === `${m.entity}.updated`);
      if (published.length !== 1) missing.push(`${m.key}: event`);
      else assert.deepEqual(published[0]!.payload, after, `${m.key}: payload`);
    }
    assert.deepEqual(missing, []);
  });

  it('records <entity>.deleted with before, and publishes { id }, in every module', async () => {
    const missing: string[] = [];
    for (const m of modules) {
      const row = await m.create(ctx);
      const response = await ctx.app.inject({ method: 'DELETE', url: `/${m.key}/${row.id}`, headers: ctx.headers });
      assert.equal(response.statusCode, 204, `${m.key}: ${response.body}`);
      const rows = (await audit(ctx, m.entity, row.id)).filter((r) => r.action === `${m.entity}.deleted`);
      if (rows.length !== 1) missing.push(`${m.key}: audit`);
      else {
        assert.deepEqual(rows[0]!.before, row, `${m.key}: before`);
        assert.equal(rows[0]!.after, null, `${m.key}: after`);
      }
      const published = (await events(ctx, m.entity, row.id)).filter((e) => e.name === `${m.entity}.deleted`);
      if (published.length !== 1) missing.push(`${m.key}: event`);
      else assert.deepEqual(published[0]!.payload, { id: row.id }, `${m.key}: payload`);
    }
    assert.deepEqual(missing, []);
  });

  it('records one created row and one event per item of a batch, inside the same request', async () => {
    const response = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: ctx.headers, payload: [{ name: 'b1' }, { name: 'b2' }, { name: 'b3' }] });
    assert.equal(response.statusCode, 201);
    const created = response.json().data as Row[];
    assert.equal(created.length, 3);
    for (const tag of created) {
      const rows = await audit(ctx, 'tag', tag.id);
      assert.deepEqual(rows.map((r) => r.action), ['tag.created']);
      assert.equal(rows[0]!.requestId, response.headers['x-request-id']);
      assert.deepEqual((await events(ctx, 'tag', tag.id)).map((e) => e.name), ['tag.created']);
    }
  });

  it('records tag.attached and tag.detached on the tag, with the pair as after and before', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers })).statusCode, 201);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers })).statusCode, 204);
    const rows = await audit(ctx, 'tag', tag.id);
    const attached = rows.find((r) => r.action === 'tag.attached');
    const detached = rows.find((r) => r.action === 'tag.detached');
    assert.ok(attached, 'tag.attached audit row');
    assert.ok(detached, 'tag.detached audit row');
    assert.deepEqual(attached.after, { tagId: tag.id, entryId: entry.id });
    assert.deepEqual(detached.before, { tagId: tag.id, entryId: entry.id });
    const names = (await events(ctx, 'tag', tag.id)).map((e) => e.name);
    assert.deepEqual(names.filter((n) => n !== 'tag.created'), ['tag.attached', 'tag.detached']);
    const payload = (await events(ctx, 'tag', tag.id)).find((e) => e.name === 'tag.attached')?.payload;
    assert.deepEqual(payload, { tagId: tag.id, entryId: entry.id });
  });

  it('publishes <entity>.<status> when a statement is closed', async () => {
    const statement = await createStatement(ctx);
    const response = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/close`, headers: ctx.headers });
    assert.equal(response.statusCode, 200, response.body);
    const closed = response.json();
    assert.equal(closed.status, 'closed');
    const published = (await events(ctx, 'statement', statement.id)).filter((e) => e.name === 'statement.closed');
    assert.equal(published.length, 1);
    assert.deepEqual(published[0]!.payload, closed);
    assert.equal((await audit(ctx, 'statement', statement.id)).filter((r) => r.action === 'statement.closed').length, 1);
  });

  it('records invoice.paid and publishes it only when a settled payment completes the invoice', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 1000 });
    const payment = await createPayment(ctx, { invoiceId: invoice.id, amountCents: 1000 });
    const before = (await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json();
    assert.equal(before.status, 'issued');
    const settle = await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });
    assert.equal(settle.statusCode, 200, settle.body);
    const after = (await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json();
    assert.equal(after.status, 'paid');
    const rows = (await audit(ctx, 'invoice', invoice.id)).filter((r) => r.action === 'invoice.paid');
    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0]!.before, before);
    assert.deepEqual(rows[0]!.after, after);
    assert.equal(rows[0]!.requestId, settle.headers['x-request-id']);
    const published = (await events(ctx, 'invoice', invoice.id)).filter((e) => e.name === 'invoice.paid');
    assert.equal(published.length, 1);
    assert.deepEqual(published[0]!.payload, after);

    // a partial settlement leaves the invoice issued and records nothing on it
    const partial = await createInvoice(ctx, { totalCents: 1000 });
    const half = await createPayment(ctx, { invoiceId: partial.id, amountCents: 400 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${half.id}/settle`, headers: ctx.headers })).statusCode, 200);
    assert.equal((await audit(ctx, 'invoice', partial.id)).filter((r) => r.action === 'invoice.paid').length, 0);
    assert.equal((await events(ctx, 'invoice', partial.id)).filter((e) => e.name === 'invoice.paid').length, 0);
  });

  it('every business module service records audit rows and publishes events', () => {
    const dir = fileURLToPath(new URL('../src/modules/', import.meta.url));
    const silent: string[] = [];
    for (const module of readdirSync(dir)) {
      if (module === 'api-keys') continue;
      let source: string;
      try {
        source = readFileSync(`${dir}${module}/service.ts`, 'utf8');
      } catch {
        continue;
      }
      if (!source.includes('audit.record(')) silent.push(`${module}: no audit`);
      if (!source.includes('events.publish(')) silent.push(`${module}: no events`);
    }
    assert.deepEqual(silent, []);
  });
});
