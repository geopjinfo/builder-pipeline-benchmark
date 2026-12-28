import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { errorCatalogue } from '../src/shared/errors.js';
import { createAccount, createEntry, createInvoice, createPayment, createRecurringRule, createStatement, createTestApp, createTransfer, sampleEntry, type TestContext } from '../test/helpers.js';

interface Statement { id: string; accountId: string; periodStart: string; periodEnd: string; status: string }

/** A closed statement for May 2024 on a fresh account. */
async function lockedMay(ctx: TestContext, accountOverrides: Record<string, unknown> = {}): Promise<{ accountId: string; statement: Statement }> {
  const account = await createAccount(ctx, { allowNegative: true, ...accountOverrides });
  const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
  const closed = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/close`, headers: ctx.headers });
  assert.equal(closed.statusCode, 200, closed.body);
  return { accountId: account.id, statement: closed.json() as Statement };
}

function expectLocked(response: { statusCode: number; json: () => any; body: string }, accountId: string, statement: Statement): void {
  assert.equal(response.statusCode, 409, response.body);
  assert.equal(response.json().error.code, 'period_locked');
  assert.deepEqual(response.json().error.details, { accountId, statementId: statement.id, periodStart: statement.periodStart, periodEnd: statement.periodEnd });
}

describe('a closed statement locks its period', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('adds period_locked to the catalogue and to ERROR_CODES.md', () => {
    assert.deepEqual((errorCatalogue as Record<string, { status: number }>)['period_locked']?.status, 409);
    const doc = readFileSync(fileURLToPath(new URL('../docs/ERROR_CODES.md', import.meta.url)), 'utf8');
    assert.match(doc, /\| `period_locked` \| 409 \|/);
  });

  it('refuses a new entry inside the closed period, and allows it elsewhere or while the statement is open', async () => {
    const { accountId, statement } = await lockedMay(ctx);
    const inside = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId, occurredAt: '2024-05-15' }) });
    expectLocked(inside, accountId, statement);
    const edge = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId, occurredAt: '2024-05-31' }) });
    expectLocked(edge, accountId, statement);
    const after = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId, occurredAt: '2024-06-01' }) });
    assert.equal(after.statusCode, 201, after.body);
    const before = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId, occurredAt: '2024-04-30' }) });
    assert.equal(before.statusCode, 201, before.body);
    const other = await createAccount(ctx);
    const elsewhere = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId: other.id, occurredAt: '2024-05-15' }) });
    assert.equal(elsewhere.statusCode, 201, elsewhere.body);
    const list = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${accountId}`, headers: ctx.headers });
    assert.equal(list.json().pagination.total, 2);
    // an open statement does not lock
    await createStatement(ctx, { accountId: other.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    const openPeriod = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId: other.id, occurredAt: '2024-05-16' }) });
    assert.equal(openPeriod.statusCode, 201, openPeriod.body);
  });

  it('refuses to change, move into, move out of, or delete an entry of the closed period', async () => {
    const account = await createAccount(ctx, { allowNegative: true });
    const locked = await createEntry(ctx, { accountId: account.id, occurredAt: '2024-05-10', memo: 'inside' });
    const free = await createEntry(ctx, { accountId: account.id, occurredAt: '2024-06-10', memo: 'outside' });
    const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/close`, headers: ctx.headers })).statusCode, 200);
    const closed = (await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}`, headers: ctx.headers })).json() as Statement;
    expectLocked(await ctx.app.inject({ method: 'PATCH', url: `/entries/${locked.id}`, headers: ctx.headers, payload: { memo: 'changed' } }), account.id, closed);
    expectLocked(await ctx.app.inject({ method: 'PATCH', url: `/entries/${locked.id}`, headers: ctx.headers, payload: { occurredAt: '2024-06-20' } }), account.id, closed);
    expectLocked(await ctx.app.inject({ method: 'PATCH', url: `/entries/${free.id}`, headers: ctx.headers, payload: { occurredAt: '2024-05-20' } }), account.id, closed);
    expectLocked(await ctx.app.inject({ method: 'DELETE', url: `/entries/${locked.id}`, headers: ctx.headers }), account.id, closed);
    const other = await createAccount(ctx);
    expectLocked(await ctx.app.inject({ method: 'PATCH', url: `/entries/${locked.id}`, headers: ctx.headers, payload: { accountId: other.id } }), account.id, closed);
    const still = (await ctx.app.inject({ method: 'GET', url: `/entries/${locked.id}`, headers: ctx.headers })).json();
    assert.equal(still.memo, 'inside');
    assert.equal(still.occurredAt, '2024-05-10');
    assert.equal((await ctx.app.inject({ method: 'PATCH', url: `/entries/${free.id}`, headers: ctx.headers, payload: { memo: 'moved on' } })).statusCode, 200);
  });

  it('creates nothing from a batch that has one locked entry', async () => {
    const { accountId, statement } = await lockedMay(ctx);
    const batch = await ctx.app.inject({ method: 'POST', url: '/entries/batch', headers: ctx.headers, payload: [sampleEntry({ accountId, occurredAt: '2024-06-01' }), sampleEntry({ accountId, occurredAt: '2024-05-01' })] });
    expectLocked(batch, accountId, statement);
    const list = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${accountId}`, headers: ctx.headers });
    assert.equal(list.json().pagination.total, 0);
  });

  it('refuses a transfer when either account is locked on that date, and the delete of a transfer in a locked period', async () => {
    const { accountId: lockedFrom, statement } = await lockedMay(ctx);
    const open = await createAccount(ctx, { allowNegative: true });
    const out = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { fromAccountId: lockedFrom, toAccountId: open.id, amountCents: 500, occurredAt: '2024-05-15' } });
    expectLocked(out, lockedFrom, statement);
    const into = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { fromAccountId: open.id, toAccountId: lockedFrom, amountCents: 500, occurredAt: '2024-05-15' } });
    expectLocked(into, lockedFrom, statement);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${open.id}`, headers: ctx.headers })).json().pagination.total, 0);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/transfers', headers: ctx.headers })).json().pagination.total, 0);
    const later = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { fromAccountId: lockedFrom, toAccountId: open.id, amountCents: 500, occurredAt: '2024-06-15' } });
    assert.equal(later.statusCode, 201, later.body);

    // a transfer made before the close cannot be deleted once the period is closed
    const a = await createAccount(ctx, { allowNegative: true });
    const b = await createAccount(ctx, { allowNegative: true });
    const transfer = await createTransfer(ctx, { fromAccountId: a.id, toAccountId: b.id, occurredAt: '2024-05-15' });
    const st = await createStatement(ctx, { accountId: b.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/statements/${st.id}/close`, headers: ctx.headers })).statusCode, 200);
    const closed = (await ctx.app.inject({ method: 'GET', url: `/statements/${st.id}`, headers: ctx.headers })).json() as Statement;
    expectLocked(await ctx.app.inject({ method: 'DELETE', url: `/transfers/${transfer.id}`, headers: ctx.headers }), b.id, closed);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/transfers/${transfer.id}`, headers: ctx.headers })).statusCode, 200);
  });

  it('refuses to settle a payment whose paid-on date is in a locked period and leaves it pending', async () => {
    const { accountId, statement } = await lockedMay(ctx);
    const invoice = await createInvoice(ctx, { totalCents: 1000 });
    const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId, amountCents: 1000, paidOn: '2024-05-20' });
    expectLocked(await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers }), accountId, statement);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/payments/${payment.id}`, headers: ctx.headers })).json().status, 'pending');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/invoices/${invoice.id}`, headers: ctx.headers })).json().status, 'issued');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${accountId}`, headers: ctx.headers })).json().pagination.total, 0);
    const moved = await ctx.app.inject({ method: 'PATCH', url: `/payments/${payment.id}`, headers: ctx.headers, payload: { paidOn: '2024-06-02' } });
    assert.equal(moved.statusCode, 200, moved.body);
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers })).statusCode, 200);
  });

  it('refuses to run a rule into a locked period and makes run-due skip it while running the others', async () => {
    const { accountId, statement } = await lockedMay(ctx);
    const open = await createAccount(ctx, { allowNegative: true });
    const lockedRule = await createRecurringRule(ctx, { accountId, cadence: 'daily', nextRunOn: '2024-05-30' });
    const openRule = await createRecurringRule(ctx, { accountId: open.id, cadence: 'daily', nextRunOn: '2024-06-14' });
    expectLocked(await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${lockedRule.id}/run?asOf=2024-06-15`, headers: ctx.headers }), accountId, statement);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${lockedRule.id}`, headers: ctx.headers })).json().nextRunOn, '2024-05-30');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${accountId}`, headers: ctx.headers })).json().pagination.total, 0);
    const due = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due?asOf=2024-06-15', headers: ctx.headers });
    assert.equal(due.statusCode, 200, due.body);
    assert.deepEqual(due.json(), { asOf: '2024-06-15', rules: 2, entriesCreated: 2, lockedRules: 1 });
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${openRule.id}`, headers: ctx.headers })).json().nextRunOn, '2024-06-16');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${lockedRule.id}`, headers: ctx.headers })).json().nextRunOn, '2024-05-30');
  });
});
