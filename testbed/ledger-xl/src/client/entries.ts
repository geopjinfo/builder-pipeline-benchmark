import type { ListResponse } from '../core/schemas.js';
import type { Entry, CreateEntryInput, UpdateEntryInput, ListEntriesQuery } from '../modules/entries/index.js';
import type { HttpClient } from './http.js';

export type ListEntriesParams = Partial<ListEntriesQuery>;

export interface CreateEntryOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the entries routes. */
export class EntriesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListEntriesParams = {}): Promise<ListResponse<Entry>> {
    return this.http.get<ListResponse<Entry>>('/entries', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Entry> {
    return this.http.get<Entry>(`/entries/${encodeURIComponent(id)}`);
  }

  create(input: CreateEntryInput, options: CreateEntryOptions = {}): Promise<Entry> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Entry>('/entries', input, headers);
  }

  createMany(inputs: CreateEntryInput[]): Promise<Entry[]> {
    return this.http.post<{ data: Entry[] }>('/entries/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateEntryInput): Promise<Entry> {
    return this.http.patch<Entry>(`/entries/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/entries/${encodeURIComponent(id)}`);
  }

}
