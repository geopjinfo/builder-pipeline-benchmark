import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { AddressInfo } from 'node:net';
import { runLedgerCli } from '../../src/cli/main.js';
import { createTestApp, nextSeq, type TestContext } from '../helpers.js';

describe('ledger attachments command', () => {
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

  it('creates, lists, gets and deletes a attachment', async () => {

    void nextSeq;
    assert.equal(await runLedgerCli(['attachments', 'create', '--entityType', "entry", '--entityId', "00000000-0000-4000-8000-000000000001", '--fileName', "FileName 1", '--contentType', "application/pdf", '--sizeBytes', "2", '--sha256', "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], io), 0, out.at(-1));
    const created = JSON.parse(out.at(-1)!);
    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(await runLedgerCli(['attachments', 'list', '--limit', '5'], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).pagination.total, 1);
    assert.equal(await runLedgerCli(['attachments', 'get', created.id], io), 0, out.at(-1));
    assert.equal(JSON.parse(out.at(-1)!).id, created.id);
    assert.equal(await runLedgerCli(['attachments', 'delete', created.id], io), 0, out.at(-1));
    assert.equal(await runLedgerCli(['attachments', 'get', created.id], io), 1);
    assert.equal(JSON.parse(out.at(-1)!).error.status, 404);
  });

  it('rejects an unknown flag before calling the server', async () => {
    assert.equal(await runLedgerCli(['attachments', 'create', '--bogus', '1'], io), 2);
    assert.match(out.at(-1)!, /Unknown flag --bogus/);
  });
});
