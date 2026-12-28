import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp } from '../src/api/app.js';
import { silentLogger } from '../src/shared/logger.js';
import {
  createAccount, createBudget, createCategory, createCounterparty, createEntry, createInvoice, createPayment, createReconciliation,
  createRecurringRule, createStatement, createTag, createTestApp, createTransfer, createWebhook, type TestContext,
} from '../test/helpers.js';

describe('one delete guard derived from the foreign keys', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function del(url: string): Promise<{ statusCode: number; json: () => any }> {
    const response = await ctx.app.inject({ method: 'DELETE', url, headers: ctx.headers });
    return { statusCode: response.statusCode, json: () => response.json() };
  }

  it('lists the referencing foreign keys of a table from the schema, skipping cascades', async () => {
    const guard = await import('../src/core/delete-guard.js');
    const accounts = guard.referencesTo(ctx.db, 'accounts').map((ref) => `${ref.table}.${ref.column}`).sort();
    assert.deepEqual(accounts, ['entries.account_id', 'payments.account_id', 'reconciliations.account_id', 'recurring_rules.account_id', 'statements.account_id', 'transfers.from_account_id', 'transfers.to_account_id']);
    assert.deepEqual(guard.referencesTo(ctx.db, 'statements').map((ref) => `${ref.table}.${ref.column}`), ['reconciliations.statement_id']);
    assert.deepEqual(guard.referencesTo(ctx.db, 'webhooks'), [], 'ON DELETE CASCADE references are not guarded');
    assert.deepEqual(guard.referencesTo(ctx.db, 'entries'), [], 'entry_tags cascades');
    const account = await createAccount(ctx, { allowNegative: true });
    const other = await createAccount(ctx, { allowNegative: true });
    await createEntry(ctx, { accountId: account.id });
    await createEntry(ctx, { accountId: account.id });
    await createTransfer(ctx, { fromAccountId: account.id, toAccountId: other.id });
    await createTransfer(ctx, { fromAccountId: other.id, toAccountId: account.id });
    assert.deepEqual(guard.dependentsOf(ctx.db, 'accounts', account.id), { entries: 4, transfers: 2 });
    assert.deepEqual(guard.dependentsOf(ctx.db, 'accounts', other.id), { entries: 2, transfers: 2 });
    assert.deepEqual(guard.dependentsOf(ctx.db, 'statements', '00000000-0000-4000-8000-000000000000'), {});
  });

  it('refuses to delete an account that any table points at, with every count, instead of failing', async () => {
    const account = await createAccount(ctx, { allowNegative: true });
    const other = await createAccount(ctx, { allowNegative: true });
    const invoice = await createInvoice(ctx);
    await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 100 });
    await createRecurringRule(ctx, { accountId: account.id });
    await createStatement(ctx, { accountId: account.id });
    await createReconciliation(ctx, { accountId: account.id });
    await createTransfer(ctx, { fromAccountId: other.id, toAccountId: account.id });
    const refused = await del(`/accounts/${account.id}`);
    assert.equal(refused.statusCode, 409);
    assert.equal(refused.json().error.code, 'has_dependents');
    assert.deepEqual(refused.json().error.details, { entries: 1, payments: 1, reconciliations: 1, recurring_rules: 1, statements: 1, transfers: 1 });
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/accounts/${account.id}`, headers: ctx.headers })).statusCode, 200);
    for (const [table, create] of [
      ['statements', () => createStatement(ctx, { accountId: other.id })],
      ['recurring_rules', () => createRecurringRule(ctx, { accountId: other.id })],
      ['reconciliations', () => createReconciliation(ctx, { accountId: other.id })],
    ] as const) {
      const fresh = await createAccount(ctx);
      await (create as () => Promise<unknown>).call(null);
      void fresh;
    }
    const lone = await createAccount(ctx);
    await createStatement(ctx, { accountId: lone.id });
    const single = await del(`/accounts/${lone.id}`);
    assert.equal(single.statusCode, 409);
    assert.deepEqual(single.json().error.details, { statements: 1 });
  });

  it('guards counterparties and statements against the references the repositories did not count', async () => {
    const counterparty = await createCounterparty(ctx);
    const account = await createAccount(ctx);
    await createRecurringRule(ctx, { accountId: account.id, counterpartyId: counterparty.id });
    const refused = await del(`/counterparties/${counterparty.id}`);
    assert.equal(refused.statusCode, 409);
    assert.equal(refused.json().error.code, 'has_dependents');
    assert.deepEqual(refused.json().error.details, { recurring_rules: 1 });

    const statement = await createStatement(ctx, { accountId: account.id });
    await createReconciliation(ctx, { accountId: account.id, statementId: statement.id });
    const locked = await del(`/statements/${statement.id}`);
    assert.equal(locked.statusCode, 409);
    assert.equal(locked.json().error.code, 'has_dependents');
    assert.deepEqual(locked.json().error.details, { reconciliations: 1 });
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/statements/${statement.id}`, headers: ctx.headers })).statusCode, 200);
  });

  it('names the referencing table in every guarded module', async () => {
    const category = await createCategory(ctx);
    await createBudget(ctx, { categoryId: category.id });
    await createCategory(ctx, { parentId: category.id });
    const categories = await del(`/categories/${category.id}`);
    assert.equal(categories.json().error.code, 'has_dependents');
    assert.deepEqual(categories.json().error.details, { budgets: 1, categories: 1 });

    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers });
    const tags = await del(`/tags/${tag.id}`);
    assert.equal(tags.json().error.code, 'has_dependents');
    assert.deepEqual(tags.json().error.details, { entry_tags: 1 });

    const payment = await createPayment(ctx);
    const invoices = await del(`/invoices/${payment.invoiceId}`);
    assert.equal(invoices.json().error.code, 'has_dependents');
    assert.deepEqual(invoices.json().error.details, { payments: 1 });

    const counterparty = await createCounterparty(ctx);
    await createInvoice(ctx, { counterpartyId: counterparty.id });
    await createEntry(ctx, { counterpartyId: counterparty.id });
    const counterparties = await del(`/counterparties/${counterparty.id}`);
    assert.deepEqual(counterparties.json().error.details, { entries: 1, invoices: 1 });

    // cascades still delete: a webhook with deliveries, an entry with tags
    const hook = await createWebhook(ctx, { events: ['webhook.ping'] });
    ctx.app.services.webhooks.setTransport(async () => ({ status: 200 }));
    await ctx.app.inject({ method: 'POST', url: `/webhooks/${hook.id}/ping`, headers: ctx.headers });
    assert.equal((await del(`/webhooks/${hook.id}`)).statusCode, 204);
    assert.equal((await del(`/entries/${entry.id}`)).statusCode, 204);
  });

  it('deletes the two entries of a transfer with it', async () => {
    const from = await createAccount(ctx, { allowNegative: true });
    const to = await createAccount(ctx, { allowNegative: true });
    const transfer = await createTransfer(ctx, { fromAccountId: from.id, toAccountId: to.id, amountCents: 700 });
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/accounts/${from.id}/balance`, headers: ctx.headers })).json().balanceCents, -700);
    assert.equal((await del(`/transfers/${transfer.id}`)).statusCode, 204);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries/${transfer.debitEntryId}`, headers: ctx.headers })).statusCode, 404);
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/entries/${transfer.creditEntryId}`, headers: ctx.headers })).statusCode, 404);
    assert.deepEqual([(await ctx.app.inject({ method: 'GET', url: `/accounts/${from.id}/balance`, headers: ctx.headers })).json().balanceCents, (await ctx.app.inject({ method: 'GET', url: `/accounts/${to.id}/balance`, headers: ctx.headers })).json().balanceCents], [0, 0]);
    assert.equal((await del(`/accounts/${from.id}`)).statusCode, 204);
  });

  it('guards a table added later without new code: a new foreign key blocks the delete', async () => {
    const account = await createAccount(ctx);
    ctx.db.exec('CREATE TABLE later_notes (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts (id))');
    ctx.db.prepare('INSERT INTO later_notes (id, account_id) VALUES (?, ?)').run('n1', account.id);
    // a second application on the same database, as after a deploy with the new table in place
    const later = buildApp({ db: ctx.db, logger: silentLogger, migrate: false, clock: ctx.clock });
    await later.ready();
    const refused = await later.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers });
    assert.equal(refused.statusCode, 409);
    assert.equal(refused.json().error.code, 'has_dependents');
    assert.deepEqual(refused.json().error.details, { later_notes: 1 });
    ctx.db.exec('DELETE FROM later_notes');
    assert.equal((await later.inject({ method: 'DELETE', url: `/accounts/${account.id}`, headers: ctx.headers })).statusCode, 204);
    await later.close();
  });
});
