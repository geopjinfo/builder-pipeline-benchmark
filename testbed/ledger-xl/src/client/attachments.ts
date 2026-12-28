import type { ListResponse } from '../core/schemas.js';
import type { Attachment, CreateAttachmentInput, UpdateAttachmentInput, ListAttachmentsQuery } from '../modules/attachments/index.js';
import type { HttpClient } from './http.js';

export type ListAttachmentsParams = Partial<ListAttachmentsQuery>;

export interface CreateAttachmentOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the attachments routes. */
export class AttachmentsClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListAttachmentsParams = {}): Promise<ListResponse<Attachment>> {
    return this.http.get<ListResponse<Attachment>>('/attachments', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Attachment> {
    return this.http.get<Attachment>(`/attachments/${encodeURIComponent(id)}`);
  }

  create(input: CreateAttachmentInput, options: CreateAttachmentOptions = {}): Promise<Attachment> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Attachment>('/attachments', input, headers);
  }

  createMany(inputs: CreateAttachmentInput[]): Promise<Attachment[]> {
    return this.http.post<{ data: Attachment[] }>('/attachments/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateAttachmentInput): Promise<Attachment> {
    return this.http.patch<Attachment>(`/attachments/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/attachments/${encodeURIComponent(id)}`);
  }

}
