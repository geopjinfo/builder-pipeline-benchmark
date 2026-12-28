import type { ListResponse } from '../core/schemas.js';
import type { Note, CreateNoteInput, UpdateNoteInput, ListNotesQuery } from '../modules/notes/index.js';
import type { HttpClient } from './http.js';

export type ListNotesParams = Partial<ListNotesQuery>;

export interface CreateNoteOptions {
  /** Sent as the Idempotency-Key header. Only routes that implement the key honour it (CONVENTIONS.md §5). */
  idempotencyKey?: string;
}

/** Typed access to the notes routes. */
export class NotesClient {
  constructor(private readonly http: HttpClient) {}

  list(params: ListNotesParams = {}): Promise<ListResponse<Note>> {
    return this.http.get<ListResponse<Note>>('/notes', params as Record<string, string | number | boolean | undefined>);
  }

  get(id: string): Promise<Note> {
    return this.http.get<Note>(`/notes/${encodeURIComponent(id)}`);
  }

  create(input: CreateNoteInput, options: CreateNoteOptions = {}): Promise<Note> {
    const headers: Record<string, string> = {};
    if (options.idempotencyKey) {
      headers['idempotency-key'] = options.idempotencyKey;
    }
    return this.http.post<Note>('/notes', input, headers);
  }

  createMany(inputs: CreateNoteInput[]): Promise<Note[]> {
    return this.http.post<{ data: Note[] }>('/notes/batch', inputs).then((r) => r.data);
  }

  update(id: string, input: UpdateNoteInput): Promise<Note> {
    return this.http.patch<Note>(`/notes/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Promise<void> {
    return this.http.delete(`/notes/${encodeURIComponent(id)}`);
  }

}
