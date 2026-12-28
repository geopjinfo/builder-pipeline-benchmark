import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp } from '../src/api/app.js';
import { openDatabase, type Database } from '../src/core/db.js';
import { opsUsage, runOpsCli } from '../src/ops/cli.js';
import { createManualClock } from '../src/shared/clock.js';
import { silentLogger } from '../src/shared/logger.js';
import {
  createAccount,
  createEntry,
  createInvoice,
  createPayment,
  createRecurringRule,
  createStatement,
  createTestApp,
  type TestContext,
} from '../test/helpers.js';

type ErrorBody = { error: { code: string; message: string; details?: Record<string, unknown> } };

/** An account with entries in April, May and June and its May statement closed. */
async function closedMay(ctx: TestContext) {
  const account = await createAccount(ctx);
  await createEntry(ctx, { accountId: account.id, amountCents: 10000, occurredAt: '2024-04-20', category: 'salary' });
  const inMay = await createEntry(ctx, { accountId: account.id, amountCents: -3000, occurredAt: '2024-05-05', category: 'rent' });
  await createEntry(ctx, { accountId: account.id, amountCents: 700, occurredAt: '2024-06-01', category: 'refund' });
  const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
  const close = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/close`, headers: ctx.headers });
  assert.equal(close.statusCode, 200, close.body);
  return { account, inMay, statement: close.json() as typeof statement };
}

function expectClosed(response: { statusCode: number; json: () => unknown; body: string }, statementId: string) {
  assert.equal(response.statusCode, 409, response.body);
  const body = response.json() as ErrorBody;
  assert.equal(body.error.code, 'period_closed');
  assert.equal(body.error.details?.statementId, statementId);
  assert.equal(body.error.details?.periodStart, '2024-05-01');
  assert.equal(body.error.details?.periodEnd, '2024-05-31');
}

describe('closed periods: entries', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses a new entry dated inside a closed period and names the statement', async () => {
    const { account, statement } = await closedMay(ctx);
    const refused = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: account.id, amountCents: -100, category: 'late', occurredAt: '2024-05-15' } });
    expectClosed(refused, statement.id);
    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers });
    assert.equal(entries.json().pagination.total, 3, 'nothing was written');
  });

  it('treats both ends of the period as closed and the days around it as open', async () => {
    const { account, statement } = await closedMay(ctx);
    for (const occurredAt of ['2024-05-01', '2024-05-31']) {
      expectClosed(await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: account.id, amountCents: -1, category: 'edge', occurredAt } }), statement.id);
    }
    for (const occurredAt of ['2024-04-30', '2024-06-01']) {
      const ok = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: account.id, amountCents: -1, category: 'edge', occurredAt } });
      assert.equal(ok.statusCode, 201, ok.body);
    }
    const other = await createAccount(ctx);
    const elsewhere = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: other.id, amountCents: -1, category: 'edge', occurredAt: '2024-05-15' } });
    assert.equal(elsewhere.statusCode, 201, 'another account is not closed');
  });

  it('[keeps] leaves an open statement period writable', async () => {
    const account = await createAccount(ctx);
    await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    const ok = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: account.id, amountCents: -1, category: 'open', occurredAt: '2024-05-15' } });
    assert.equal(ok.statusCode, 201, ok.body);
  });

  it('writes nothing of a batch when one row falls in a closed period', async () => {
    const { account, statement } = await closedMay(ctx);
    const batch = await ctx.app.inject({ method: 'POST', url: '/entries/batch', headers: ctx.headers, payload: [
      { accountId: account.id, amountCents: -1, category: 'ok', occurredAt: '2024-06-10' },
      { accountId: account.id, amountCents: -1, category: 'late', occurredAt: '2024-05-10' },
    ] });
    expectClosed(batch, statement.id);
    const entries = await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers });
    assert.equal(entries.json().pagination.total, 3);
  });

  it('refuses any change to an entry inside a closed period', async () => {
    const { inMay, statement } = await closedMay(ctx);
    for (const payload of [{ amountCents: -2999 }, { memo: 'tidy' }, { occurredAt: '2024-06-05' }, { category: 'housing' }]) {
      expectClosed(await ctx.app.inject({ method: 'PATCH', url: `/entries/${inMay.id}`, headers: ctx.headers, payload }), statement.id);
    }
    const after = await ctx.app.inject({ method: 'GET', url: `/entries/${inMay.id}`, headers: ctx.headers });
    assert.equal(after.json().amountCents, -3000);
    assert.equal(after.json().memo, null);
  });

  it('refuses moving an entry into a closed period, by date or by account', async () => {
    const { account, statement } = await closedMay(ctx);
    const june = await createEntry(ctx, { accountId: account.id, amountCents: -50, occurredAt: '2024-06-12', category: 'move' });
    expectClosed(await ctx.app.inject({ method: 'PATCH', url: `/entries/${june.id}`, headers: ctx.headers, payload: { occurredAt: '2024-05-12' } }), statement.id);
    const elsewhere = await createEntry(ctx, { amountCents: -50, occurredAt: '2024-05-12', category: 'move' });
    expectClosed(await ctx.app.inject({ method: 'PATCH', url: `/entries/${elsewhere.id}`, headers: ctx.headers, payload: { accountId: account.id } }), statement.id);
    const moved = await ctx.app.inject({ method: 'PATCH', url: `/entries/${june.id}`, headers: ctx.headers, payload: { occurredAt: '2024-06-13' } });
    assert.equal(moved.statusCode, 200, 'a move inside the open part of the ledger is fine');
  });

  it('refuses deleting an entry inside a closed period', async () => {
    const { inMay, statement } = await closedMay(ctx);
    expectClosed(await ctx.app.inject({ method: 'DELETE', url: `/entries/${inMay.id}`, headers: ctx.headers }), statement.id);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries/${inMay.id}`, headers: ctx.headers })).statusCode, 200);
  });

  it('keeps the frozen totals equal to the lines after every refused write', async () => {
    const { account, statement, inMay } = await closedMay(ctx);
    await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: { accountId: account.id, amountCents: -999, category: 'late', occurredAt: '2024-05-20' } });
    await ctx.app.inject({ method: 'PATCH', url: `/entries/${inMay.id}`, headers: ctx.headers, payload: { amountCents: -1 } });
    await ctx.app.inject({ method: 'DELETE', url: `/entries/${inMay.id}`, headers: ctx.headers });
    const after = (await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}`, headers: ctx.headers })).json();
    const lines = (await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}/lines`, headers: ctx.headers })).json().data as Array<{ amountCents: number; runningCents: number }>;
    assert.equal(after.openingCents, 10000);
    assert.equal(after.closingCents, 7000);
    assert.equal(after.entryCount, 1);
    assert.equal(lines.length, 1);
    assert.equal(after.openingCents + lines.reduce((sum, line) => sum + line.amountCents, 0), after.closingCents);
    assert.equal(lines.at(-1)?.runningCents, after.closingCents);
  });
});

describe('closed periods: the other writers of entries', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses a transfer when either side falls in a closed period, and writes nothing', async () => {
    const { account, statement } = await closedMay(ctx);
    const other = await createAccount(ctx, { allowNegative: true });
    const refused = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { fromAccountId: other.id, toAccountId: account.id, amountCents: 500, occurredAt: '2024-05-15' } });
    expectClosed(refused, statement.id);
    assert.equal((await ctx.app.inject({ method: 'GET', url: '/transfers', headers: ctx.headers })).json().pagination.total, 0);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${other.id}`, headers: ctx.headers })).json().pagination.total, 0);
    const ok = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { fromAccountId: other.id, toAccountId: account.id, amountCents: 500, occurredAt: '2024-06-15' } });
    assert.equal(ok.statusCode, 201, ok.body);
  });

  it('refuses settling a payment dated in a closed period and leaves it pending', async () => {
    const { account, statement } = await closedMay(ctx);
    const invoice = await createInvoice(ctx);
    const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, paidOn: '2024-05-20', amountCents: 100 });
    const settle = await ctx.app.inject({ method: 'POST', url: `/payments/${payment.id}/settle`, headers: ctx.headers });
    expectClosed(settle, statement.id);
    const after = await ctx.app.inject({ method: 'GET', url: `/payments/${payment.id}`, headers: ctx.headers });
    assert.equal(after.json().status, 'pending');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}`, headers: ctx.headers })).json().pagination.total, 3);
  });

  it('lets the recurring run skip the occurrences that fall in a closed period and report them', async () => {
    const { account } = await closedMay(ctx);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-05-03', amountCents: -1200, category: 'subscription' });
    const run = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due?asOf=2024-06-15', headers: ctx.headers });
    assert.equal(run.statusCode, 200, run.body);
    assert.deepEqual(run.json(), { asOf: '2024-06-15', rules: 1, entriesCreated: 1, entriesSkipped: 1 });
    const entries = (await ctx.app.inject({ method: 'GET', url: `/entries?accountId=${account.id}&category=subscription`, headers: ctx.headers })).json();
    assert.deepEqual(entries.data.map((row: { occurredAt: string }) => row.occurredAt), ['2024-06-03']);
    const after = (await ctx.app.inject({ method: 'GET', url: `/recurring-rules/${rule.id}`, headers: ctx.headers })).json();
    assert.equal(after.nextRunOn, '2024-07-03', 'the rule moves past the skipped occurrence');
    const again = await ctx.app.inject({ method: 'POST', url: `/recurring-rules/${rule.id}/run?asOf=2024-06-15`, headers: ctx.headers });
    assert.deepEqual(again.json(), { ruleId: rule.id, created: 0, skipped: 0, nextRunOn: '2024-07-03' });
  });
});

describe('closed periods: the statement itself', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('refuses to close a statement whose period has not ended', async () => {
    const account = await createAccount(ctx);
    const current = await createStatement(ctx, { accountId: account.id, periodStart: '2024-06-01', periodEnd: '2024-06-30' });
    const close = await ctx.app.inject({ method: 'POST', url: `/statements/${current.id}/close`, headers: ctx.headers });
    assert.equal(close.statusCode, 409, close.body);
    assert.equal((close.json() as ErrorBody).error.code, 'invalid_transition');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/statements/${current.id}`, headers: ctx.headers })).json().status, 'open');
    const ended = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/statements/${ended.id}/close`, headers: ctx.headers })).statusCode, 200);
    ctx.clock.set(new Date('2024-07-01T00:00:00.000Z'));
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/statements/${current.id}/close`, headers: ctx.headers })).statusCode, 200, 'closable once the period is over');
  });

  it('refuses to delete a closed statement', async () => {
    const { statement } = await closedMay(ctx);
    const remove = await ctx.app.inject({ method: 'DELETE', url: `/statements/${statement.id}`, headers: ctx.headers });
    assert.equal(remove.statusCode, 409, remove.body);
    assert.equal((remove.json() as ErrorBody).error.code, 'invalid_transition');
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}`, headers: ctx.headers })).statusCode, 200);
  });

  it('[keeps] still refuses to refresh a closed statement', async () => {
    const { statement } = await closedMay(ctx);
    const refresh = await ctx.app.inject({ method: 'POST', url: `/statements/${statement.id}/refresh`, headers: ctx.headers });
    assert.equal(refresh.statusCode, 409);
  });
});

describe('closed periods: repairing statements that went stale before the fix', () => {
  let dir: string;
  let file: string;
  let out: string[];
  let err: string[];
  const io = () => ({ stdout: (t: string) => out.push(t), stderr: (t: string) => err.push(t), now: () => new Date('2024-06-15T12:00:00.000Z') });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'ledger-closed-'));
    file = join(dir, 'ledger.db');
    out = [];
    err = [];
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** A closed May statement whose ledger was changed underneath it, the way production data was before the fix. */
  async function staleStatement(db: Database) {
    const app = buildApp({ db, clock: createManualClock(new Date('2024-06-15T12:00:00.000Z')), logger: silentLogger });
    await app.ready();
    const headers = { 'x-api-key': app.repos.apiKeys.issue('t', 'admin').secret };
    const ctx = { app, headers } as unknown as TestContext;
    const { account, statement } = await closedMay(ctx);
    const clean = await createStatement(ctx, { accountId: account.id, periodStart: '2024-04-01', periodEnd: '2024-04-30' });
    await app.inject({ method: 'POST', url: `/statements/${clean.id}/close`, headers });
    // the stale row: an entry written straight into the closed period, as the old code allowed
    db.prepare('INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)').run(
      '00000000-0000-4000-8000-00000000a1e1', account.id, -4500, 'late', '2024-05-25', '2024-06-10T00:00:00.000Z', '2024-06-10T00:00:00.000Z');
    return { app, headers, account, statement, clean };
  }

  it('lists the closed statements whose frozen totals no longer match the ledger', async () => {
    assert.equal(await runOpsCli(['migrate', '--db', file], io()), 0);
    const db = openDatabase({ path: file });
    const { app, statement } = await staleStatement(db);
    try {
      assert.equal(await runOpsCli(['verify-statements', '--db', file], io()), 1, 'drift found');
      const report = JSON.parse(out.at(-1)!);
      assert.equal(report.checked, 2);
      assert.equal(report.stale.length, 1);
      assert.equal(report.stale[0].statementId, statement.id);
      assert.deepEqual(report.stale[0].stored, { openingCents: 10000, closingCents: 7000, entryCount: 1 });
      assert.deepEqual(report.stale[0].computed, { openingCents: 10000, closingCents: 2500, entryCount: 2 });
    } finally {
      await app.close();
      db.close();
    }
  });

  it('repairs them once, records the correction in the audit trail and leaves them closed', async () => {
    assert.equal(await runOpsCli(['migrate', '--db', file], io()), 0);
    const db = openDatabase({ path: file });
    const { app, headers, statement } = await staleStatement(db);
    try {
      assert.equal(await runOpsCli(['repair-statements', '--db', file], io()), 0);
      const report = JSON.parse(out.at(-1)!);
      assert.deepEqual(report.repaired.map((row: { statementId: string }) => row.statementId), [statement.id]);
      const after = (await app.inject({ method: 'GET', url: `/statements/${statement.id}`, headers })).json();
      assert.equal(after.status, 'closed');
      assert.equal(after.closingCents, 2500);
      assert.equal(after.entryCount, 2);
      const audit = app.audit.forEntity('statement', statement.id);
      const repaired = audit.find((row) => row.action === 'statement.repaired');
      assert.ok(repaired, 'a repair is audited');
      assert.equal((repaired?.before as { closingCents: number }).closingCents, 7000);
      assert.equal((repaired?.after as { closingCents: number }).closingCents, 2500);
      assert.equal(await runOpsCli(['verify-statements', '--db', file], io()), 0, 'clean after the repair');
      assert.equal(await runOpsCli(['repair-statements', '--db', file], io()), 0);
      assert.deepEqual(JSON.parse(out.at(-1)!).repaired, []);
      assert.equal(app.audit.forEntity('statement', statement.id).filter((row) => row.action === 'statement.repaired').length, 1);
    } finally {
      await app.close();
      db.close();
    }
  });

  it('lists both operator commands in the help text', () => {
    assert.match(opsUsage(), /verify-statements/);
    assert.match(opsUsage(), /repair-statements/);
  });
});
