import { randomUUID } from 'node:crypto';
import { execute, queryAll, queryOne, type Database } from '../../core/db.js';
import type { Page, PageResult } from '../../core/schemas.js';
import type { CreateWebhookInput, UpdateWebhookInput } from './schema.js';
import type { Clock } from '../../shared/clock.js';
import { systemClock } from '../../shared/clock.js';
export interface WebhookDelivery {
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
}
export interface Webhook {
  id: string;
  url: string;
  events: string[];
  description: string | null;
  active: boolean;
  secret: string;
  failureCount: number;
  lastDeliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface WebhookRow {
  id: string;
  url: string;
  events: string;
  description: string | null;
  active: number;
  secret: string;
  failure_count: number;
  last_delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WebhookFilter {
  active?: boolean;
}

const columns = 'id, url, events, description, active, secret, failure_count, last_delivered_at, created_at, updated_at';

function toWebhook(row: WebhookRow): Webhook {
  return {
    id: row.id,
    url: row.url,
    events: JSON.parse(row.events) as string[],
    description: row.description,
    active: row.active === 1,
    secret: row.secret,
    failureCount: Number(row.failure_count),
    lastDeliveredAt: row.last_delivered_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildWhere(filter: WebhookFilter): { clause: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (filter.active !== undefined) {
    conditions.push('active = ?');
    params.push(filter.active ? 1 : 0);
  }
  const clause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { clause, params };
}

export class WebhookRepository {
  constructor(
    private readonly db: Database,
    private readonly clock: Clock = systemClock,
  ) {}

  create(input: CreateWebhookInput): Webhook {
    const now = this.clock.now().toISOString();
    const webhook: Webhook = {
      id: randomUUID(),
      url: input.url,
      events: input.events,
      description: input.description ?? null,
      active: input.active,
      secret: randomUUID().replace(/-/g, ''),
      failureCount: 0,
      lastDeliveredAt: null,
      createdAt: now,
      updatedAt: now,
    };
    execute(this.db, `INSERT INTO webhooks (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      webhook.id,
      webhook.url,
      JSON.stringify(webhook.events),
      webhook.description,
      webhook.active ? 1 : 0,
      webhook.secret,
      webhook.failureCount,
      webhook.lastDeliveredAt,
      webhook.createdAt,
      webhook.updatedAt,
    ]);
    return webhook;
  }

  findById(id: string): Webhook | undefined {
    const row = queryOne<WebhookRow>(this.db, `SELECT ${columns} FROM webhooks WHERE id = ?`, [id]);
    return row ? toWebhook(row) : undefined;
  }

  /** The rows with these ids, in the order given; missing ids are left out. */
  findMany(ids: string[]): Webhook[] {
    if (ids.length === 0) {
      return [];
    }
    const rows = queryAll<WebhookRow>(this.db, `SELECT ${columns} FROM webhooks WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
    const byId = new Map(rows.map((row) => [row.id, toWebhook(row)]));
    return ids.map((id) => byId.get(id)).filter((row): row is Webhook => row !== undefined);
  }

  exists(id: string): boolean {
    return queryOne<{ one: number }>(this.db, 'SELECT 1 AS one FROM webhooks WHERE id = ?', [id]) !== undefined;
  }

  list(filter: WebhookFilter, page: Page): PageResult<Webhook> {
    const { clause, params } = buildWhere(filter);
    const countRow = queryOne<{ count: number }>(this.db, `SELECT COUNT(*) AS count FROM webhooks${clause}`, params);
    const rows = queryAll<WebhookRow>(
      this.db,
      `SELECT ${columns} FROM webhooks${clause} ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
      [...params, page.limit, page.offset],
    );
    return { items: rows.map(toWebhook), total: Number(countRow?.count ?? 0) };
  }

  update(id: string, input: UpdateWebhookInput): Webhook | undefined {
    const existing = this.findById(id);
    if (!existing) {
      return undefined;
    }
    const next: Webhook = {
      ...existing,
      url: input.url ?? existing.url,
      events: input.events ?? existing.events,
      description: input.description === undefined ? existing.description : input.description,
      active: input.active ?? existing.active,
      updatedAt: this.clock.now().toISOString(),
    };
    execute(this.db, 'UPDATE webhooks SET url = ?, events = ?, description = ?, active = ?, updated_at = ? WHERE id = ?', [
      next.url,
      JSON.stringify(next.events),
      next.description,
      next.active ? 1 : 0,
      next.updatedAt,
      id,
    ]);
    return next;
  }

  delete(id: string): boolean {
    const result = execute(this.db, 'DELETE FROM webhooks WHERE id = ?', [id]);
    return result.changes > 0;
  }

  count(): number {
    const row = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM webhooks');
    return Number(row?.count ?? 0);
  }

  /** The active webhooks subscribed to an event name. The events list is JSON, so the filter runs in memory. */
  activeFor(eventName: string): Webhook[] {
    return queryAll<WebhookRow>(this.db, `SELECT ${columns} FROM webhooks WHERE active = 1 ORDER BY created_at, id`).map(toWebhook).filter((hook) => hook.events.includes(eventName));
  }

  createDelivery(webhookId: string, eventId: string, eventName: string): WebhookDelivery {
    const delivery: WebhookDelivery = { id: randomUUID(), webhookId, eventId, eventName, status: 'pending', attempts: 0, responseStatus: null, lastError: null, createdAt: this.clock.now().toISOString(), deliveredAt: null };
    execute(this.db, `INSERT INTO webhook_deliveries (${deliveryColumns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [delivery.id, webhookId, eventId, eventName, 'pending', 0, null, null, delivery.createdAt, null]);
    return delivery;
  }

  finishDelivery(id: string, status: 'delivered' | 'failed', responseStatus: number | null, lastError: string | null): WebhookDelivery | undefined {
    const now = this.clock.now().toISOString();
    execute(this.db, 'UPDATE webhook_deliveries SET status = ?, attempts = attempts + 1, response_status = ?, last_error = ?, delivered_at = ? WHERE id = ?', [status, responseStatus, lastError, status === 'delivered' ? now : null, id]);
    const row = queryOne<WebhookDeliveryRow>(this.db, `SELECT ${deliveryColumns} FROM webhook_deliveries WHERE id = ?`, [id]);
    return row ? toDelivery(row) : undefined;
  }

  deliveries(webhookId: string, page: Page): PageResult<WebhookDelivery> {
    const countRow = queryOne<{ count: number }>(this.db, 'SELECT COUNT(*) AS count FROM webhook_deliveries WHERE webhook_id = ?', [webhookId]);
    const rows = queryAll<WebhookDeliveryRow>(this.db, `SELECT ${deliveryColumns} FROM webhook_deliveries WHERE webhook_id = ? ORDER BY created_at DESC, id LIMIT ? OFFSET ?`, [webhookId, page.limit, page.offset]);
    return { items: rows.map(toDelivery), total: Number(countRow?.count ?? 0) };
  }

  noteResult(webhookId: string, delivered: boolean): void {
    if (delivered) {
      execute(this.db, 'UPDATE webhooks SET last_delivered_at = ?, updated_at = ? WHERE id = ?', [this.clock.now().toISOString(), this.clock.now().toISOString(), webhookId]);
    } else {
      execute(this.db, 'UPDATE webhooks SET failure_count = failure_count + 1, updated_at = ? WHERE id = ?', [this.clock.now().toISOString(), webhookId]);
    }
  }

}
