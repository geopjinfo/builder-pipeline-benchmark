// Operations modules of ledger-xl: recurring rules, webhooks, attachments, notes.
// Deliberate drift is marked `DRIFT` and listed in DRIFT.md.

const uuid = (name, fk, extra = {}) => ({ name, type: 'uuid', fk, ...extra });

export const opsModules = [
  {
    key: 'recurring-rules', singular: 'recurring-rule', plural: 'recurringRules', entity: 'RecurringRule', table: 'recurring_rules', version: 9, permission: 'recurring-rules',
    description: 'Recurring rules create an entry on a cadence. The materialize job runs the rules whose next run date has passed.',
    fields: [
      uuid('accountId', { table: 'accounts', module: 'accounts', label: 'account' }, { column: 'account_id' }),
      { name: 'amountCents', column: 'amount_cents', type: 'cents' },
      { name: 'category', type: 'string', max: 60 },
      { name: 'memo', type: 'string', max: 500, nullable: true },
      { name: 'cadence', type: 'enum', values: ['daily', 'weekly', 'monthly'], exportEnum: true },
      { name: 'nextRunOn', column: 'next_run_on', type: 'date', sample: '2024-06-01' },
      uuid('counterpartyId', { table: 'counterparties', module: 'counterparties', label: 'counterparty' }, { column: 'counterparty_id', nullable: true }),
      { name: 'active', type: 'bool', default: true },
      { name: 'lastRunOn', column: 'last_run_on', type: 'date', nullable: true, readonly: true, initial: 'null' },
      { name: 'runCount', column: 'run_count', type: 'int', readonly: true, initial: '0' },
    ],
    filters: ['accountId', 'cadence', 'active'], sort: 'next_run_on, created_at',
    indexes: [{ name: 'due', columns: ['active', 'next_run_on'] }],
    audit: true, events: true,
    extraFiles: {
      'cadence.ts': `import type { RecurringRuleCadence } from './schema.js';

/** The date after \`date\` on the cadence. Monthly clamps the day to the last day of the month. */
export function nextOccurrence(date: string, cadence: RecurringRuleCadence): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  if (cadence === 'daily' || cadence === 'weekly') {
    const t = new Date(Date.UTC(y, m - 1, d));
    t.setUTCDate(t.getUTCDate() + (cadence === 'daily' ? 1 : 7));
    return t.toISOString().slice(0, 10);
  }
  const first = new Date(Date.UTC(y, m, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay));
  return first.toISOString().slice(0, 10);
}
`,
    },
    extraRepo: `
/** Active rules whose next run date is on or before asOf, oldest first. */
due(asOf: string): RecurringRule[] {
  return queryAll<RecurringRuleRow>(this.db, \`SELECT \${columns} FROM recurring_rules WHERE active = 1 AND next_run_on <= ? ORDER BY next_run_on, created_at\`, [asOf]).map(toRecurringRule);
}

advance(id: string, nextRunOn: string, lastRunOn: string): RecurringRule | undefined {
  const existing = this.findById(id);
  if (!existing) {
    return undefined;
  }
  const next: RecurringRule = { ...existing, nextRunOn, lastRunOn, runCount: existing.runCount + 1, updatedAt: this.clock.now().toISOString() };
  execute(this.db, 'UPDATE recurring_rules SET next_run_on = ?, last_run_on = ?, run_count = ?, updated_at = ? WHERE id = ?', [nextRunOn, lastRunOn, next.runCount, next.updatedAt, id]);
  return next;
}`,
    extraServiceImports: `import { nextOccurrence } from './cadence.js';

export interface MaterializeResult {
  ruleId: string;
  created: number;
  nextRunOn: string;
}

export interface RunDueResult {
  asOf: string;
  rules: number;
  entriesCreated: number;
}`,
    extraService: `
/**
 * Creates one entry per occurrence from nextRunOn up to and including asOf, then moves nextRunOn past asOf.
 */
materialize(id: string, asOf: string, actor: Actor, requestId: string | null): MaterializeResult {
  let rule = this.get(id);
  let created = 0;
  while (rule.active && rule.nextRunOn <= asOf) {
    const current = rule;
    rule = transaction(this.deps.db, () => {
      const entry = this.deps.repos.entries.create({
        accountId: current.accountId,
        amountCents: current.amountCents,
        category: current.category,
        memo: current.memo,
        occurredAt: current.nextRunOn,
        counterpartyId: current.counterpartyId,
      });
      const advanced = this.deps.repos.recurringRules.advance(current.id, nextOccurrence(current.nextRunOn, current.cadence), current.nextRunOn);
      if (!advanced) {
        throw new NotFoundError('RecurringRule', current.id);
      }
      this.deps.audit.record({ actor, action: 'recurring-rule.materialized', entityType: 'recurring-rule', entityId: current.id, after: { entryId: entry.id, occurredAt: current.nextRunOn }, requestId });
      return advanced;
    });
    created += 1;
  }
  return { ruleId: id, created, nextRunOn: rule.nextRunOn };
}

/** Runs every due rule. The job and the run-due route both call this. */
runDue(asOf: string, actor: Actor, requestId: string | null): RunDueResult {
  const due = this.deps.repos.recurringRules.due(asOf);
  let entriesCreated = 0;
  for (const rule of due) {
    entriesCreated += this.materialize(rule.id, asOf, actor, requestId).created;
  }
  return { asOf, rules: due.length, entriesCreated };
}`,
    extraRouteImports: `import { isoDateSchema } from '../../core/schemas.js';
import { z } from 'zod';

const asOfQuerySchema = z.object({ asOf: isoDateSchema.optional() }).strict();`,
    // DRIFT: run-due has no permission entry, so any authenticated key can run every rule.
    extraRoutes: `
app.post('/recurring-rules/:id/run', { config: { permission: 'recurring-rules:write' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'recurring-rule id');
  const query = parseWith(asOfQuerySchema, request.query, 'query');
  return service.materialize(id, query.asOf ?? context.clock.now().toISOString().slice(0, 10), request.actor, request.id);
});

app.post('/recurring-rules/run-due', async (request) => {
  const query = parseWith(asOfQuerySchema, request.query, 'query');
  return service.runDue(query.asOf ?? context.clock.now().toISOString().slice(0, 10), request.actor, request.id);
});`,
    extraTests: `
it('materializes every occurrence up to the date and advances the rule', async () => {
  const account = await createAccount(ctx);
  const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-04-01', amountCents: -120000, category: 'rent' });
  const run = await ctx.app.inject({ method: 'POST', url: \`/recurring-rules/\${rule.id}/run\`, headers: ctx.headers });
  assert.deepEqual(run.json(), { ruleId: rule.id, created: 3, nextRunOn: '2024-07-01' });
  const entries = await ctx.app.inject({ method: 'GET', url: \`/entries?accountId=\${account.id}\`, headers: ctx.headers });
  assert.deepEqual(entries.json().data.map((row: { occurredAt: string }) => row.occurredAt), ['2024-06-01', '2024-05-01', '2024-04-01']);
  const after = await ctx.app.inject({ method: 'GET', url: \`/recurring-rules/\${rule.id}\`, headers: ctx.headers });
  assert.equal(after.json().lastRunOn, '2024-06-01');
  assert.equal(after.json().runCount, 3);
  const again = await ctx.app.inject({ method: 'POST', url: \`/recurring-rules/\${rule.id}/run\`, headers: ctx.headers });
  assert.equal(again.json().created, 0);
});

it('runs only the active rules that are due', async () => {
  const account = await createAccount(ctx);
  await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-06-10' });
  await createRecurringRule(ctx, { accountId: account.id, cadence: 'weekly', nextRunOn: '2024-06-10', active: false });
  await createRecurringRule(ctx, { accountId: account.id, cadence: 'daily', nextRunOn: '2024-07-01' });
  const run = await ctx.app.inject({ method: 'POST', url: '/recurring-rules/run-due', headers: ctx.headers });
  assert.deepEqual(run.json(), { asOf: '2024-06-15', rules: 1, entriesCreated: 1 });
});

it('clamps the day of month in a short month', async () => {
  const account = await createAccount(ctx);
  const rule = await createRecurringRule(ctx, { accountId: account.id, cadence: 'monthly', nextRunOn: '2024-01-31' });
  const run = await ctx.app.inject({ method: 'POST', url: \`/recurring-rules/\${rule.id}/run?asOf=2024-02-29\`, headers: ctx.headers });
  assert.equal(run.json().created, 2);
  const entries = await ctx.app.inject({ method: 'GET', url: \`/entries?accountId=\${account.id}\`, headers: ctx.headers });
  assert.deepEqual(entries.json().data.map((row: { occurredAt: string }) => row.occurredAt), ['2024-02-29', '2024-01-31']);
});`,
  },
  {
    key: 'webhooks', singular: 'webhook', plural: 'webhooks', entity: 'Webhook', table: 'webhooks', version: 14, permission: 'webhooks',
    description: 'Webhooks deliver domain events from the outbox to an HTTPS endpoint, signed with the webhook secret.',
    fields: [
      { name: 'url', type: 'url' },
      { name: 'events', type: 'stringArray', itemMax: 60, max: 20, sample: ['counterparty.created'] },
      { name: 'description', type: 'string', max: 200, nullable: true },
      { name: 'active', type: 'bool', default: true },
      { name: 'secret', type: 'string', max: 64, readonly: true, initial: "randomUUID().replace(/-/g, '')" },
      { name: 'failureCount', column: 'failure_count', type: 'int', readonly: true, initial: '0' },
      { name: 'lastDeliveredAt', column: 'last_delivered_at', type: 'date', nullable: true, readonly: true, initial: 'null' },
    ],
    filters: ['active'], sort: 'created_at DESC, id',
    audit: true, events: false,
    extraMigrationSql: `CREATE TABLE webhook_deliveries (
  id TEXT PRIMARY KEY,
  webhook_id TEXT NOT NULL REFERENCES webhooks (id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  response_status INTEGER,
  last_error TEXT,
  created_at TEXT NOT NULL,
  delivered_at TEXT
);
CREATE INDEX webhook_deliveries_webhook_idx ON webhook_deliveries (webhook_id, created_at);
CREATE INDEX webhook_deliveries_event_idx ON webhook_deliveries (event_id);`,
    extraRepoImports: `export interface WebhookDelivery {
  id: string;
  webhookId: string;
  eventId: string;
  eventName: string;
  status: 'pending' | 'delivered' | 'failed';
  attempts: number;
  responseStatus: number | null;
  lastError: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

interface WebhookDeliveryRow {
  id: string;
  webhook_id: string;
  event_id: string;
  event_name: string;
  status: WebhookDelivery['status'];
  attempts: number;
  response_status: number | null;
  last_error: string | null;
  created_at: string;
  delivered_at: string | null;
}

const deliveryColumns = 'id, webhook_id, event_id, event_name, status, attempts, response_status, last_error, created_at, delivered_at';

function toDelivery(row: WebhookDeliveryRow): WebhookDelivery {
  return {
    id: row.id,
    webhookId: row.webhook_id,
    eventId: row.event_id,
    eventName: row.event_name,
    status: row.status,
    attempts: Number(row.attempts),
    responseStatus: row.response_status === null ? null : Number(row.response_status),
    lastError: row.last_error,
    createdAt: row.created_at,
    deliveredAt: row.delivered_at,
  };
}`,
    extraRepo: `
/** The active webhooks subscribed to an event name. The events list is JSON, so the filter runs in memory. */
activeFor(eventName: string): Webhook[] {
  return queryAll<WebhookRow>(this.db, \`SELECT \${columns} FROM webhooks WHERE active = 1 ORDER BY created_at, id\`).map(toWebhook).filter((hook) => hook.events.includes(eventName));
}

createDelivery(webhookId: string, eventId: string, eventName: string): WebhookDelivery {
  const delivery: WebhookDelivery = { id: randomUUID(), webhookId, eventId, eventName, status: 'pending', attempts: 0, responseStatus: null, lastError: null, createdAt: this.clock.now().toISOString(), deliveredAt: null };
  execute(this.db, \`INSERT INTO webhook_deliveries (\${deliveryColumns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)\`, [delivery.id, webhookId, eventId, eventName, 'pending', 0, null, null, delivery.createdAt, null]);
  return delivery;
}

finishDelivery(id: string, status: 'delivered' | 'failed', responseStatus: number | null, lastError: string | null): WebhookDelivery | undefined {
  const now = this.clock.now().toISOString();
  execute(this.db, 'UPDATE webhook_deliveries SET status = ?, attempts = attempts + 1, response_status = ?, last_error = ?, delivered_at = ? WHERE id = ?', [status, responseStatus, lastError, status === 'delivered' ? now : null, id]);
  const row = queryOne<WebhookDeliveryRow>(this.db, \`SELECT \${deliveryColumns} FROM webhook_deliveries WHERE id = ?\`, [id]);
  return row ? toDelivery(row) : undefined;
}

deliveries(webhookId: string, page: Page): PageResult<WebhookDelivery> {
  const countRow = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM webhook_deliveries WHERE webhook_id = ?', [webhookId]);
  const rows = queryAll<WebhookDeliveryRow>(this.db, \`SELECT \${deliveryColumns} FROM webhook_deliveries WHERE webhook_id = ? ORDER BY created_at DESC, id LIMIT ? OFFSET ?\`, [webhookId, page.limit, page.offset]);
  return { items: rows.map(toDelivery), total: Number(countRow?.count ?? 0) };
}

noteResult(webhookId: string, delivered: boolean): void {
  if (delivered) {
    execute(this.db, 'UPDATE webhooks SET last_delivered_at = ?, updated_at = ? WHERE id = ?', [this.clock.now().toISOString(), this.clock.now().toISOString(), webhookId]);
  } else {
    execute(this.db, 'UPDATE webhooks SET failure_count = failure_count + 1, updated_at = ? WHERE id = ?', [this.clock.now().toISOString(), webhookId]);
  }
}`,
    extraServiceImports: `import { createHmac } from 'node:crypto';
import type { DomainEvent } from '../../core/events.js';
import type { WebhookDelivery } from './repository.js';

export interface WebhookRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export interface WebhookResponse {
  status: number;
}

/** Sends one signed request. Tests replace it; production uses fetch. */
export type WebhookTransport = (request: WebhookRequest) => Promise<WebhookResponse>;

export const fetchTransport: WebhookTransport = async (request) => {
  const response = await fetch(request.url, { method: 'POST', headers: request.headers, body: request.body });
  return { status: response.status };
};

export interface DispatchResult {
  events: number;
  deliveries: number;
  delivered: number;
  failed: number;
}

export function signPayload(secret: string, timestamp: string, body: string): string {
  return \`sha256=\${createHmac('sha256', secret).update(\`\${timestamp}.\${body}\`).digest('hex')}\`;
}`,
    extraService: `
private transport: WebhookTransport = fetchTransport;

setTransport(transport: WebhookTransport): void {
  this.transport = transport;
}

/**
 * Delivers the unpublished outbox events to every active subscribed webhook, then marks each event published.
 */
async dispatchPending(limit: number, actor: Actor, requestId: string | null): Promise<DispatchResult> {
  const events = this.deps.events.unpublished(limit);
  const result: DispatchResult = { events: events.length, deliveries: 0, delivered: 0, failed: 0 };
  for (const event of events) {
    for (const hook of this.deps.repos.webhooks.activeFor(event.name)) {
      const delivery = await this.deliver(hook, event);
      result.deliveries += 1;
      if (delivery.status === 'delivered') {
        result.delivered += 1;
      } else {
        result.failed += 1;
      }
    }
    this.deps.events.markPublished(event.id);
  }
  if (result.deliveries > 0) {
    this.deps.audit.record({ actor, action: 'webhook.dispatched', entityType: 'webhook', entityId: 'batch', after: result, requestId });
  }
  return result;
}

/** Sends a synthetic \`webhook.ping\` event to one webhook. */
async ping(id: string): Promise<WebhookDelivery> {
  const hook = this.get(id);
  const event: DomainEvent = { id: \`ping-\${this.deps.clock.now().getTime()}\`, name: 'webhook.ping', entityType: 'webhook', entityId: hook.id, payload: { webhookId: hook.id }, occurredAt: this.deps.clock.now().toISOString(), publishedAt: null };
  return this.deliver(hook, event);
}

deliveries(id: string, page: Page): PageResult<WebhookDelivery> {
  this.get(id);
  return this.deps.repos.webhooks.deliveries(id, page);
}

private async deliver(hook: Webhook, event: DomainEvent): Promise<WebhookDelivery> {
  const delivery = this.deps.repos.webhooks.createDelivery(hook.id, event.id, event.name);
  const timestamp = this.deps.clock.now().toISOString();
  const body = JSON.stringify({ id: event.id, name: event.name, entityType: event.entityType, entityId: event.entityId, payload: event.payload, occurredAt: event.occurredAt });
  const headers = {
    'content-type': 'application/json',
    'x-ledger-event': event.name,
    'x-ledger-timestamp': timestamp,
    'x-ledger-signature': signPayload(hook.secret, timestamp, body),
  };
  let status: 'delivered' | 'failed' = 'failed';
  let responseStatus: number | null = null;
  let lastError: string | null = null;
  try {
    const response = await this.transport({ url: hook.url, headers, body });
    responseStatus = response.status;
    status = response.status >= 200 && response.status < 300 ? 'delivered' : 'failed';
    if (status === 'failed') {
      lastError = \`HTTP \${response.status}\`;
    }
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  }
  const finished = this.deps.repos.webhooks.finishDelivery(delivery.id, status, responseStatus, lastError);
  this.deps.repos.webhooks.noteResult(hook.id, status === 'delivered');
  return finished ?? delivery;
}`,
    extraRouteImports: `import { pageQuerySchema } from '../../core/schemas.js';
import { z } from 'zod';

const dispatchQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(500).default(100) }).strict();`,
    extraRoutes: `
app.post('/webhooks/dispatch', { config: { permission: 'webhooks:write' } }, async (request) => {
  const query = parseWith(dispatchQuerySchema, request.query, 'query');
  return service.dispatchPending(query.limit, request.actor, request.id);
});

app.post('/webhooks/:id/ping', { config: { permission: 'webhooks:write' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'webhook id');
  return service.ping(id);
});

app.get('/webhooks/:id/deliveries', { config: { permission: 'webhooks:read' } }, async (request) => {
  const { id } = parseWith(idParamSchema, request.params, 'webhook id');
  const query = parseWith(pageQuerySchema.strict(), request.query, 'query');
  return toListResponse(service.deliveries(id, { limit: query.limit, offset: query.offset }), query);
});`,
    extraTestImports: `import { createHmac } from 'node:crypto';
import type { WebhookRequest } from '../../src/modules/webhooks/service.js';
`,
    testHelpers: ['createCounterparty'],
    extraTests: `
it('delivers subscribed events with a valid signature and marks them published', async () => {
  const sent: WebhookRequest[] = [];
  ctx.app.services.webhooks.setTransport(async (request) => {
    sent.push(request);
    return { status: 204 };
  });
  const hook = await createWebhook(ctx, { events: ['counterparty.created'] });
  await createWebhook(ctx, { events: ['account.created'] });
  const counterparty = await createCounterparty(ctx);
  const dispatch = await ctx.app.inject({ method: 'POST', url: '/webhooks/dispatch', headers: ctx.headers });
  assert.deepEqual(dispatch.json(), { events: 1, deliveries: 1, delivered: 1, failed: 0 });
  assert.equal(sent.length, 1);
  const request = sent[0]!;
  assert.equal(request.url, hook.url);
  assert.equal(JSON.parse(request.body).entityId, counterparty.id);
  const expected = \`sha256=\${createHmac('sha256', hook.secret).update(\`\${request.headers['x-ledger-timestamp']}.\${request.body}\`).digest('hex')}\`;
  assert.equal(request.headers['x-ledger-signature'], expected);
  assert.equal(ctx.app.events.unpublished().length, 0);
  const deliveries = await ctx.app.inject({ method: 'GET', url: \`/webhooks/\${hook.id}/deliveries\`, headers: ctx.headers });
  assert.equal(deliveries.json().data[0].status, 'delivered');
  assert.equal(deliveries.json().data[0].responseStatus, 204);
});

it('records a failed delivery and counts the failure on the webhook', async () => {
  ctx.app.services.webhooks.setTransport(async () => ({ status: 500 }));
  const hook = await createWebhook(ctx, { events: ['webhook.ping'] });
  const ping = await ctx.app.inject({ method: 'POST', url: \`/webhooks/\${hook.id}/ping\`, headers: ctx.headers });
  assert.equal(ping.json().status, 'failed');
  assert.equal(ping.json().lastError, 'HTTP 500');
  const after = await ctx.app.inject({ method: 'GET', url: \`/webhooks/\${hook.id}\`, headers: ctx.headers });
  assert.equal(after.json().failureCount, 1);
});

it('skips inactive webhooks', async () => {
  const sent: WebhookRequest[] = [];
  ctx.app.services.webhooks.setTransport(async (request) => {
    sent.push(request);
    return { status: 200 };
  });
  await createWebhook(ctx, { events: ['counterparty.created'], active: false });
  await createCounterparty(ctx);
  const dispatch = await ctx.app.inject({ method: 'POST', url: '/webhooks/dispatch', headers: ctx.headers });
  assert.deepEqual(dispatch.json(), { events: 1, deliveries: 0, delivered: 0, failed: 0 });
  assert.equal(sent.length, 0);
});`,
  },
  {
    key: 'attachments', singular: 'attachment', plural: 'attachments', entity: 'Attachment', table: 'attachments', version: 12, permission: 'attachments',
    description: 'Attachments record a stored file against an entity. The bytes live in object storage under storageKey; only metadata is kept here.',
    fields: [
      { name: 'entityType', column: 'entity_type', type: 'enum', values: ['entry', 'invoice', 'payment', 'counterparty'], immutable: true, exportEnum: true },
      { name: 'entityId', column: 'entity_id', type: 'uuid', immutable: true },
      { name: 'fileName', column: 'file_name', type: 'string', max: 200 },
      { name: 'contentType', column: 'content_type', type: 'string', max: 100, immutable: true, sampleText: 'application/pdf', pattern: '/^[a-z]+\\/[a-z0-9.+-]+$/', patternMessage: 'contentType must look like type/subtype' },
      { name: 'sizeBytes', column: 'size_bytes', type: 'int', min: 1, max: 10485760, immutable: true },
      { name: 'sha256', type: 'string', max: 64, pattern: '/^[0-9a-f]{64}$/', patternMessage: 'sha256 must be 64 hex characters', immutable: true, sampleText: 'a'.repeat(64) },
      { name: 'storageKey', column: 'storage_key', type: 'string', max: 200, readonly: true, initial: '`attachments/${randomUUID()}`' },
    ],
    filters: ['entityType', 'entityId'], sort: 'created_at DESC, id',
    indexes: [{ name: 'entity', columns: ['entity_type', 'entity_id'] }],
    audit: false, events: false,
    // DRIFT: the entity the attachment points at is not checked, so an attachment can reference nothing.
    extraRoutes: `
app.get('/attachments/by-entity/:entityType/:entityId', { config: { permission: 'attachments:read' } }, async (request) => {
  const params = parseWith(entityParamsSchema, request.params, 'attachment path');
  const query = parseWith(listAttachmentsQuerySchema, request.query, 'query');
  return toListResponse(service.list({ entityType: params.entityType, entityId: params.entityId }, { limit: query.limit, offset: query.offset }), query);
});`,
    extraRouteImports: `import { z } from 'zod';

const entityParamsSchema = z.object({ entityType: z.enum(['entry', 'invoice', 'payment', 'counterparty']), entityId: z.uuid() });`,
    extraTests: `
it('lists the attachments of one entity', async () => {
  const counterparty = await createCounterparty(ctx);
  await createAttachment(ctx, { entityType: 'counterparty', entityId: counterparty.id, fileName: 'a.pdf' });
  ctx.clock.advance(1000);
  await createAttachment(ctx, { entityType: 'counterparty', entityId: counterparty.id, fileName: 'b.pdf' });
  await createAttachment(ctx, { entityType: 'invoice', entityId: counterparty.id, fileName: 'c.pdf' });
  const response = await ctx.app.inject({ method: 'GET', url: \`/attachments/by-entity/counterparty/\${counterparty.id}\`, headers: ctx.headers });
  assert.equal(response.json().pagination.total, 2);
  assert.deepEqual(response.json().data.map((row: { fileName: string }) => row.fileName), ['b.pdf', 'a.pdf']);
});

it('rejects a malformed digest and an oversized file', async () => {
  const digest = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ sha256: 'xyz' }) });
  assert.equal(digest.statusCode, 400);
  assert.equal(digest.json().error.details[0].path, 'sha256');
  const size = await ctx.app.inject({ method: 'POST', url: '/attachments', headers: ctx.headers, payload: sampleAttachment({ sizeBytes: 10485761 }) });
  assert.equal(size.statusCode, 400);
});`,
    testHelpers: ['createCounterparty'],
  },
  {
    key: 'notes', singular: 'note', plural: 'notes', entity: 'Note', table: 'notes', version: 13, permission: 'notes',
    description: 'Notes are free text pinned to an entity by whoever holds the key.',
    fields: [
      { name: 'entityType', column: 'entity_type', type: 'enum', values: ['account', 'entry', 'invoice', 'counterparty'], immutable: true, exportEnum: true },
      { name: 'entityId', column: 'entity_id', type: 'uuid', immutable: true },
      { name: 'body', type: 'string', max: 2000 },
      { name: 'pinned', type: 'bool', default: false, sample: false },
      { name: 'authorKeyId', column: 'author_key_id', type: 'string', max: 36, nullable: true, readonly: true, initial: 'authorKeyId' },
    ],
    filters: ['entityType', 'entityId', 'pinned'], sort: 'pinned DESC, created_at DESC, id',
    indexes: [{ name: 'entity', columns: ['entity_type', 'entity_id'] }],
    audit: false, events: false,
    // DRIFT: create has no permission entry, so a viewer key can write notes.
    missingPermission: ['create'],
    createExtraParams: `, authorKeyId: string | null`,
    createExtraArgs: `, actor.kind === 'api-key' ? actor.id : null`,
    extraTests: `
it('records the key that wrote the note and lists pinned notes first', async () => {
  const account = await createAccount(ctx);
  const first = await createNote(ctx, { entityType: 'account', entityId: account.id, body: 'first' });
  assert.equal(first.authorKeyId, ctx.app.repos.apiKeys.findBySecret(ctx.secret)?.id);
  await createNote(ctx, { entityType: 'account', entityId: account.id, body: 'second', pinned: true });
  const response = await ctx.app.inject({ method: 'GET', url: \`/notes?entityType=account&entityId=\${account.id}\`, headers: ctx.headers });
  assert.deepEqual(response.json().data.map((row: { body: string }) => row.body), ['second', 'first']);
});`,
    testHelpers: ['createAccount'],
  },
];
