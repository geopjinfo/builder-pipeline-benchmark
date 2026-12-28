import { transaction, type Database } from '../../core/db.js';
import type { Actor, AuditLog } from '../../core/audit.js';
import type { EventOutbox } from '../../core/events.js';
import type { Page, PageResult } from '../../core/schemas.js';
import { NotFoundError } from '../../shared/errors.js';
import type { Clock } from '../../shared/clock.js';
import type { Repositories } from '../index.js';
import type { Note, NoteFilter } from './repository.js';
import type { CreateNoteInput, UpdateNoteInput } from './schema.js';

export interface NoteServiceDeps {
  db: Database;
  clock: Clock;
  repos: Repositories;
  audit: AuditLog;
  events: EventOutbox;
}

/**
 * Notes are free text pinned to an entity by whoever holds the key.
 * Writes go through `transaction`; audit rows are not recorded yet.
 */
export class NoteService {
  constructor(private readonly deps: NoteServiceDeps) {}

  get(id: string): Note {
    const note = this.deps.repos.notes.findById(id);
    if (!note) {
      throw new NotFoundError('Note', id);
    }
    return note;
  }

  list(filter: NoteFilter, page: Page): PageResult<Note> {
    return this.deps.repos.notes.list(filter, page);
  }

  create(input: CreateNoteInput, actor: Actor, requestId: string | null): Note {

    return transaction(this.deps.db, () => {
      const created = this.deps.repos.notes.create(input, actor.kind === 'api-key' ? actor.id : null);
      return created;
    });
  }

  /** Creates several notes in one transaction: either every row is written or none is. */
  createMany(inputs: CreateNoteInput[], actor: Actor, requestId: string | null): Note[] {
    return transaction(this.deps.db, () => inputs.map((input) => this.create(input, actor, requestId)));
  }

  getMany(ids: string[]): Note[] {
    const found = this.deps.repos.notes.findMany(ids);
    if (found.length !== new Set(ids).size) {
      const missing = ids.find((id) => !found.some((row) => row.id === id));
      throw new NotFoundError('Note', missing ?? ids[0]);
    }
    return found;
  }

  update(id: string, input: UpdateNoteInput, actor: Actor, requestId: string | null): Note {
    const existing = this.get(id);

    return transaction(this.deps.db, () => {
      const updated = this.deps.repos.notes.update(id, input);
      if (!updated) {
        throw new NotFoundError('Note', id);
      }
      return updated;
    });
  }

  delete(id: string, actor: Actor, requestId: string | null): void {
    const existing = this.get(id);

    transaction(this.deps.db, () => {
      this.deps.repos.notes.delete(id);
    });
  }

}
