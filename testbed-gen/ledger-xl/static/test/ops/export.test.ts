import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase, type Database } from '../../src/core/db.js';
import { runMigrations } from '../../src/core/migrations.js';
import { exportToString, ImportError, importLines, orderedTables, tableCounts } from '../../src/ops/export.js';
import { createAccount, createCounterparty, createEntry, createInvoice, createTestApp, type TestContext } from '../helpers.js';

describe('export and import', () => {
  let ctx: TestContext;
  let target: Database;

  beforeEach(async () => {
    ctx = await createTestApp();
    target = openMemoryDatabase();
    runMigrations(target);
  });

  afterEach(async () => {
    await ctx.close();
    target.close();
  });

  it('orders tables so that foreign keys resolve and round-trips every row', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id });
    const acme = await createCounterparty(ctx);
    await createInvoice(ctx, { counterpartyId: acme.id });
    const order = orderedTables(ctx.db);
    assert.ok(order.indexOf('accounts') < order.indexOf('entries'));
    assert.ok(order.indexOf('counterparties') < order.indexOf('invoices'));
    assert.ok(order.indexOf('invoices') < order.indexOf('payments'));

    const text = exportToString(ctx.db, { now: () => new Date('2024-06-15T12:00:00.000Z') });
    const header = JSON.parse(text.split('\n')[0]!);
    assert.equal(header.format, 'ledger-xl-export');
    assert.equal(header.exportedAt, '2024-06-15T12:00:00.000Z');

    const result = importLines(target, text);
    assert.equal(result.tables.entries, 1);
    assert.equal(result.tables.invoices, 1);
    assert.ok(result.tables.audit_log! >= 3);
    const before = tableCounts(ctx.db);
    const after = tableCounts(target);
    assert.deepEqual(after, before);
  });

  it('truncates on request, skips excluded tables and refuses bad input', async () => {
    await createAccount(ctx);
    const text = exportToString(ctx.db, { exclude: ['audit_log', 'domain_events'] });
    assert.doesNotMatch(text, /"table":"audit_log"/);
    importLines(target, text);
    const again = importLines(target, text, { truncate: true, skip: ['api_keys'] });
    assert.equal(again.tables.accounts, 1);
    assert.equal(again.tables.api_keys, undefined);
    assert.equal(tableCounts(target).accounts, 1);
    // a skipped table is neither truncated nor imported, so the row from the first import stays
    assert.equal(tableCounts(target).api_keys, 1);

    assert.throws(() => importLines(target, ''), /empty/);
    assert.throws(() => importLines(target, '{"format":"other"}'), ImportError);
    assert.throws(() => importLines(target, `${text.split('\n')[0]}\n{"table":"nope","row":{"a":1}}`), /Unknown table/);
    assert.throws(() => importLines(target, `${text.split('\n')[0]}\n{"table":"accounts","row":{"a b":1}}`), /Bad column/);
    assert.throws(() => importLines(target, `${text.split('\n')[0]}\nnot json`), (error: unknown) => error instanceof ImportError && error.line === 2);
  });

  it('rolls back the whole import when one row fails', async () => {
    await createAccount(ctx);
    const text = exportToString(ctx.db);
    const broken = `${text}{"table":"entries","row":{"id":"x","account_id":"missing","amount_cents":1,"category":"c","occurred_at":"2024-01-01","created_at":"x","updated_at":"x"}}\n`;
    assert.throws(() => importLines(target, broken));
    assert.equal(tableCounts(target).accounts, 0);
  });
});
