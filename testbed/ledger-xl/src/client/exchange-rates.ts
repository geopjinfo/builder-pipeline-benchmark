import type { ListResponse } from '../core/schemas.js';
import type { ExchangeRate, CreateExchangeRateInput, UpdateExchangeRateInput, ListExchangeRatesQuery } from '../modules/exchange-rates/index.js';
import type { HttpClient } from './http.js';

export type ListExchangeRatesParams = Partial<ListExchangeRatesQuery>;

export interface CreateExchangeRateOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the exchange-rates routes. */
export class ExchangeRatesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListExchangeRatesParams = {}): Promise<ListResponse<ExchangeRate>> {
    return this.http.get<ListResponse<ExchangeRate>>('/exchange-rates', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<ExchangeRate> {
    return this.http.get<ExchangeRate>(`/exchange-rates/${encodeURIComponent(id)}`);
  }

  create(input: CreateExchangeRateInput, options: CreateExchangeRateOptions = {}): Promise<ExchangeRate> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<ExchangeRate>('/exchange-rates', input, headers);
  }

  createMany(inputs: CreateExchangeRateInput[]): Promise<ExchangeRate[]> {
    return this.http.post<{ data: ExchangeRate[] }>('/exchange-rates/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateExchangeRateInput): Promise<ExchangeRate> {
    return this.http.patch<ExchangeRate>(`/exchange-rates/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/exchange-rates/${encodeURIComponent(id)}`);
  }

}
