import type { ListResponse } from '../core/schemas.js';
import type { Transfer, CreateTransferInput, UpdateTransferInput, ListTransfersQuery } from '../modules/transfers/index.js';
import type { HttpClient } from './http.js';

export type ListTransfersParams = Partial<ListTransfersQuery>;

export interface CreateTransferOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the transfers routes. */
export class TransfersClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListTransfersParams = {}): Promise<ListResponse<Transfer>> {
    return this.http.get<ListResponse<Transfer>>('/transfers', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Transfer> {
    return this.http.get<Transfer>(`/transfers/${encodeURIComponent(id)}`);
  }

  create(input: CreateTransferInput, options: CreateTransferOptions = {}): Promise<Transfer> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Transfer>('/transfers', input, headers);
  }

  createMany(inputs: CreateTransferInput[]): Promise<Transfer[]> {
    return this.http.post<{ data: Transfer[] }>('/transfers/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateTransferInput): Promise<Transfer> {
    return this.http.patch<Transfer>(`/transfers/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/transfers/${encodeURIComponent(id)}`);
  }

}
