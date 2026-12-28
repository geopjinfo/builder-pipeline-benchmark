import type { ListResponse } from '../core/schemas.js';
import type { ApiKey, CreateApiKeyInput, ListApiKeysQuery } from '../modules/api-keys/index.js';
import type { HttpClient } from './http.js';

export type ListApiKeysParams = Partial<ListApiKeysQuery>;

export type IssuedApiKeyResponse = ApiKey & { secret: string };

/** Typed access to the api-keys routes. There is no update: a key is issued and later revoked. */
export class ApiKeysClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListApiKeysParams = {}): Promise<ListResponse<ApiKey>> {
    return this.http.get<ListResponse<ApiKey>>('/api-keys', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<ApiKey> {
    return this.http.get<ApiKey>(`/api-keys/${encodeURIComponent(id)}`);
  }

  create(input: CreateApiKeyInput): Promise<IssuedApiKeyResponse> {
    return this.http.post<IssuedApiKeyResponse>('/api-keys', input);
  }

  revoke(id: string): Promise<void> {
    return this.http.delete(`/api-keys/${encodeURIComponent(id)}`);
  }
}
