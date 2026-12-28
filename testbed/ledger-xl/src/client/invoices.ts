import type { ListResponse } from '../core/schemas.js';
import type { Invoice, CreateInvoiceInput, UpdateInvoiceInput, ListInvoicesQuery } from '../modules/invoices/index.js';
import type { HttpClient } from './http.js';

export type ListInvoicesParams = Partial<ListInvoicesQuery>;

export interface CreateInvoiceOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the invoices routes. */
export class InvoicesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListInvoicesParams = {}): Promise<ListResponse<Invoice>> {
    return this.http.get<ListResponse<Invoice>>('/invoices', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Invoice> {
    return this.http.get<Invoice>(`/invoices/${encodeURIComponent(id)}`);
  }

  create(input: CreateInvoiceInput, options: CreateInvoiceOptions = {}): Promise<Invoice> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Invoice>('/invoices', input, headers);
  }

  createMany(inputs: CreateInvoiceInput[]): Promise<Invoice[]> {
    return this.http.post<{ data: Invoice[] }>('/invoices/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateInvoiceInput): Promise<Invoice> {
    return this.http.patch<Invoice>(`/invoices/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/invoices/${encodeURIComponent(id)}`);
  }

  /** POST /invoices/:id/issue */
  issue(id: string): Promise<Invoice> {
    return this.http.post<Invoice>(`/invoices/${encodeURIComponent(id)}/issue`);
  }

  /** POST /invoices/:id/pay */
  pay(id: string): Promise<Invoice> {
    return this.http.post<Invoice>(`/invoices/${encodeURIComponent(id)}/pay`);
  }

  /** POST /invoices/:id/void */
  void(id: string): Promise<Invoice> {
    return this.http.post<Invoice>(`/invoices/${encodeURIComponent(id)}/void`);
  }

}
