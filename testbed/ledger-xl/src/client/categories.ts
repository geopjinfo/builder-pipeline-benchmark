import type { ListResponse } from '../core/schemas.js';
import type { Category, CreateCategoryInput, UpdateCategoryInput, ListCategoriesQuery } from '../modules/categories/index.js';
import type { HttpClient } from './http.js';

export type ListCategoriesParams = Partial<ListCategoriesQuery>;

export interface CreateCategoryOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the categories routes. */
export class CategoriesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListCategoriesParams = {}): Promise<ListResponse<Category>> {
    return this.http.get<ListResponse<Category>>('/categories', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Category> {
    return this.http.get<Category>(`/categories/${encodeURIComponent(id)}`);
  }

  create(input: CreateCategoryInput, options: CreateCategoryOptions = {}): Promise<Category> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Category>('/categories', input, headers);
  }

  createMany(inputs: CreateCategoryInput[]): Promise<Category[]> {
    return this.http.post<{ data: Category[] }>('/categories/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateCategoryInput): Promise<Category> {
    return this.http.patch<Category>(`/categories/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/categories/${encodeURIComponent(id)}`);
  }

}
