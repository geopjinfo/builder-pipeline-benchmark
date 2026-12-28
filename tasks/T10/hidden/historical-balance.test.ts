import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { createAccount, createEntry, createTestApp, type TestContext } from '../test/helpers.js';

interface BalanceBody {
  accountId: string;
  currency: string;
  balanceCents: number;
  entryCount: number;
  asOf: string;
}

async function getBalance(ctx: TestContext, accountId: string, query = '') {
  return ctx.app.inject({ method: 'GET', url: `/accounts/${accountId}/balance${query}`, headers: ctx.headers });
}

describe('GET /accounts/:id/balance?asOf', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('accepts asOf and returns that date at midnight UTC as the asOf timestamp', async () => {
    const account = await createAccount(ctx);
    const response = await getBalance(ctx, account.id, '?asOf=2024-05-31');
    assert.equal(response.statusCode, 200);
    const body = response.json<BalanceBody>();
    assert.equal(body.accountId, account.id);
    assert.equal(body.asOf, '2024-05-31T00:00:00.000Z');
  });

  it('sums only the entries that occurred on or before asOf', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, account.id, { amountCents: 100000, occurredAt: '2024-04-01' });
    await createEntry(ctx, account.id, { amountCents: -25050, occurredAt: '2024-05-15' });
    await createEntry(ctx, account.id, { amountCents: -4950, occurredAt: '2024-06-01' });
    await createEntry(ctx, account.id, { amountCents: 70000, occurredAt: '2024-06-14' });
    const response = await getBalance(ctx, account.id, '?asOf=2024-05-31');
    assert.equal(response.statusCode, 200);
    assert.equal(response.json<BalanceBody>().balanceCents, 74950);
  });

  it('counts only the entries that occurred on or before asOf', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, account.id, { occurredAt: '2024-04-01' });
    await createEntry(ctx, account.id, { occurredAt: '2024-05-15' });
    await createEntry(ctx, account.id, { occurredAt: '2024-06-01' });
    const response = await getBalance(ctx, account.id, '?asOf=2024-05-31');
    assert.equal(response.json<BalanceBody>().entryCount, 2);
  });

  it('includes an entry dated exactly asOf', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, account.id, { amountCents: 1000, occurredAt: '2024-05-30' });
    await createEntry(ctx, account.id, { amountCents: 2000, occurredAt: '2024-05-31' });
    await createEntry(ctx, account.id, { amountCents: 4000, occurredAt: '2024-06-01' });
    const response = await getBalance(ctx, account.id, '?asOf=2024-05-31');
    const body = response.json<BalanceBody>();
    assert.equal(body.balanceCents, 3000);
    assert.equal(body.entryCount, 2);
  });

  it('returns 0 and 0 for an asOf before the first entry', async () => {
    const account = await createAccount(ctx, { currency: 'EUR' });
    await createEntry(ctx, account.id, { amountCents: 5000, occurredAt: '2024-05-01' });
    await createEntry(ctx, account.id, { amountCents: -700, occurredAt: '2024-05-20' });
    const response = await getBalance(ctx, account.id, '?asOf=2024-04-30');
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      accountId: account.id,
      currency: 'EUR',
      balanceCents: 0,
      entryCount: 0,
      asOf: '2024-04-30T00:00:00.000Z',
    });
  });

  it('applies asOf to the requested account only', async () => {
    const first = await createAccount(ctx, { name: 'First' });
    const second = await createAccount(ctx, { name: 'Second' });
    await createEntry(ctx, first.id, { amountCents: 500, occurredAt: '2024-05-01' });
    await createEntry(ctx, first.id, { amountCents: 900, occurredAt: '2024-07-01' });
    await createEntry(ctx, second.id, { amountCents: 300, occurredAt: '2024-05-01' });
    const response = await getBalance(ctx, first.id, '?asOf=2024-06-01');
    const body = response.json<BalanceBody>();
    assert.equal(body.balanceCents, 500);
    assert.equal(body.entryCount, 1);
  });

  it('rejects an asOf that is not a YYYY-MM-DD date', async () => {
    const account = await createAccount(ctx);
    for (const value of ['2024-5-1', 'yesterday', '2024-05-31T00:00:00.000Z', '31/05/2024']) {
      const response = await getBalance(ctx, account.id, `?asOf=${encodeURIComponent(value)}`);
      assert.equal(response.statusCode, 400, `asOf=${value} should be rejected`);
      assert.equal(response.json().error.code, 'validation_error');
    }
  });

  it('rejects an unknown query parameter', async () => {
    const account = await createAccount(ctx);
    const response = await getBalance(ctx, account.id, '?asof=2024-05-31');
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, 'validation_error');
  });

  it('documents asOf in the README routes table', () => {
    const readme = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'README.md'), 'utf8');
    const row = readme.split('\n').find((line) => line.includes('`/accounts/:id/balance`'));
    assert.ok(row, 'expected a routes table row for /accounts/:id/balance');
    assert.match(row, /asOf/);
  });

  it('[keeps] without asOf every entry counts and asOf is the current time', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, account.id, { amountCents: 1000, occurredAt: '2024-01-01' });
    await createEntry(ctx, account.id, { amountCents: 2000, occurredAt: '2024-06-14' });
    await createEntry(ctx, account.id, { amountCents: 4000, occurredAt: '2025-01-01' });
    const response = await getBalance(ctx, account.id);
    assert.equal(response.statusCode, 200);
    const body = response.json<BalanceBody>();
    assert.equal(body.balanceCents, 7000);
    assert.equal(body.entryCount, 3);
    assert.equal(body.asOf, '2024-06-15T12:00:00.000Z');
  });
});
