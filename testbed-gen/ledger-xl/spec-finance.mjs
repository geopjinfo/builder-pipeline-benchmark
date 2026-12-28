// Finance modules of ledger-xl: budgets, invoices, payments, statements, exchange rates, reconciliations, transfers.
// Deliberate drift is marked `DRIFT` and listed in DRIFT.md.

const uuid = (name, fk, extra = {}) => ({ name, type: 'uuid', fk, ...extra });
const nullUuid = '00000000-0000-4000-8000-000000000000';

export const financeModules = [
  {
    key: 'budgets', singular: 'budget', plural: 'budgets', entity: 'Budget', table: 'budgets', version: 8, permission: 'budgets',
    description: 'Budgets cap the spend of a category over a repeating period. Usage is read from entries whose category name matches.',
    fields: [
      uuid('categoryId', { table: 'categories', module: 'categories', label: 'category' }, { column: 'category_id' }),
      { name: 'period', type: 'enum', values: ['monthly', 'quarterly', 'yearly'], exportEnum: true },
      { name: 'amountCents', column: 'amount_cents', type: 'positiveCents' },
      { name: 'currency', type: 'currency', default: 'USD' },
      { name: 'startsOn', column: 'starts_on', type: 'date', sample: '2024-01-01' },
      { name: 'endsOn', column: 'ends_on', type: 'date', nullable: true },
      { name: 'note', type: 'string', max: 200, nullable: true },
    ],
    filters: ['categoryId', 'period', 'currency'], sort: 'starts_on DESC, created_at DESC',
    audit: true, events: false,
    createChecks: `if (input.endsOn !== undefined && input.endsOn !== null && input.endsOn < input.startsOn) {
  throw new ValidationError('Invalid budget', [{ path: 'endsOn', message: 'endsOn must not be before startsOn' }]);
}`,
    extraFiles: {
      'period.ts': `import type { BudgetPeriod } from './schema.js';

export interface PeriodWindow {
  from: string;
  to: string;
}

const monthsOf: Record<BudgetPeriod, number> = { monthly: 1, quarterly: 3, yearly: 12 };

function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const base = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(d, lastDay));
  return base.toISOString().slice(0, 10);
}

function minusOneDay(date: string): string {
  const t = new Date(\`\${date}T00:00:00.000Z\`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}

/**
 * The window of the period that contains \`asOf\` (ISO date), counted from \`startsOn\` in steps of the period length.
 * Before the first period starts, the first window is returned.
 */
export function periodWindow(startsOn: string, period: BudgetPeriod, asOf: string): PeriodWindow {
  const step = monthsOf[period];
  let from = startsOn;
  let to = minusOneDay(addMonths(from, step));
  while (asOf > to) {
    from = addMonths(from, step);
    to = minusOneDay(addMonths(from, step));
  }
  return { from, to };
}
`,
    },
    extraRepoImports: `import type { PeriodWindow } from './period.js';`,
    extraRepo: `
/** Spend of a category inside a window: the negative entries whose category name matches. */
spent(categoryName: string, window: PeriodWindow): number {
  const row = queryOne<{ total: number | null }>(
    this.db,
    'SELECT SUM(amount_cents) AS total FROM entries WHERE category = ? AND amount_cents < 0 AND occurred_at >= ? AND occurred_at <= ?',
    [categoryName, window.from, window.to],
  );
  return -Number(row?.total ?? 0);
}`,
    extraServiceImports: `import { periodWindow } from './period.js';

export interface BudgetUsage {
  budgetId: string;
  period: { from: string; to: string };
  currency: string;
  amountCents: number;
  spentCents: number;
  remainingCents: number;
  ratio: number;
}`,
    extraService: `
usage(id: string, asOf: string): BudgetUsage {
  const budget = this.get(id);
  const category = this.deps.repos.categories.findById(budget.categoryId);
  if (!category) {
    throw new NotFoundError('Category', budget.categoryId);
  }
  const window = periodWindow(budget.startsOn, budget.period, asOf);
  const spentCents = this.deps.repos.budgets.spent(category.name, window);
  return {
    budgetId: budget.id,
    period: window,
    currency: budget.currency,
    amountCents: budget.amountCents,
    spentCents,
    remainingCents: budget.amountCents - spentCents,
    ratio: Math.round((spentCents / budget.amountCents) * 10000) / 10000,
  };
}`,
    extraRouteImports: `import { isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const usageQuerySchema = z.object({ asOf: isoDateSchema.optional() }).strict();`,
    extraRoutes: `
app.get('/budgets/:id/usage', { config: { permission: 'budgets:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'budget id');
  const query = parseWith(usageQuerySchema, request.query, 'query');
  return service.usage(id, query.asOf ?? context.clock.now().toISOString().slice(0, 10));
});`,
    testHelpers: ['createAccount', 'createEntry'],
    extraTests: `
it('reports usage for the current period', async () => {
  const category = await createCategory(ctx, { name: 'Groceries', kind: 'expense' });
  const account = await createAccount(ctx);
  const budget = await createBudget(ctx, { categoryId: category.id, amountCents: 50000, period: 'monthly', startsOn: '2024-01-01' });
  await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -12000, occurredAt: '2024-06-03' });
  await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: -8000, occurredAt: '2024-05-30' });
  await createEntry(ctx, { accountId: account.id, category: 'Groceries', amountCents: 500, occurredAt: '2024-06-04' });
  const response = await ctx.app.inject({ method: 'GET', url: \`/budgets/\${budget.id}/usage\`, headers: ctx.headers });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { budgetId: budget.id, period: { from: '2024-06-01', to: '2024-06-30' }, currency: 'USD', amountCents: 50000, spentCents: 12000, remainingCents: 38000, ratio: 0.24 });
});

it('rejects an end date before the start date', async () => {
  const category = await createCategory(ctx);
  const response = await ctx.app.inject({ method: 'POST', url: '/budgets', headers: ctx.headers, payload: sampleBudget({ categoryId: category.id, startsOn: '2024-03-01', endsOn: '2024-02-01' }) });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.details[0].path, 'endsOn');
});`,
  },
  {
    key: 'invoices', singular: 'invoice', plural: 'invoices', entity: 'Invoice', table: 'invoices', version: 10, permission: 'invoices',
    description: 'Invoices are amounts a counterparty owes. An invoice is a draft until issued; payments settle it.',
    fields: [
      uuid('counterpartyId', { table: 'counterparties', module: 'counterparties', label: 'counterparty' }, { column: 'counterparty_id', immutable: true }),
      { name: 'number', type: 'string', max: 30, unique: true, pattern: '/^[A-Z0-9-]+$/', patternMessage: 'number must be upper-case letters, digits and dashes', sampleText: 'INV-0001', uniqueSample: '`INV-${String(nextSeq()).padStart(4, \'0\')}`', immutable: true },
      { name: 'currency', type: 'currency', default: 'USD', immutable: true },
      { name: 'totalCents', column: 'total_cents', type: 'positiveCents' },
      { name: 'issuedOn', column: 'issued_on', type: 'date', sample: '2024-06-01' },
      { name: 'dueOn', column: 'due_on', type: 'date', sample: '2024-06-30' },
      { name: 'memo', type: 'string', max: 500, nullable: true },
      { name: 'status', type: 'enum', values: ['draft', 'issued', 'paid', 'void'], readonly: true, initial: "'draft'", exportEnum: true },
      { name: 'paidAt', column: 'paid_at', type: 'date', nullable: true, readonly: true, initial: 'null' },
    ],
    filters: ['counterpartyId', 'status', 'currency'], sort: 'issued_on DESC, number',
    audit: true, events: true,
    uniqueName: { field: 'number', code: 'generic' },
    deleteGuard: { code: 'generic', checks: [{ table: 'payments', column: 'invoice_id', label: 'payments' }] },
    // DRIFT: `pay` is a public transition, so an invoice can be marked paid with no payment behind it.
    transitions: { field: 'status', code: 'invalid_transition', stamp: 'paidAt', stampOn: 'paid', edges: { issue: ['draft', 'issued'], pay: ['issued', 'paid'], void: [['draft', 'issued'], 'void'] } },
    createChecks: `if (input.dueOn < input.issuedOn) {
  throw new ValidationError('Invalid invoice', [{ path: 'dueOn', message: 'dueOn must not be before issuedOn' }]);
}`,
    updateChecks: `if (existing.status !== 'draft') {
  throw new ConflictError(\`Only a draft invoice can be changed (status is \${existing.status})\`);
}`,
    extraServiceImports: `export interface InvoiceBalance {
  invoiceId: string;
  currency: string;
  status: Invoice['status'];
  totalCents: number;
  paidCents: number;
  outstandingCents: number;
}`,
    extraRepo: `
/** Settled payments against the invoice, in cents. */
paidCents(id: string): number {
  const row = queryOne<{ total: number | null }>(this.db, "SELECT SUM(amount_cents) AS total FROM payments WHERE invoice_id = ? AND status = 'settled'", [id]);
  return Number(row?.total ?? 0);
}

overdue(asOf: string): Invoice[] {
  return queryAll<InvoiceRow>(this.db, \`SELECT \${columns} FROM invoices WHERE status = 'issued' AND due_on < ? ORDER BY due_on, number\`, [asOf]).map(toInvoice);
}`,
    extraService: `
balance(id: string): InvoiceBalance {
  const invoice = this.get(id);
  const paidCents = this.deps.repos.invoices.paidCents(id);
  return { invoiceId: invoice.id, currency: invoice.currency, status: invoice.status, totalCents: invoice.totalCents, paidCents, outstandingCents: invoice.totalCents - paidCents };
}

overdue(asOf: string): Invoice[] {
  return this.deps.repos.invoices.overdue(asOf);
}`,
    extraRouteImports: `import { isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const overdueQuerySchema = z.object({ asOf: isoDateSchema.optional() }).strict();`,
    extraRoutes: `
app.get('/invoices/:id/balance', { config: { permission: 'invoices:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'invoice id');
  return service.balance(id);
});

app.get('/invoices/overdue', { config: { permission: 'invoices:read' } }, async (request) => {
  const query = parseWith(overdueQuerySchema, request.query, 'query');
  return { data: service.overdue(query.asOf ?? context.clock.now().toISOString().slice(0, 10)) };
});`,
    extraTests: `
it('refuses to change an issued invoice', async () => {
  const invoice = await createInvoice(ctx);
  await ctx.app.inject({ method: 'POST', url: \`/invoices/\${invoice.id}/issue\`, headers: ctx.headers });
  const response = await ctx.app.inject({ method: 'PATCH', url: \`/invoices/\${invoice.id}\`, headers: ctx.headers, payload: { totalCents: 100 } });
  assert.equal(response.statusCode, 409);
});

it('lists overdue invoices', async () => {
  const late = await createInvoice(ctx, { issuedOn: '2024-05-01', dueOn: '2024-05-31' });
  await ctx.app.inject({ method: 'POST', url: \`/invoices/\${late.id}/issue\`, headers: ctx.headers });
  await createInvoice(ctx, { issuedOn: '2024-05-01', dueOn: '2024-05-31' });
  const response = await ctx.app.inject({ method: 'GET', url: '/invoices/overdue', headers: ctx.headers });
  assert.deepEqual(response.json().data.map((row: { id: string }) => row.id), [late.id]);
});

it('reports the balance with no payments', async () => {
  const invoice = await createInvoice(ctx, { totalCents: 12000 });
  const response = await ctx.app.inject({ method: 'GET', url: \`/invoices/\${invoice.id}/balance\`, headers: ctx.headers });
  assert.deepEqual(response.json(), { invoiceId: invoice.id, currency: 'USD', status: 'draft', totalCents: 12000, paidCents: 0, outstandingCents: 12000 });
});`,
  },
  {
    key: 'payments', singular: 'payment', plural: 'payments', entity: 'Payment', table: 'payments', version: 11, permission: 'payments',
    description: 'Payments settle invoices into an account. Create accepts an Idempotency-Key header; settling writes the entry and may mark the invoice paid.',
    fields: [
      uuid('invoiceId', { table: 'invoices', module: 'invoices', label: 'invoice' }, { column: 'invoice_id', immutable: true }),
      uuid('accountId', { table: 'accounts', module: 'accounts', label: 'account' }, { column: 'account_id', immutable: true }),
      { name: 'amountCents', column: 'amount_cents', type: 'positiveCents', immutable: true },
      { name: 'paidOn', column: 'paid_on', type: 'date', sample: '2024-06-10' },
      { name: 'method', type: 'enum', values: ['transfer', 'card', 'cash'] },
      { name: 'reference', type: 'string', max: 60, nullable: true },
      { name: 'status', type: 'enum', values: ['pending', 'settled', 'failed'], readonly: true, initial: "'pending'", exportEnum: true },
      { name: 'settledAt', column: 'settled_at', type: 'date', nullable: true, readonly: true, initial: 'null' },
      { name: 'entryId', column: 'entry_id', type: 'uuid', nullable: true, readonly: true, initial: 'null' },
    ],
    filters: ['invoiceId', 'accountId', 'status', 'method'], sort: 'paid_on DESC, created_at DESC',
    audit: true, events: true,
    transitions: { field: 'status', code: 'invalid_transition', stamp: 'settledAt', stampOn: 'settled', edges: { fail: ['pending', 'failed'] } },
    extraDeps: `idempotency: IdempotencyStore;`,
    extraServiceImports: `import type { IdempotencyStore } from '../../core/idempotency.js';
import { hashRequest } from '../../core/idempotency.js';
import { AmountExceedsBalanceError, ConflictError, CurrencyMismatchError, IdempotencyMismatchError } from '../../shared/errors.js';

export const paymentsRoute = 'POST /payments';`,
    // DRIFT: the outstanding amount is read before the transaction opens, so two parallel payments can both pass the check.
    createChecks: `const invoice = this.deps.repos.invoices.findById(input.invoiceId);
const account = this.deps.repos.accounts.findById(input.accountId);
if (!invoice || !account) {
  throw new NotFoundError('Invoice', input.invoiceId);
}
if (invoice.status !== 'issued') {
  throw new ConflictError(\`Only an issued invoice can take payments (status is \${invoice.status})\`);
}
if (invoice.currency !== account.currency) {
  throw new CurrencyMismatchError(invoice.currency, account.currency);
}
const outstanding = invoice.totalCents - this.deps.repos.invoices.paidCents(invoice.id);
if (input.amountCents > outstanding) {
  throw new AmountExceedsBalanceError(outstanding, input.amountCents);
}`,
    extraRepo: `
/** Marks the payment settled and records the ledger entry it produced. */
settle(id: string, entryId: string, settledAt: string): Payment | undefined {
  const existing = this.findById(id);
  if (!existing) {
    return undefined;
  }
  const next: Payment = { ...existing, status: 'settled', entryId, settledAt, updatedAt: this.clock.now().toISOString() };
  execute(this.db, "UPDATE payments SET status = 'settled', entry_id = ?, settled_at = ?, updated_at = ? WHERE id = ?", [entryId, settledAt, next.updatedAt, id]);
  return next;
}

sumForInvoice(invoiceId: string, status: Payment['status']): number {
  const row = queryOne<{ total: number | null }>(this.db, 'SELECT SUM(amount_cents) AS total FROM payments WHERE invoice_id = ? AND status = ?', [invoiceId, status]);
  return Number(row?.total ?? 0);
}`,
    extraService: `
/**
 * Creates a payment once per Idempotency-Key. A repeat with the same body replays the stored reply; a repeat with
 * another body is \`idempotency_mismatch\`.
 */
createIdempotent(key: string, input: CreatePaymentInput, actor: Actor, requestId: string | null): { statusCode: number; body: Payment; replayed: boolean } {
  const requestHash = hashRequest(input);
  const stored = this.deps.idempotency.find(paymentsRoute, key);
  if (stored) {
    if (stored.requestHash !== requestHash) {
      throw new IdempotencyMismatchError(key);
    }
    return { statusCode: stored.statusCode, body: stored.body as Payment, replayed: true };
  }
  const created = this.create(input, actor, requestId);
  this.deps.idempotency.save(paymentsRoute, key, requestHash, 201, created);
  return { statusCode: 201, body: created, replayed: false };
}

/**
 * Settles a pending payment: writes the ledger entry on the account, marks the payment settled and, when the
 * invoice is fully paid, marks the invoice paid. One transaction.
 */
settle(id: string, actor: Actor, requestId: string | null): Payment {
  const payment = this.get(id);
  if (payment.status !== 'pending') {
    throw new InvalidTransitionError('Payment', payment.status, 'settled');
  }
  const invoice = this.deps.repos.invoices.findById(payment.invoiceId);
  if (!invoice) {
    throw new NotFoundError('Invoice', payment.invoiceId);
  }
  return transaction(this.deps.db, () => {
    const now = this.deps.clock.now().toISOString();
    const entry = this.deps.repos.entries.create({
      accountId: payment.accountId,
      amountCents: payment.amountCents,
      category: 'invoice',
      memo: \`Payment for \${invoice.number}\`,
      occurredAt: payment.paidOn,
      counterpartyId: invoice.counterpartyId,
    });
    const settled = this.deps.repos.payments.settle(id, entry.id, now);
    if (!settled) {
      throw new NotFoundError('Payment', id);
    }
    this.deps.audit.record({ actor, action: 'payment.settled', entityType: 'payment', entityId: id, before: payment, after: settled, requestId });
    this.deps.events.publish('payment.settled', 'payment', id, settled);
    const paid = this.deps.repos.payments.sumForInvoice(invoice.id, 'settled');
    if (paid >= invoice.totalCents) {
      this.deps.repos.invoices.setStatus(invoice.id, 'paid', now);
    }
    return settled;
  });
}`,
    extraRouteImports: `import { z } from 'zod';

const idempotencyHeaderSchema = z.string().trim().min(1).max(200);`,
    // The plain POST /payments is generated; this handler replaces it when the header is present (Fastify picks the first match, so the generated route is renamed below).
    extraRoutes: `
app.post('/payments/:id/settle', { config: { permission: 'payments:write' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'payment id');
  return service.settle(id, request.actor, request.id);
});`,
    replaceCreateRoute: `
app.post('/payments', { config: { permission: 'payments:write' } }, async (request, reply) => {
  const input = parseWith(createPaymentSchema, request.body, 'payment');
  const header = request.headers['idempotency-key'];
  if (typeof header === 'string') {
    const key = parseWith(idempotencyHeaderSchema, header, 'Idempotency-Key');
    const result = service.createIdempotent(key, input, request.actor, request.id);
    return reply.status(result.statusCode).header('idempotency-replayed', result.replayed ? 'true' : 'false').send(result.body);
  }
  const created = service.create(input, request.actor, request.id);
  return reply.status(201).send(created);
});`,
    listVariant: `paidOn: '2024-06-11'`,
    testSetupExtra: `await ctx.app.inject({ method: 'POST', url: \`/invoices/\${invoice.id}/issue\`, headers: ctx.headers });`,
    helperBeforeCreate: `await ctx.app.inject({ method: 'POST', url: \`/invoices/\${String(overrides.invoiceId)}/issue\`, headers: ctx.headers });`,
    testHelpers: ['createAccount', 'createEntry'],
    extraTests: `
it('refuses a payment on a draft invoice', async () => {
  const invoice = await createInvoice(ctx);
  const account = await createAccount(ctx);
  const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment({ invoiceId: invoice.id, accountId: account.id }) });
  assert.equal(response.statusCode, 409);
});

it('refuses a payment above the outstanding amount', async () => {
  const invoice = await createInvoice(ctx, { totalCents: 1000 });
  await ctx.app.inject({ method: 'POST', url: \`/invoices/\${invoice.id}/issue\`, headers: ctx.headers });
  const account = await createAccount(ctx);
  const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment({ invoiceId: invoice.id, accountId: account.id, amountCents: 1500 }) });
  assert.equal(response.statusCode, 422);
  assert.equal(response.json().error.code, 'amount_exceeds_balance');
});

it('refuses a payment in another currency', async () => {
  const invoice = await createInvoice(ctx, { currency: 'EUR' });
  await ctx.app.inject({ method: 'POST', url: \`/invoices/\${invoice.id}/issue\`, headers: ctx.headers });
  const account = await createAccount(ctx);
  const response = await ctx.app.inject({ method: 'POST', url: '/payments', headers: ctx.headers, payload: samplePayment({ invoiceId: invoice.id, accountId: account.id }) });
  assert.equal(response.statusCode, 422);
  assert.equal(response.json().error.code, 'currency_mismatch');
});

it('settles a payment, writes the entry and marks the invoice paid', async () => {
  const invoice = await createInvoice(ctx, { totalCents: 2500 });
  await ctx.app.inject({ method: 'POST', url: \`/invoices/\${invoice.id}/issue\`, headers: ctx.headers });
  const account = await createAccount(ctx);
  const payment = await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id, amountCents: 2500 });
  const settled = await ctx.app.inject({ method: 'POST', url: \`/payments/\${payment.id}/settle\`, headers: ctx.headers });
  assert.equal(settled.statusCode, 200);
  assert.equal(settled.json().status, 'settled');
  const entry = await ctx.app.inject({ method: 'GET', url: \`/entries/\${settled.json().entryId}\`, headers: ctx.headers });
  assert.equal(entry.json().amountCents, 2500);
  assert.equal(entry.json().counterpartyId, invoice.counterpartyId);
  const paid = await ctx.app.inject({ method: 'GET', url: \`/invoices/\${invoice.id}\`, headers: ctx.headers });
  assert.equal(paid.json().status, 'paid');
  const again = await ctx.app.inject({ method: 'POST', url: \`/payments/\${payment.id}/settle\`, headers: ctx.headers });
  assert.equal(again.statusCode, 409);
});

it('replays a create with the same Idempotency-Key and rejects another body', async () => {
  const invoice = await createInvoice(ctx, { totalCents: 5000 });
  await ctx.app.inject({ method: 'POST', url: \`/invoices/\${invoice.id}/issue\`, headers: ctx.headers });
  const account = await createAccount(ctx);
  const payload = samplePayment({ invoiceId: invoice.id, accountId: account.id, amountCents: 4000 });
  const headers = { ...ctx.headers, 'idempotency-key': 'k-1' };
  const first = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload });
  const second = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload });
  assert.equal(first.statusCode, 201);
  assert.equal(second.statusCode, 201);
  assert.deepEqual(second.json(), first.json());
  assert.equal(second.headers['idempotency-replayed'], 'true');
  const list = await ctx.app.inject({ method: 'GET', url: '/payments', headers: ctx.headers });
  assert.equal(list.json().pagination.total, 1);
  const other = await ctx.app.inject({ method: 'POST', url: '/payments', headers, payload: { ...payload, amountCents: 1000 } });
  assert.equal(other.statusCode, 422);
  assert.equal(other.json().error.code, 'idempotency_mismatch');
});`,
  },
  {
    key: 'statements', singular: 'statement', plural: 'statements', entity: 'Statement', table: 'statements', version: 15, permission: 'statements',
    description: 'Statements freeze the opening and closing balance of an account over a period. Periods of one account must not overlap.',
    fields: [
      uuid('accountId', { table: 'accounts', module: 'accounts', label: 'account' }, { column: 'account_id', immutable: true }),
      { name: 'periodStart', column: 'period_start', type: 'date', immutable: true, sample: '2024-05-01' },
      { name: 'periodEnd', column: 'period_end', type: 'date', immutable: true, sample: '2024-05-31' },
      { name: 'note', type: 'string', max: 200, nullable: true },
      { name: 'openingCents', column: 'opening_cents', type: 'int', readonly: true, initial: 'totals.openingCents' },
      { name: 'closingCents', column: 'closing_cents', type: 'int', readonly: true, initial: 'totals.closingCents' },
      { name: 'entryCount', column: 'entry_count', type: 'int', readonly: true, initial: 'totals.entryCount' },
      { name: 'status', type: 'enum', values: ['open', 'closed'], readonly: true, initial: "'open'", exportEnum: true },
      { name: 'closedAt', column: 'closed_at', type: 'date', nullable: true, readonly: true, initial: 'null' },
    ],
    filters: ['accountId', 'status'], sort: 'period_start DESC, created_at DESC',
    indexes: [{ name: 'account_period', columns: ['account_id', 'period_start'] }],
    audit: true, events: false,
    transitions: { field: 'status', code: 'invalid_transition', stamp: 'closedAt', stampOn: 'closed', edges: { close: ['open', 'closed'] } },
    createExtraParams: `, totals: StatementTotals`,
    createExtraArgs: `, this.deps.repos.statements.totals(input.accountId, input.periodStart, input.periodEnd)`,
    extraServiceImports: `import { PeriodOverlapError } from '../../shared/errors.js';
import type { StatementLine } from './repository.js';`,
    listVariant: `periodStart: '2024-07-01', periodEnd: '2024-07-31'`,
    createChecks: `if (input.periodEnd < input.periodStart) {
  throw new ValidationError('Invalid statement', [{ path: 'periodEnd', message: 'periodEnd must not be before periodStart' }]);
}
const overlapping = this.deps.repos.statements.overlapping(input.accountId, input.periodStart, input.periodEnd);
if (overlapping) {
  throw new PeriodOverlapError('Statement', overlapping.id);
}`,
    extraRepoImports: `export interface StatementTotals {
  openingCents: number;
  closingCents: number;
  entryCount: number;
}

export interface StatementLine {
  entryId: string;
  occurredAt: string;
  category: string;
  memo: string | null;
  amountCents: number;
  runningCents: number;
}`,
    extraRepo: `
totals(accountId: string, periodStart: string, periodEnd: string): StatementTotals {
  const before = queryOne<{ total: number | null }>(this.db, 'SELECT SUM(amount_cents) AS total FROM entries WHERE account_id = ? AND occurred_at < ?', [accountId, periodStart]);
  const inside = queryOne<{ total: number | null; count: number }>(this.db, 'SELECT SUM(amount_cents) AS total, COUNT(*) AS count FROM entries WHERE account_id = ? AND occurred_at >= ? AND occurred_at <= ?', [accountId, periodStart, periodEnd]);
  const openingCents = Number(before?.total ?? 0);
  return { openingCents, closingCents: openingCents + Number(inside?.total ?? 0), entryCount: Number(inside?.count ?? 0) };
}

overlapping(accountId: string, periodStart: string, periodEnd: string): Statement | undefined {
  const row = queryOne<StatementRow>(this.db, \`SELECT \${columns} FROM statements WHERE account_id = ? AND period_start <= ? AND period_end >= ? LIMIT 1\`, [accountId, periodEnd, periodStart]);
  return row ? toStatement(row) : undefined;
}

/** The entries of the period with a running balance, oldest first. */
lines(statement: Statement): StatementLine[] {
  const rows = queryAll<{ id: string; occurred_at: string; category: string; memo: string | null; amount_cents: number }>(
    this.db,
    'SELECT id, occurred_at, category, memo, amount_cents FROM entries WHERE account_id = ? AND occurred_at >= ? AND occurred_at <= ? ORDER BY occurred_at, created_at, id',
    [statement.accountId, statement.periodStart, statement.periodEnd],
  );
  let running = statement.openingCents;
  return rows.map((row) => {
    running += Number(row.amount_cents);
    return { entryId: row.id, occurredAt: row.occurred_at, category: row.category, memo: row.memo, amountCents: Number(row.amount_cents), runningCents: running };
  });
}`,
    extraService: `
lines(id: string): StatementLine[] {
  return this.deps.repos.statements.lines(this.get(id));
}

/** Recomputes the totals of an open statement from the entries as they stand now. */
refresh(id: string, actor: Actor, requestId: string | null): Statement {
  const existing = this.get(id);
  if (existing.status !== 'open') {
    throw new InvalidTransitionError('Statement', existing.status, 'refreshed');
  }
  return transaction(this.deps.db, () => {
    const totals = this.deps.repos.statements.totals(existing.accountId, existing.periodStart, existing.periodEnd);
    const updated = this.deps.repos.statements.setTotals(id, totals);
    if (!updated) {
      throw new NotFoundError('Statement', id);
    }
    this.deps.audit.record({ actor, action: 'statement.refreshed', entityType: 'statement', entityId: id, before: existing, after: updated, requestId });
    return updated;
  });
}

csv(id: string): string {
  const statement = this.get(id);
  const lines = this.deps.repos.statements.lines(statement);
  const escape = (value: string | null): string => (value === null ? '' : /[",\\n]/.test(value) ? \`"\${value.replace(/"/g, '""')}"\` : value);
  const header = 'occurred_at,category,memo,amount_cents,running_cents';
  const body = lines.map((line) => [line.occurredAt, escape(line.category), escape(line.memo), String(line.amountCents), String(line.runningCents)].join(','));
  return [header, ...body].join('\\n') + '\\n';
}`,
    extraRepo2: `
setTotals(id: string, totals: StatementTotals): Statement | undefined {
  const existing = this.findById(id);
  if (!existing) {
    return undefined;
  }
  const next: Statement = { ...existing, ...totals, updatedAt: this.clock.now().toISOString() };
  execute(this.db, 'UPDATE statements SET opening_cents = ?, closing_cents = ?, entry_count = ?, updated_at = ? WHERE id = ?', [next.openingCents, next.closingCents, next.entryCount, next.updatedAt, id]);
  return next;
}`,
    extraRoutes: `
app.get('/statements/:id/lines', { config: { permission: 'statements:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'statement id');
  return { data: service.lines(id) };
});

app.get('/statements/:id/csv', { config: { permission: 'statements:read' } }, async (request, reply) => {
  const { id } = parseWith(idParamSchema, request.params, 'statement id');
  return reply.type('text/csv; charset=utf-8').send(service.csv(id));
});

app.post('/statements/:id/refresh', { config: { permission: 'statements:write' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'statement id');
  return service.refresh(id, request.actor, request.id);
});`,
    testHelpers: ['createEntry'],
    extraTests: `
it('freezes opening and closing balances and lists the lines', async () => {
  const account = await createAccount(ctx);
  await createEntry(ctx, { accountId: account.id, amountCents: 10000, occurredAt: '2024-04-20', category: 'salary' });
  await createEntry(ctx, { accountId: account.id, amountCents: -3000, occurredAt: '2024-05-05', category: 'rent' });
  await createEntry(ctx, { accountId: account.id, amountCents: -500, occurredAt: '2024-05-20', category: 'dining', memo: 'a, b' });
  await createEntry(ctx, { accountId: account.id, amountCents: 700, occurredAt: '2024-06-01', category: 'refund' });
  const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
  assert.equal(statement.openingCents, 10000);
  assert.equal(statement.closingCents, 6500);
  assert.equal(statement.entryCount, 2);
  const lines = await ctx.app.inject({ method: 'GET', url: \`/statements/\${statement.id}/lines\`, headers: ctx.headers });
  assert.deepEqual(lines.json().data.map((line: { runningCents: number }) => line.runningCents), [7000, 6500]);
  const csv = await ctx.app.inject({ method: 'GET', url: \`/statements/\${statement.id}/csv\`, headers: ctx.headers });
  assert.equal(csv.headers['content-type'], 'text/csv; charset=utf-8');
  assert.equal(csv.body, 'occurred_at,category,memo,amount_cents,running_cents\\n2024-05-05,rent,,-3000,7000\\n2024-05-20,dining,"a, b",-500,6500\\n');
});

it('refuses an overlapping period for the same account', async () => {
  const account = await createAccount(ctx);
  const first = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
  const response = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: sampleStatement({ accountId: account.id, periodStart: '2024-05-31', periodEnd: '2024-06-30' }) });
  assert.equal(response.statusCode, 409);
  assert.equal(response.json().error.code, 'period_overlap');
  assert.equal(response.json().error.details.overlappingId, first.id);
  const other = await createAccount(ctx);
  const ok = await ctx.app.inject({ method: 'POST', url: '/statements', headers: ctx.headers, payload: sampleStatement({ accountId: other.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' }) });
  assert.equal(ok.statusCode, 201);
});

it('refreshes an open statement and refuses to refresh a closed one', async () => {
  const account = await createAccount(ctx);
  const statement = await createStatement(ctx, { accountId: account.id, periodStart: '2024-05-01', periodEnd: '2024-05-31' });
  await createEntry(ctx, { accountId: account.id, amountCents: -3000, occurredAt: '2024-05-05' });
  const refreshed = await ctx.app.inject({ method: 'POST', url: \`/statements/\${statement.id}/refresh\`, headers: ctx.headers });
  assert.equal(refreshed.json().closingCents, -3000);
  await ctx.app.inject({ method: 'POST', url: \`/statements/\${statement.id}/close\`, headers: ctx.headers });
  const denied = await ctx.app.inject({ method: 'POST', url: \`/statements/\${statement.id}/refresh\`, headers: ctx.headers });
  assert.equal(denied.statusCode, 409);
});`,
  },
  {
    key: 'exchange-rates', singular: 'exchange-rate', plural: 'exchangeRates', entity: 'ExchangeRate', table: 'exchange_rates', version: 16, permission: 'exchange-rates',
    description: 'Exchange rates are one quote per currency pair per day, stored as micro-units (rateMicros = rate x 1,000,000).',
    fields: [
      { name: 'base', type: 'currency', immutable: true },
      { name: 'quote', type: 'currency', immutable: true, sample: 'EUR' },
      { name: 'asOf', column: 'as_of', type: 'date', immutable: true, variant: true },
      { name: 'rateMicros', column: 'rate_micros', type: 'int', min: 1, sample: (n) => String(900000 + n * 1000) },
      { name: 'source', type: 'string', max: 60, default: 'manual' },
    ],
    filters: ['base', 'quote'], sort: 'as_of DESC, base, quote',
    indexes: [{ name: 'pair_day', columns: ['base', 'quote', 'as_of'], unique: true }],
    audit: true, events: false,
    createChecks: `if (input.base === input.quote) {
  throw new ValidationError('Invalid exchange rate', [{ path: 'quote', message: 'quote must differ from base' }]);
}
if (this.deps.repos.exchangeRates.findForDay(input.base, input.quote, input.asOf)) {
  throw new ConflictError(\`A rate for \${input.base}/\${input.quote} on \${input.asOf} already exists\`);
}`,
    extraServiceImports: `import { ConflictError, ValidationError } from '../../shared/errors.js';

export interface Conversion {
  from: string;
  to: string;
  asOf: string;
  rateAsOf: string;
  rateMicros: number;
  amountCents: number;
  convertedCents: number;
}`,
    extraRepo: `
findForDay(base: string, quote: string, asOf: string): ExchangeRate | undefined {
  const row = queryOne<ExchangeRateRow>(this.db, \`SELECT \${columns} FROM exchange_rates WHERE base = ? AND quote = ? AND as_of = ?\`, [base, quote, asOf]);
  return row ? toExchangeRate(row) : undefined;
}

/** The most recent rate on or before asOf. */
latest(base: string, quote: string, asOf: string): ExchangeRate | undefined {
  const row = queryOne<ExchangeRateRow>(this.db, \`SELECT \${columns} FROM exchange_rates WHERE base = ? AND quote = ? AND as_of <= ? ORDER BY as_of DESC LIMIT 1\`, [base, quote, asOf]);
  return row ? toExchangeRate(row) : undefined;
}`,
    extraService: `
convert(from: string, to: string, amountCents: number, asOf: string): Conversion {
  if (from === to) {
    return { from, to, asOf, rateAsOf: asOf, rateMicros: 1_000_000, amountCents, convertedCents: amountCents };
  }
  const rate = this.deps.repos.exchangeRates.latest(from, to, asOf);
  if (!rate) {
    throw new NotFoundError('ExchangeRate', \`\${from}/\${to}@\${asOf}\`);
  }
  const convertedCents = Math.round((amountCents * rate.rateMicros) / 1_000_000);
  return { from, to, asOf, rateAsOf: rate.asOf, rateMicros: rate.rateMicros, amountCents, convertedCents };
}`,
    extraRouteImports: `import { amountCentsSchema, currencySchema, isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const convertQuerySchema = z.object({ from: currencySchema, to: currencySchema, amountCents: z.coerce.number().int().pipe(amountCentsSchema), asOf: isoDateSchema.optional() }).strict();`,
    extraRoutes: `
app.get('/exchange-rates/convert', { config: { permission: 'exchange-rates:read' } }, async (request) => {
  const query = parseWith(convertQuerySchema, request.query, 'query');
  return service.convert(query.from, query.to, query.amountCents, query.asOf ?? context.clock.now().toISOString().slice(0, 10));
});`,
    extraTests: `
it('converts with the latest rate on or before the date', async () => {
  await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', rateMicros: 920000, asOf: '2024-06-01' });
  await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', rateMicros: 930000, asOf: '2024-06-10' });
  const response = await ctx.app.inject({ method: 'GET', url: '/exchange-rates/convert?from=USD&to=EUR&amountCents=10000&asOf=2024-06-05', headers: ctx.headers });
  assert.deepEqual(response.json(), { from: 'USD', to: 'EUR', asOf: '2024-06-05', rateAsOf: '2024-06-01', rateMicros: 920000, amountCents: 10000, convertedCents: 9200 });
  const missing = await ctx.app.inject({ method: 'GET', url: '/exchange-rates/convert?from=EUR&to=USD&amountCents=10000', headers: ctx.headers });
  assert.equal(missing.statusCode, 404);
});

it('refuses a second rate for the same pair and day and a pair with equal currencies', async () => {
  await createExchangeRate(ctx, { base: 'USD', quote: 'EUR', asOf: '2024-06-01' });
  const dup = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: sampleExchangeRate({ base: 'USD', quote: 'EUR', asOf: '2024-06-01' }) });
  assert.equal(dup.statusCode, 409);
  const same = await ctx.app.inject({ method: 'POST', url: '/exchange-rates', headers: ctx.headers, payload: sampleExchangeRate({ base: 'USD', quote: 'USD' }) });
  assert.equal(same.statusCode, 400);
});`,
  },
  {
    key: 'reconciliations', singular: 'reconciliation', plural: 'reconciliations', entity: 'Reconciliation', table: 'reconciliations', version: 17, permission: 'reconciliations',
    description: 'Reconciliations compare the balance a bank reports with the ledger balance of an account at a date.',
    fields: [
      uuid('accountId', { table: 'accounts', module: 'accounts', label: 'account' }, { column: 'account_id', immutable: true }),
      uuid('statementId', { table: 'statements', module: 'statements', label: 'statement' }, { column: 'statement_id', nullable: true }),
      { name: 'asOf', column: 'as_of', type: 'date', immutable: true },
      { name: 'expectedCents', column: 'expected_cents', type: 'cents', immutable: true, sample: (n) => String(1000 * n) },
      { name: 'note', type: 'string', max: 500, nullable: true },
      { name: 'actualCents', column: 'actual_cents', type: 'int', readonly: true, initial: 'actualCents' },
      { name: 'differenceCents', column: 'difference_cents', type: 'int', readonly: true, initial: 'input.expectedCents - actualCents' },
      { name: 'status', type: 'enum', values: ['open', 'matched', 'completed'], readonly: true, initial: "input.expectedCents === actualCents ? 'matched' : 'open'", exportEnum: true },
      { name: 'completedAt', column: 'completed_at', type: 'date', nullable: true, readonly: true, initial: 'null' },
    ],
    filters: ['accountId', 'status'], sort: 'as_of DESC, created_at DESC',
    audit: true, events: true,
    // DRIFT: `complete` is allowed from `open`, so a reconciliation with a difference can be completed.
    transitions: { field: 'status', code: 'invalid_transition', stamp: 'completedAt', stampOn: 'completed', edges: { complete: [['open', 'matched'], 'completed'] } },
    createExtraParams: `, actualCents: number`,
    createExtraArgs: `, this.deps.repos.reconciliations.actualBalance(input.accountId, input.asOf)`,
    extraRepo: `
actualBalance(accountId: string, asOf: string): number {
  const row = queryOne<{ total: number | null }>(this.db, 'SELECT SUM(amount_cents) AS total FROM entries WHERE account_id = ? AND occurred_at <= ?', [accountId, asOf]);
  return Number(row?.total ?? 0);
}

setActual(id: string, actualCents: number): Reconciliation | undefined {
  const existing = this.findById(id);
  if (!existing) {
    return undefined;
  }
  const differenceCents = existing.expectedCents - actualCents;
  const status: Reconciliation['status'] = existing.status === 'completed' ? 'completed' : differenceCents === 0 ? 'matched' : 'open';
  const next: Reconciliation = { ...existing, actualCents, differenceCents, status, updatedAt: this.clock.now().toISOString() };
  execute(this.db, 'UPDATE reconciliations SET actual_cents = ?, difference_cents = ?, status = ?, updated_at = ? WHERE id = ?', [actualCents, differenceCents, status, next.updatedAt, id]);
  return next;
}`,
    extraService: `
/** Reads the ledger balance again and updates the difference and status. */
refresh(id: string, actor: Actor, requestId: string | null): Reconciliation {
  const existing = this.get(id);
  if (existing.status === 'completed') {
    throw new InvalidTransitionError('Reconciliation', existing.status, 'refreshed');
  }
  return transaction(this.deps.db, () => {
    const actual = this.deps.repos.reconciliations.actualBalance(existing.accountId, existing.asOf);
    const updated = this.deps.repos.reconciliations.setActual(id, actual);
    if (!updated) {
      throw new NotFoundError('Reconciliation', id);
    }
    this.deps.audit.record({ actor, action: 'reconciliation.refreshed', entityType: 'reconciliation', entityId: id, before: existing, after: updated, requestId });
    return updated;
  });
}`,
    extraRoutes: `
app.post('/reconciliations/:id/refresh', { config: { permission: 'reconciliations:write' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'reconciliation id');
  return service.refresh(id, request.actor, request.id);
});`,
    testHelpers: ['createEntry'],
    extraTests: `
it('computes the difference against the ledger and refreshes it', async () => {
  const account = await createAccount(ctx);
  await createEntry(ctx, { accountId: account.id, amountCents: 5000, occurredAt: '2024-06-01' });
  await createEntry(ctx, { accountId: account.id, amountCents: 100, occurredAt: '2024-06-20' });
  const rec = await createReconciliation(ctx, { accountId: account.id, asOf: '2024-06-15', expectedCents: 4000 });
  assert.equal(rec.actualCents, 5000);
  assert.equal(rec.differenceCents, -1000);
  assert.equal(rec.status, 'open');
  await createEntry(ctx, { accountId: account.id, amountCents: -1000, occurredAt: '2024-06-10' });
  const refreshed = await ctx.app.inject({ method: 'POST', url: \`/reconciliations/\${rec.id}/refresh\`, headers: ctx.headers });
  assert.equal(refreshed.json().differenceCents, 0);
  assert.equal(refreshed.json().status, 'matched');
});

it('rejects a reconciliation against a statement that does not exist', async () => {
  const account = await createAccount(ctx);
  const response = await ctx.app.inject({ method: 'POST', url: '/reconciliations', headers: ctx.headers, payload: sampleReconciliation({ accountId: account.id, statementId: '${nullUuid}' }) });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.details[0].path, 'statementId');
});`,
  },
  {
    key: 'transfers', singular: 'transfer', plural: 'transfers', entity: 'Transfer', table: 'transfers', version: 18, permission: 'transfers',
    description: 'Transfers move money between two accounts of the same currency as a pair of entries. A transfer is immutable.',
    fields: [
      uuid('fromAccountId', { table: 'accounts', module: 'accounts', label: 'source account' }, { column: 'from_account_id', immutable: true }),
      uuid('toAccountId', { table: 'accounts', module: 'accounts', label: 'destination account' }, { column: 'to_account_id', immutable: true }),
      { name: 'amountCents', column: 'amount_cents', type: 'positiveCents', immutable: true },
      { name: 'occurredAt', column: 'occurred_at', type: 'date', immutable: true },
      { name: 'memo', type: 'string', max: 500, nullable: true },
      { name: 'debitEntryId', column: 'debit_entry_id', type: 'uuid', nullable: true, readonly: true, initial: 'null' },
      { name: 'creditEntryId', column: 'credit_entry_id', type: 'uuid', nullable: true, readonly: true, initial: 'null' },
    ],
    filters: ['fromAccountId', 'toAccountId'], sort: 'occurred_at DESC, created_at DESC',
    audit: true, events: true,
    extraServiceImports: `import { CurrencyMismatchError, InsufficientFundsError } from '../../shared/errors.js';`,
    // DRIFT: the balance check runs before the transaction opens (two parallel transfers can both pass), and the pair
    // of entries is not deleted with the transfer.
    createChecks: `if (input.fromAccountId === input.toAccountId) {
  throw new ValidationError('Invalid transfer', [{ path: 'toAccountId', message: 'destination must differ from source' }]);
}
const from = this.deps.repos.accounts.findById(input.fromAccountId);
const to = this.deps.repos.accounts.findById(input.toAccountId);
if (!from || !to) {
  throw new NotFoundError('Account', from ? input.toAccountId : input.fromAccountId);
}
if (from.currency !== to.currency) {
  throw new CurrencyMismatchError(from.currency, to.currency);
}
if (!from.allowNegative) {
  const balance = this.deps.repos.accounts.balance(from.id).balanceCents;
  if (balance < input.amountCents) {
    throw new InsufficientFundsError(from.id, balance, input.amountCents);
  }
}`,
    afterCreate: `const debit = this.deps.repos.entries.create({ accountId: created.fromAccountId, amountCents: -created.amountCents, category: 'transfer', memo: created.memo, occurredAt: created.occurredAt });
const credit = this.deps.repos.entries.create({ accountId: created.toAccountId, amountCents: created.amountCents, category: 'transfer', memo: created.memo, occurredAt: created.occurredAt });
const linked = this.deps.repos.transfers.link(created.id, debit.id, credit.id);
if (!linked) {
  throw new NotFoundError('Transfer', created.id);
}
return linked;`,
    extraRepo: `
link(id: string, debitEntryId: string, creditEntryId: string): Transfer | undefined {
  const existing = this.findById(id);
  if (!existing) {
    return undefined;
  }
  const next: Transfer = { ...existing, debitEntryId, creditEntryId };
  execute(this.db, 'UPDATE transfers SET debit_entry_id = ?, credit_entry_id = ? WHERE id = ?', [debitEntryId, creditEntryId, id]);
  return next;
}

forAccount(accountId: string, page: Page): PageResult<Transfer> {
  const countRow = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM transfers WHERE from_account_id = ? OR to_account_id = ?', [accountId, accountId]);
  const rows = queryAll<TransferRow>(this.db, \`SELECT \${columns} FROM transfers WHERE from_account_id = ? OR to_account_id = ? ORDER BY occurred_at DESC, created_at DESC LIMIT ? OFFSET ?\`, [accountId, accountId, page.limit, page.offset]);
  return { items: rows.map(toTransfer), total: Number(countRow?.count ?? 0) };
}`,
    extraRoutes: `
app.get('/accounts/:id/transfers', { config: { permission: 'transfers:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'account id');
  context.services.accounts.get(id);
  const query = parseWith(listTransfersQuerySchema, request.query, 'query');
  return toListResponse(context.repos.transfers.forAccount(id, { limit: query.limit, offset: query.offset }), query);
});`,
    extraTests: `
it('writes a debit and a credit entry', async () => {
  const from = await createAccount(ctx);
  const to = await createAccount(ctx);
  const transfer = await createTransfer(ctx, { fromAccountId: from.id, toAccountId: to.id, amountCents: 1500, occurredAt: '2024-06-10' });
  const debit = await ctx.app.inject({ method: 'GET', url: \`/entries/\${transfer.debitEntryId}\`, headers: ctx.headers });
  const credit = await ctx.app.inject({ method: 'GET', url: \`/entries/\${transfer.creditEntryId}\`, headers: ctx.headers });
  assert.equal(debit.json().amountCents, -1500);
  assert.equal(debit.json().accountId, from.id);
  assert.equal(credit.json().amountCents, 1500);
  assert.equal(credit.json().category, 'transfer');
  const listed = await ctx.app.inject({ method: 'GET', url: \`/accounts/\${to.id}/transfers\`, headers: ctx.headers });
  assert.equal(listed.json().pagination.total, 1);
});

it('refuses a transfer between currencies, to the same account, and beyond the balance of a strict account', async () => {
  const usd = await createAccount(ctx, { currency: 'USD' });
  const eur = await createAccount(ctx, { currency: 'EUR' });
  const strict = await createAccount(ctx, { allowNegative: false });
  const mismatch = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer({ fromAccountId: usd.id, toAccountId: eur.id }) });
  assert.equal(mismatch.statusCode, 422);
  assert.equal(mismatch.json().error.code, 'currency_mismatch');
  const same = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer({ fromAccountId: usd.id, toAccountId: usd.id }) });
  assert.equal(same.statusCode, 400);
  const short = await ctx.app.inject({ method: 'POST', url: '/transfers', headers: ctx.headers, payload: sampleTransfer({ fromAccountId: strict.id, toAccountId: usd.id, amountCents: 100 }) });
  assert.equal(short.statusCode, 422);
  assert.equal(short.json().error.code, 'insufficient_funds');
});`,
  },
];
