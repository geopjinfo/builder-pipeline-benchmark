import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Webhook, WebhookFilter } from './repository.js';
import type { CreateWebhookInput, UpdateWebhookInput } from './schema.js';
import { createHmac } from 'node:crypto';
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
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}
export interface WebhookServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Webhooks deliver domain events from the outbox to an HTTPS endpoint, signed with the webhook secret.
 * Writes go through `transaction`; every mutation records an audit row.
 */
export class WebhookService {
  constructor(private readonly deps: WebhookServiceDeps) {}

  get(id: string): Webhook {
    const webhook = this.deps.repos.webhooks.findById(id);
    if (!webhook) {
      throw new NotFoundError('Webhook', id);
    }
    return webhook;
  }

  list(filter: WebhookFilter, page: Page): PageResult<Webhook> {
    return this.deps.repos.webhooks.list(filter, page);
  }

  create(input: CreateWebhookInput, actor: Actor, requestId: string | null): Webhook {

    return transaction(this.deps.db, () => {
      const created = this.deps.repos.webhooks.create(input);
      this.deps.audit.record({ actor, action: 'webhook.created', entityType: 'webhook', entityId: created.id, after: created, requestId });
      return created;
    });
  }

  /** Creates several webhooks in one transaction: either every row is written or none is. */
  createMany(inputs: CreateWebhookInput[], actor: Actor, requestId: string | null): Webhook[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Webhook[] {
    const found = this.deps.repos.webhooks.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Webhook', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateWebhookInput, actor: Actor, requestId: string | null): Webhook {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.webhooks.update(id, input);
      if (!updated) {
        throw new NotFoundError('Webhook', id);
      }
      this.deps.audit.record({ actor, action: 'webhook.updated', entityType: 'webhook', entityId: id, before: existing, after: updated, requestId });
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.webhooks.delete(id);
      this.deps.audit.record({ actor, action: 'webhook.deleted', entityType: 'webhook', entityId: id, before: existing, requestId });
    });
  }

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

  /** Sends a synthetic `webhook.ping` event to one webhook. */
  async ping(id: string): Promise<WebhookDelivery> {
    const hook = this.get(id);
    const event: DomainEvent = { id: `ping-${this.deps.clock.now().getTime()}`, name: 'webhook.ping', entityType: 'webhook', entityId: hook.id, payload: { webhookId: hook.id }, occurredAt: this.deps.clock.now().toISOString(), publishedAt: null };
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
        lastError = `HTTP ${response.status}`;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    const finished = this.deps.repos.webhooks.finishDelivery(delivery.id, status, responseStatus, lastError);
    this.deps.repos.webhooks.noteResult(hook.id, status === 'delivered');
    return finished ?? delivery;
  }
}
