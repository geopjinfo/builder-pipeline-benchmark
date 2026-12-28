import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openMemoryDatabase, type Database } from '../src/api/db.js';
import type { Account } from '../src/api/repositories/accounts.js';
import type { Entry } from '../src/api/repositories/entries.js';
import { createManualClock, type ManualClock } from '../src/shared/clock.js';
import { silentLogger } from '../src/shared/logger.js';

export interface TestContext {
  app: LedgerApp;
  db: Database;
  clock: ManualClock;
  headers: Record<string, string>;
  secret: string;
  close(): Promise<void>;
}

export async function createTestApp(): Promise<TestContext> {
  const db = openMemoryDatabase();
  const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
  const app = buildApp({ db, clock, logger: silentLogger });
  await app.ready();
  const issued = app.repos.apiKeys.issue('test');
  return {
    app,
    db,
    clock,
    secret: issued.secret,
    headers: { 'x-api-key': issued.secret },
    async close() {
      await app.close();
      db.close();
    },
  };
}

export async function createAccount(
  ctx: TestContext,
  overrides: Partial<{ name: string; type: string; currency: string }> = {},
): Promise<Account> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/accounts',
    headers: ctx.headers,
    payload: { name: 'Checking', type: 'asset', ...overrides },
  });
  if (response.statusCode !== 201) {
    throw new Error(`createAccount failed: ${response.body}`);
  }
  return response.json<Account>();
}

export async function createEntry(
  ctx: TestContext,
  accountId: string,
  overrides: Partial<{ amountCents: number; category: string; memo: string; occurredAt: string }> = {},
): Promise<Entry> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/entries',
    headers: ctx.headers,
    payload: { accountId, amountCents: 1000, category: 'general', occurredAt: '2024-06-01', ...overrides },
  });
  if (response.statusCode !== 201) {
    throw new Error(`createEntry failed: ${response.body}`);
  }
  return response.json<Entry>();
}

export function seedLedger(db: Database): { checking: string; card: string } {
  const now = '2024-06-01T00:00:00.000Z';
  const checking = '11111111-1111-4111-8111-111111111111';
  const card = '22222222-2222-4222-8222-222222222222';
  const insertAccount = db.prepare(
    'INSERT INTO accounts (id, name, type, currency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  insertAccount.run(checking, 'Checking', 'asset', 'USD', now, now);
  insertAccount.run(card, 'Credit Card', 'liability', 'USD', now, now);

  const insertEntry = db.prepare(
    'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const rows: Array<[string, number, string, string]> = [
    [checking, 300000, 'salary', '2024-04-01'],
    [checking, -120000, 'rent', '2024-04-02'],
    [checking, -4550, 'groceries', '2024-04-10'],
    [checking, 300000, 'salary', '2024-05-01'],
    [checking, -120000, 'rent', '2024-05-02'],
    [card, -8999, 'groceries', '2024-05-12'],
    [card, -2500, 'dining', '2024-05-20'],
    [checking, 300000, 'salary', '2024-06-01'],
    [card, -15000, 'dining', '2024-06-03'],
  ];
  rows.forEach(([accountId, amount, category, date], index) => {
    insertEntry.run(`00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`, accountId, amount, category, null, date, now, now);
  });
  return { checking, card };
}
