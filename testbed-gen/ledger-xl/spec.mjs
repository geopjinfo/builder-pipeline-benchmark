// Module specifications for ledger-xl. See generate.mjs for what each key produces.
// Drift the beds exploit is deliberate and listed in testbed-gen/ledger-xl/DRIFT.md.

import { financeModules } from './spec-finance.mjs';
import { opsModules } from './spec-ops.mjs';

const uuid = (name, fk, extra = {}) => ({ name, type: 'uuid', fk, ...extra });

export const coreMigrations = {
  imports: `import { jobsMigration } from './jobs-migration.js';\nimport { registerRecurringJobs } from './recurring-rules/jobs.js';\nimport { registerWebhookJobs } from './webhooks/jobs.js';`,
  entries: `  jobsMigration,`,
  jobHandlers: `  registerRecurringJobs(queue, context);\n  registerWebhookJobs(queue, context);`,
};

const coreModules = [
  {
    key: 'accounts', singular: 'account', plural: 'accounts', entity: 'Account', table: 'accounts', version: 1, permission: 'accounts',
    description: 'Accounts are the ledgers money moves through. A name is unique; an account with entries cannot be deleted.',
    fields: [
      { name: 'name', type: 'string', max: 100, unique: true },
      { name: 'type', type: 'enum', values: ['asset', 'liability', 'income', 'expense'], exportEnum: true },
      { name: 'currency', type: 'currency', default: 'USD' },
      { name: 'allowNegative', column: 'allow_negative', type: 'bool', default: true },
    ],
    filters: ['type', 'currency'], sort: 'name',
    audit: true, events: true,
    uniqueName: { field: 'name', code: 'duplicate_name' },
    deleteGuard: { code: 'has_dependents', checks: [{ table: 'entries', column: 'account_id', label: 'entries' }] },
    extraRepo: `
balance(id: string): { balanceCents: number; entryCount: number } {
  const row = queryOne<{ total: number | null; count: number }>(
    this.db,
    'SELECT SUM(amount_cents) AS total, COUNT(*) AS count FROM entries WHERE account_id = ?',
    [id],
  );
  return { balanceCents: Number(row?.total ?? 0), entryCount: Number(row?.count ?? 0) };
}`,
    extraRoutes: `
app.get('/accounts/:id/balance', { config: { permission: 'accounts:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'account id');
  const account = service.get(id);
  const totals = context.repos.accounts.balance(id);
  return {
    accountId: account.id,
    currency: account.currency,
    balanceCents: totals.balanceCents,
    entryCount: totals.entryCount,
    asOf: context.clock.now().toISOString(),
  };
});`,
    extraTests: `
it('returns the balance of an account', async () => {
  const account = await createAccount(ctx);
  await createEntry(ctx, { accountId: account.id, amountCents: 100000 });
  await createEntry(ctx, { accountId: account.id, amountCents: -25050 });
  const response = await ctx.app.inject({ method: 'GET', url: \`/accounts/\${account.id}/balance\`, headers: ctx.headers });
  assert.deepEqual(response.json(), { accountId: account.id, currency: 'USD', balanceCents: 74950, entryCount: 2, asOf: '2024-06-15T12:00:00.000Z' });
});

it('refuses to delete an account with entries', async () => {
  const account = await createAccount(ctx);
  await createEntry(ctx, { accountId: account.id });
  const response = await ctx.app.inject({ method: 'DELETE', url: \`/accounts/\${account.id}\`, headers: ctx.headers });
  assert.equal(response.statusCode, 409);
  assert.equal(response.json().error.code, 'has_dependents');
  assert.deepEqual(response.json().error.details, { entries: 1 });
});

it('records an audit row for every account mutation', async () => {
  const account = await createAccount(ctx);
  await ctx.app.inject({ method: 'PATCH', url: \`/accounts/\${account.id}\`, headers: ctx.headers, payload: { name: 'Renamed' } });
  await ctx.app.inject({ method: 'DELETE', url: \`/accounts/\${account.id}\`, headers: ctx.headers });
  const rows = ctx.app.audit.forEntity('account', account.id);
  assert.deepEqual(rows.map((row) => row.action), ['account.created', 'account.updated', 'account.deleted']);
  assert.equal(rows[0]?.actorKind, 'api-key');
});

it('refuses a viewer key on writes and allows it on reads', async () => {
  const account = await createAccount(ctx);
  const denied = await ctx.app.inject({ method: 'PATCH', url: \`/accounts/\${account.id}\`, headers: ctx.as('viewer'), payload: { name: 'X' } });
  assert.equal(denied.statusCode, 403);
  assert.equal(denied.json().error.code, 'forbidden');
  const allowed = await ctx.app.inject({ method: 'GET', url: \`/accounts/\${account.id}\`, headers: ctx.as('viewer') });
  assert.equal(allowed.statusCode, 200);
});`,
    testHelpers: ['createEntry'],
  },
  {
    key: 'entries', singular: 'entry', plural: 'entries', entity: 'Entry', table: 'entries', version: 2, permission: 'entries',
    description: 'Entries are the signed movements on an account, in integer cents. The category is free text that reports group by.',
    fields: [
      uuid('accountId', { table: 'accounts', module: 'accounts', label: 'account' }, { column: 'account_id' }),
      { name: 'amountCents', column: 'amount_cents', type: 'cents' },
      { name: 'category', type: 'string', max: 60 },
      { name: 'memo', type: 'string', max: 500, nullable: true },
      { name: 'occurredAt', column: 'occurred_at', type: 'date' },
      uuid('counterpartyId', { table: 'counterparties', module: 'counterparties', label: 'counterparty' }, { column: 'counterparty_id', nullable: true }),
    ],
    filters: ['accountId', 'category', 'counterpartyId'], sort: 'occurred_at DESC, created_at DESC',
    extraFilters: `    from: isoDateSchema.optional(),\n    to: isoDateSchema.optional(),`,
    extraFilterType: `  from?: string;\n  to?: string;`,
    extraWhere: `  if (filter.from !== undefined) {\n    conditions.push('occurred_at >= ?');\n    params.push(filter.from);\n  }\n  if (filter.to !== undefined) {\n    conditions.push('occurred_at <= ?');\n    params.push(filter.to);\n  }`,
    extraFilterAssign: `    if (query.from !== undefined) filter.from = query.from;\n    if (query.to !== undefined) filter.to = query.to;`,
    indexes: [{ name: 'account_occurred', columns: ['account_id', 'occurred_at'] }, { name: 'category', columns: ['category'] }, { name: 'occurred', columns: ['occurred_at'] }],
    audit: true, events: false,
    extraRepo: `
countByAccount(accountId: string): number {
  const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM entries WHERE account_id = ?', [accountId]);
  return Number(row?.count ?? 0);
}`,
    extraTests: `
it('rejects an entry on an unknown account', async () => {
  const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId: '00000000-0000-4000-8000-000000000000' }) });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.details[0].path, 'accountId');
});

it('filters entries by date range and account', async () => {
  const account = await createAccount(ctx);
  const other = await createAccount(ctx, { name: 'Other' });
  await createEntry(ctx, { accountId: account.id, occurredAt: '2024-05-01' });
  await createEntry(ctx, { accountId: account.id, occurredAt: '2024-06-01' });
  await createEntry(ctx, { accountId: other.id, occurredAt: '2024-06-01' });
  const response = await ctx.app.inject({ method: 'GET', url: \`/entries?accountId=\${account.id}&from=2024-05-15&to=2024-06-30\`, headers: ctx.headers });
  assert.equal(response.json().pagination.total, 1);
  assert.equal(response.json().data[0].occurredAt, '2024-06-01');
});

it('rejects a zero amount', async () => {
  const account = await createAccount(ctx);
  const response = await ctx.app.inject({ method: 'POST', url: '/entries', headers: ctx.headers, payload: sampleEntry({ accountId: account.id, amountCents: 0 }) });
  assert.equal(response.statusCode, 400);
});`,
  },
  {
    key: 'api-keys', singular: 'api-key', plural: 'apiKeys', entity: 'ApiKey', table: 'api_keys', version: 3, permission: 'api-keys',
    description: 'API keys authenticate every request. A key has a role (admin, operator, viewer); the secret is returned once.',
    custom: true,
  },
  {
    key: 'categories', singular: 'category', plural: 'categories', entity: 'Category', table: 'categories', version: 5, permission: 'categories',
    description: 'Categories name what an entry is for. Entries carry the category name; budgets reference the category row.',
    fields: [
      { name: 'name', type: 'string', max: 60, unique: true },
      { name: 'kind', type: 'enum', values: ['income', 'expense', 'transfer'] },
      uuid('parentId', { table: 'categories', module: 'categories', label: 'parent category' }, { column: 'parent_id', nullable: true }),
      { name: 'color', type: 'string', max: 7, pattern: '/^#[0-9a-f]{6}$/', patternMessage: 'color must be #rrggbb', nullable: true, sampleText: '#ff8800' },
      { name: 'archived', type: 'bool', default: false },
    ],
    filters: ['kind', 'archived', 'parentId'], sort: 'name',
    audit: false, events: false,
    uniqueName: { field: 'name', code: 'generic' },
    deleteGuard: { code: 'generic', checks: [{ table: 'budgets', column: 'category_id', label: 'budgets' }, { table: 'categories', column: 'parent_id', label: 'children' }] },
    missingPermission: ['update', 'delete'],
    extraTests: `
it('nests a category under a parent and refuses an unknown parent', async () => {
  const parent = await createCategory(ctx, { name: 'Housing' });
  const child = await createCategory(ctx, { name: 'Rent', parentId: parent.id });
  assert.equal(child.parentId, parent.id);
  const bad = await ctx.app.inject({ method: 'POST', url: '/categories', headers: ctx.headers, payload: sampleCategory({ name: 'X', parentId: '00000000-0000-4000-8000-000000000000' }) });
  assert.equal(bad.statusCode, 400);
});

it('refuses to delete a category that has children', async () => {
  const parent = await createCategory(ctx, { name: 'Housing' });
  await createCategory(ctx, { name: 'Rent', parentId: parent.id });
  const response = await ctx.app.inject({ method: 'DELETE', url: \`/categories/\${parent.id}\`, headers: ctx.headers });
  assert.equal(response.statusCode, 409);
});`,
  },
  {
    key: 'counterparties', singular: 'counterparty', plural: 'counterparties', entity: 'Counterparty', table: 'counterparties', version: 6, permission: 'counterparties',
    description: 'Counterparties are the people and companies on the other side of entries and invoices.',
    fields: [
      { name: 'name', type: 'string', max: 120, unique: true },
      { name: 'kind', type: 'enum', values: ['person', 'company'] },
      { name: 'email', type: 'string', max: 200, nullable: true, zod: 'z.email().max(200)' },
      { name: 'taxId', column: 'tax_id', type: 'string', max: 40, nullable: true },
      { name: 'defaultCategory', column: 'default_category', type: 'string', max: 60, nullable: true },
    ],
    filters: ['kind'], sort: 'name',
    audit: false, events: true,
    uniqueName: { field: 'name', code: 'generic' },
    deleteGuard: { code: 'generic', checks: [{ table: 'entries', column: 'counterparty_id', label: 'entries' }, { table: 'invoices', column: 'counterparty_id', label: 'invoices' }] },
    extraTests: `
it('publishes a domain event when a counterparty is created', async () => {
  const created = await createCounterparty(ctx);
  const events = ctx.app.events.forEntity('counterparty', created.id);
  assert.deepEqual(events.map((event) => event.name), ['counterparty.created']);
});

it('rejects a malformed email', async () => {
  const response = await ctx.app.inject({ method: 'POST', url: '/counterparties', headers: ctx.headers, payload: sampleCounterparty({ email: 'nope' }) });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.details[0].path, 'email');
});`,
  },
  {
    key: 'tags', singular: 'tag', plural: 'tags', entity: 'Tag', table: 'tags', version: 7, permission: 'tags',
    description: 'Tags are free labels on entries. An entry can carry many tags and a tag many entries (entry_tags).',
    fields: [
      { name: 'name', type: 'string', max: 40, unique: true },
      { name: 'color', type: 'string', max: 7, pattern: '/^#[0-9a-f]{6}$/', patternMessage: 'color must be #rrggbb', default: '#999999', sampleText: '#336699' },
    ],
    sort: 'name',
    audit: false, events: false,
    uniqueName: { field: 'name', code: 'generic' },
    deleteGuard: { code: 'generic', checks: [{ table: 'entry_tags', column: 'tag_id', label: 'entries' }] },
    missingPermission: ['create', 'update', 'delete', 'attach', 'detach'],
    extraMigrationSql: `CREATE TABLE entry_tags (
  entry_id TEXT NOT NULL REFERENCES entries (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags (id),
  tagged_at TEXT NOT NULL,
  PRIMARY KEY (entry_id, tag_id)
);
CREATE INDEX entry_tags_tag_idx ON entry_tags (tag_id);`,
    extraRepo: `
attach(tagId: string, entryId: string): boolean {
  const result = execute(this.db, 'INSERT OR IGNORE INTO entry_tags (entry_id, tag_id, tagged_at) VALUES (?, ?, ?)', [entryId, tagId, this.clock.now().toISOString()]);
  return result.changes > 0;
}

detach(tagId: string, entryId: string): boolean {
  return execute(this.db, 'DELETE FROM entry_tags WHERE entry_id = ? AND tag_id = ?', [entryId, tagId]).changes > 0;
}

entryIds(tagId: string): string[] {
  return queryAll<{ entry_id: string }>(this.db, 'SELECT entry_id FROM entry_tags WHERE tag_id = ? ORDER BY tagged_at, entry_id', [tagId]).map((row) => row.entry_id);
}

tagsForEntry(entryId: string): Tag[] {
  return queryAll<TagRow>(this.db, \`SELECT \${columns} FROM tags WHERE id IN (SELECT tag_id FROM entry_tags WHERE entry_id = ?) ORDER BY name\`, [entryId]).map(toTag);
}`,
    extraService: `
attach(tagId: string, entryId: string, actor: Actor, requestId: string | null): { tagId: string; entryId: string } {
  this.get(tagId);
  if (!this.deps.repos.entries.findById(entryId)) {
    throw new NotFoundError('Entry', entryId);
  }
  transaction(this.deps.db, () => {
    this.deps.repos.tags.attach(tagId, entryId);
  });
  return { tagId, entryId };
}

detach(tagId: string, entryId: string, actor: Actor, requestId: string | null): void {
  this.get(tagId);
  const removed = transaction(this.deps.db, () => this.deps.repos.tags.detach(tagId, entryId));
  if (!removed) {
    throw new NotFoundError('Entry', entryId);
  }
}`,
    extraRouteImports: `import { z } from 'zod';\n\nconst tagEntryParamsSchema = z.object({ id: z.uuid(), entryId: z.uuid() });`,
    extraRoutes: `
app.post('/tags/:id/entries/:entryId', async (request, reply) => {
  const { id, entryId } = parseWith(tagEntryParamsSchema, request.params, 'tag path');
  return reply.status(201).send(service.attach(id, entryId, request.actor, request.id));
});

app.delete('/tags/:id/entries/:entryId', async (request, reply) => {
  const { id, entryId } = parseWith(tagEntryParamsSchema, request.params, 'tag path');
  service.detach(id, entryId, request.actor, request.id);
  return reply.status(204).send();
});

app.get('/tags/:id/entries', { config: { permission: 'tags:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'tag id');
  service.get(id);
  return { data: context.repos.tags.entryIds(id) };
});`,
    testHelpers: ['createEntry'],
    extraTests: `
it('attaches and detaches an entry', async () => {
  const tag = await createTag(ctx);
  const entry = await createEntry(ctx);
  const attached = await ctx.app.inject({ method: 'POST', url: \`/tags/\${tag.id}/entries/\${entry.id}\`, headers: ctx.headers });
  assert.equal(attached.statusCode, 201);
  const listed = await ctx.app.inject({ method: 'GET', url: \`/tags/\${tag.id}/entries\`, headers: ctx.headers });
  assert.deepEqual(listed.json(), { data: [entry.id] });
  const removed = await ctx.app.inject({ method: 'DELETE', url: \`/tags/\${tag.id}/entries/\${entry.id}\`, headers: ctx.headers });
  assert.equal(removed.statusCode, 204);
  const again = await ctx.app.inject({ method: 'DELETE', url: \`/tags/\${tag.id}/entries/\${entry.id}\`, headers: ctx.headers });
  assert.equal(again.statusCode, 404);
});

it('refuses to delete a tag that is attached', async () => {
  const tag = await createTag(ctx);
  const entry = await createEntry(ctx);
  await ctx.app.inject({ method: 'POST', url: \`/tags/\${tag.id}/entries/\${entry.id}\`, headers: ctx.headers });
  const response = await ctx.app.inject({ method: 'DELETE', url: \`/tags/\${tag.id}\`, headers: ctx.headers });
  assert.equal(response.statusCode, 409);
});`,
  },
];

export const modules = [...coreModules, ...financeModules, ...opsModules];
