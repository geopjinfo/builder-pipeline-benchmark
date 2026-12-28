import type { ListResponse } from '../core/schemas.js';
import type { Statement, CreateStatementInput, UpdateStatementInput, ListStatementsQuery } from '../modules/statements/index.js';
import type { HttpClient } from './http.js';

export type ListStatementsParams = Partial<ListStatementsQuery>;

export interface CreateStatementOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the statements routes. */
export class StatementsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListStatementsParams = {}): Promise<ListResponse<Statement>> {
    return this.http.get<ListResponse<Statement>>('/statements', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Statement> {
    return this.http.get<Statement>(`/statements/${encodeURIComponent(id)}`);
  }

  create(input: CreateStatementInput, options: CreateStatementOptions = {}): Promise<Statement> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Statement>('/statements', input, headers);
  }

  createMany(inputs: CreateStatementInput[]): Promise<Statement[]> {
    return this.http.post<{ data: Statement[] }>('/statements/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateStatementInput): Promise<Statement> {
    return this.http.patch<Statement>(`/statements/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/statements/${encodeURIComponent(id)}`);
  }

  /** POST /statements/:id/close */
  close(id: string): Promise<Statement> {
    return this.http.post<Statement>(`/statements/${encodeURIComponent(id)}/close`);
  }

}
