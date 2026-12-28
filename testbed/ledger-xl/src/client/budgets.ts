import type { ListResponse } from '../core/schemas.js';
import type { Budget, CreateBudgetInput, UpdateBudgetInput, ListBudgetsQuery } from '../modules/budgets/index.js';
import type { HttpClient } from './http.js';

export type ListBudgetsParams = Partial<ListBudgetsQuery>;

export interface CreateBudgetOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the budgets routes. */
export class BudgetsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListBudgetsParams = {}): Promise<ListResponse<Budget>> {
    return this.http.get<ListResponse<Budget>>('/budgets', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Budget> {
    return this.http.get<Budget>(`/budgets/${encodeURIComponent(id)}`);
  }

  create(input: CreateBudgetInput, options: CreateBudgetOptions = {}): Promise<Budget> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Budget>('/budgets', input, headers);
  }

  createMany(inputs: CreateBudgetInput[]): Promise<Budget[]> {
    return this.http.post<{ data: Budget[] }>('/budgets/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateBudgetInput): Promise<Budget> {
    return this.http.patch<Budget>(`/budgets/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/budgets/${encodeURIComponent(id)}`);
  }

}
