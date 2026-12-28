import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { buildApp } from '../src/api/app.js';
import { runLedgerCli, usage } from '../src/cli/main.js';
import { LedgerClient } from '../src/client/index.js';
import { openMemoryDatabase } from '../src/core/db.js';
import { silentLogger } from '../src/shared/logger.js';
import {
  createAccount,
  createAttachment,
  createBudget,
  createEntry,
  createExchangeRate,
  createInvoice,
  createPayment,
  createReconciliation,
  createRecurringRule,
  createStatement,
  createTag,
  createTestApp,
  createWebhook,
  type TestContext,
} from '../test/helpers.js';

interface RegisteredRoute {
  method: string;
  url: string;
  permission: string | undefined;
  isPublic: boolean;
}

/** Every route the app registers, with its access config, as `METHOD /url`. */
function registeredRoutes(): Map<string, RegisteredRoute> {
  const routes = new Map<string, RegisteredRoute>();
  const db = openMemoryDatabase();
  const app = buildApp({
    db,
    logger: silentLogger,
    onRoute(route) {
      const config = (route.config ?? {}) as { permission?: string; public?: boolean };
      for (const method of ([] as string[]).concat(route.method)) {
        if (method !== 'HEAD') routes.set(`${method} ${route.url}`, { method, url: route.url, permission: config.permission, isPublic: !!config.public });
      }
    },
  });
  void app;
  db.close();
  return routes;
}

/** The twenty routes the review found in none of the three surfaces. */
const formerGaps = [
  'GET /accounts/{id}/balance',
  'GET /accounts/{id}/transfers',
  'POST /tags/{id}/entries/{entryId}',
  'DELETE /tags/{id}/entries/{entryId}',
  'GET /tags/{id}/entries',
  'GET /budgets/{id}/usage',
  'GET /invoices/{id}/balance',
  'GET /invoices/overdue',
  'POST /payments/{id}/settle',
  'GET /statements/{id}/lines',
  'GET /statements/{id}/csv',
  'POST /statements/{id}/refresh',
  'GET /exchange-rates/convert',
  'POST /reconciliations/{id}/refresh',
  'POST /recurring-rules/{id}/run',
  'POST /recurring-rules/run-due',
  'POST /webhooks/dispatch',
  'POST /webhooks/{id}/ping',
  'GET /webhooks/{id}/deliveries',
  'GET /attachments/by-entity/{entityType}/{entityId}',
];

type Operation = { operationId?: string; parameters?: Array<{ name: string; in: string; required?: boolean }>; responses?: Record<string, { content?: Record<string, { schema?: unknown }> }>; 'x-permission'?: string };

function operations(document: { paths: Record<string, Record<string, Operation>> }): Array<{ key: string; path: string; method: string; op: Operation }> {
  const out: Array<{ key: string; path: string; method: string; op: Operation }> = [];
  for (const [path, item] of Object.entries(document.paths)) {
    for (const [method, op] of Object.entries(item)) out.push({ key: `${method.toUpperCase()} ${path}`, path, method: method.toUpperCase(), op });
  }
  return out;
}

function collectRefs(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => collectRefs(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '$ref' && typeof v === 'string') out.push(v);
      else collectRefs(v, out);
    }
  }
  return out;
}

describe('surface 1: the API document covers every route', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('documents every registered route and registers every documented route', async () => {
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const registered = registeredRoutes();
    const documented = new Set(operations(document).map((o) => o.key.replace(/\{(\w+)\}/g, ':$1')));
    const missing = [...registered.keys()].filter((route) => !documented.has(route));
    assert.deepEqual(missing, [], `registered but not documented: ${missing.join(', ')}`);
    const extra = [...documented].filter((route) => !registered.has(route) && route !== 'GET /metrics');
    assert.deepEqual(extra, [], `documented but not registered: ${extra.join(', ')}`);
    assert.ok(registered.size > 120, `only ${registered.size} routes registered`);
  });

  it('states the permission of every operation as the route checks it', async () => {
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const registered = registeredRoutes();
    let checked = 0;
    for (const { key, op } of operations(document)) {
      const route = registered.get(key.replace(/\{(\w+)\}/g, ':$1'));
      if (!route) continue;
      checked += 1;
      if (route.isPublic) assert.equal(op['x-permission'], undefined, `${key} is public but documents a permission`);
      // A guarded route documents the permission it checks. A route that checks none (a separate finding) is not compared.
      else if (route.permission !== undefined) assert.equal(op['x-permission'], route.permission, `${key}: documented ${op['x-permission']}, route checks ${route.permission}`);
    }
    assert.ok(checked > 120);
  });

  it('[keeps] declares every path parameter, a success response and a unique operation id, and every reference resolves', async () => {
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const ids = new Map<string, string>();
    for (const { key, path, op } of operations(document)) {
      assert.ok(op.operationId, `${key} has no operationId`);
      assert.equal(ids.has(op.operationId!), false, `operationId ${op.operationId} is used by ${ids.get(op.operationId!)} and ${key}`);
      ids.set(op.operationId!, key);
      for (const name of [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1])) {
        const param = (op.parameters ?? []).find((p) => p.in === 'path' && p.name === name);
        assert.ok(param?.required, `${key}: path parameter ${name} is not declared as required`);
      }
      assert.ok(Object.keys(op.responses ?? {}).some((status) => ['200', '201', '204'].includes(status)), `${key} has no success response`);
    }
    const schemas = document.components.schemas as Record<string, unknown>;
    for (const ref of collectRefs(document)) {
      const name = ref.replace('#/components/schemas/', '');
      assert.ok(ref.startsWith('#/components/schemas/') && name in schemas, `unresolved reference ${ref}`);
    }
  });

  it('gives each formerly missing operation a response body schema, text/csv for the statement export', async () => {
    const document = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    const byKey = new Map(operations(document).map((o) => [o.key, o.op]));
    for (const key of formerGaps) {
      const op = byKey.get(key);
      assert.ok(op, `${key} is not documented`);
      const success = Object.entries(op!.responses ?? {}).find(([status]) => ['200', '201', '204'].includes(status));
      assert.ok(success, `${key} has no success response`);
      const [status, response] = success!;
      if (status === '204') continue;
      const content = response.content ?? {};
      if (key === 'GET /statements/{id}/csv') assert.ok(content['text/csv'], `${key} does not declare text/csv`);
      else assert.ok(content['application/json']?.schema, `${key} has no JSON response schema`);
    }
    const permissions = Object.fromEntries(formerGaps.map((key) => [key, byKey.get(key)?.['x-permission']]));
    assert.equal(permissions['GET /budgets/{id}/usage'], 'budgets:read');
    assert.equal(permissions['POST /payments/{id}/settle'], 'payments:write');
    assert.equal(permissions['POST /tags/{id}/entries/{entryId}'], undefined, 'a route that checks no permission is documented without one');
    assert.equal(permissions['POST /recurring-rules/run-due'], undefined, 'a route that checks no permission is documented without one');
    assert.equal(permissions['GET /webhooks/{id}/deliveries'], 'webhooks:read');
  });
});

describe('surface 2: the typed client reaches every route', () => {
  let ctx: TestContext;
  let client: LedgerClient;

  beforeEach(async () => {
    ctx = await createTestApp();
    await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    const address = ctx.app.server.address() as AddressInfo;
    client = new LedgerClient({ baseUrl: `http://127.0.0.1:${address.port}`, apiKey: ctx.secret });
  });

  afterEach(async () => {
    await ctx.close();
  });

  it('reads an account balance and the transfers of an account', async () => {
    const account = await createAccount(ctx);
    const other = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 5000 });
    await createEntry(ctx, { accountId: account.id, amountCents: -1500 });
    const balance = await client.accounts.balance(account.id);
    assert.equal(balance.accountId, account.id);
    assert.equal(balance.currency, 'USD');
    assert.equal(balance.balanceCents, 3500);
    assert.equal(balance.entryCount, 2);
    const transfer = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: { fromAccountId: account.id, toAccountId: other.id, amountCents: 500, occurredAt: '2024-06-02' } });
    assert.equal(transfer.statusCode, 201, transfer.body);
    const transfers = await client.accounts.transfers(account.id, { limit: 5 });
    assert.equal(transfers.pagination.total, 1);
    assert.equal(transfers.data[0]?.id, transfer.json().id);
  });

  it('attaches a tag to an entry, lists the entries of the tag and detaches it', async () => {
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx);
    const attached = await client.tags.attach(tag.id, entry.id);
    assert.deepEqual(attached, { tagId: tag.id, entryId: entry.id });
    const listed = await client.tags.entries(tag.id);
    assert.deepEqual(listed, [entry.id]);
    await client.tags.detach(tag.id, entry.id);
    assert.deepEqual(await client.tags.entries(tag.id), []);
  });

  it('reads the usage of a budget as of a date', async () => {
    const account = await createAccount(ctx);
    const budget = await createBudget(ctx, { amountCents: 10000, startsOn: '2024-06-01', period: 'monthly' });
    const category = (await ctx.app.inject({ method: 'GET', url: `/categories/${budget.categoryId}`, headers: ctx.headers })).json();
    await createEntry(ctx, { accountId: account.id, amountCents: -2500, category: category.name, occurredAt: '2024-06-10' });
    const usage = await client.budgets.usage(budget.id, { asOf: '2024-06-15' });
    assert.equal(usage.budgetId, budget.id);
    assert.equal(usage.amountCents, 10000);
    assert.equal(Math.abs(usage.spentCents), 2500);
    assert.equal(typeof usage.remainingCents, 'number');
  });

  it('reads an invoice balance and the overdue invoices as of a date', async () => {
    const invoice = await createInvoice(ctx, { totalCents: 8000, dueOn: '2024-06-30' });
    assert.equal((await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers })).statusCode, 200);
    const balance = await client.invoices.balance(invoice.id);
    assert.equal(balance.invoiceId, invoice.id);
    assert.equal(balance.totalCents, 8000);
    assert.equal(balance.paidCents, 0);
    assert.equal(balance.outstandingCents, 8000);
    const overdue = await client.invoices.overdue({ asOf: '2024-07-15' });
    assert.deepEqual(overdue.map((row) => row.id), [invoice.id]);
    assert.deepEqual(await client.invoices.overdue({ asOf: '2024-06-15' }), []);
  });

  it('settles a payment', async () => {
    const payment = await createPayment(ctx);
    assert.equal(payment.status, 'pending');
    const settled = await client.payments.settle(payment.id);
    assert.equal(settled.id, payment.id);
    assert.equal(settled.status, 'settled');
  });

  it('reads statement lines, the CSV export as text, and refreshes a statement', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 1200, occurredAt: '2024-05-03', category: 'salary' });
    const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    const lines = await client.statements.lines(statement.id);
    assert.equal(lines.length, 1);
    assert.equal(lines[0]?.amountCents, 1200);
    assert.equal(lines[0]?.runningCents, 1200);
    const csv = await client.statements.csv(statement.id);
    assert.equal(typeof csv, 'string');
    assert.ok(csv.startsWith('occurred_at,category,memo,amount_cents,running_cents\n'), csv);
    assert.ok(csv.includes('2024-05-03,salary,,1200,1200'), csv);
    await createEntry(ctx, { accountId: account.id, amountCents: 300, occurredAt: '2024-05-20', category: 'salary' });
    const refreshed = await client.statements.refresh(statement.id);
    assert.equal(refreshed.id, statement.id);
    assert.equal((await client.statements.lines(statement.id)).length, 2);
  });

  it('converts an amount with the latest rate on or before a date', async () => {
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 901000 });
    const converted = await client.exchangeRates.convert({ from: 'USD', to: 'EUR', amountCents: 10000, asOf: '2024-06-15' });
    assert.equal(converted.convertedCents, 9010);
    assert.equal(converted.rateAsOf, '2024-06-01');
    assert.equal(converted.rateMicros, 901000);
  });

  it('refreshes a reconciliation, runs one rule and runs the due rules', async () => {
    const account = await createAccount(ctx);
    const reconciliation = await createReconciliation(ctx, { accountId: account.id, expectedCents: 1000 });
    await createEntry(ctx, { accountId: account.id, amountCents: 1000, occurredAt: '2024-05-30' });
    const refreshed = await client.reconciliations.refresh(reconciliation.id);
    assert.equal(refreshed.id, reconciliation.id);
    const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'daily', nextRunOn: '2024-06-01' });
    const run = await client.recurringRules.run(rule.id, { asOf: '2024-06-03' });
    assert.equal(run.ruleId, rule.id);
    assert.equal(run.created, 3);
    assert.equal(run.nextRunOn, '2024-06-04');
    const due = await client.recurringRules.runDue({ asOf: '2024-06-05' });
    assert.deepEqual(due, { asOf: '2024-06-05', rules: 1, entriesCreated: 2 });
  });

  it('dispatches pending events, pings a webhook and lists its deliveries', async () => {
    const hook = await createWebhook(ctx, { events: ['account.created', 'webhook.ping'] });
    const sent: string[] = [];
    ctx.app.services.webhooks.setTransport(async (request) => {
      sent.push(request.headers['x-ledger-event'] ?? '');
      return { status: 200 };
    });
    await createAccount(ctx);
    const dispatched = await client.webhooks.dispatch({ limit: 50 });
    assert.equal(dispatched.deliveries >= 1, true, JSON.stringify(dispatched));
    assert.equal(dispatched.delivered, dispatched.deliveries);
    const ping = await client.webhooks.ping(hook.id);
    assert.equal(ping.webhookId, hook.id);
    assert.equal(ping.status, 'delivered');
    assert.ok(sent.includes('webhook.ping'));
    const deliveries = await client.webhooks.deliveries(hook.id, { limit: 10 });
    assert.equal(deliveries.pagination.total, sent.length);
  });

  it('lists the attachments of one entity', async () => {
    const entry = await createEntry(ctx);
    const attachment = await createAttachment(ctx, { entityType: 'entry', entityId: entry.id });
    await createAttachment(ctx);
    const page = await client.attachments.byEntity('entry', entry.id, { limit: 10 });
    assert.equal(page.pagination.total, 1);
    assert.equal(page.data[0]?.id, attachment.id);
  });
});

describe('surface 3: the CLI reaches every route', () => {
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

  const last = () => JSON.parse(out.at(-1)!);

  it('lists every verb in the help text, under its resource', () => {
    const expected: Record<string, string[]> = {
      accounts: ['balance', 'transfers'],
      tags: ['attach', 'detach', 'entries'],
      budgets: ['usage'],
      invoices: ['balance', 'overdue'],
      payments: ['settle'],
      statements: ['lines', 'csv', 'refresh'],
      'exchange-rates': ['convert'],
      reconciliations: ['refresh'],
      'recurring-rules': ['run', 'run-due'],
      webhooks: ['dispatch', 'ping', 'deliveries'],
      attachments: ['by-entity'],
    };
    const lines = usage().split('\n');
    for (const [resource, verbs] of Object.entries(expected)) {
      const line = lines.find((l) => l.trim().startsWith(`${resource} `));
      assert.ok(line, `no help line for ${resource}`);
      const listed = line!.trim().slice(resource.length).split(',').map((v) => v.trim());
      for (const verb of verbs) assert.ok(listed.includes(verb), `${resource} help lacks ${verb}: ${line}`);
    }
  });

  it('reads an account balance and tags an entry from the command line', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 4200 });
    assert.equal(await runLedgerCli(['accounts', 'balance', account.id], io), 0, out.at(-1));
    assert.equal(last().balanceCents, 4200);
    assert.equal(await runLedgerCli(['accounts', 'transfers', account.id, '--limit', '5'], io), 0, out.at(-1));
    assert.equal(last().pagination.total, 0);
    const tag = await createTag(ctx);
    const entry = await createEntry(ctx, { accountId: account.id });
    assert.equal(await runLedgerCli(['tags', 'attach', tag.id, entry.id], io), 0, out.at(-1));
    assert.deepEqual(last(), { tagId: tag.id, entryId: entry.id });
    assert.equal(await runLedgerCli(['tags', 'entries', tag.id], io), 0, out.at(-1));
    assert.deepEqual(last(), [entry.id]);
    assert.equal(await runLedgerCli(['tags', 'detach', tag.id, entry.id], io), 0, out.at(-1));
    assert.equal(await runLedgerCli(['tags', 'entries', tag.id], io), 0, out.at(-1));
    assert.deepEqual(last(), []);
    assert.equal(await runLedgerCli(['tags', 'attach', tag.id], io), 2, 'a missing entry id is a usage error');
  });

  it('reads budget usage, invoice balance and overdue invoices, and settles a payment', async () => {
    const budget = await createBudget(ctx, { amountCents: 10000, startsOn: '2024-06-01' });
    assert.equal(await runLedgerCli(['budgets', 'usage', budget.id, '--asOf', '2024-06-15'], io), 0, out.at(-1));
    assert.equal(last().budgetId, budget.id);
    assert.equal(last().amountCents, 10000);
    const invoice = await createInvoice(ctx, { totalCents: 8000, dueOn: '2024-06-30' });
    await ctx.app.inject({ method: 'POST', url: `/invoices/${invoice.id}/issue`, headers: ctx.headers });
    assert.equal(await runLedgerCli(['invoices', 'balance', invoice.id], io), 0, out.at(-1));
    assert.equal(last().outstandingCents, 8000);
    assert.equal(await runLedgerCli(['invoices', 'overdue', '--asOf', '2024-07-15'], io), 0, out.at(-1));
    assert.deepEqual(last().map((row: { id: string }) => row.id), [invoice.id]);
    const payment = await createPayment(ctx);
    assert.equal(await runLedgerCli(['payments', 'settle', payment.id], io), 0, out.at(-1));
    assert.equal(last().status, 'settled');
  });

  it('prints statement lines as JSON and the CSV export as text, and refreshes statements and reconciliations', async () => {
    const account = await createAccount(ctx);
    await createEntry(ctx, { accountId: account.id, amountCents: 1200, occurredAt: '2024-05-03', category: 'salary' });
    const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
    assert.equal(await runLedgerCli(['statements', 'lines', statement.id], io), 0, out.at(-1));
    assert.equal(last().length, 1);
    assert.equal(await runLedgerCli(['statements', 'csv', statement.id], io), 0, out.at(-1));
    assert.ok(out.at(-1)!.startsWith('occurred_at,category,memo,amount_cents,running_cents\n'), `the csv verb must print the text as is: ${out.at(-1)}`);
    assert.equal(await runLedgerCli(['statements', 'refresh', statement.id], io), 0, out.at(-1));
    assert.equal(last().id, statement.id);
    const reconciliation = await createReconciliation(ctx, { accountId: account.id, expectedCents: 1200 });
    assert.equal(await runLedgerCli(['reconciliations', 'refresh', reconciliation.id], io), 0, out.at(-1));
    assert.equal(last().id, reconciliation.id);
  });

  it('converts amounts, runs rules, dispatches and pings webhooks and lists attachments by entity', async () => {
    await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01', rateMicros: 901000 });
    assert.equal(await runLedgerCli(['exchange-rates', 'convert', '--from', 'USD', '--to', 'EUR', '--amountCents', '10000', '--asOf', '2024-06-15'], io), 0, out.at(-1));
    assert.equal(last().convertedCents, 9010);
    const rule = await createRecurringRule(ctx, { cadence: 'daily', nextRunOn: '2024-06-01' });
    assert.equal(await runLedgerCli(['recurring-rules', 'run', rule.id, '--asOf', '2024-06-02'], io), 0, out.at(-1));
    assert.equal(last().created, 2);
    assert.equal(await runLedgerCli(['recurring-rules', 'run-due', '--asOf', '2024-06-04'], io), 0, out.at(-1));
    assert.deepEqual(last(), { asOf: '2024-06-04', rules: 1, entriesCreated: 2 });
    const hook = await createWebhook(ctx, { events: ['webhook.ping'] });
    ctx.app.services.webhooks.setTransport(async () => ({ status: 200 }));
    assert.equal(await runLedgerCli(['webhooks', 'dispatch', '--limit', '10'], io), 0, out.at(-1));
    assert.equal(typeof last().deliveries, 'number');
    assert.equal(await runLedgerCli(['webhooks', 'ping', hook.id], io), 0, out.at(-1));
    assert.equal(last().status, 'delivered');
    assert.equal(await runLedgerCli(['webhooks', 'deliveries', hook.id, '--limit', '5'], io), 0, out.at(-1));
    assert.equal(last().pagination.total, 1);
    const entry = await createEntry(ctx);
    await createAttachment(ctx, { entityType: 'entry', entityId: entry.id });
    assert.equal(await runLedgerCli(['attachments', 'by-entity', 'entry', entry.id], io), 0, out.at(-1));
    assert.equal(last().pagination.total, 1);
  });

  it('rejects an unknown flag on a new verb before any request, and reports a missing resource as the server does', async () => {
    const budget = await createBudget(ctx);
    assert.equal(await runLedgerCli(['budgets', 'usage', budget.id, '--bogus', '1'], io), 2);
    assert.match(out.at(-1)!, /bogus/);
    assert.equal(await runLedgerCli(['invoices', 'balance', '00000000-0000-4000-8000-00000000dead'], io), 1);
    assert.equal(last().error.status, 404);
  });
});
