import type { ListResponse } from '../core/schemas.js';
import type { Webhook, CreateWebhookInput, UpdateWebhookInput, ListWebhooksQuery } from '../modules/webhooks/index.js';
import type { HttpClient } from './http.js';

export type ListWebhooksParams = Partial<ListWebhooksQuery>;

export interface CreateWebhookOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the webhooks routes. */
export class WebhooksClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListWebhooksParams = {}): Promise<ListResponse<Webhook>> {
    return this.http.get<ListResponse<Webhook>>('/webhooks', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Webhook> {
    return this.http.get<Webhook>(`/webhooks/${encodeURIComponent(id)}`);
  }

  create(input: CreateWebhookInput, options: CreateWebhookOptions = {}): Promise<Webhook> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Webhook>('/webhooks', input, headers);
  }

  createMany(inputs: CreateWebhookInput[]): Promise<Webhook[]> {
    return this.http.post<{ data: Webhook[] }>('/webhooks/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateWebhookInput): Promise<Webhook> {
    return this.http.patch<Webhook>(`/webhooks/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/webhooks/${encodeURIComponent(id)}`);
  }

}
