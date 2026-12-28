import type { ListResponse } from '../core/schemas.js';
import type { Counterparty, CreateCounterpartyInput, UpdateCounterpartyInput, ListCounterpartiesQuery } from '../modules/counterparties/index.js';
import type { HttpClient } from './http.js';

export type ListCounterpartiesParams = Partial<ListCounterpartiesQuery>;

export interface CreateCounterpartyOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the counterparties routes. */
export class CounterpartiesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListCounterpartiesParams = {}): Promise<ListResponse<Counterparty>> {
    return this.http.get<ListResponse<Counterparty>>('/counterparties', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Counterparty> {
    return this.http.get<Counterparty>(`/counterparties/${encodeURIComponent(id)}`);
  }

  create(input: CreateCounterpartyInput, options: CreateCounterpartyOptions = {}): Promise<Counterparty> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Counterparty>('/counterparties', input, headers);
  }

  createMany(inputs: CreateCounterpartyInput[]): Promise<Counterparty[]> {
    return this.http.post<{ data: Counterparty[] }>('/counterparties/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateCounterpartyInput): Promise<Counterparty> {
    return this.http.patch<Counterparty>(`/counterparties/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/counterparties/${encodeURIComponent(id)}`);
  }

}
