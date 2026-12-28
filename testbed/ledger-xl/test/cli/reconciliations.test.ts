import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import { runLedgerCli } from '../../src/cli/main.js';
import { createAccount, createTestApp, nextSeq, type TestContext } from '../helpers.js';

describe('ledger reconciliations command', () => {
  let ctx: TestContext;
  let out: string[];
  let io: { stdout: (t: string) => void; stderr: (t: string) => void; env: Record<string, string> };

  beforeEach(async () => {
    ctx = await createTestApp();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    const address = ctx.app.server.address() as AddressInfo;
    out = [];
    io = { stdout: (t) => out.push(t), stderr: (t) => out.push(t), env: { LEDGER_URL: `http://127.0.0.1:${address.port}`, LEDGER_API_KEY: ctx.secret } };
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('creates, lists, gets and deletes a reconciliation', async () => {
    const account = await createAccount(ctx);
    void nextSeq;
    assert.equal(await runLedgerCli(['reconciliations', 'create', '--accountId', account.id, '--asOf', "2024-06-01", '--expectedCents', "1000"], io), 0, out.at(-1));
    const created = JSON.parse(out.at(-1)!);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(await runLedgerCli(['reconciliations', 'list', '--limit', '5'], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).pagination.total, 1);
    assert.equal(await runLedgerCli(['reconciliations', 'get', created.id], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).id, created.id);
    assert.equal(await runLedgerCli(['reconciliations', 'delete', created.id], io), 0, out.at(-1));
    assert.equal(await runLedgerCli(['reconciliations', 'get', created.id], io), 1);
    assert.equal(JSON.parse(out.at(-1)!).error.status, 404);
  });

  it('rejects an unknown flag before calling the server', async () => {
    assert.equal(await runLedgerCli(['reconciliations', 'create', '--bogus', '1'], io), 2);
    assert.match(out.at(-1)!, /Unknown flag --bogus/);
  });
});
