import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  createAccount,
  createAttachment,
  createBudget,
  createCategory,
  createCounterparty,
  createEntry,
  createExchangeRate,
  createInvoice,
  createNote,
  createPayment,
  createRecurringRule,
  createStatement,
  createTag,
  createTestApp,
  createTransfer,
  createWebhook,
  type TestContext,
} from '../test/helpers.js';

type Row = { id: string } & Record<string, unknown>;
type AuditRow = { action: string; before: unknown; after: unknown; requestId: string | null; actorId: string };
type Event = { name: string; payload: unknown; entityType: string; entityId: string };

async function auditOf(ctx: TestContext, entityType: string, id: string): Promise<AuditRow[]> {
  const response = await ctx.app.inject({ method: 'GET', url: `/audit/${entityType}/${id}`, headers: ctx.headers });
  assert.equal(response.statusCode, 200, response.body);
  return response.json().data as AuditRow[];
}

async function eventsOf(ctx: TestContext, entityType: string, id: string): Promise<Event[]> {
  const response = await ctx.app.inject({ method: 'GET', url: `/events/for/${entityType}/${id}`, headers: ctx.headers });
  assert.equal(response.statusCode, 200, response.body);
  return response.json().data as Event[];
}

/** Every business module with the entity name its routes use, a creator, a change and the route prefix. */
const modules: Array<{ entity: string; route: string; create: (ctx: TestContext) => Promise<Row>; patch: Record<string, unknown> }> = [
  { entity: 'category', route: '/categories', create: (ctx) => createCategory(ctx), patch: { name: 'Renamed category' } },
  { entity: 'counterparty', route: '/counterparties', create: (ctx) => createCounterparty(ctx), patch: { name: 'Renamed counterparty' } },
  { entity: 'tag', route: '/tags', create: (ctx) => createTag(ctx), patch: { name: 'renamed-tag' } },
  { entity: 'attachment', route: '/attachments', create: (ctx) => createAttachment(ctx), patch: { fileName: 'renamed.pdf' } },
  { entity: 'note', route: '/notes', create: (ctx) => createNote(ctx), patch: { body: 'A changed note' } },
  { entity: 'budget', route: '/budgets', create: (ctx) => createBudget(ctx), patch: { amountCents: 777 } },
  { entity: 'entry', route: '/entries', create: (ctx) => createEntry(ctx), patch: { memo: 'changed' } },
  { entity: 'exchange-rate', route: '/exchange-rates', create: (ctx) => createExchangeRate(ctx), patch: { rateMicros: 912345 } },
  { entity: 'statement', route: '/statements', create: (ctx) => createStatement(ctx), patch: { note: 'changed' } },
  { entity: 'webhook', route: '/webhooks', create: (ctx) => createWebhook(ctx), patch: { description: 'changed' } },
];

const compliant: typeof modules = [
  { entity: 'account', route: '/accounts', create: (ctx) => createAccount(ctx), patch: { name: 'Renamed account' } },
  { entity: 'invoice', route: '/invoices', create: (ctx) => createInvoice(ctx), patch: { memo: 'changed' } },
  { entity: 'reconciliation', route: '/reconciliations', create: (ctx) => createReconciliationFor(ctx), patch: { note: 'changed' } },
  { entity: 'recurring-rule', route: '/recurring-rules', create: (ctx) => createRecurringRule(ctx), patch: { memo: 'changed' } },
  { entity: 'transfer', route: '/transfers', create: (ctx) => createTransfer(ctx), patch: { memo: 'changed' } },
];

async function createReconciliationFor(ctx: TestContext): Promise<Row> {
  const account = await createAccount(ctx);
  const statement = await createStatement(ctx, { accountId: account.id });
  const response = await ctx.app.inject({ method: 'POST', url: '/reconciliations', headers: ctx.headers, payload: { accountId: account.id, statementId: statement.id, asOf: '2024-05-31', expectedCents: 100 } });
  assert.equal(response.statusCode, 201, response.body);
  return response.json() as Row;
}

// `strict` compares the audit snapshots and event payloads with the API rows. The compliant modules only have to
// keep their actions, events, request ids and actors: a transfer links its entries after its created row is written.
async function lifecycle(ctx: TestContext, m: (typeof modules)[number], strict = true): Promise<void> {
  const created = await m.create(ctx);
  const updated = await ctx.app.inject({ method: 'PATCH', url: `${m.route}/${created.id}`, headers: ctx.headers, payload: m.patch });
  assert.equal(updated.statusCode, 200, `${m.entity} update: ${updated.body}`);
  const deleted = await ctx.app.inject({ method: 'DELETE', url: `${m.route}/${created.id}`, headers: ctx.headers });
  assert.equal(deleted.statusCode, 204, `${m.entity} delete: ${deleted.body}`);

  const audit = await auditOf(ctx, m.entity, created.id);
  assert.deepEqual(audit.map((row) => row.action), [`${m.entity}.created`, `${m.entity}.updated`, `${m.entity}.deleted`], `${m.entity} audit actions`);
  if (strict) {
    assert.deepEqual(audit[0]?.after, created, `${m.entity}.created carries the row as after`);
    assert.deepEqual(audit[1]?.before, created, `${m.entity}.updated carries the row before`);
    assert.deepEqual(audit[1]?.after, updated.json(), `${m.entity}.updated carries the row after`);
    assert.deepEqual(audit[2]?.before, updated.json(), `${m.entity}.deleted carries the row before`);
  }
  for (const row of audit) {
    assert.ok(row.requestId, `${m.entity}: ${row.action} has no request id`);
    assert.ok(row.actorId, `${m.entity}: ${row.action} has no actor`);
  }

  const events = await eventsOf(ctx, m.entity, created.id);
  assert.deepEqual(events.map((event) => event.name), [`${m.entity}.created`, `${m.entity}.updated`, `${m.entity}.deleted`], `${m.entity} events`);
  if (strict) {
    assert.deepEqual(events[0]?.payload, created);
    assert.deepEqual(events[1]?.payload, updated.json());
  }
  assert.deepEqual(events[2]?.payload, { id: created.id });
}

describe('compliance: every change leaves an audit row and an event', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  for (const m of modules) {
    it(`${m.entity}: create, update and delete are audited and published`, async () => {
      await lifecycle(ctx, m);
    });
  }

  it('[keeps] the modules that already follow the rule still do', async () => {
    for (const m of compliant) {
      await lifecycle(ctx, m, false);
    }
  });

  it('a batch records one audit row and one event per row of the batch, inside one request', async () => {
    const batch = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: ctx.headers, payload: [{ name: 'batch-a' }, { name: 'batch-b' }, { name: 'batch-c' }] });
    assert.equal(batch.statusCode, 201, batch.body);
    const rows = batch.json().data as Row[];
    assert.equal(rows.length, 3);
    const requestIds = new Set<string | null>();
    for (const row of rows) {
      const audit = await auditOf(ctx, 'tag', row.id);
      assert.deepEqual(audit.map((a) => a.action), ['tag.created']);
      assert.deepEqual(audit[0]?.after, row);
      requestIds.add(audit[0]!.requestId);
      const events = await eventsOf(ctx, 'tag', row.id);
      assert.deepEqual(events.map((e) => e.name), ['tag.created']);
    }
    assert.equal(requestIds.size, 1, 'the three rows share the request id of the batch');
  });

  it('a transition publishes <entity>.<status> and is audited: closing a statement', async () => {
    const statement = await createStatement(ctx);
    const close = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/close`, headers: ctx.headers });
    assert.equal(close.statusCode, 200, close.body);
    const audit = await auditOf(ctx, 'statement', statement.id);
    assert.deepEqual(audit.map((row) => row.action), ['statement.created', 'statement.closed']);
    assert.equal((audit[1]?.before as Row).status, 'open');
    assert.equal((audit[1]?.after as Row).status, 'closed');
    const events = await eventsOf(ctx, 'statement', statement.id);
    assert.deepEqual(events.map((event) => event.name), ['statement.created', 'statement.closed']);
    assert.equal((events[1]?.payload as Row).status, 'closed');
  });

  it('a settlement that completes an invoice records and publishes invoice.paid; a partial one leaves the invoice alone', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 5000 });
    const account = await createAccount(ctx);
    const first = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 2000 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${first.id}/settle`, headers: ctx.headers })).statusCode, 200);
    let names = (await eventsOf(ctx, 'invoice', invoice.id)).map((e) => e.name);
    assert.deepEqual(names, ['invoice.created', 'invoice.issued'], 'a partial settlement publishes nothing on the invoice');
    const second = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 3000 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${second.id}/settle`, headers: ctx.headers })).statusCode, 200);
    const paid = await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers });
    assert.equal(paid.json().status, 'paid');
    names = (await eventsOf(ctx, 'invoice', invoice.id)).map((e) => e.name);
    assert.deepEqual(names, ['invoice.created', 'invoice.issued', 'invoice.paid']);
    const audit = await auditOf(ctx, 'invoice', invoice.id);
    const paidRow = audit.find((row) => row.action === 'invoice.paid');
    assert.ok(paidRow, 'invoice.paid is audited');
    assert.equal((paidRow?.before as Row).status, 'issued');
    assert.equal((paidRow?.after as Row).status, 'paid');
    assert.equal(audit.filter((row) => row.action === 'invoice.paid').length, 1);
  });
});

describe('compliance: an invoice is paid by payments, not by a request', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses to mark an invoice paid while settled payments do not cover its total', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 5000 });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers })).statusCode, 200);
    const bare = await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/pay`, headers: ctx.headers });
    assert.equal(bare.statusCode, 409, bare.body);
    assert.equal(bare.json().error.code, 'invalid_transition');
    const account = await createAccount(ctx);
    const pending = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 5000 });
    const withPending = await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/pay`, headers: ctx.headers });
    assert.equal(withPending.statusCode, 409, 'a pending payment does not count');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json().status, 'issued');
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${pending.id}/settle`, headers: ctx.headers })).statusCode, 200);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json().status, 'paid');
    const audit = await auditOf(ctx, 'invoice', invoice.id);
    assert.equal(audit.filter((row) => row.action === 'invoice.paid').length, 1);
  });
});

describe('compliance: the specific error codes', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('answers duplicate_name with the name when a name or number is taken', async () => {
    const cases: Array<[string, Record<string, unknown>, string]> = [
      ['/categories', { name: 'Taken category', kind: 'income' }, 'Taken category'],
      ['/counterparties', { name: 'Taken counterparty', kind: 'person' }, 'Taken counterparty'],
      ['/tags', { name: 'taken-tag' }, 'taken-tag'],
    ];
    for (const [route, payload, name] of cases) {
      assert.equal((await ctx.app.inject({ method: 'POST', url: route, headers: ctx.headers, payload })).statusCode, 201);
      const again = await ctx.app.inject({ method: 'POST', url: route, headers: ctx.headers, payload });
      assert.equal(again.statusCode, 409, `${route}: ${again.body}`);
      assert.equal(again.json().error.code, 'duplicate_name', route);
      assert.equal(again.json().error.details?.name, name, route);
    }
    const invoice = await createInvoice(ctx);
    const counterparty = await createCounterparty(ctx);
    const dupe = await ctx.app.inject({ method: 'POST', url: '/invoices', headers: ctx.headers, payload: { number: invoice.number, counterpartyId: counterparty.id, currency: 'USD', totalCents: 100, issuedOn: '2024-06-01', dueOn: '2024-06-30' } });
    assert.equal(dupe.statusCode, 409, dupe.body);
    assert.equal(dupe.json().error.code, 'duplicate_name');
    assert.equal(dupe.json().error.details?.name, invoice.number);
    const renamed = await ctx.app.inject({ method: 'PATCH', url: '/tags/' + (await createTag(ctx)).id, headers: ctx.headers, payload: { name: 'taken-tag' } });
    assert.equal(renamed.statusCode, 409);
    assert.equal(renamed.json().error.code, 'duplicate_name');
  });

  it('answers has_dependents with the counts when referenced rows block a delete', async () => {
    const category = await createCategory(ctx, { name: 'Referenced', kind: 'expense' });
    await createBudget(ctx, { categoryId: category.id });
    const counterparty = await createCounterparty(ctx);
    const invoice = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, counterpartyId: counterparty.id });
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 100 });
    for (const url of [`/categories/${category.id}`, `/counterparties/${counterparty.id}`, `/invoices/${invoice.id}`]) {
      const response = await ctx.app.inject({ method: 'DELETE', url, headers: ctx.headers });
      assert.equal(response.statusCode, 409, `${url}: ${response.body}`);
      assert.equal(response.json().error.code, 'has_dependents', url);
      const details = response.json().error.details as Record<string, number>;
      assert.ok(details && Object.values(details).some((count) => typeof count === 'number' && count > 0), `${url} details hold the counts: ${JSON.stringify(details)}`);
    }
  });
});

describe('compliance: a transfer honours the idempotency key', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function pair(): Promise<{ from: string; to: string }> {
    const from = await createAccount(ctx, { allowNegative: true });
    const to = await createAccount(ctx);
    return { from: from.id, to: to.id };
  }

  it('replays the first reply for the same key and body and moves the money once', async () => {
    const { from, to } = await pair();
    const payload = { fromAccountId: from, toAccountId: to, amountCents: 1200, occurredAt: '2024-06-01', memo: 'rent' };
    const headers = { ...ctx.headers, 'idempotency-key': 'transfer-1' };
    const first = await ctx.app.inject({ method: 'POST', url: '/transfers', headers, payload });
    assert.equal(first.statusCode, 201, first.body);
    const second = await ctx.app.inject({ method: 'POST', url: '/transfers', headers, payload });
    assert.equal(second.statusCode, 201, second.body);
    assert.equal(second.headers['idempotency-replayed'], 'true');
    assert.deepEqual(second.json(), first.json());
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/transfers', headers: ctx.headers })).json().pagination.total, 1);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${to}`, headers: ctx.headers })).json().pagination.total, 1);
    const plain = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload });
    assert.equal(plain.statusCode, 201, 'without a key every request is a new transfer');
    assert.equal(plain.headers['idempotency-replayed'], undefined);
  });

  it('refuses the same key with another body, and scopes keys per route', async () => {
    const { from, to } = await pair();
    const payload = { fromAccountId: from, toAccountId: to, amountCents: 1200, occurredAt: '2024-06-01' };
    const headers = { ...ctx.headers, 'idempotency-key': 'shared-key' };
    assert.equal((await ctx.app.inject({ method: 'POST', url: '/transfers', headers, payload })).statusCode, 201);
    const other = await ctx.app.inject({ method: 'POST', url: '/transfers', headers, payload: { ...payload, amountCents: 1300 } });
    assert.equal(other.statusCode, 422, other.body);
    assert.equal(other.json().error.code, 'idempotency_mismatch');
    const invoice = await createInvoice(ctx);
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers })).statusCode, 200);
    const payment = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload: { invoiceId: invoice.id, accountId: to, amountCents: 100, paidOn: '2024-06-10', method: 'transfer' } });
    assert.equal(payment.statusCode, 201, `the same key on another route is a new key: ${payment.body}`);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/transfers', headers: ctx.headers })).json().pagination.total, 1);
  });
});
