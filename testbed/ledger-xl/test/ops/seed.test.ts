import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { seedDemo } from '../../src/ops/seed.js';
import { createTestApp, type TestContext } from '../helpers.js';

describe('demo seed', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('fills every module through the services and leaves the books consistent', async () => {
    const result = seedDemo(ctx.app, new Date('2024-06-15T12:00:00.000Z'));
    assert.equal(result.entries, 15);
    assert.equal(ctx.app.repos.entries.count(), 15);
    const checking = ctx.app.repos.accounts.balance(result.accounts.checking);
    assert.equal(checking.balanceCents, 3 * 420000 - 3 * 150000 - 20000 + 100000);
    const invoice = ctx.app.services.invoices.balance(result.invoiceId);
    assert.deepEqual([invoice.status, invoice.paidCents, invoice.outstandingCents], ['issued', 100000, 150000]);
    assert.ok(ctx.app.audit.count() > 20);
    assert.ok(ctx.app.events.unpublished().some((event) => event.name === 'payment.settled'));
    for (const key of ['budgets', 'recurringRules', 'webhooks', 'exchangeRates', 'notes', 'transfers', 'categories', 'counterparties'] as const) {
      assert.equal(ctx.app.repos[key].count() > 0, true, key);
    }
    const usage = ctx.app.services.budgets.usage(ctx.app.repos.budgets.list({}, { limit: 1, offset: 0 }).items[0]!.id, '2024-06-15');
    assert.equal(usage.spentCents, 12345 + 8760);
  });

  it('cannot run twice on the same ledger because names are unique', async () => {
    seedDemo(ctx.app, new Date('2024-06-15T12:00:00.000Z'));
    assert.throws(() => seedDemo(ctx.app, new Date('2024-06-15T12:00:00.000Z')), /already exists|Account named/);
  });
});
