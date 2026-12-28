import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openMemoryDatabase } from '../src/api/db.js';
import { runMigrations } from '../src/api/migrations.js';
import { createAccount, createTestApp, type TestContext } from '../test/helpers.js';

interface AccountBody {
  id: string;
  name: string;
}

interface ErrorResponse {
  error: { code: string; message: string; details?: unknown };
}

describe('account names are unique regardless of letter case', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  async function post(name: string) {
    return ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: { name, type: 'asset' } });
  }

  async function patch(id: string, name: string) {
    return ctx.app.inject({ method: 'PATCH', url: `/accounts/${id}`, headers: ctx.headers, payload: { name } });
  }

  async function names(): Promise<string[]> {
    const response = await ctx.app.inject({ method: 'GET', url: '/accounts', headers: ctx.headers });
    return response.json<{ data: AccountBody[] }>().data.map((account) => account.name);
  }

  it('answers 409 when POST uses an existing name in a different letter case', async () => {
    await createAccount(ctx, { name: 'Checking' });
    const response = await post('checking');
    assert.equal(response.statusCode, 409);
    assert.equal(response.json<ErrorResponse>().error.code, 'conflict');
  });

  it('returns the conflict message shape with the requested name on a case-insensitive POST conflict', async () => {
    await createAccount(ctx, { name: 'Checking' });
    const response = await post('CHECKING');
    assert.equal(response.statusCode, 409);
    const body = response.json<ErrorResponse>();
    assert.deepEqual(Object.keys(body), ['error']);
    assert.equal(body.error.code, 'conflict');
    assert.equal(body.error.message, 'An account named "CHECKING" already exists');
    assert.equal(body.error.details, undefined);
  });

  it('ignores surrounding whitespace and letter case together on POST', async () => {
    await createAccount(ctx, { name: 'Checking' });
    const response = await post('  cHeCkInG  ');
    assert.equal(response.statusCode, 409);
    assert.equal(response.json<ErrorResponse>().error.code, 'conflict');
  });

  it('does not create a second account when POST conflicts on letter case', async () => {
    await createAccount(ctx, { name: 'Checking' });
    await post('checking');
    assert.deepEqual(await names(), ['Checking']);
  });

  it('answers 409 when PATCH renames to another account name in a different letter case', async () => {
    const first = await createAccount(ctx, { name: 'First' });
    await createAccount(ctx, { name: 'Second' });
    const response = await patch(first.id, 'SECOND');
    assert.equal(response.statusCode, 409);
    const body = response.json<ErrorResponse>();
    assert.equal(body.error.code, 'conflict');
    assert.equal(body.error.message, 'An account named "SECOND" already exists');
  });

  it('leaves the account unchanged after a PATCH conflict on letter case', async () => {
    const first = await createAccount(ctx, { name: 'First' });
    await createAccount(ctx, { name: 'Second' });
    ctx.clock.advance(60_000);
    await patch(first.id, ' second ');
    const response = await ctx.app.inject({ method: 'GET', url: `/accounts/${first.id}`, headers: ctx.headers });
    assert.deepEqual(response.json(), first);
  });

  it('[keeps] allows PATCH that only changes the letter case of the account own name', async () => {
    const account = await createAccount(ctx, { name: 'Checking' });
    const response = await patch(account.id, 'CHECKING');
    assert.equal(response.statusCode, 200);
    assert.equal(response.json<AccountBody>().name, 'CHECKING');
    assert.deepEqual(await names(), ['CHECKING']);
  });

  it('[keeps] still answers 409 for an exact duplicate name and 201 for a different name', async () => {
    await createAccount(ctx, { name: 'Checking' });
    const duplicate = await post('Checking');
    assert.equal(duplicate.statusCode, 409);
    assert.equal(duplicate.json<ErrorResponse>().error.code, 'conflict');
    const other = await post('Savings');
    assert.equal(other.statusCode, 201);
    assert.deepEqual(await names(), ['Checking', 'Savings']);
  });

  it('finds an account by name regardless of letter case in the database query', async () => {
    const account = await createAccount(ctx, { name: 'Checking' });
    assert.deepEqual(ctx.app.repos.accounts.findByName('cHECKING'), account);
    assert.equal(ctx.app.repos.accounts.findByName('Savings'), undefined);
  });
});

describe('account name uniqueness in the database', () => {
  it('refuses two account rows whose names differ only in letter case', () => {
    const db = openMemoryDatabase();
    runMigrations(db);
    const insert = db.prepare(
      "INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, 'asset', 'USD', '', '')",
    );
    insert.run('11111111-1111-4111-8111-111111111111', 'Checking');
    assert.throws(() => insert.run('22222222-2222-4222-8222-222222222222', 'checking'), /UNIQUE/);
    const count = db.prepare('SELECT COUNT(*) AS count FROM accounts').get() as { count: number };
    assert.equal(Number(count.count), 1);
    db.close();
  });
});
