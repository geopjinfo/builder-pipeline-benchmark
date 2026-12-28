import type { ListResponse } from '../core/schemas.js';
import type { Reconciliation, CreateReconciliationInput, UpdateReconciliationInput, ListReconciliationsQuery } from '../modules/reconciliations/index.js';
import type { HttpClient } from './http.js';

export type ListReconciliationsParams = Partial<ListReconciliationsQuery>;

export interface CreateReconciliationOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the reconciliations routes. */
export class ReconciliationsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListReconciliationsParams = {}): Promise<ListResponse<Reconciliation>> {
    return this.http.get<ListResponse<Reconciliation>>('/reconciliations', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Reconciliation> {
    return this.http.get<Reconciliation>(`/reconciliations/${encodeURIComponent(id)}`);
  }

  create(input: CreateReconciliationInput, options: CreateReconciliationOptions = {}): Promise<Reconciliation> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Reconciliation>('/reconciliations', input, headers);
  }

  createMany(inputs: CreateReconciliationInput[]): Promise<Reconciliation[]> {
    return this.http.post<{ data: Reconciliation[] }>('/reconciliations/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateReconciliationInput): Promise<Reconciliation> {
    return this.http.patch<Reconciliation>(`/reconciliations/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/reconciliations/${encodeURIComponent(id)}`);
  }

  /** POST /reconciliations/:id/complete */
  complete(id: string): Promise<Reconciliation> {
    return this.http.post<Reconciliation>(`/reconciliations/${encodeURIComponent(id)}/complete`);
  }

}
