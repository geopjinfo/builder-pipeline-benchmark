import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  createAccount,
  createCounterparty,
  createEntry,
  createInvoice,
  createPayment,
  createReconciliation,
  createRecurringRule,
  createStatement,
  createTestApp,
  createTransfer,
  sampleAttachment,
  sampleNote,
  type TestContext,
} from '../test/helpers.js';

type Row = Record<string, any>;

const headers = (ctx: TestContext) => ctx.headers;

async function get(ctx: TestContext, url: string): Promise<Row> {
  const response = await ctx.app.inject({ method: 'GET', url, headers: headers(ctx) });
  assert.equal(response.statusCode, 200, `${url}: ${response.body}`);
  return response.json() as Row;
}

async function post(ctx: TestContext, url: string, payload?: unknown) {
  return ctx.app.inject({ method: 'POST', url, headers: headers(ctx), payload });
}

/** An issued invoice of `totalCents` with a USD account to pay it from. */
async function issuedInvoice(ctx: TestContext, totalCents: number): Promise<{ invoice: Row; account: Row }> {
  const invoice = await createInvoice(ctx, { totalCents });
  assert.equal((await post(ctx, `/invoices/${invoice.id}/issue`)).statusCode, 200);
  const account = await createAccount(ctx);
  return { invoice, account };
}

async function pay(ctx: TestContext, invoiceId: string, accountId: string, amountCents: number) {
  return post(ctx, '/payments', { invoiceId, accountId, amountCents, paidOn: '2024-06-10', method: 'transfer' });
}

describe('integrity: a reconciliation follows the ledger', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses to complete a reconciliation whose difference is not zero', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 1000, occurredAt: '2024-05-01' });
    const open = await createReconciliation(ctx, { accountId: account.id, asOf: '2024-05-31', expectedCents: 1500 });
    assert.equal(open.status, 'open');
    const refused = await post(ctx, `/reconciliations/${open.id}/complete`);
    assert.equal(refused.statusCode, 409, refused.body);
    assert.equal(refused.json().error.code, 'invalid_transition');
    assert.deepEqual([refused.json().error.details.from, refused.json().error.details.to], ['open', 'completed']);
    assert.equal((await get(ctx, `/reconciliations/${open.id}`)).status, 'open');

    const matched = await createReconciliation(ctx, { accountId: account.id, asOf: '2024-05-31', expectedCents: 1000 });
    assert.equal(matched.status, 'matched');
    const completed = await post(ctx, `/reconciliations/${matched.id}/complete`);
    assert.equal(completed.statusCode, 200, completed.body);
    assert.equal(completed.json().status, 'completed');
  });

  it('shows the ledger as it is now while the reconciliation is not completed', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 1000, occurredAt: '2024-05-01' });
    const rec = await createReconciliation(ctx, { accountId: account.id, asOf: '2024-05-31', expectedCents: 1000 });
    assert.equal(rec.status, 'matched');

    const late = await createEntry(ctx, { accountId: account.id, amountCents: -300, occurredAt: '2024-05-20' });
    let current = await get(ctx, `/reconciliations/${rec.id}`);
    assert.deepEqual([current.status, current.actualCents, current.differenceCents], ['open', 700, 300], 'a new entry inside the window reopens it');
    const listed = (await get(ctx, `/reconciliations?accountId=${account.id}`)).data as Row[];
    assert.deepEqual([listed[0].status, listed[0].actualCents], ['open', 700], 'the list agrees with the single read');

    await createEntry(ctx, { accountId: account.id, amountCents: 500, occurredAt: '2024-06-02' });
    current = await get(ctx, `/reconciliations/${rec.id}`);
    assert.equal(current.actualCents, 700, 'an entry after the date is not counted');

    const moved = await ctx.app.inject({ method: 'PATCH', url: `/entries/${late.id}`, headers: ctx.headers, payload: { occurredAt: '2024-06-05' } });
    assert.equal(moved.statusCode, 200, moved.body);
    current = await get(ctx, `/reconciliations/${rec.id}`);
    assert.deepEqual([current.status, current.actualCents, current.differenceCents], ['matched', 1000, 0], 'moving the entry out of the window matches it again');

    const other = await createAccount(ctx);
    await createTransfer(ctx, { fromAccountId: account.id, toAccountId: other.id, amountCents: 100, occurredAt: '2024-05-15' });
    current = await get(ctx, `/reconciliations/${rec.id}`);
    assert.deepEqual([current.status, current.actualCents], ['open', 900], 'a transfer out of the account counts');
  });

  it('freezes a completed reconciliation: the ledger may move on, the row does not', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 1000, occurredAt: '2024-05-01' });
    const rec = await createReconciliation(ctx, { accountId: account.id, asOf: '2024-05-31', expectedCents: 1000 });
    assert.equal((await post(ctx, `/reconciliations/${rec.id}/complete`)).statusCode, 200);

    await createEntry(ctx, { accountId: account.id, amountCents: -400, occurredAt: '2024-05-10' });
    const frozen = await get(ctx, `/reconciliations/${rec.id}`);
    assert.deepEqual([frozen.status, frozen.actualCents, frozen.differenceCents], ['completed', 1000, 0]);

    const updated = await ctx.app.inject({ method: 'PATCH', url: `/reconciliations/${rec.id}`, headers: ctx.headers, payload: { note: 'late edit' } });
    assert.equal(updated.statusCode, 409, updated.body);
    assert.equal(updated.json().error.code, 'invalid_transition');
    const deleted = await ctx.app.inject({ method: 'DELETE', url: `/reconciliations/${rec.id}`, headers: ctx.headers });
    assert.equal(deleted.statusCode, 409, deleted.body);
    assert.equal(deleted.json().error.code, 'invalid_transition');
    const refreshed = await post(ctx, `/reconciliations/${rec.id}/refresh`);
    assert.equal(refreshed.statusCode, 409);
    assert.equal((await get(ctx, `/reconciliations/${rec.id}`)).note, null);
  });

  it('[keeps] an open reconciliation can still be edited, refreshed and deleted', async () => {
    const rec = await createReconciliation(ctx, { expectedCents: 1000 });
    assert.equal(rec.status, 'open');
    const updated = await ctx.app.inject({ method: 'PATCH', url: `/reconciliations/${rec.id}`, headers: ctx.headers, payload: { note: 'checking' } });
    assert.equal(updated.statusCode, 200, updated.body);
    assert.equal((await post(ctx, `/reconciliations/${rec.id}/refresh`)).statusCode, 200);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/reconciliations/${rec.id}`, headers: ctx.headers })).statusCode, 204);
  });
});

describe('integrity: a pending payment reserves what it promises', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses pending payments that together exceed the total, and says how much is left', async () => {
    const { invoice, account } = await issuedInvoice(ctx, 10000);
    assert.equal((await pay(ctx, invoice.id, account.id, 6000)).statusCode, 201);
    const second = await pay(ctx, invoice.id, account.id, 5000);
    assert.equal(second.statusCode, 422, second.body);
    assert.equal(second.json().error.code, 'amount_exceeds_balance');
    assert.deepEqual(second.json().error.details, { remainingCents: 4000, amountCents: 5000 });
    assert.equal((await pay(ctx, invoice.id, account.id, 4000)).statusCode, 201);
    const third = await pay(ctx, invoice.id, account.id, 1);
    assert.equal(third.statusCode, 422);
    assert.equal(third.json().error.details.remainingCents, 0);
  });

  it('reports pending money on the balance and keeps outstanding as what nobody has promised yet', async () => {
    const { invoice, account } = await issuedInvoice(ctx, 10000);
    const first = (await pay(ctx, invoice.id, account.id, 6000)).json();
    let balance = await get(ctx, `/invoices/${invoice.id}/balance`);
    assert.deepEqual(balance, { invoiceId: invoice.id, currency: 'USD', status: 'issued', totalCents: 10000, paidCents: 0, pendingCents: 6000, outstandingCents: 4000 });
    assert.equal((await post(ctx, `/payments/${first.id}/settle`)).statusCode, 200);
    balance = await get(ctx, `/invoices/${invoice.id}/balance`);
    assert.deepEqual([balance.paidCents, balance.pendingCents, balance.outstandingCents], [6000, 0, 4000]);
  });

  it('frees the amount when a pending payment fails or is deleted', async () => {
    const { invoice, account } = await issuedInvoice(ctx, 10000);
    const failing = (await pay(ctx, invoice.id, account.id, 6000)).json();
    assert.equal((await post(ctx, `/payments/${failing.id}/fail`)).statusCode, 200);
    let balance = await get(ctx, `/invoices/${invoice.id}/balance`);
    assert.deepEqual([balance.pendingCents, balance.outstandingCents], [0, 10000]);

    const dropped = (await pay(ctx, invoice.id, account.id, 7000)).json();
    assert.equal((await pay(ctx, invoice.id, account.id, 4000)).statusCode, 422);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/payments/${dropped.id}`, headers: ctx.headers })).statusCode, 204);
    assert.equal((await pay(ctx, invoice.id, account.id, 10000)).statusCode, 201);
    balance = await get(ctx, `/invoices/${invoice.id}/balance`);
    assert.deepEqual([balance.pendingCents, balance.outstandingCents], [10000, 0]);
  });

  it('refuses to delete a settled payment, whose entry is on the books', async () => {
    const { invoice, account } = await issuedInvoice(ctx, 10000);
    const payment = (await pay(ctx, invoice.id, account.id, 10000)).json();
    assert.equal((await post(ctx, `/payments/${payment.id}/settle`)).statusCode, 200);
    const deleted = await ctx.app.inject({ method: 'DELETE', url: `/payments/${payment.id}`, headers: ctx.headers });
    assert.equal(deleted.statusCode, 409, deleted.body);
    assert.equal(deleted.json().error.code, 'invalid_transition');
    assert.equal(deleted.json().error.details.from, 'settled');
    assert.equal((await get(ctx, `/payments/${payment.id}`)).status, 'settled');
    assert.equal((await get(ctx, `/accounts/${account.id}/balance`)).balanceCents, 10000);
  });

  it('[keeps] a payment that fits is accepted and settles as before', async () => {
    const { invoice, account } = await issuedInvoice(ctx, 10000);
    const payment = (await pay(ctx, invoice.id, account.id, 10000)).json();
    assert.equal(payment.status, 'pending');
    assert.equal((await post(ctx, `/payments/${payment.id}/settle`)).statusCode, 200);
    assert.equal((await get(ctx, `/invoices/${invoice.id}`)).status, 'paid');
    assert.equal((await get(ctx, `/accounts/${account.id}/balance`)).balanceCents, 10000);
  });
});

describe('integrity: money and rows that point at each other', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('deleting a transfer takes its two entries off the books', async () => {
    const from = await createAccount(ctx);
    const to = await createAccount(ctx);
    await createEntry(ctx, { accountId: from.id, amountCents: 5000 });
    const transfer = await createTransfer(ctx, { fromAccountId: from.id, toAccountId: to.id, amountCents: 2000 });
    assert.deepEqual([(await get(ctx, `/accounts/${from.id}/balance`)).balanceCents, (await get(ctx, `/accounts/${to.id}/balance`)).balanceCents], [3000, 2000]);

    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/transfers/${transfer.id}`, headers: ctx.headers })).statusCode, 204);
    assert.deepEqual([(await get(ctx, `/accounts/${from.id}/balance`)).balanceCents, (await get(ctx, `/accounts/${to.id}/balance`)).balanceCents], [5000, 0]);
    assert.equal((await get(ctx, `/accounts/${to.id}/balance`)).entryCount, 0);
    for (const entryId of [transfer.debitEntryId, transfer.creditEntryId]) {
      const lookup = await ctx.app.inject({ method: 'GET', url: `/entries/${entryId}`, headers: ctx.headers });
      assert.equal(lookup.statusCode, 404, 'the entry is gone');
    }
    const trail = ctx.app.audit.forEntity('transfer', transfer.id).map((row: Row) => row.action);
    assert.deepEqual(trail, ['transfer.created', 'transfer.deleted']);
  });

  it('deleting a transfer whose source would go negative without it is still a delete of both entries', async () => {
    const from = await createAccount(ctx, { allowNegative: false });
    const to = await createAccount(ctx);
    await createEntry(ctx, { accountId: from.id, amountCents: 1000, occurredAt: '2024-05-01' });
    const transfer = await createTransfer(ctx, { fromAccountId: from.id, toAccountId: to.id, amountCents: 1000 });
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/transfers/${transfer.id}`, headers: ctx.headers })).statusCode, 204);
    assert.deepEqual([(await get(ctx, `/accounts/${from.id}/balance`)).balanceCents, (await get(ctx, `/accounts/${to.id}/balance`)).balanceCents], [1000, 0]);
  });

  it('refuses to delete an account that other rows point at, with one count per kind', async () => {
    const account = await createAccount(ctx);
    const other = await createAccount(ctx);
    await createStatement(ctx, { accountId: account.id });
    await createRecurringRule(ctx, { accountId: account.id });
    await createReconciliation(ctx, { accountId: account.id, asOf: '2024-05-31' });
    await createTransfer(ctx, { fromAccountId: other.id, toAccountId: account.id, amountCents: 100 });
    await createTransfer(ctx, { fromAccountId: account.id, toAccountId: other.id, amountCents: 50 });
    const { invoice } = await issuedInvoice(ctx, 1000);
    assert.equal((await pay(ctx, invoice.id, account.id, 1000)).statusCode, 201);

    const refused = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(refused.statusCode, 409, refused.body);
    assert.equal(refused.json().error.code, 'has_dependents');
    assert.deepEqual(refused.json().error.details, { entries: 2, statements: 1, payments: 1, transfers: 2, recurringRules: 1, reconciliations: 1 });
    assert.equal((await get(ctx, `/accounts/${account.id}`)).id, account.id);
  });

  it('refuses to delete an account referenced by rows that are not entries, without a server error', async () => {
    const cases: Array<[string, (accountId: string) => Promise<unknown>]> = [
      ['statements', (accountId) => createStatement(ctx, { accountId })],
      ['recurringRules', (accountId) => createRecurringRule(ctx, { accountId })],
      ['reconciliations', (accountId) => createReconciliation(ctx, { accountId, asOf: '2024-05-31' })],
      ['payments', async (accountId) => {
        const { invoice } = await issuedInvoice(ctx, 500);
        assert.equal((await pay(ctx, invoice.id, accountId, 500)).statusCode, 201);
      }],
    ];
    for (const [label, make] of cases) {
      const account = await createAccount(ctx);
      await make(account.id);
      const refused = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
      assert.equal(refused.statusCode, 409, `${label}: ${refused.body}`);
      assert.equal(refused.json().error.code, 'has_dependents', label);
      assert.equal(refused.json().error.details[label], 1, label);
    }
  });

  it('[keeps] an account nothing points at is deleted, and one with entries is refused with the count', async () => {
    const empty = await createAccount(ctx);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/accounts/${empty.id}`, headers: ctx.headers })).statusCode, 204);
    const used = await createAccount(ctx);
    await createEntry(ctx, { accountId: used.id });
    const refused = await ctx.app.inject({ method: 'DELETE', url: `/accounts/${used.id}`, headers: ctx.headers });
    assert.equal(refused.statusCode, 409);
    assert.deepEqual(refused.json().error.details, { entries: 1 });
  });
});

describe('integrity: attachments and notes point at rows that exist', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  const missing = '00000000-0000-4000-8000-00000000dead';

  async function targets(): Promise<Record<string, string>> {
    const account = await createAccount(ctx);
    const entry = await createEntry(ctx, { accountId: account.id });
    const counterparty = await createCounterparty(ctx);
    const invoice = await createInvoice(ctx, { counterpartyId: counterparty.id });
    const payment = await createPayment(ctx, { accountId: account.id });
    return { account: account.id, entry: entry.id, counterparty: counterparty.id, invoice: invoice.id, payment: payment.id };
  }

  it('refuses an attachment or a note whose target does not exist, naming the field', async () => {
    for (const [url, sample, types] of [
      ['/attachments', sampleAttachment, ['entry', 'invoice', 'payment', 'counterparty']],
      ['/notes', sampleNote, ['account', 'entry', 'invoice', 'counterparty']],
    ] as const) {
      for (const entityType of types) {
        const response = await post(ctx, url, sample({ entityType, entityId: missing }));
        assert.equal(response.statusCode, 400, `${url} ${entityType}: ${response.body}`);
        assert.equal(response.json().error.code, 'validation_error');
        assert.ok(response.json().error.details.some((issue: Row) => issue.path === 'entityId'), `${url} ${entityType} names entityId`);
      }
    }
  });

  it('[keeps] accepts an attachment or a note for every target kind that exists', async () => {
    const ids = await targets();
    for (const entityType of ['entry', 'invoice', 'payment', 'counterparty'] as const) {
      const response = await post(ctx, '/attachments', sampleAttachment({ entityType, entityId: ids[entityType] }));
      assert.equal(response.statusCode, 201, `attachment ${entityType}: ${response.body}`);
    }
    for (const entityType of ['account', 'entry', 'invoice', 'counterparty'] as const) {
      const response = await post(ctx, '/notes', sampleNote({ entityType, entityId: ids[entityType] }));
      assert.equal(response.statusCode, 201, `note ${entityType}: ${response.body}`);
    }
  });

  it('a batch with one dangling target writes nothing', async () => {
    const ids = await targets();
    const batch = await post(ctx, '/notes/batch', [
      sampleNote({ entityType: 'account', entityId: ids.account, body: 'first' }),
      sampleNote({ entityType: 'entry', entityId: missing, body: 'second' }),
    ]);
    assert.equal(batch.statusCode, 400, batch.body);
    const listed = await get(ctx, '/notes');
    assert.equal(listed.data.length, 0, JSON.stringify(listed));
  });
});
