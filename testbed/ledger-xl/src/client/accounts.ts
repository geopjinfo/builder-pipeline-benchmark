import type { ListResponse } from '../core/schemas.js';
import type { Account, CreateAccountInput, UpdateAccountInput, ListAccountsQuery } from '../modules/accounts/index.js';
import type { HttpClient } from './http.js';

export type ListAccountsParams = Partial<ListAccountsQuery>;

export interface CreateAccountOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the accounts routes. */
export class AccountsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListAccountsParams = {}): Promise<ListResponse<Account>> {
    return this.http.get<ListResponse<Account>>('/accounts', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Account> {
    return this.http.get<Account>(`/accounts/${encodeURIComponent(id)}`);
  }

  create(input: CreateAccountInput, options: CreateAccountOptions = {}): Promise<Account> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Account>('/accounts', input, headers);
  }

  createMany(inputs: CreateAccountInput[]): Promise<Account[]> {
    return this.http.post<{ data: Account[] }>('/accounts/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateAccountInput): Promise<Account> {
    return this.http.patch<Account>(`/accounts/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/accounts/${encodeURIComponent(id)}`);
  }

}
