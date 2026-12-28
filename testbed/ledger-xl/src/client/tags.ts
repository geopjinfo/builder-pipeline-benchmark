import type { ListResponse } from '../core/schemas.js';
import type { Tag, CreateTagInput, UpdateTagInput, ListTagsQuery } from '../modules/tags/index.js';
import type { HttpClient } from './http.js';

export type ListTagsParams = Partial<ListTagsQuery>;

export interface CreateTagOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the tags routes. */
export class TagsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListTagsParams = {}): Promise<ListResponse<Tag>> {
    return this.http.get<ListResponse<Tag>>('/tags', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Tag> {
    return this.http.get<Tag>(`/tags/${encodeURIComponent(id)}`);
  }

  create(input: CreateTagInput, options: CreateTagOptions = {}): Promise<Tag> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Tag>('/tags', input, headers);
  }

  createMany(inputs: CreateTagInput[]): Promise<Tag[]> {
    return this.http.post<{ data: Tag[] }>('/tags/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateTagInput): Promise<Tag> {
    return this.http.patch<Tag>(`/tags/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/tags/${encodeURIComponent(id)}`);
  }

}
