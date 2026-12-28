import type { ListResponse } from '../core/schemas.js';
import type { RecurringRule, CreateRecurringRuleInput, UpdateRecurringRuleInput, ListRecurringRulesQuery } from '../modules/recurring-rules/index.js';
import type { HttpClient } from './http.js';

export type ListRecurringRulesParams = Partial<ListRecurringRulesQuery>;

export interface CreateRecurringRuleOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the recurring-rules routes. */
export class RecurringRulesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListRecurringRulesParams = {}): Promise<ListResponse<RecurringRule>> {
    return this.http.get<ListResponse<RecurringRule>>('/recurring-rules', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<RecurringRule> {
    return this.http.get<RecurringRule>(`/recurring-rules/${encodeURIComponent(id)}`);
  }

  create(input: CreateRecurringRuleInput, options: CreateRecurringRuleOptions = {}): Promise<RecurringRule> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<RecurringRule>('/recurring-rules', input, headers);
  }

  createMany(inputs: CreateRecurringRuleInput[]): Promise<RecurringRule[]> {
    return this.http.post<{ data: RecurringRule[] }>('/recurring-rules/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateRecurringRuleInput): Promise<RecurringRule> {
    return this.http.patch<RecurringRule>(`/recurring-rules/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/recurring-rules/${encodeURIComponent(id)}`);
  }

}
