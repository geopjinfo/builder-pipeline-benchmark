import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createAccount, createBudget, createCategory, createCounterparty, createEntry, createInvoice, createPayment, createTag, createTestApp, sampleAccount, sampleCategory, sampleCounterparty, type TestContext } from '../test/helpers.js';

describe('specific error codes for duplicates and dependents', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('answers duplicate_name with the resource and the name when a category name is taken', async () => {
    const taken = await createCategory(ctx, { name: 'Groceries' });
    const other = await createCategory(ctx, { name: 'Travel' });
    const create = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: sampleCategory({ name: 'Groceries' }) });
    assert.equal(create.statusCode, 409);
    assert.equal(create.json().error.code, 'duplicate_name');
    assert.deepEqual(create.json().error.details, { resource: 'category', name: 'Groceries' });
    const rename = await ctx.app.inject({ method: 'PATCH', url: `/categories/${other.id}`, headers: ctx.headers, payload: { name: 'Groceries' } });
    assert.equal(rename.statusCode, 409);
    assert.equal(rename.json().error.code, 'duplicate_name');
    const same = await ctx.app.inject({ method: 'PATCH', url: `/categories/${taken.id}`, headers: ctx.headers, payload: { name: 'Groceries' } });
    assert.equal(same.statusCode, 200);
  });

  it('answers duplicate_name for a counterparty name on create and on update', async () => {
    await createCounterparty(ctx, { name: 'Acme' });
    const other = await createCounterparty(ctx, { name: 'Globex' });
    const create = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: sampleCounterparty({ name: 'Acme' }) });
    assert.equal(create.statusCode, 409);
    assert.equal(create.json().error.code, 'duplicate_name');
    assert.deepEqual(create.json().error.details, { resource: 'counterparty', name: 'Acme' });
    const rename = await ctx.app.inject({ method: 'PATCH', url: `/counterparties/${other.id}`, headers: ctx.headers, payload: { name: 'Acme' } });
    assert.equal(rename.statusCode, 409);
    assert.equal(rename.json().error.code, 'duplicate_name');
  });

  it('answers duplicate_name for a tag and creates nothing when a batch repeats a name', async () => {
    await createTag(ctx, { name: 'urgent' });
    const create = await ctx.app.inject({ method: 'POST', url: '/tags', headers: ctx.headers, payload: { name: 'urgent' } });
    assert.equal(create.statusCode, 409);
    assert.equal(create.json().error.code, 'duplicate_name');
    assert.deepEqual(create.json().error.details, { resource: 'tag', name: 'urgent' });
    const batch = await ctx.app.inject({ method: 'POST', url: '/tags/batch', headers: ctx.headers, payload: [{ name: 'fresh' }, { name: 'urgent' }] });
    assert.equal(batch.statusCode, 409);
    assert.equal(batch.json().error.code, 'duplicate_name');
    const list = await ctx.app.inject({ method: 'GET', url: '/tags', headers: ctx.headers });
    assert.equal(list.json().pagination.total, 1);
  });

  it('answers duplicate_name with the invoice number as the name', async () => {
    const invoice = await createInvoice(ctx, { number: 'INV-2024-0001' });
    const create = await ctx.app.inject({ method: 'POST', url: '/invoices', headers: ctx.headers, payload: { number: 'INV-2024-0001', counterpartyId: invoice.counterpartyId, currency: 'USD', totalCents: 100, issuedOn: '2024-06-01', dueOn: '2024-06-30' } });
    assert.equal(create.statusCode, 409);
    assert.equal(create.json().error.code, 'duplicate_name');
    assert.deepEqual(create.json().error.details, { resource: 'invoice', name: 'INV-2024-0001' });
  });

  it('answers has_dependents with the counts when a category has a budget and a child', async () => {
    const category = await createCategory(ctx);
    await createBudget(ctx, { categoryId: category.id });
    await createCategory(ctx, { parentId: category.id });
    const del = await ctx.app.inject({ method: 'DELETE', url: `/categories/${category.id}`, headers: ctx.headers });
    assert.equal(del.statusCode, 409);
    assert.equal(del.json().error.code, 'has_dependents');
    assert.deepEqual(del.json().error.details, { budgets: 1, children: 1 });
    assert.equal((await ctx.app.inject({ method: 'GET', url: `/categories/${category.id}`, headers: ctx.headers })).statusCode, 200);
  });

  it('answers has_dependents with the counts when a counterparty has entries and invoices', async () => {
    const counterparty = await createCounterparty(ctx);
    await createEntry(ctx, { counterpartyId: counterparty.id });
    await createInvoice(ctx, { counterpartyId: counterparty.id });
    await createInvoice(ctx, { counterpartyId: counterparty.id });
    const del = await ctx.app.inject({ method: 'DELETE', url: `/counterparties/${counterparty.id}`, headers: ctx.headers });
    assert.equal(del.statusCode, 409);
    assert.equal(del.json().error.code, 'has_dependents');
    assert.deepEqual(del.json().error.details, { entries: 1, invoices: 2 });
  });

  it('answers has_dependents for a tagged tag and deletes it once detached', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers })).statusCode, 201);
    const del = await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: ctx.headers });
    assert.equal(del.statusCode, 409);
    assert.equal(del.json().error.code, 'has_dependents');
    assert.deepEqual(del.json().error.details, { entries: 1 });
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}/entries/${entry.id}`, headers: ctx.headers })).statusCode, 204);
    assert.equal((await ctx.app.inject({ method: 'DELETE', url: `/tags/${tag.id}`, headers: ctx.headers })).statusCode, 204);
  });

  it('answers has_dependents for an invoice with payments', async () => {
    const payment = await createPayment(ctx);
    const del = await ctx.app.inject({ method: 'DELETE', url: `/invoices/${payment.invoiceId}`, headers: ctx.headers });
    assert.equal(del.statusCode, 409);
    assert.equal(del.json().error.code, 'has_dependents');
    assert.deepEqual(del.json().error.details, { payments: 1 });
  });

  it('gives the account duplicate the same details shape, so the shape lives in one place', async () => {
    await createAccount(ctx, { name: 'Main' });
    const create = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: sampleAccount({ name: 'Main' }) });
    assert.equal(create.statusCode, 409);
    assert.equal(create.json().error.code, 'duplicate_name');
    assert.deepEqual(create.json().error.details, { resource: 'account', name: 'Main' });
  });

  it('[keeps] leaves conflicts without a specific code on the generic code', async () => {
    const me = ctx.app.repos.apiKeys.findBySecret(ctx.secret)!;
    const self = await ctx.app.inject({ method: 'DELETE', url: `/api-keys/${me.id}`, headers: ctx.headers });
    assert.equal(self.statusCode, 409);
    assert.equal(self.json().error.code, 'conflict');
  });

  it('no longer builds a duplicate or dependents refusal from the generic error class', () => {
    const modules = fileURLToPath(new URL('../src/modules/', import.meta.url));
    const offenders: string[] = [];
    for (const module of readdirSync(modules)) {
      let source: string;
      try {
        source = readFileSync(`${modules}${module}/service.ts`, 'utf8');
      } catch {
        continue;
      }
      for (const line of source.split('\n')) {
        if (/ConflictError\(/.test(line) && /named .*already exists|is still referenced/i.test(line)) offenders.push(`${module}: ${line.trim()}`);
      }
    }
    assert.deepEqual(offenders, []);
  });
});
