import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import { coerceFlags, parseCliArgs, UsageError } from '../../src/cli/args.js';
import { commands } from '../../src/cli/commands/index.js';
import { runLedgerCli, usage } from '../../src/cli/main.js';
import { createAccount, createTestApp, type TestContext } from '../helpers.js';

interface Captured {
  out: string[];
  err: string[];
}

describe('ledger CLI arguments', () => {
  it('splits resource, verb, positionals and flags', () => {
    const parsed = parseCliArgs(['accounts', 'create', '--name', 'Checking', '--allowNegative', '--type=asset', 'extra']);
    assert.equal(parsed.resource, 'accounts');
    assert.equal(parsed.verb, 'create');
    assert.deepEqual(parsed.positional, ['extra']);
    assert.deepEqual(parsed.flags, { name: 'Checking', allowNegative: true, type: 'asset' });
  });

  it('coerces flags by kind and refuses unknown or missing ones', () => {
    const specs = [
      { name: 'name', kind: 'string' as const, required: true },
      { name: 'amountCents', kind: 'integer' as const },
      { name: 'active', kind: 'boolean' as const },
      { name: 'events', kind: 'list' as const },
      { name: 'meta', kind: 'json' as const },
    ];
    assert.deepEqual(coerceFlags({ name: 'x', amountCents: '-250', active: 'false', events: 'a, b', meta: '{"k":1}' }, specs), {
      name: 'x',
      amountCents: -250,
      active: false,
      events: ['a', 'b'],
      meta: { k: 1 },
    });
    assert.throws(() => coerceFlags({ name: 'x', bogus: '1' }, specs), UsageError);
    assert.throws(() => coerceFlags({}, specs), /Missing required flag --name/);
    assert.throws(() => coerceFlags({ name: 'x', amountCents: 'ten' }, specs), /expects an integer/);
    assert.throws(() => coerceFlags({ name: 'x', meta: '{' }, specs), /not valid JSON/);
  });

  it('knows every module as a resource with the five standard verbs', () => {
    const resources = commands.map((c) => c.resource);
    for (const key of ['accounts', 'entries', 'api-keys', 'invoices', 'payments', 'transfers', 'webhooks']) {
      assert.ok(resources.includes(key), key);
    }
    for (const command of commands.filter((c) => c.resource !== 'api-keys')) {
      for (const verb of ['list', 'get', 'create', 'update', 'delete']) {
        assert.ok(verb in command.verbs, `${command.resource} ${verb}`);
      }
    }
    assert.match(usage(), /ledger <resource> <verb>/);
  });
});

describe('ledger CLI against a running app', () => {
  let ctx: TestContext;
  let io: Captured & { stdout: (t: string) => void; stderr: (t: string) => void; env: Record<string, string> };

  beforeEach(async () => {
    ctx = await createTestApp();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    const address = ctx.app.server.address() as AddressInfo;
    const captured: Captured = { out: [], err: [] };
    io = {
      ...captured,
      stdout: (t) => captured.out.push(t),
      stderr: (t) => captured.err.push(t),
      env: { LEDGER_URL: `http://127.0.0.1:${address.port}`, LEDGER_API_KEY: ctx.secret },
    };
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates, reads, updates and deletes through the CLI', async () => {
    assert.equal(await runLedgerCli(['accounts', 'create', '--name', 'Checking', '--type', 'asset'], io), 0);
    const created = JSON.parse(io.out.at(-1)!);
    assert.equal(created.name, 'Checking');
    assert.equal(await runLedgerCli(['accounts', 'get', created.id], io), 0);
    assert.equal(JSON.parse(io.out.at(-1)!).id, created.id);
    assert.equal(await runLedgerCli(['accounts', 'update', created.id, '--name', 'Main'], io), 0);
    assert.equal(JSON.parse(io.out.at(-1)!).name, 'Main');
    assert.equal(await runLedgerCli(['accounts', 'list', '--type', 'asset', '--limit', '5'], io), 0);
    assert.equal(JSON.parse(io.out.at(-1)!).pagination.total, 1);
    assert.equal(await runLedgerCli(['accounts', 'delete', created.id], io), 0);
    assert.deepEqual(JSON.parse(io.out.at(-1)!), { deleted: created.id });
  });

  it('prints the server error as JSON and exits 1', async () => {
    const account = await createAccount(ctx);
    assert.equal(await runLedgerCli(['accounts', 'create', '--name', account.name, '--type', 'asset'], io), 1);
    const error = JSON.parse(io.err.at(-1)!).error;
    assert.equal(error.status, 409);
    assert.equal(error.code, 'duplicate_name');
  });

  it('exits 2 on usage errors and prints help', async () => {
    assert.equal(await runLedgerCli([], io), 2);
    assert.match(io.out.at(-1)!, /usage: ledger/);
    assert.equal(await runLedgerCli(['nothing', 'list'], io), 2);
    assert.match(io.err.at(-1)!, /Unknown resource/);
    assert.equal(await runLedgerCli(['accounts', 'fly'], io), 2);
    assert.equal(await runLedgerCli(['accounts', 'get'], io), 2);
    assert.match(io.err.at(-1)!, /id is required/);
    assert.equal(await runLedgerCli(['accounts', 'create', '--bogus', '1'], io), 2);
  });

  it('runs a transition verb and exits 3 when the server is unreachable', async () => {
    assert.equal(await runLedgerCli(['counterparties', 'create', '--name', 'Acme', '--kind', 'company'], io), 0);
    const counterparty = JSON.parse(io.out.at(-1)!);
    assert.equal(await runLedgerCli(['invoices', 'create', '--counterpartyId', counterparty.id, '--number', 'INV-9', '--totalCents', '1000', '--issuedOn', '2024-06-01', '--dueOn', '2024-06-30'], io), 0);
    const invoice = JSON.parse(io.out.at(-1)!);
    assert.equal(await runLedgerCli(['invoices', 'issue', invoice.id], io), 0);
    assert.equal(JSON.parse(io.out.at(-1)!).status, 'issued');
    assert.equal(await runLedgerCli(['accounts', 'list', '--base-url', 'http://127.0.0.1:1'], io), 3);
  });
});
