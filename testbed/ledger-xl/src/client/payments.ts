import type { ListResponse } from '../core/schemas.js';
import type { Payment, CreatePaymentInput, UpdatePaymentInput, ListPaymentsQuery } from '../modules/payments/index.js';
import type { HttpClient } from './http.js';

export type ListPaymentsParams = Partial<ListPaymentsQuery>;

export interface CreatePaymentOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the payments routes. */
export class PaymentsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListPaymentsParams = {}): Promise<ListResponse<Payment>> {
    return this.http.get<ListResponse<Payment>>('/payments', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Payment> {
    return this.http.get<Payment>(`/payments/${encodeURIComponent(id)}`);
  }

  create(input: CreatePaymentInput, options: CreatePaymentOptions = {}): Promise<Payment> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Payment>('/payments', input, headers);
  }

  createMany(inputs: CreatePaymentInput[]): Promise<Payment[]> {
    return this.http.post<{ data: Payment[] }>('/payments/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdatePaymentInput): Promise<Payment> {
    return this.http.patch<Payment>(`/payments/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/payments/${encodeURIComponent(id)}`);
  }

  /** POST /payments/:id/fail */
  fail(id: string): Promise<Payment> {
    return this.http.post<Payment>(`/payments/${encodeURIComponent(id)}/fail`);
  }

}
