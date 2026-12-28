import { buildApp, type LedgerApp } from '../src/api/app.js';
import { openMemoryDatabase, type Database } from '../src/core/db.js';
import type { Role } from '../src/core/permissions.js';
import type { Account, Entry, ApiKey, Category, Counterparty, Tag, Budget, Invoice, Payment, Statement, ExchangeRate, Reconciliation, Transfer, RecurringRule, Webhook, Attachment, Note } from '../src/modules/index.js';
import { createManualClock, type ManualClock } from '../src/shared/clock.js';
import { silentLogger } from '../src/shared/logger.js';

export interface TestContext {
  app: LedgerApp;
  db: Database;
  clock: ManualClock;
  headers: Record<string, string>;
  secret: string;
  /** Headers of a second key with the given role (admin by default: the same key as `headers`). */
  as(role: Role): Record<string, string>;
  close(): Promise<void>;
}

let seq = 0;

/** A process-wide counter so that unique names never collide between helper calls. */
export function nextSeq(): number {
  return ++seq;
}

export async function createTestApp(): Promise<TestContext> {
  const db = openMemoryDatabase();
  const clock = createManualClock(new Date('2024-06-15T12:00:00.000Z'));
  const app = buildApp({ db, clock, logger: silentLogger });
  await app.ready();
  const issued = app.repos.apiKeys.issue('test', 'admin');
  const extra = new Map<Role, Record<string, string>>();
  return {
    app,
    db,
    clock,
    secret: issued.secret,
    headers: { 'x-api-key': issued.secret },
    as(role) {
      let headers = extra.get(role);
      if (!headers) {
        headers = { 'x-api-key': app.repos.apiKeys.issue(`test-${role}`, role).secret };
        extra.set(role, headers);
      }
      return headers;
    },
    async close() {
      await app.close();
      db.close();
    },
  };
}

export function sampleAccount(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: `Name seq-${nextSeq()}`,
    type: "asset",
    currency: "USD",
    allowNegative: true,
    ...overrides,
  };
}

export async function createAccount(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Account> {

  const response = await ctx.app.inject({ method: 'POST', url: '/accounts', headers: ctx.headers, payload: sampleAccount(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createAccount failed: ${response.body}`);
  }
  return response.json<Account>();
}

export function sampleEntry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    amountCents: 1000,
    category: "Category 1",
    occurredAt: "2024-06-01",
    ...overrides,
  };
}

export async function createEntry(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Entry> {
  if (overrides.accountId === undefined) {
    overrides = { ...overrides, accountId: (await createAccount(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createEntry failed: ${response.body}`);
  }
  return response.json<Entry>();
}

export function sampleCategory(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: `Name seq-${nextSeq()}`,
    kind: "income",
    archived: true,
    ...overrides,
  };
}

export async function createCategory(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Category> {

  const response = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: sampleCategory(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createCategory failed: ${response.body}`);
  }
  return response.json<Category>();
}

export function sampleCounterparty(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: `Name seq-${nextSeq()}`,
    kind: "person",
    ...overrides,
  };
}

export async function createCounterparty(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Counterparty> {

  const response = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: sampleCounterparty(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createCounterparty failed: ${response.body}`);
  }
  return response.json<Counterparty>();
}

export function sampleTag(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: `Name seq-${nextSeq()}`,
    color: "#336699",
    ...overrides,
  };
}

export async function createTag(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Tag> {

  const response = await ctx.app.inject({ method: 'POST', url: '/tags', headers: ctx.headers, payload: sampleTag(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createTag failed: ${response.body}`);
  }
  return response.json<Tag>();
}

export function sampleBudget(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    period: "monthly",
    amountCents: 2500,
    currency: "USD",
    startsOn: "2024-01-01",
    ...overrides,
  };
}

export async function createBudget(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Budget> {
  if (overrides.categoryId === undefined) {
    overrides = { ...overrides, categoryId: (await createCategory(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/budgets', headers: ctx.headers, payload: sampleBudget(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createBudget failed: ${response.body}`);
  }
  return response.json<Budget>();
}

export function sampleInvoice(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    number: `INV-${String(nextSeq()).padStart(4, '0')}`,
    currency: "USD",
    totalCents: 2500,
    issuedOn: "2024-06-01",
    dueOn: "2024-06-30",
    ...overrides,
  };
}

export async function createInvoice(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Invoice> {
  if (overrides.counterpartyId === undefined) {
    overrides = { ...overrides, counterpartyId: (await createCounterparty(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/invoices', headers: ctx.headers, payload: sampleInvoice(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createInvoice failed: ${response.body}`);
  }
  return response.json<Invoice>();
}

export function samplePayment(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    amountCents: 2500,
    paidOn: "2024-06-10",
    method: "transfer",
    ...overrides,
  };
}

export async function createPayment(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Payment> {
  if (overrides.invoiceId === undefined) {
    overrides = { ...overrides, invoiceId: (await createInvoice(ctx)).id };
  }
  if (overrides.accountId === undefined) {
    overrides = { ...overrides, accountId: (await createAccount(ctx)).id };
  }
  await ctx.app.inject({ method: 'POST', url: `/invoices/${String(overrides.invoiceId)}/issue`, headers: ctx.headers });
  const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createPayment failed: ${response.body}`);
  }
  return response.json<Payment>();
}

export function sampleStatement(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    periodStart: "2024-05-01",
    periodEnd: "2024-05-31",
    ...overrides,
  };
}

export async function createStatement(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Statement> {
  if (overrides.accountId === undefined) {
    overrides = { ...overrides, accountId: (await createAccount(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: sampleStatement(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createStatement failed: ${response.body}`);
  }
  return response.json<Statement>();
}

export function sampleExchangeRate(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    base: "USD",
    quote: "EUR",
    asOf: "2024-06-01",
    rateMicros: 901000,
    source: "Source 1",
    ...overrides,
  };
}

export async function createExchangeRate(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<ExchangeRate> {

  const response = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: sampleExchangeRate(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createExchangeRate failed: ${response.body}`);
  }
  return response.json<ExchangeRate>();
}

export function sampleReconciliation(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    asOf: "2024-06-01",
    expectedCents: 1000,
    ...overrides,
  };
}

export async function createReconciliation(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Reconciliation> {
  if (overrides.accountId === undefined) {
    overrides = { ...overrides, accountId: (await createAccount(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/reconciliations', headers: ctx.headers, payload: sampleReconciliation(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createReconciliation failed: ${response.body}`);
  }
  return response.json<Reconciliation>();
}

export function sampleTransfer(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    amountCents: 2500,
    occurredAt: "2024-06-01",
    ...overrides,
  };
}

export async function createTransfer(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Transfer> {
  if (overrides.fromAccountId === undefined) {
    overrides = { ...overrides, fromAccountId: (await createAccount(ctx)).id };
  }
  if (overrides.toAccountId === undefined) {
    overrides = { ...overrides, toAccountId: (await createAccount(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createTransfer failed: ${response.body}`);
  }
  return response.json<Transfer>();
}

export function sampleRecurringRule(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    amountCents: 1000,
    category: "Category 1",
    cadence: "daily",
    nextRunOn: "2024-06-01",
    active: true,
    ...overrides,
  };
}

export async function createRecurringRule(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<RecurringRule> {
  if (overrides.accountId === undefined) {
    overrides = { ...overrides, accountId: (await createAccount(ctx)).id };
  }
  const response = await ctx.app.inject({ method: 'POST', url: '/recurring-rules', headers: ctx.headers, payload: sampleRecurringRule(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createRecurringRule failed: ${response.body}`);
  }
  return response.json<RecurringRule>();
}

export function sampleWebhook(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    url: "https://hooks.example.com/1",
    events: ["counterparty.created"],
    active: true,
    ...overrides,
  };
}

export async function createWebhook(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Webhook> {

  const response = await ctx.app.inject({ method: 'POST', url: '/webhooks', headers: ctx.headers, payload: sampleWebhook(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createWebhook failed: ${response.body}`);
  }
  return response.json<Webhook>();
}

export function sampleAttachment(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    entityType: "entry",
    entityId: "00000000-0000-4000-8000-000000000001",
    fileName: "FileName 1",
    contentType: "application/pdf",
    sizeBytes: 2,
    sha256: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    ...overrides,
  };
}

export async function createAttachment(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Attachment> {

  const response = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createAttachment failed: ${response.body}`);
  }
  return response.json<Attachment>();
}

export function sampleNote(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    entityType: "account",
    entityId: "00000000-0000-4000-8000-000000000001",
    body: "Body 1",
    pinned: false,
    ...overrides,
  };
}

export async function createNote(ctx: TestContext, overrides: Record<string, unknown> = {}): Promise<Note> {

  const response = await ctx.app.inject({ method: 'POST', url: '/notes', headers: ctx.headers, payload: sampleNote(overrides) });
  if (response.statusCode !== 201) {
    throw new Error(`createNote failed: ${response.body}`);
  }
  return response.json<Note>();
}

export function seedLedger(db: Database): { checking: string; card: string } {
  const now = '2024-06-01T00:00:00.000Z';
  const checking = '11111111-1111-4111-8111-111111111111';
  const card = '22222222-2222-4222-8222-222222222222';
  const insertAccount = db.prepare(
    'INSERT INTO accounts (id, name, type, currency, allow_negative, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  insertAccount.run(checking, 'Checking', 'asset', 'USD', 1, now, now);
  insertAccount.run(card, 'Credit Card', 'liability', 'USD', 1, now, now);

  const insertEntry = db.prepare(
    'INSERT INTO entries (id, account_id, amount_cents, category, memo, occurred_at, counterparty_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)',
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
